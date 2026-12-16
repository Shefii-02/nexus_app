<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Models\OtpVerification;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Receives WhatsApp Cloud API delivery receipts (sent / delivered / read / failed)
 * and records them on the matching OTP row.
 *
 * Meta setup: callback URL  {APP_URL}/api/whatsapp/webhook
 *             verify token  = WHATSAPP_VERIFY_TOKEN, subscribe to "messages".
 */
class WhatsAppWebhookController extends Controller
{
    /** one-time handshake when the webhook is added in the Meta dashboard */
    public function verify(Request $request)
    {
        $token = config('whatsapp.verify_token');

        if ($token && $request->query('hub_mode') === 'subscribe' && hash_equals($token, (string) $request->query('hub_verify_token'))) {
            return response((string) $request->query('hub_challenge'), 200)->header('Content-Type', 'text/plain');
        }

        return response('Forbidden', 403);
    }

    public function receive(Request $request)
    {
        // when an app secret is configured, only accept payloads Meta signed
        $secret = config('whatsapp.app_secret');
        if ($secret) {
            $expected = 'sha256=' . hash_hmac('sha256', $request->getContent(), $secret);
            if (!hash_equals($expected, (string) $request->header('X-Hub-Signature-256'))) {
                return response('Invalid signature', 403);
            }
        }

        foreach ((array) $request->input('entry', []) as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                foreach ((array) ($change['value']['statuses'] ?? []) as $st) {
                    $this->applyStatus($st);
                }
            }
        }

        // always 200 so Meta doesn't keep retrying
        return response()->json(['ok' => true]);
    }

    private function applyStatus(array $st): void
    {
        $otp = OtpVerification::where('whatsapp_message_id', $st['id'] ?? null)->first();
        if (!$otp) {
            return;
        }

        $at = isset($st['timestamp']) ? Carbon::createFromTimestamp((int) $st['timestamp']) : now();

        switch ($st['status'] ?? '') {
            case 'sent':
                $otp->sent_at = $otp->sent_at ?? $at;
                $otp->delivery_status = $otp->delivery_status === 'pending' || !$otp->delivery_status ? 'sent' : $otp->delivery_status;
                break;
            case 'delivered':
                $otp->delivered_at = $at;
                if ($otp->delivery_status !== 'read') {
                    $otp->delivery_status = 'delivered';
                }
                break;
            case 'read':
                $otp->read_at = $at;
                $otp->delivered_at = $otp->delivered_at ?? $at;
                $otp->delivery_status = 'read';
                break;
            case 'failed':
                $otp->delivery_status = 'failed';
                $otp->delivery_error = $st['errors'][0]['title'] ?? $st['errors'][0]['message'] ?? 'Delivery failed';
                break;
            default:
                Log::info('WhatsApp webhook: unhandled status', $st);
                return;
        }

        $otp->save();
    }
}
