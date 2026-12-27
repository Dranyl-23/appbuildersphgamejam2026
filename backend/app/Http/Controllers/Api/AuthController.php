<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BountyClaim;
use App\Models\CoinLedger;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Services\GameCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function __construct(
        private readonly GameCatalogService $catalog
    ) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'callsign' => ['required', 'string', 'min:2', 'max:20', 'regex:/^[A-Za-z0-9 _-]+$/'],
            'email' => ['required', 'string', 'email', 'max:120', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:72'],
            'guest_snapshot' => ['nullable', 'array'],
            'guest_snapshot.xp' => ['nullable', 'integer', 'min:0', 'max:25000'],
            'guest_snapshot.coins' => ['nullable', 'integer', 'min:0', 'max:5000'],
            'guest_snapshot.unlocked_skills' => ['nullable', 'array'],
            'guest_snapshot.unlocked_sleighs' => ['nullable', 'array'],
            'guest_snapshot.equipped_sleigh' => ['nullable', 'string'],
            'guest_snapshot.level_records' => ['nullable', 'array'],
        ]);

        $callsign = trim($validated['callsign']);
        $snapshot = $validated['guest_snapshot'] ?? null;

        [$user, $profile] = DB::transaction(function () use ($validated, $callsign, $snapshot): array {
            $user = User::create([
                'name' => $callsign,
                'email' => strtolower(trim($validated['email'])),
                'password' => $validated['password'],
            ]);

            $initialCoins = 90;
            $initialXp = 0;
            $unlockedSkills = [];
            $unlockedSleighs = ['classic'];
            $equippedSleigh = 'classic';
            $levelRecords = [];
            $migratedAt = null;

            if (is_array($snapshot)) {
                $initialCoins = max(90, min(5000, (int) ($snapshot['coins'] ?? 90)));
                $initialXp = max(0, min(25000, (int) ($snapshot['xp'] ?? 0)));

                $validSkills = array_keys(GameCatalogService::SKILLS);
                $rawSkills = is_array($snapshot['unlocked_skills'] ?? null) ? $snapshot['unlocked_skills'] : [];
                $unlockedSkills = array_values(array_unique(array_filter(
                    $rawSkills,
                    fn ($id) => is_string($id) && in_array($id, $validSkills, true)
                )));

                $validSleighs = array_keys(GameCatalogService::SLEIGHS);
                $rawSleighs = is_array($snapshot['unlocked_sleighs'] ?? null) ? $snapshot['unlocked_sleighs'] : ['classic'];
                $unlockedSleighs = array_values(array_unique(array_merge(
                    ['classic'],
                    array_filter($rawSleighs, fn ($id) => is_string($id) && in_array($id, $validSleighs, true))
                )));

                $reqEquipped = $snapshot['equipped_sleigh'] ?? 'classic';
                $equippedSleigh = (is_string($reqEquipped) && in_array($reqEquipped, $unlockedSleighs, true))
                    ? $reqEquipped
                    : 'classic';

                $rawRecords = is_array($snapshot['level_records'] ?? null) ? $snapshot['level_records'] : [];
                foreach ($rawRecords as $mid => $rec) {
                    if (isset(GameCatalogService::MISSIONS[$mid]) && is_array($rec)) {
                        $levelRecords[$mid] = [
                            'bestScore' => max(0, min(250000, (int) ($rec['bestScore'] ?? 0))),
                            'bestStars' => max(0, min(3, (int) ($rec['bestStars'] ?? 0))),
                            'completions' => max(0, min(1000, (int) ($rec['completions'] ?? 0))),
                        ];
                    }
                }
                $migratedAt = now();
            }

            $profile = PlayerProfile::create([
                'user_id' => $user->id,
                'callsign' => $callsign,
                'xp_total' => $initialXp,
                'santa_level' => $this->catalog->computeLevelFromXp($initialXp),
                'coin_balance' => $initialCoins,
                'equipped_sleigh_id' => $equippedSleigh,
                'unlocked_sleighs' => $unlockedSleighs,
                'unlocked_skills' => $unlockedSkills,
                'level_records' => $levelRecords,
                'migrated_guest_at' => $migratedAt,
            ]);

            CoinLedger::create([
                'user_id' => $user->id,
                'amount_delta' => $initialCoins,
                'reason' => $migratedAt ? 'guest_migration' : 'starter_grant',
                'reference_id' => 'init_'.$user->id,
                'idempotency_key' => 'init_user_'.$user->id,
            ]);

            return [$user, $profile];
        });

        $token = $user->createToken('web-client')->plainTextToken;

        return response()->json([
            'token' => $token,
            'profile' => $this->formatProfile($profile),
            'claimed_bounties' => $this->getTodayClaimedBounties($user->id),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower(trim($validated['email'])))->first();
        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Invalid email or password.'], 401);
        }

        $profile = $user->profile;
        if (! $profile) {
            $profile = PlayerProfile::create([
                'user_id' => $user->id,
                'callsign' => substr($user->name, 0, 20),
                'xp_total' => 0,
                'santa_level' => 1,
                'coin_balance' => 90,
                'equipped_sleigh_id' => 'classic',
                'unlocked_sleighs' => ['classic'],
                'unlocked_skills' => [],
                'level_records' => [],
            ]);
        }

        $token = $user->createToken('web-client')->plainTextToken;

        return response()->json([
            'token' => $token,
            'profile' => $this->formatProfile($profile),
            'claimed_bounties' => $this->getTodayClaimedBounties($user->id),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['status' => 'logged_out']);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $profile = $user->profile;

        return response()->json([
            'profile' => $profile ? $this->formatProfile($profile) : null,
            'claimed_bounties' => $this->getTodayClaimedBounties($user->id),
        ]);
    }

    private function formatProfile(PlayerProfile $profile): array
    {
        return [
            'callsign' => $profile->callsign,
            'xp' => $profile->xp_total,
            'level' => $profile->santa_level,
            'coins' => $profile->coin_balance,
            'equipped_sleigh' => $profile->equipped_sleigh_id,
            'unlocked_sleighs' => $profile->unlocked_sleighs ?? ['classic'],
            'unlocked_skills' => $profile->unlocked_skills ?? [],
            'level_records' => $profile->level_records ?? [],
        ];
    }

    private function getTodayClaimedBounties(int $userId): array
    {
        $periodKey = $this->catalog->getDailyManifest()['period_key'];

        return BountyClaim::query()
            ->where('user_id', $userId)
            ->where('period_key', $periodKey)
            ->pluck('bounty_id')
            ->values()
            ->all();
    }
}
