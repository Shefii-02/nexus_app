<?php

return [
    'token'    => env('WHATSAPP_TOKEN'),
    'phone_id' => env('WHATSAPP_PHONE_ID'),

    // delivery receipts (Meta webhook): token for the GET handshake, app secret for signature checks
    'verify_token' => env('WHATSAPP_VERIFY_TOKEN'),
    'app_secret'   => env('WHATSAPP_APP_SECRET'),
];
