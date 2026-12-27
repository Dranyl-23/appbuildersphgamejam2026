# Laravel PHP Backend API Contract — Santa's Delivery Nightmare 3D

This document provides the exact **Laravel 11/12/13 PHP** backend specification matching `frontend/src/services/LaravelApiClient.ts`.

Once your Laravel API is deployed, simply set `VITE_API_BASE_URL=https://your-laravel-api.com` in Vercel (with Root Directory set to `frontend`) or `frontend/.env.local`, and the game automatically switches from Device Leaderboard mode to the **Live Laravel PHP Global Leaderboard**.

---

## 1. Jam MVP Endpoints (`/api/v1`)

### `GET /api/v1/health`
Response `200 OK`:
```json
{ "status": "ok", "service": "santas-delivery-nightmare-api" }
```

### `GET /api/v1/leaderboard?mode=endless&limit=20`
Response `200 OK`:
```json
{
  "data": [
    {
      "id": 42,
      "callsign": "SantaPH",
      "score": 14850,
      "deliveries": 22,
      "perfects": 14,
      "max_combo": 9,
      "krampus_banishes": 2,
      "sleigh_id": "parol_star",
      "created_at": "2026-12-28T14:22:00Z"
    }
  ]
}
```

### `POST /api/v1/leaderboard`
Request JSON:
```json
{
  "callsign": "SantaPH",
  "mode": "endless",
  "score": 14850,
  "duration_sec": 148,
  "deliveries": 22,
  "perfects": 14,
  "max_combo": 9,
  "krampus_banishes": 2,
  "sleigh_id": "parol_star",
  "client_version": "1.0.0-jam2026"
}
```
Response `201 Created`:
```json
{ "status": "accepted", "id": 42 }
```

---

## 2. Ready-to-Paste Laravel PHP Files

### Migration (`database/migrations/2026_12_27_000001_create_leaderboard_entries_table.php`)
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('leaderboard_entries', function (Blueprint $table) {
            $table->id();
            $table->string('callsign', 20);
            $table->string('mode', 24)->default('endless')->index();
            $table->unsignedInteger('score')->index();
            $table->unsignedSmallInteger('duration_sec');
            $table->unsignedSmallInteger('deliveries')->default(0);
            $table->unsignedSmallInteger('perfects')->default(0);
            $table->unsignedSmallInteger('max_combo')->default(0);
            $table->unsignedSmallInteger('krampus_banishes')->default(0);
            $table->string('sleigh_id', 32)->default('classic');
            $table->string('client_version', 32)->nullable();
            $table->string('ip_hash', 64)->nullable();
            $table->timestamps();

            $table->index(['mode', 'score']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leaderboard_entries');
    }
};
```

### Form Request (`app/Http/Requests/SubmitLeaderboardRequest.php`)
```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SubmitLeaderboardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'callsign' => ['required', 'string', 'min:2', 'max:20', 'regex:/^[A-Za-z0-9 _-]+$/'],
            'mode' => ['required', 'in:ch1_lv1,ch1_lv2,ch1_lv3,endless'],
            'score' => ['required', 'integer', 'min:0', 'max:250000'],
            'duration_sec' => ['required', 'integer', 'min:10', 'max:3600'],
            'deliveries' => ['required', 'integer', 'min:0', 'max:500'],
            'perfects' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'max_combo' => ['required', 'integer', 'min:0', 'lte:deliveries'],
            'krampus_banishes' => ['required', 'integer', 'min:0', 'max:50'],
            'sleigh_id' => ['required', 'in:classic,frostbite,aurora,shadow,parol_star'],
            'client_version' => ['nullable', 'string', 'max:32'],
        ];
    }
}
```

### Controller (`app/Http/Controllers/Api/LeaderboardController.php`)
```php
<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubmitLeaderboardRequest;
use App\Models\LeaderboardEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class LeaderboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $mode = $request->string('mode', 'endless')->toString();
        $limit = min(max((int) $request->integer('limit', 20), 1), 50);

        $rows = Cache::remember("lb:{$mode}:{$limit}", 10, function () use ($mode, $limit) {
            return LeaderboardEntry::query()
                ->where('mode', $mode)
                ->orderByDesc('score')
                ->orderByDesc('perfects')
                ->limit($limit)
                ->get([
                    'id', 'callsign', 'score', 'deliveries',
                    'perfects', 'max_combo', 'krampus_banishes',
                    'sleigh_id', 'created_at',
                ]);
        });

        return response()->json(['data' => $rows]);
    }

    public function store(SubmitLeaderboardRequest $request): JsonResponse
    {
        $v = $request->validated();

        // Server-side anti-cheat plausibility ceiling matching client Ballistics/Scoring
        $deliveryCap = max(1, $v['deliveries']) * 500 * 4 * 2.5 + 1500;
        $banishCap = $v['krampus_banishes'] * 2000;
        $timeCap = max(30, $v['duration_sec']) * 450;
        $maxPlausible = min($deliveryCap + $banishCap, $timeCap + $banishCap);

        if ($v['score'] > $maxPlausible) {
            return response()->json(['message' => 'Run score failed server plausibility check.'], 422);
        }

        $entry = LeaderboardEntry::create([
            ...$v,
            'callsign' => trim($v['callsign']),
            'ip_hash' => hash('sha256', (string) $request->ip() . config('app.key')),
        ]);

        Cache::forget("lb:{$v['mode']}:20");
        Cache::forget("lb:{$v['mode']}:50");

        return response()->json(['status' => 'accepted', 'id' => $entry->id], 201);
    }
}
```

### Routes (`routes/api.php`)
```php
use App\Http\Controllers\Api\LeaderboardController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => response()->json(['status' => 'ok']));
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);
    Route::post('/leaderboard', [LeaderboardController::class, 'store'])
        ->middleware('throttle:10,1');
});
```

### CORS (`config/cors.php`)
Allow your Vercel production domain + `http://localhost:5173` on `api/*`.

---

## 3. Post-Jam Live-Service Expansion (Laravel Sanctum + Filament)
- Add `laravel/sanctum` for optional player registration, cloud save, and `POST /api/v1/account/migrate-guest`.
- Add `coin_ledger` (append-only) + `DB::transaction()` with `lockForUpdate()` for server-authoritative skill/sleigh purchases.
- Add `routes/console.php` scheduled daily challenge seed generation & weekly quest rotations.
- Add `filament/filament` for a role-restricted Live-Ops & leaderboard moderation dashboard.
