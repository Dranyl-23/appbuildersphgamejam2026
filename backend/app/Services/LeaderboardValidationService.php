<?php

namespace App\Services;

class LeaderboardValidationService
{
    /**
     * Computes the server-authoritative maximum plausible score for a run,
     * mirroring the v2 action scoring curve (perfects, up to 5x combo, Parol 2.5x,
     * Low-Pass 1.5x, Fever Overdrive 2x, Polar Express, Aurora Rings, Bat kills,
     * Grazes, Parries, and Multi-Phase Krampus Banish Finishers).
     */
    public function maxPlausibleScore(
        int $deliveries,
        int $krampusBanishes,
        int $durationSec,
        string $mode
    ): int {
        $deliveryCap = max(1, $deliveries) * 14000 + 8000;
        $banishCap = max(0, $krampusBanishes) * 4500;
        $campaignTimeBonusCap = $mode === 'endless' ? 0 : 4500;
        $timeCap = max(25, $durationSec) * 1100 + $campaignTimeBonusCap;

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

        if ($deliveries === 0 && $krampusBanishes === 0 && $score > max(4500, $durationSec * 320)) {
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
