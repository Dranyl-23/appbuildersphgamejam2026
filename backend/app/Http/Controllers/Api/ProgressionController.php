<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BountyClaim;
use App\Models\CoinLedger;
use App\Models\PlayerProfile;
use App\Models\User;
use App\Services\GameCatalogService;
use App\Services\LeaderboardValidationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProgressionController extends Controller
{
    public function __construct(
        private readonly GameCatalogService $catalog,
        private readonly LeaderboardValidationService $runValidator
    ) {}

    public function dailyManifest(): JsonResponse
    {
        return response()->json([
            'data' => $this->catalog->getDailyManifest(),
        ]);
    }

    /**
     * Server-authoritative run completion: validates run bounds, prevents duplicate
     * rewards via Idempotency-Key, computes coins/XP/stars on the server, and writes
     * to the append-only coin_ledger inside a row-locked transaction.
     */
    public function syncRun(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mission_id' => ['required', 'in:ch1_lv1,ch1_lv2,ch1_lv3,endless,daily'],
            'victory' => ['required', 'boolean'],
            'score' => ['required', 'integer', 'min:0', 'max:250000'],
            'duration_sec' => ['required', 'integer', 'min:5', 'max:3600'],
            'deliveries' => ['required', 'integer', 'min:0', 'max:600'],
            'perfects' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'max_combo' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'krampus_banishes' => ['required', 'integer', 'min:0', 'max:60'],
        ]);

        $rejection = $this->runValidator->checkPlausibility([
            'mode' => $validated['mission_id'],
            'score' => $validated['score'],
            'duration_sec' => $validated['duration_sec'],
            'deliveries' => $validated['deliveries'],
            'krampus_banishes' => $validated['krampus_banishes'],
        ]);
        if ($rejection !== null) {
            return response()->json(['message' => $rejection], 422);
        }

        /** @var User $user */
        $user = $request->user();
        $idempotencyKey = trim((string) $request->header('Idempotency-Key', ''));
        $scopedKey = $idempotencyKey !== '' ? "run:{$user->id}:".substr($idempotencyKey, 0, 56) : null;

        $result = DB::transaction(function () use ($user, $validated, $scopedKey): array {
            /** @var PlayerProfile $profile */
            $profile = PlayerProfile::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            if ($scopedKey !== null && CoinLedger::where('idempotency_key', $scopedKey)->exists()) {
                return [
                    'duplicate' => true,
                    'profile' => $profile,
                    'rewards' => null,
                ];
            }

            $records = $profile->level_records ?? [];
            $mid = $validated['mission_id'];
            $prev = is_array($records[$mid] ?? null) ? $records[$mid] : null;
            $isFirstClear = ($prev === null || (int) ($prev['completions'] ?? 0) === 0);

            $rewards = $this->catalog->computeRunRewards(
                $mid,
                (bool) $validated['victory'],
                (int) $validated['score'],
                (int) $validated['deliveries'],
                (int) $validated['krampus_banishes'],
                $isFirstClear
            );

            $profile->xp_total += $rewards['xp_earned'];
            $profile->santa_level = $this->catalog->computeLevelFromXp($profile->xp_total);
            $profile->coin_balance += $rewards['coins_earned'];

            $records[$mid] = [
                'bestScore' => max((int) ($prev['bestScore'] ?? 0), (int) $validated['score']),
                'bestStars' => max((int) ($prev['bestStars'] ?? 0), $rewards['stars_earned']),
                'completions' => (int) ($prev['completions'] ?? 0) + ($validated['victory'] || $mid === 'endless' ? 1 : 0),
            ];
            $profile->level_records = $records;
            $profile->save();

            CoinLedger::create([
                'user_id' => $user->id,
                'amount_delta' => $rewards['coins_earned'],
                'reason' => 'run_reward',
                'reference_id' => $mid,
                'idempotency_key' => $scopedKey,
            ]);

            return [
                'duplicate' => false,
                'profile' => $profile,
                'rewards' => $rewards,
            ];
        });

        return response()->json([
            'status' => $result['duplicate'] ? 'already_synced' : 'synced',
            'rewards' => $result['rewards'],
            'profile' => $this->formatProfile($result['profile']),
        ]);
    }

    public function unlockSkill(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'skill_id' => ['required', 'string'],
        ]);
        $skillId = $validated['skill_id'];
        $spec = GameCatalogService::SKILLS[$skillId] ?? null;
        if ($spec === null) {
            return response()->json(['message' => 'Unknown skill ornament.'], 422);
        }

        /** @var User $user */
        $user = $request->user();

        $outcome = DB::transaction(function () use ($user, $skillId, $spec): array {
            /** @var PlayerProfile $profile */
            $profile = PlayerProfile::where('user_id', $user->id)->lockForUpdate()->firstOrFail();
            $owned = $profile->unlocked_skills ?? [];

            if (in_array($skillId, $owned, true)) {
                return ['error' => 'Skill ornament already unlocked.', 'code' => 409];
            }

            foreach ($spec['requires'] as $req) {
                if (! in_array($req, $owned, true)) {
                    return ['error' => "Missing prerequisite ornament: {$req}.", 'code' => 422];
                }
            }

            if ($profile->coin_balance < $spec['cost']) {
                return ['error' => 'Insufficient Workshop Coins.', 'code' => 422];
            }

            $profile->coin_balance -= $spec['cost'];
            $owned[] = $skillId;
            $profile->unlocked_skills = array_values($owned);
            $profile->save();

            CoinLedger::create([
                'user_id' => $user->id,
                'amount_delta' => -$spec['cost'],
                'reason' => 'skill_unlock',
                'reference_id' => $skillId,
                'idempotency_key' => "skill:{$user->id}:{$skillId}",
            ]);

            return ['profile' => $profile];
        });

        if (isset($outcome['error'])) {
            return response()->json(['message' => $outcome['error']], $outcome['code']);
        }

        return response()->json([
            'status' => 'unlocked',
            'profile' => $this->formatProfile($outcome['profile']),
        ]);
    }

    public function sleighAction(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'sleigh_id' => ['required', 'string'],
        ]);
        $sleighId = $validated['sleigh_id'];
        $spec = GameCatalogService::SLEIGHS[$sleighId] ?? null;
        if ($spec === null) {
            return response()->json(['message' => 'Unknown sleigh ID.'], 422);
        }

        /** @var User $user */
        $user = $request->user();

        $outcome = DB::transaction(function () use ($user, $sleighId, $spec): array {
            /** @var PlayerProfile $profile */
            $profile = PlayerProfile::where('user_id', $user->id)->lockForUpdate()->firstOrFail();
            $owned = $profile->unlocked_sleighs ?? ['classic'];

            if (in_array($sleighId, $owned, true)) {
                $profile->equipped_sleigh_id = $sleighId;
                $profile->save();

                return ['status' => 'equipped', 'profile' => $profile];
            }

            $freeByStars = $spec['unlock_stars'] !== null && $profile->totalCampaignStars() >= $spec['unlock_stars'];
            if (! $freeByStars) {
                if ($profile->coin_balance < $spec['cost']) {
                    return ['error' => 'Insufficient Workshop Coins (or Stars) to unlock sleigh.', 'code' => 422];
                }
                $profile->coin_balance -= $spec['cost'];
                CoinLedger::create([
                    'user_id' => $user->id,
                    'amount_delta' => -$spec['cost'],
                    'reason' => 'sleigh_unlock',
                    'reference_id' => $sleighId,
                    'idempotency_key' => "sleigh:{$user->id}:{$sleighId}",
                ]);
            }

            $owned[] = $sleighId;
            $profile->unlocked_sleighs = array_values(array_unique($owned));
            $profile->equipped_sleigh_id = $sleighId;
            $profile->save();

            return ['status' => 'unlocked', 'profile' => $profile];
        });

        if (isset($outcome['error'])) {
            return response()->json(['message' => $outcome['error']], $outcome['code']);
        }

        return response()->json([
            'status' => $outcome['status'],
            'profile' => $this->formatProfile($outcome['profile']),
        ]);
    }

    public function claimBounty(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bounty_id' => ['required', 'string', 'max:40'],
        ]);

        $found = $this->catalog->findBountyForPeriod($validated['bounty_id']);
        if ($found === null) {
            return response()->json(['message' => 'Bounty is not active for today.'], 422);
        }

        /** @var User $user */
        $user = $request->user();
        $periodKey = $found['period_key'];
        $bounty = $found['bounty'];

        $outcome = DB::transaction(function () use ($user, $periodKey, $bounty): array {
            /** @var PlayerProfile $profile */
            $profile = PlayerProfile::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $exists = BountyClaim::where('user_id', $user->id)
                ->where('period_key', $periodKey)
                ->where('bounty_id', $bounty['id'])
                ->exists();

            if ($exists) {
                return ['error' => 'Bounty already claimed today.', 'code' => 409];
            }

            BountyClaim::create([
                'user_id' => $user->id,
                'period_key' => $periodKey,
                'bounty_id' => $bounty['id'],
                'coins_awarded' => $bounty['coins'],
                'xp_awarded' => $bounty['xp'],
            ]);

            $profile->coin_balance += $bounty['coins'];
            $profile->xp_total += $bounty['xp'];
            $profile->santa_level = $this->catalog->computeLevelFromXp($profile->xp_total);
            $profile->save();

            CoinLedger::create([
                'user_id' => $user->id,
                'amount_delta' => $bounty['coins'],
                'reason' => 'bounty_claim',
                'reference_id' => "{$periodKey}:{$bounty['id']}",
                'idempotency_key' => "bounty:{$user->id}:{$periodKey}:{$bounty['id']}",
            ]);

            return ['profile' => $profile];
        });

        if (isset($outcome['error'])) {
            return response()->json(['message' => $outcome['error']], $outcome['code']);
        }

        return response()->json([
            'status' => 'claimed',
            'coins_awarded' => $bounty['coins'],
            'xp_awarded' => $bounty['xp'],
            'profile' => $this->formatProfile($outcome['profile']),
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
}
