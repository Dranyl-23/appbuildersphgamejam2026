<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        RateLimiter::for('leaderboard', function (Request $request): Limit {
            return Limit::perMinute(12)->by((string) $request->ip());
        });

        RateLimiter::for('auth', function (Request $request): Limit {
            return Limit::perMinute(15)->by((string) $request->ip());
        });

        RateLimiter::for('progression', function (Request $request): Limit {
            $key = $request->user()?->id ? 'u:'.$request->user()->id : (string) $request->ip();

            return Limit::perMinute(30)->by($key);
        });
    }
}
