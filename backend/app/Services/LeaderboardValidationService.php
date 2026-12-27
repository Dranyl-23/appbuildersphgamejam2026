<?php

namespace App\Services;

class LeaderboardValidationService
{
    /**
     * Computes the server-authoritative maximum plausible score for a run,
     * mirroring the client scoring curve (perfects, combo multipliers, Parol 2.5x,
     * Aurora Surge 1.25x, time bonus, Frost Nova mine clears, and Krampus banishes).
     */
    public function maxPlausibleScore(
        int $deliveries,
        int $krampusBanishes,
        int $durationSec,
        string $mode
    ): int {
        // Worst-case legitimate ceiling per delivery: 500 * 4x combo * 2.5 Parol * 1.25 Aurora = 6,250
        // plus modest headroom for pickup points (+25), Frost Nova mine clears, and campaign time bonus.
        $deliveryCap = max(1, $deliveries) * 6250 + 2500;
        $banishCap = max(0, $krampusBanishes) * 2000;
        $campaignTimeBonusCap = $mode === 'endless' ? 0 : 3000;
        $timeCap = max(25, $durationSec) * 520 + $campaignTimeBonusCap;

        return min($deliveryCap + $banishCap + $campaignTimeBonusCap, $timeCap + $banishCap);
    }

    /**
     * Returns null when plausible, or a human-readable rejection reason if suspicious.
     */
    public function checkPlausibility(array $validated): ?string
    {
        $score = (int) $validated['score'];
        $deliveries = (int) $validated['deliveries'];
        $durationSec = (int) $validated['duration_sec'];
        $krampusBanishes = (int) $validated['krampus_banishes'];
        $mode = (string) $validated['mode'];

        if ($deliveries === 0 && $krampusBanishes === 0 && $score > 600) {
            return 'Score exceeds maximum allowed with zero deliveries.';
        }

        // Max realistic delivery cadence: ~1 chimney every 1.4 seconds
        $maxPossibleDeliveries = (int) ceil($durationSec / 1.4) + 2;
        if ($deliveries > $maxPossibleDeliveries) {
            return 'Delivery count exceeds physical sleigh speed bounds.';
        }

        $ceiling = $this->maxPlausibleScore($deliveries, $krampusBanishes, $durationSec, $mode);
        if ($score > $ceiling) {
            return 'Run score failed server plausibility check.';
        }

        return null;
    }
}
