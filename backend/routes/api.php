<?php

use App\Http\Controllers\Api\LeaderboardController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', [LeaderboardController::class, 'health']);
    Route::get('/stats', [LeaderboardController::class, 'stats']);
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);
    Route::post('/leaderboard', [LeaderboardController::class, 'store'])
        ->middleware('throttle:leaderboard');
});
