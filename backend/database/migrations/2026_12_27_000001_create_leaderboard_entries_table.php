<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('leaderboard_entries', function (Blueprint $table): void {
            $table->id();
            $table->string('callsign', 20);
            $table->string('mode', 24)->default('endless')->index();
            $table->unsignedInteger('score');
            $table->unsignedSmallInteger('duration_sec');
            $table->unsignedSmallInteger('deliveries')->default(0);
            $table->unsignedSmallInteger('perfects')->default(0);
            $table->unsignedSmallInteger('max_combo')->default(0);
            $table->unsignedSmallInteger('krampus_banishes')->default(0);
            $table->string('sleigh_id', 32)->default('classic');
            $table->string('client_version', 32)->nullable();
            $table->string('ip_hash', 64)->nullable();
            $table->timestamps();

            $table->index(['mode', 'score', 'perfects'], 'idx_lb_mode_score_perfects');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leaderboard_entries');
    }
};
