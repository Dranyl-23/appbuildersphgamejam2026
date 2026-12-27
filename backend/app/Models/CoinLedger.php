<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CoinLedger extends Model
{
    public $timestamps = false;

    protected $table = 'coin_ledger';

    protected $fillable = [
        'user_id',
        'amount_delta',
        'reason',
        'reference_id',
        'idempotency_key',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_delta' => 'integer',
            'created_at' => 'datetime',
        ];
    }
}
