<?php

namespace App\Services;

use Carbon\CarbonImmutable;

/**
 * Authoritative server-side catalog for Santa's Delivery Nightmare 3D:
 * skill costs/prerequisites, sleigh unlock rules, mission reward curves,
 * and deterministic UTC Daily Challenge & Tonight's Bounties generation.
 */
class GameCatalogService
{
    public const SKILLS = [
        'rudolph_radar' => ['cost' => 80, 'requires' => []],
        'gift_magnet' => ['cost' => 140, 'requires' => ['rudolph_radar']],
        'afterburner' => ['cost' => 140, 'requires' => ['rudolph_radar']],
        'snow_shield_pulse' => ['cost' => 180, 'requires' => ['rudolph_radar']],
        'precision_ballistics' => ['cost' => 240, 'requires' => ['gift_magnet']],
        'parol_blessing' => ['cost' => 240, 'requires' => ['afterburner']],
        'reinforced_runners' => ['cost' => 280, 'requires' => ['snow_shield_pulse']],
        'aurora_surge' => ['cost' => 420, 'requires' => ['precision_ballistics', 'parol_blessing', 'reinforced_runners']],
    ];

    public const SLEIGHS = [
        'classic' => ['cost' => 0, 'unlock_stars' => null],
        'frostbite' => ['cost' => 220, 'unlock_stars' => null],
        'aurora' => ['cost' => 450, 'unlock_stars' => null],
        'shadow' => ['cost' => 680, 'unlock_stars' => null],
        'parol_star' => ['cost' => 900, 'unlock_stars' => 6],
    ];

    public const MISSIONS = [
        'ch1_lv1' => ['is_endless' => false, 'stars' => [1800, 3600, 5600], 'base_coins' => 110, 'base_xp' => 120],
        'ch1_lv2' => ['is_endless' => false, 'stars' => [3000, 5400, 8200], 'base_coins' => 170, 'base_xp' => 190],
        'ch1_lv3' => ['is_endless' => false, 'stars' => [4500, 7800, 11500], 'base_coins' => 260, 'base_xp' => 300],
        'endless' => ['is_endless' => true, 'stars' => [3000, 7500, 14000], 'base_coins' => 120, 'base_xp' => 160],
        'daily' => ['is_endless' => false, 'stars' => [3800, 6800, 10500], 'base_coins' => 200, 'base_xp' => 240],
    ];

    public function computeLevelFromXp(int $totalXp): int
    {
        $level = 1;
        $remaining = max(0, $totalXp);
        while ($remaining >= (int) floor(150 * ($level ** 1.32))) {
            $remaining -= (int) floor(150 * ($level ** 1.32));
            $level++;
        }

        return $level;
    }

    public function computeRunRewards(
        string $missionId,
        bool $victory,
        int $score,
        int $deliveries,
        int $krampusBanishes,
        bool $isFirstClear
    ): array {
        $mission = self::MISSIONS[$missionId] ?? self::MISSIONS['endless'];

        $starsEarned = 0;
        if ($victory || $mission['is_endless']) {
            [$s1, $s2, $s3] = $mission['stars'];
            if ($score >= $s3) {
                $starsEarned = 3;
            } elseif ($score >= $s2) {
                $starsEarned = 2;
            } elseif ($score >= $s1 || (! $mission['is_endless'] && $victory)) {
                $starsEarned = 1;
            }
        }

        $deliveryCoins = (int) floor($score / 55) + $deliveries * 6 + $krampusBanishes * 45;
        $clearBonus = $victory ? $mission['base_coins'] : (int) floor($mission['base_coins'] * 0.35);
        $firstClearBonus = (! $mission['is_endless'] && $victory && $isFirstClear) ? 75 : 0;
        $coinsEarned = max(20, min(1500, $clearBonus + $deliveryCoins + $firstClearBonus));

        $xpBase = $victory ? $mission['base_xp'] : (int) floor($mission['base_xp'] * 0.45);
        $xpEarned = max(25, min(2000, (int) floor($xpBase + $score / 32 + $krampusBanishes * 60)));

        return [
            'stars_earned' => $starsEarned,
            'coins_earned' => $coinsEarned,
            'xp_earned' => $xpEarned,
        ];
    }

    /**
     * Deterministic UTC Daily Challenge & Tonight's Bounties manifest.
     */
    public function getDailyManifest(?CarbonImmutable $nowUtc = null): array
    {
        $now = ($nowUtc ?? CarbonImmutable::now('UTC'))->startOfDay();
        $periodKey = $now->format('Y-m-d');
        $expiresAt = $now->addDay()->toIso8601String();
        $seed = abs(crc32('sdn3d-daily-'.$periodKey));

        $themes = [
            [
                'title' => 'Parol Blizzard Blitz',
                'modifier' => 'Strong crosswinds, extra Golden Parol houses (+50% spawn), and Krampus hunt!',
                'weather' => 'blizzard',
                'base_speed' => 33,
                'max_wind' => 9.2,
                'sky_mine_density' => 0.52,
                'krampus_enabled' => true,
                'target_deliveries' => 9,
                'duration_sec' => 105,
            ],
            [
                'title' => 'Krampus Crimson Rush',
                'modifier' => 'Supernatural red fog, faster sleigh cruise, and double Krampus encounters!',
                'weather' => 'krampus_storm',
                'base_speed' => 34,
                'max_wind' => 7.4,
                'sky_mine_density' => 0.62,
                'krampus_enabled' => true,
                'target_deliveries' => 10,
                'duration_sec' => 110,
            ],
            [
                'title' => 'Aurora Speedrun',
                'modifier' => 'Crystal-clear Northern Lights, blazing sleigh speed, tight 85s delivery clock!',
                'weather' => 'clear_aurora',
                'base_speed' => 36,
                'max_wind' => 5.5,
                'sky_mine_density' => 0.44,
                'krampus_enabled' => false,
                'target_deliveries' => 9,
                'duration_sec' => 85,
            ],
        ];

        $chosen = $themes[$seed % count($themes)];

        $bounties = [
            [
                'id' => 'deliver_8',
                'title' => 'Gift Courier',
                'description' => 'Deliver 8 gifts across any runs tonight.',
                'metric' => 'deliveries',
                'target' => 8,
                'coins' => 90,
                'xp' => 100,
            ],
            [
                'id' => 'perfect_4',
                'title' => 'Chimney Sharpshooter',
                'description' => 'Land 4 Perfect bullseye chimney drops.',
                'metric' => 'perfects',
                'target' => 4,
                'coins' => 110,
                'xp' => 120,
            ],
            [
                'id' => 'parol_2',
                'title' => 'Noche Buena Spirit',
                'description' => 'Score 2 Golden Parol 2x deliveries.',
                'metric' => 'parol_deliveries',
                'target' => 2,
                'coins' => 130,
                'xp' => 140,
            ],
        ];

        return [
            'content_version' => '2026.12.jam-v1',
            'period_key' => $periodKey,
            'expires_at_utc' => $expiresAt,
            'daily_challenge' => array_merge($chosen, [
                'id' => 'daily',
                'seed' => $seed,
            ]),
            'bounties' => $bounties,
        ];
    }

    public function findBountyForPeriod(string $bountyId, ?CarbonImmutable $nowUtc = null): ?array
    {
        $manifest = $this->getDailyManifest($nowUtc);
        foreach ($manifest['bounties'] as $bounty) {
            if ($bounty['id'] === $bountyId) {
                return ['period_key' => $manifest['period_key'], 'bounty' => $bounty];
            }
        }

        return null;
    }
}
