<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('player_profiles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('callsign', 20);
            $table->unsignedInteger('xp_total')->default(0);
            $table->unsignedSmallInteger('santa_level')->default(1);
            $table->unsignedInteger('coin_balance')->default(90);
            $table->string('equipped_sleigh_id', 32)->default('classic');
            $table->json('unlocked_sleighs');
            $table->json('unlocked_skills');
            $table->json('level_records');
            $table->timestamp('migrated_guest_at')->nullable();
            $table->timestamps();
        });

        Schema::create('coin_ledger', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->integer('amount_delta');
            $table->string('reason', 40);
            $table->string('reference_id', 64)->nullable();
            $table->string('idempotency_key', 80)->nullable()->unique();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['user_id', 'created_at']);
        });

        Schema::create('bounty_claims', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('period_key', 16); // YYYY-MM-DD (UTC)
            $table->string('bounty_id', 40);
            $table->unsignedInteger('coins_awarded');
            $table->unsignedInteger('xp_awarded');
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['user_id', 'period_key', 'bounty_id'], 'uniq_user_period_bounty');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bounty_claims');
        Schema::dropIfExists('coin_ledger');
        Schema::dropIfExists('player_profiles');
    }
};
