<?php
namespace App\Services\Notification;

use App\Models\UserPlatform;
use Google\Auth\Credentials\ServiceAccountCredentials;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\RequestException;
use Illuminate\Support\Facades\Log;

class CallNotificationService
{
    private string $projectId;
    private string $accessToken;
    private Client $client;

    public function __construct()
    {
        $this->client = new Client();
    }

    // ─────────────────────────────────────────────────────────────────────
    //  PUBLIC — send to a single user (auto-detects platform)
    // ─────────────────────────────────────────────────────────────────────

    /**
     * Push an incoming-call notification to every active device
     * belonging to $userId. Handles iOS (VoIP) and Android (FCM) automatically.
     *
     * @return int[] user ids that were successfully reached on at least one device
     */
    public function notifyUser(int $userId, array $callData): array
    {
        return $this->deliver([$userId], $callData);
    }

    /**
     * Push to multiple users — used by BroadcastCallController.
     *
     * @return int[] user ids that were successfully reached on at least one device
     */
    public function notifyUsers(array $userIds, array $callData): array
    {
        return $this->deliver($userIds, $callData);
    }

    /**
     * Shared delivery loop. Returns the distinct user ids that received the push
     * on at least one device. A device whose token is rejected by FCM as
     * invalid/unregistered gets its `fcm_token` cleared so future sends skip it.
     *
     * @return int[]
     */
    private function deliver(array $userIds, array $callData): array
    {
        $platforms = UserPlatform::whereIn('user_id', $userIds)
            ->whereNull('deleted_at')
            ->get();

        $reached = [];

        foreach ($platforms as $platform) {
            try {
                if ($platform->platform === 'ios') {
                    if ($platform->voip_token) {
                        $this->sendVoip($platform->voip_token, $callData);
                        $reached[$platform->user_id] = true;
                    }
                } else {
                    // android (or any other platform)
                    if ($platform->fcm_token) {
                        $this->sendFcm($platform->fcm_token, $callData);
                        $reached[$platform->user_id] = true;
                    }
                }
            } catch (RequestException $e) {
                if ($this->isInvalidTokenError($e)) {
                    $platform->fcm_token = null;
                    $platform->save();
                }
                Log::error('CallNotificationService: failed for user '
                    . $platform->user_id . ' platform ' . $platform->platform, [
                    'error' => $e->getMessage(),
                ]);
            } catch (\Throwable $e) {
                Log::error('CallNotificationService: failed for user '
                    . $platform->user_id . ' platform ' . $platform->platform, [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return array_keys($reached);
    }

    /**
     * True when FCM rejected the token as permanently unusable (matches the
     * checks in FcmNotificationService).
     */
    private function isInvalidTokenError(RequestException $e): bool
    {
        $response = $e->getResponse();
        if ($response === null) {
            return false;
        }

        if ($response->getStatusCode() === 404) {
            return true;
        }

        $body = json_decode((string) $response->getBody(), true);
        $status = $body['error']['status'] ?? null;

        return in_array($status, ['UNREGISTERED', 'NOT_FOUND', 'INVALID_ARGUMENT'], true);
    }

    // ─────────────────────────────────────────────────────────────────────
    //  ANDROID — FCM v1
    // ─────────────────────────────────────────────────────────────────────
    private function sendFcm(string $token, array $callData): void
    {
        $payload = [
            'message' => [
                'token' => $token,
                'data'  => array_map('strval', $callData), // FCM data must be strings
                'android' => [
                    'priority' => 'high',
                    'ttl'      => '30s',
                ],
                'apns' => [
                    'headers' => ['apns-priority' => '10'],
                    'payload' => [
                        'aps' => [
                            'content-available' => 1,
                            'sound'             => 'default',
                        ],
                    ],
                ],
            ],
        ];

        $this->client->post(
            'https://fcm.googleapis.com/v1/projects/'
                . $this->getProjectId() . '/messages:send',
            [
                'headers' => [
                    'Authorization' => 'Bearer ' . $this->getAccessToken(),
                    'Content-Type'  => 'application/json',
                ],
                'json' => $payload,
            ]
        );
    }

    // ─────────────────────────────────────────────────────────────────────
    //  iOS — VoIP push
    // ─────────────────────────────────────────────────────────────────────
    private function sendVoip(string $token, array $callData): void
    {
        $service = new VoipPushService();
        $service->sendVoipPush($token, $callData);
    }

    // ─────────────────────────────────────────────────────────────────────
    //  Google auth — lazy-loaded + cached per request
    // ─────────────────────────────────────────────────────────────────────
    private function getAccessToken(): string
    {
        if (!isset($this->accessToken)) {
            $jsonPath    = storage_path('app/json/fcm-file.json');
            $scopes      = ['https://www.googleapis.com/auth/firebase.messaging'];
            $credentials = new ServiceAccountCredentials($scopes, $jsonPath);
            $auth        = $credentials->fetchAuthToken();
            $this->accessToken = $auth['access_token'];
        }
        return $this->accessToken;
    }

    private function getProjectId(): string
    {
        if (!isset($this->projectId)) {
            $jsonPath        = storage_path('app/json/fcm-file.json');
            $config          = json_decode(file_get_contents($jsonPath), true);
            $this->projectId = $config['project_id'];
        }
        return $this->projectId;
    }
}
