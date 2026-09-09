<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_versions', function (Blueprint $table) {
            $table->id();

            // 'android' or 'ios'
            $table->string('platform', 16);

            // Marketing version string, e.g. "0.2.13"
            $table->string('version', 32);

            // Monotonic build number, e.g. 28 (pubspec "version: 0.2.13+28")
            $table->unsignedInteger('build_number');

            // Clients older than this are force-updated (blocking dialog).
            // Null = no forced floor, updates are optional only.
            $table->string('min_supported_version', 32)->nullable();

            $table->text('release_notes')->nullable();

            // Play Store / App Store listing URL. Null falls back to a
            // platform default computed by the controller.
            $table->string('store_url')->nullable();

            // Only active rows are considered "published".
            $table->boolean('is_active')->default(true);

            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['platform', 'is_active', 'build_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_versions');
    }
};
