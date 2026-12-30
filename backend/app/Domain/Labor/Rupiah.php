<?php

namespace App\Domain\Labor;

use InvalidArgumentException;

/**
 * Pembagian rupiah bulat dengan pembulatan ke terdekat, tanpa angka pecahan (float).
 */
final class Rupiah
{
    public static function divide(int $numerator, int $denominator): int
    {
        if ($denominator <= 0 || $numerator < 0) {
            throw new InvalidArgumentException('Pembagian rupiah butuh nilai positif.');
        }

        return intdiv(2 * $numerator + $denominator, 2 * $denominator);
    }
}
