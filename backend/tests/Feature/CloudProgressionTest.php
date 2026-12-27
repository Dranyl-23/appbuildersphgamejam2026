<?php

namespace Tests\Feature;

use App\Models\CoinLedger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CloudProgressionTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_registration_migrates_progress_and_issues_sanctum_token(): void
    {
        $res = $this->postJson('/api/v1/auth/register', [
            'callsign' => 'PinoySanta',
            'email' => 'santa@example.ph',
            'password' => 'NocheBuena2026!',
            'guest_snapshot' => [
                'xp' => 420,
                'coins' => 310,
                'unlocked_skills' => ['rudolph_radar'],
                'unlocked_sleighs' => ['classic', 'frostbite'],
                'equipped_sleigh' => 'frostbite',
                'level_records' => [
                    'ch1_lv1' => ['bestScore' => 6100, 'bestStars' => 3, 'completions' => 1],
                ],
            ],
        ]);

        $res->assertCreated()
            ->assertJsonPath('profile.callsign', 'PinoySanta')
            ->assertJsonPath('profile.coins', 310)
            ->assertJsonPath('profile.equipped_sleigh', 'frostbite')
            ->assertJsonStructure(['token', 'profile', 'claimed_bounties']);

        $token = $res->json('token');

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('profile.callsign', 'PinoySanta');

        $this->assertDatabaseHas('coin_ledger', [
            'reason' => 'guest_migration',
            'amount_delta' => 310,
        ]);
    }

    public function test_unauthenticated_progression_endpoints_return_401(): void
    {
        $this->postJson('/api/v1/progression/unlock-skill', ['skill_id' => 'rudolph_radar'])
            ->assertUnauthorized();
    }

    public function test_server_authoritative_run_sync_is_idempotent_and_writes_ledger(): void
    {
        $reg = $this->postJson('/api/v1/auth/register', [
            'callsign' => 'SantaSync',
            'email' => 'sync@example.ph',
            'password' => 'NocheBuena2026!',
        ])->assertCreated();
        $token = $reg->json('token');

        $payload = [
            'mission_id' => 'ch1_lv1',
            'victory' => true,
            'score' => 5800,
            'duration_sec' => 62,
            'deliveries' => 7,
            'perfects' => 5,
            'max_combo' => 5,
            'krampus_banishes' => 0,
        ];

        $first = $this->withToken($token)
            ->withHeader('Idempotency-Key', 'run-abc-123')
            ->postJson('/api/v1/progression/sync-run', $payload)
            ->assertOk()
            ->assertJsonPath('status', 'synced')
            ->assertJsonPath('rewards.stars_earned', 3);

        $coinsAfterFirst = $first->json('profile.coins');
        $this->assertGreaterThan(90, $coinsAfterFirst);

        // Replaying the exact same Idempotency-Key MUST NOT double-grant coins!
        $second = $this->withToken($token)
            ->withHeader('Idempotency-Key', 'run-abc-123')
            ->postJson('/api/v1/progression/sync-run', $payload)
            ->assertOk()
            ->assertJsonPath('status', 'already_synced');

        $this->assertSame($coinsAfterFirst, $second->json('profile.coins'));
        $this->assertSame(1, CoinLedger::where('reason', 'run_reward')->count());
    }

    public function test_skill_tree_enforces_prerequisites_and_deducts_coins_via_ledger(): void
    {
        $reg = $this->postJson('/api/v1/auth/register', [
            'callsign' => 'TreePilot',
            'email' => 'tree@example.ph',
            'password' => 'NocheBuena2026!',
            'guest_snapshot' => ['coins' => 300],
        ])->assertCreated();
        $token = $reg->json('token');

        // Cannot unlock child before root rudolph_radar
        $this->withToken($token)
            ->postJson('/api/v1/progression/unlock-skill', ['skill_id' => 'gift_magnet'])
            ->assertStatus(422);

        // Unlock root (80 coins)
        $this->withToken($token)
            ->postJson('/api/v1/progression/unlock-skill', ['skill_id' => 'rudolph_radar'])
            ->assertOk()
            ->assertJsonPath('profile.coins', 220);

        // Now unlock child (140 coins)
        $this->withToken($token)
            ->postJson('/api/v1/progression/unlock-skill', ['skill_id' => 'gift_magnet'])
            ->assertOk()
            ->assertJsonPath('profile.coins', 80);

        $this->assertDatabaseHas('coin_ledger', [
            'reason' => 'skill_unlock',
            'reference_id' => 'gift_magnet',
            'amount_delta' => -140,
        ]);
    }

    public function test_parol_star_sleigh_unlocks_free_with_6_campaign_stars(): void
    {
        $reg = $this->postJson('/api/v1/auth/register', [
            'callsign' => 'ParolHero',
            'email' => 'parol@example.ph',
            'password' => 'NocheBuena2026!',
            'guest_snapshot' => [
                'coins' => 90,
                'level_records' => [
                    'ch1_lv1' => ['bestScore' => 6000, 'bestStars' => 3, 'completions' => 1],
                    'ch1_lv2' => ['bestScore' => 8500, 'bestStars' => 3, 'completions' => 1],
                ],
            ],
        ])->assertCreated();
        $token = $reg->json('token');

        $this->withToken($token)
            ->postJson('/api/v1/progression/sleigh', ['sleigh_id' => 'parol_star'])
            ->assertOk()
            ->assertJsonPath('status', 'unlocked')
            ->assertJsonPath('profile.equipped_sleigh', 'parol_star')
            ->assertJsonPath('profile.coins', 90);
    }

    public function test_daily_manifest_and_duplicate_bounty_claim_protection(): void
    {
        $this->getJson('/api/v1/live/daily')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'content_version',
                    'period_key',
                    'expires_at_utc',
                    'daily_challenge' => ['id', 'seed', 'title', 'weather', 'target_deliveries'],
                    'bounties',
                ],
            ]);

        $reg = $this->postJson('/api/v1/auth/register', [
            'callsign' => 'BountyHunter',
            'email' => 'bounty@example.ph',
            'password' => 'NocheBuena2026!',
        ])->assertCreated();
        $token = $reg->json('token');

        $this->withToken($token)
            ->postJson('/api/v1/live/bounties/claim', ['bounty_id' => 'deliver_8'])
            ->assertOk()
            ->assertJsonPath('status', 'claimed')
            ->assertJsonPath('coins_awarded', 90)
            ->assertJsonPath('profile.coins', 180);

        // Second claim today must fail with 409 Conflict
        $this->withToken($token)
            ->postJson('/api/v1/live/bounties/claim', ['bounty_id' => 'deliver_8'])
            ->assertStatus(409);
    }
}
