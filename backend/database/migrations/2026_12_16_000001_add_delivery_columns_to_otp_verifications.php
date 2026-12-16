<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('otp_verifications', function (Blueprint $table) {
            // pending | sent | delivered | read | failed | skipped
            $table->string('delivery_status', 20)->nullable()->after('is_used');
            $table->string('whatsapp_message_id')->nullable()->index()->after('delivery_status');
            $table->timestamp('sent_at')->nullable()->after('whatsapp_message_id');
            $table->timestamp('delivered_at')->nullable()->after('sent_at');
            $table->timestamp('read_at')->nullable()->after('delivered_at');
            $table->text('delivery_error')->nullable()->after('read_at');
        });
    }

    public function down(): void
    {
        Schema::table('otp_verifications', function (Blueprint $table) {
            $table->dropColumn(['delivery_status', 'whatsapp_message_id', 'sent_at', 'delivered_at', 'read_at', 'delivery_error']);
        });
    }
};
