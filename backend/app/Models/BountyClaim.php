<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BountyClaim extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'period_key',
        'bounty_id',
        'coins_awarded',
        'xp_awarded',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'coins_awarded' => 'integer',
            'xp_awarded' => 'integer',
            'created_at' => 'datetime',
        ];
    }
}
