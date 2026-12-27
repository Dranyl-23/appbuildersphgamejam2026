<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\LeaderboardController;
use App\Http\Controllers\Api\ProgressionController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Public health, leaderboard, stats, and UTC daily challenge manifest
    Route::get('/health', [LeaderboardController::class, 'health']);
    Route::get('/stats', [LeaderboardController::class, 'stats']);
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);
    Route::post('/leaderboard', [LeaderboardController::class, 'store'])
        ->middleware('throttle:leaderboard');
    Route::get('/live/daily', [ProgressionController::class, 'dailyManifest']);

    // Optional Sanctum Cloud Accounts (guests still play with zero login wall)
    Route::post('/auth/register', [AuthController::class, 'register'])
        ->middleware('throttle:auth');
    Route::post('/auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:auth');

    // Authenticated Server-Authoritative Cloud Progression & Bounties
    Route::middleware(['auth:sanctum', 'throttle:progression'])->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::post('/progression/sync-run', [ProgressionController::class, 'syncRun']);
        Route::post('/progression/unlock-skill', [ProgressionController::class, 'unlockSkill']);
        Route::post('/progression/sleigh', [ProgressionController::class, 'sleighAction']);
        Route::post('/live/bounties/claim', [ProgressionController::class, 'claimBounty']);
    });
});
