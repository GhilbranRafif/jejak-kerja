<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

/**
 * Menghitung upah lembur satu tanggal kerja. Murni: tanpa database, tanpa waktu sekarang.
 */
final class OvertimeCalculator
{
    public const int HOURS_PER_MONTH = 173;

    public const int DAILY_LIMIT_MINUTES = 4 * 60;

    public const int WEEKLY_LIMIT_MINUTES = 18 * 60;

    public function calculate(
        CarbonImmutable $date,
        DayType $dayType,
        int $workedMinutes,
        WorkPattern $pattern,
        WageBasis $basis,
    ): DayResult {
        $law = LaborLaw::for($date);
        $shortestDayHoliday = $dayType === DayType::PublicHoliday && $pattern->isShortestDay($date);

        $overtime = $dayType === DayType::Workday
            ? max(0, $workedMinutes - $pattern->normalMinutes($date))
            : $workedMinutes;

        [$lines, $uncovered] = $this->split($overtime, $this->tiers($dayType, $pattern, $shortestDayHoliday));

        $weightedHalfMinutes = array_sum(array_map(fn (OvertimeLine $line) => $line->minutes * $line->halves, $lines));
        $amount = Rupiah::divide($basis->monthlyAmount * $weightedHalfMinutes, self::HOURS_PER_MONTH * 60 * 2);

        $warnings = [];
        if ($dayType === DayType::Workday && $overtime > self::DAILY_LIMIT_MINUTES) {
            $warnings[] = "Lembur melebihi batas 4 jam sehari ({$law->limitArticle()}). Upahnya tetap dihitung.";
        }
        if ($uncovered > 0) {
            $warnings[] = 'Sebagian jam melewati tabel pengali hari libur, jadi belum dihitung. Tanyakan ke Disnaker.';
        }

        return new DayResult(
            date: $date,
            dayType: $dayType,
            workedMinutes: $workedMinutes,
            overtimeMinutes: $overtime,
            uncoveredMinutes: $uncovered,
            lines: $lines,
            amount: $amount,
            basis: $basis,
            legalBasis: $law->overtimeArticle($pattern, $dayType, $shortestDayHoliday),
            warnings: $warnings,
        );
    }

    /**
     * Tingkatan pengali: [jumlah menit atau null bila tak terbatas, pengali x 2, label].
     *
     * @return list<array{0: int|null, 1: int, 2: string}>
     */
    private function tiers(DayType $dayType, WorkPattern $pattern, bool $shortestDayHoliday): array
    {
        if ($dayType === DayType::Workday) {
            return [[60, 3, 'Jam lembur pertama'], [null, 4, 'Jam lembur berikutnya']];
        }

        $doubleHours = match (true) {
            $pattern->daysPerWeek === 5 => 8,
            $shortestDayHoliday => 5,
            default => 7,
        };
        $triple = $doubleHours + 1;

        return [
            [$doubleHours * 60, 4, "Jam ke-1 sampai ke-{$doubleHours}"],
            [60, 6, "Jam ke-{$triple}"],
            [180, 8, 'Jam ke-'.($triple + 1).' sampai ke-'.($triple + 3)],
        ];
    }

    /**
     * @param  list<array{0: int|null, 1: int, 2: string}>  $tiers
     * @return array{0: list<OvertimeLine>, 1: int}
     */
    private function split(int $minutes, array $tiers): array
    {
        $lines = [];
        foreach ($tiers as [$capacity, $halves, $label]) {
            if ($minutes === 0) {
                break;
            }
            $taken = $capacity === null ? $minutes : min($minutes, $capacity);
            $lines[] = new OvertimeLine($label, $taken, $halves);
            $minutes -= $taken;
        }

        return [$lines, $minutes];
    }
}
