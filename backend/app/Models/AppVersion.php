<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppVersion extends Model
{
    protected $table = 'app_versions';

    protected $fillable = [
        'platform',
        'version',
        'build_number',
        'min_supported_version',
        'release_notes',
        'store_url',
        'is_active',
        'published_at',
    ];

    protected $casts = [
        'build_number' => 'integer',
        'is_active'    => 'boolean',
        'published_at' => 'datetime',
    ];

    public const PLATFORMS = ['android', 'ios'];

    /**
     * The currently published release for a platform (highest build number
     * among active rows).
     */
    public static function latestFor(string $platform): ?self
    {
        return static::query()
            ->where('platform', $platform)
            ->where('is_active', true)
            ->orderByDesc('build_number')
            ->first();
    }

    /**
     * Compares two dot-separated numeric version strings.
     * Returns -1 if $a < $b, 1 if $a > $b, 0 if equal. Missing components
     * count as 0; non-numeric components are treated as 0.
     */
    public static function compareVersions(string $a, string $b): int
    {
        $av = explode('.', trim($a));
        $bv = explode('.', trim($b));
        $len = max(count($av), count($bv));

        for ($i = 0; $i < $len; $i++) {
            $ai = (int) ($av[$i] ?? 0);
            $bi = (int) ($bv[$i] ?? 0);
            if ($ai < $bi) return -1;
            if ($ai > $bi) return 1;
        }

        return 0;
    }
}
