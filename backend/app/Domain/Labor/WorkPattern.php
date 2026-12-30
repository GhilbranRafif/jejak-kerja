<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

/**
 * Pola kerja 5 hari (8 jam) atau 6 hari (7 jam, dengan satu hari terpendek 5 jam), total 40 jam seminggu.
 */
final readonly class WorkPattern
{
    /**
     * @param  int  $shortestDay  Hari ISO (1 = Senin, 7 = Minggu); hanya berlaku untuk pola 6 hari.
     * @param  int  $overtimeThreshold  Kelebihan menit di hari kerja yang lebih pendek dari ini tidak dianggap lembur,
     *                                  supaya absen beberapa menit lebih awal tidak menjadi tagihan.
     */
    public function __construct(
        public int $daysPerWeek,
        public int $restDay = 7,
        public int $shortestDay = 6,
        public int $overtimeThreshold = 0,
    ) {
        if (! in_array($daysPerWeek, [5, 6], true)) {
            throw new \InvalidArgumentException('Pola kerja harus 5 atau 6 hari.');
        }
    }

    public function isRestDay(CarbonImmutable $date): bool
    {
        if ($date->dayOfWeekIso === $this->restDay) {
            return true;
        }

        // Pola 5 hari punya dua hari istirahat berurutan: hari istirahat dan sehari sebelumnya.
        $secondRestDay = $this->restDay === 1 ? 7 : $this->restDay - 1;

        return $this->daysPerWeek === 5 && $date->dayOfWeekIso === $secondRestDay;
    }

    public function isShortestDay(CarbonImmutable $date): bool
    {
        return $this->daysPerWeek === 6 && $date->dayOfWeekIso === $this->shortestDay;
    }

    public function workdayOvertime(CarbonImmutable $date, int $workedMinutes): int
    {
        $excess = max(0, $workedMinutes - $this->normalMinutes($date));

        return $excess < $this->overtimeThreshold ? 0 : $excess;
    }

    public function normalMinutes(CarbonImmutable $date): int
    {
        if ($this->daysPerWeek === 5) {
            return 8 * 60;
        }

        return ($this->isShortestDay($date) ? 5 : 7) * 60;
    }
}
