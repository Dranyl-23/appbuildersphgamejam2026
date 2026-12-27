<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerProfile extends Model
{
    protected $fillable = [
        'user_id',
        'callsign',
        'xp_total',
        'santa_level',
        'coin_balance',
        'equipped_sleigh_id',
        'unlocked_sleighs',
        'unlocked_skills',
        'level_records',
        'migrated_guest_at',
    ];

    protected function casts(): array
    {
        return [
            'xp_total' => 'integer',
            'santa_level' => 'integer',
            'coin_balance' => 'integer',
            'unlocked_sleighs' => 'array',
            'unlocked_skills' => 'array',
            'level_records' => 'array',
            'migrated_guest_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function totalCampaignStars(): int
    {
        $stars = 0;
        foreach (($this->level_records ?? []) as $missionId => $rec) {
            if ($missionId !== 'endless' && $missionId !== 'daily' && is_array($rec)) {
                $stars += (int) ($rec['bestStars'] ?? 0);
            }
        }

        return $stars;
    }
}
