<?php

namespace App\Domain\Ledger;

/**
 * Sidik berantai: mengubah satu peristiwa merusak sidik semua peristiwa setelahnya.
 */
final class HashChain
{
    public const string GENESIS = '0000000000000000000000000000000000000000000000000000000000000000';

    /** @param array<string, mixed> $content */
    public static function hash(string $previousHash, array $content): string
    {
        $json = json_encode(self::sortKeys($content), JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        return hash('sha256', $previousHash."\n".$json);
    }

    /**
     * MySQL dapat mengubah urutan kunci JSON, jadi kunci selalu diurutkan sebelum disidik.
     */
    private static function sortKeys(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        if (! array_is_list($value)) {
            ksort($value, SORT_STRING);
        }

        return array_map(self::sortKeys(...), $value);
    }
}
