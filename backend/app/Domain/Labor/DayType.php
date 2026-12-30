<?php

namespace App\Domain\Labor;

enum DayType: string
{
    case Workday = 'workday';
    case RestDay = 'rest_day';
    case PublicHoliday = 'public_holiday';

    public function label(): string
    {
        return match ($this) {
            self::Workday => 'Hari kerja',
            self::RestDay => 'Istirahat mingguan',
            self::PublicHoliday => 'Hari libur resmi',
        };
    }
}
