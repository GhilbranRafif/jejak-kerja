<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

/**
 * Aturan yang berlaku ditentukan oleh tanggal kerja, bukan tanggal perhitungan.
 */
enum LaborLaw: string
{
    case Pp35Of2021 = 'PP 35/2021';
    case Uu27Of2026 = 'UU 27/2026';

    /** UU 27/2026 diundangkan dan berlaku pada 28 Oktober 2026 (Pasal 313). */
    public const string UU_27_EFFECTIVE_DATE = '2026-10-28';

    public static function for(CarbonImmutable $workDate): self
    {
        return $workDate->toDateString() >= self::UU_27_EFFECTIVE_DATE ? self::Uu27Of2026 : self::Pp35Of2021;
    }

    public function overtimeArticle(WorkPattern $pattern, DayType $dayType, bool $shortestDayHoliday): string
    {
        if ($this === self::Uu27Of2026) {
            return match (true) {
                $dayType === DayType::Workday => 'UU 27/2026 Pasal 116 ayat (2)',
                $pattern->daysPerWeek === 5 => 'UU 27/2026 Pasal 125 ayat (4)',
                $shortestDayHoliday => 'UU 27/2026 Pasal 125 ayat (3) huruf b',
                default => 'UU 27/2026 Pasal 125 ayat (3) huruf a',
            };
        }

        return match (true) {
            $dayType === DayType::Workday => 'PP 35/2021 Pasal 31 ayat (1)',
            $pattern->daysPerWeek === 5 => 'PP 35/2021 Pasal 31 ayat (3)',
            $shortestDayHoliday => 'PP 35/2021 Pasal 31 ayat (2) huruf b',
            default => 'PP 35/2021 Pasal 31 ayat (2) huruf a',
        };
    }

    public function limitArticle(): string
    {
        return $this === self::Uu27Of2026 ? 'UU 27/2026 Pasal 116 ayat (1) huruf c' : 'PP 35/2021 Pasal 26 ayat (1)';
    }

    public function orderArticle(): string
    {
        return $this === self::Uu27Of2026 ? 'UU 27/2026 Pasal 116 ayat (1)' : 'PP 35/2021 Pasal 28 ayat (1)';
    }
}
