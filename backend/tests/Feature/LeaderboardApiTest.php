<?php

namespace Tests\Feature;

use App\Models\LeaderboardEntry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LeaderboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'service' => 'santas-delivery-nightmare-api',
            ]);
    }

    public function test_submits_valid_run_returns_rank_and_hides_ip_hash(): void
    {
        $res = $this->postJson('/api/v1/leaderboard', [
            'callsign' => 'SantaPH',
            'mode' => 'endless',
            'score' => 9450,
            'duration_sec' => 112,
            'deliveries' => 14,
            'perfects' => 9,
            'max_combo' => 7,
            'krampus_banishes' => 1,
            'sleigh_id' => 'parol_star',
            'client_version' => '1.0.0-jam2026',
        ]);

        $res->assertCreated()
            ->assertJson([
                'status' => 'accepted',
                'rank' => 1,
            ])
            ->assertJsonMissingPath('data.ip_hash');

        $this->assertDatabaseHas('leaderboard_entries', [
            'callsign' => 'SantaPH',
            'mode' => 'endless',
            'score' => 9450,
            'sleigh_id' => 'parol_star',
        ]);
    }

    public function test_leaderboard_orders_by_score_and_filters_by_mode(): void
    {
        LeaderboardEntry::create([
            'callsign' => 'PilotA',
            'mode' => 'endless',
            'score' => 4200,
            'duration_sec' => 60,
            'deliveries' => 8,
            'perfects' => 4,
            'max_combo' => 4,
            'krampus_banishes' => 0,
            'sleigh_id' => 'classic',
        ]);
        LeaderboardEntry::create([
            'callsign' => 'PilotB',
            'mode' => 'endless',
            'score' => 12800,
            'duration_sec' => 140,
            'deliveries' => 19,
            'perfects' => 12,
            'max_combo' => 9,
            'krampus_banishes' => 2,
            'sleigh_id' => 'aurora',
        ]);
        LeaderboardEntry::create([
            'callsign' => 'CampaignOnly',
            'mode' => 'ch1_lv1',
            'score' => 5800,
            'duration_sec' => 55,
            'deliveries' => 6,
            'perfects' => 5,
            'max_combo' => 6,
            'krampus_banishes' => 0,
            'sleigh_id' => 'classic',
        ]);

        $this->getJson('/api/v1/leaderboard?mode=endless&limit=10')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.callsign', 'PilotB')
            ->assertJsonPath('data.1.callsign', 'PilotA');

        $this->getJson('/api/v1/leaderboard?mode=ch1_lv1&limit=10')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.callsign', 'CampaignOnly');
    }

    public function test_anti_cheat_rejects_implausible_inflated_score(): void
    {
        $this->postJson('/api/v1/leaderboard', [
            'callsign' => 'Cheater99',
            'mode' => 'endless',
            'score' => 150000,
            'duration_sec' => 20,
            'deliveries' => 2,
            'perfects' => 2,
            'max_combo' => 2,
            'krampus_banishes' => 0,
            'sleigh_id' => 'classic',
        ])->assertStatus(422);

        $this->assertDatabaseCount('leaderboard_entries', 0);
    }

    public function test_validation_rejects_xss_callsign_and_invalid_perfects(): void
    {
        $this->postJson('/api/v1/leaderboard', [
            'callsign' => '<script>alert(1)</script>',
            'mode' => 'endless',
            'score' => 1200,
            'duration_sec' => 40,
            'deliveries' => 3,
            'perfects' => 5,
            'max_combo' => 2,
            'krampus_banishes' => 0,
            'sleigh_id' => 'classic',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['callsign', 'perfects']);
    }

    public function test_stats_endpoint_aggregates_community_totals(): void
    {
        LeaderboardEntry::create([
            'callsign' => 'PinoySanta',
            'mode' => 'endless',
            'score' => 7500,
            'duration_sec' => 95,
            'deliveries' => 11,
            'perfects' => 7,
            'max_combo' => 5,
            'krampus_banishes' => 2,
            'sleigh_id' => 'parol_star',
        ]);

        $this->getJson('/api/v1/stats')
            ->assertOk()
            ->assertJson([
                'data' => [
                    'total_runs' => 1,
                    'total_deliveries' => 11,
                    'total_krampus_banishes' => 2,
                    'top_endless_score' => 7500,
                ],
            ]);
    }
}
