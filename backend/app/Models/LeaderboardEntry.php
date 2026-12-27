<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LeaderboardEntry extends Model
{
    protected $fillable = [
        'callsign',
        'mode',
        'score',
        'duration_sec',
        'deliveries',
        'perfects',
        'max_combo',
        'krampus_banishes',
        'sleigh_id',
        'client_version',
        'ip_hash',
    ];

    protected $hidden = [
        'ip_hash',
    ];

    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'duration_sec' => 'integer',
            'deliveries' => 'integer',
            'perfects' => 'integer',
            'max_combo' => 'integer',
            'krampus_banishes' => 'integer',
        ];
    }
}
