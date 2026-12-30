<?php

namespace Tests\Unit\Labor;

use App\Domain\Labor\DayResult;
use App\Domain\Labor\DayType;
use App\Domain\Labor\OvertimeCalculator;
use App\Domain\Labor\WageBasis;
use App\Domain\Labor\WorkPattern;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class OvertimeCalculatorTest extends TestCase
{
    private function day(string $date, DayType $type, int $minutes, int $days, int $wage = 5_000_000): DayResult
    {
        $at = CarbonImmutable::parse($date);

        return (new OvertimeCalculator)->calculate($at, $type, $minutes, new WorkPattern($days), WageBasis::monthly($wage, 0, 0, $at));
    }

    /** @return array<string, array{string, DayType, int, int, int, int}> */
    public static function cases(): array
    {
        // Angka harapan dihitung terpisah dengan pecahan eksak: 5.000.000 / 173 x bobot jam.
        return [
            'tepat 8 jam tidak ada lembur' => ['2026-11-04', DayType::Workday, 480, 5, 0, 0],
            'pulang cepat tidak negatif' => ['2026-11-04', DayType::Workday, 300, 5, 0, 0],
            'lembur 1 jam = 1,5' => ['2026-11-04', DayType::Workday, 540, 5, 60, 43_353],
            'lembur 2 jam 30 menit = 4,5' => ['2026-11-04', DayType::Workday, 630, 5, 150, 130_058],
            'lembur 3 jam = 5,5' => ['2026-11-04', DayType::Workday, 660, 5, 180, 158_960],
            'pola 6 hari mulai lembur setelah 7 jam' => ['2026-11-04', DayType::Workday, 600, 6, 180, 158_960],
            'Sabtu pola 6 hari mulai lembur setelah 5 jam' => ['2026-11-07', DayType::Workday, 480, 6, 180, 158_960],
            'libur pola 5 hari, 10 jam = 23' => ['2026-12-25', DayType::PublicHoliday, 600, 5, 600, 664_740],
            'istirahat pola 6 hari, 8 jam = 17' => ['2026-11-08', DayType::RestDay, 480, 6, 480, 491_329],
            'libur di hari terpendek, 7 jam = 17' => ['2026-08-15', DayType::PublicHoliday, 420, 6, 420, 491_329],
        ];
    }

    public function test_kelebihan_beberapa_menit_tidak_menjadi_lembur(): void
    {
        $pattern = new WorkPattern(5, overtimeThreshold: 15);
        $monday = CarbonImmutable::parse('2026-11-02');

        $this->assertSame(0, $pattern->workdayOvertime($monday, 480 + 14));
        $this->assertSame(15, $pattern->workdayOvertime($monday, 480 + 15));
        $this->assertSame(0, $pattern->workdayOvertime($monday, 300));
    }

    #[DataProvider('cases')]
    public function test_menghitung_upah_lembur(string $date, DayType $type, int $minutes, int $days, int $overtime, int $amount): void
    {
        $result = $this->day($date, $type, $minutes, $days);

        $this->assertSame($overtime, $result->overtimeMinutes);
        $this->assertSame($amount, $result->amount);
    }

    public function test_dasar_hukum_mengikuti_tanggal_kerja(): void
    {
        $this->assertSame('PP 35/2021 Pasal 31 ayat (1)', $this->day('2026-10-27', DayType::Workday, 540, 5)->legalBasis);
        $this->assertSame('UU 27/2026 Pasal 116 ayat (2)', $this->day('2026-10-28', DayType::Workday, 540, 5)->legalBasis);
    }

    public function test_lembur_di_atas_empat_jam_dihitung_dan_diberi_peringatan(): void
    {
        $result = $this->day('2026-11-04', DayType::Workday, 780, 5);

        $this->assertSame(300, $result->overtimeMinutes);
        $this->assertSame(274_566, $result->amount);
        $this->assertStringContainsString('4 jam sehari', $result->warnings[0]);
    }

    public function test_jam_libur_di_luar_tabel_tidak_dihitung(): void
    {
        $result = $this->day('2026-12-25', DayType::PublicHoliday, 780, 5);

        $this->assertSame(60, $result->uncoveredMinutes);
        $this->assertSame($this->day('2026-12-25', DayType::PublicHoliday, 720, 5)->amount, $result->amount);
        $this->assertNotEmpty($result->warnings);
    }

    public function test_dasar_75_persen_hanya_sebelum_uu_27(): void
    {
        $before = WageBasis::monthly(3_000_000, 500_000, 1_500_000, CarbonImmutable::parse('2026-10-27'));
        $after = WageBasis::monthly(3_000_000, 500_000, 1_500_000, CarbonImmutable::parse('2026-10-28'));

        $this->assertSame(3_750_000, $before->monthlyAmount);
        $this->assertNull($before->caution);
        $this->assertSame(3_500_000, $after->monthlyAmount);
        $this->assertNotNull($after->caution);
    }

    public function test_upah_harian_dikali_25_atau_21(): void
    {
        $this->assertSame(5_000_000, WageBasis::daily(200_000, new WorkPattern(6))->monthlyAmount);
        $this->assertSame(4_200_000, WageBasis::daily(200_000, new WorkPattern(5))->monthlyAmount);
    }

    public function test_hari_istirahat_mengikuti_pola(): void
    {
        $saturday = CarbonImmutable::parse('2026-11-07');

        $this->assertTrue((new WorkPattern(5))->isRestDay($saturday));
        $this->assertFalse((new WorkPattern(6))->isRestDay($saturday));
        $this->assertTrue((new WorkPattern(5, restDay: 1))->isRestDay(CarbonImmutable::parse('2026-11-08')));
    }
}
