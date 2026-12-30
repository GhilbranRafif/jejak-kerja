<?php

namespace Tests\Unit\Labor;

use App\Domain\Labor\HolidayAllowance;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class HolidayAllowanceTest extends TestCase
{
    /** @return array<string, array{string, bool, int, int}> */
    public static function cases(): array
    {
        return [
            'belum sebulan' => ['2026-11-26', false, 0, 0],
            'tepat sebulan' => ['2026-11-25', true, 1, 416_667],
            'tujuh bulan' => ['2026-05-25', true, 7, 2_916_667],
            'sebelas bulan lebih' => ['2025-12-26', true, 11, 4_583_333],
            'tepat setahun' => ['2025-12-25', true, 12, 5_000_000],
            'lima tahun tetap satu bulan upah' => ['2021-01-01', true, 71, 5_000_000],
            'mulai setelah hari raya' => ['2027-01-01', false, 0, 0],
        ];
    }

    #[DataProvider('cases')]
    public function test_menghitung_thr(string $start, bool $eligible, int $months, int $amount): void
    {
        $result = HolidayAllowance::calculate(5_000_000, CarbonImmutable::parse($start), CarbonImmutable::parse('2026-12-25'));

        $this->assertSame([$eligible, $months, $amount], [$result->eligible, $result->serviceMonths, $result->amount]);
        $this->assertSame('2026-12-18', $result->payBy->toDateString());
    }

    public function test_denda_lima_persen(): void
    {
        $result = HolidayAllowance::calculate(5_000_000, CarbonImmutable::parse('2020-01-01'), CarbonImmutable::parse('2026-12-25'));

        $this->assertSame(250_000, $result->lateFine);
    }
}
