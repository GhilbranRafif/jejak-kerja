<?php

namespace App\Services;

use App\Domain\Labor\DayResult;
use App\Domain\Labor\DayType;
use App\Domain\Labor\LaborLaw;
use App\Domain\Labor\OvertimeCalculator;
use App\Models\Attachment;
use App\Models\Employment;
use App\Models\Shift;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

final readonly class OvertimeSummary
{
    public function __construct(private OvertimeCalculator $calculator) {}

    /** @return array<string, mixed> */
    public function between(Employment $employment, CarbonImmutable $from, CarbonImmutable $to): array
    {
        // Batas 18 jam berlaku per minggu, jadi minggu yang terpotong rentang tetap dibaca penuh.
        $weekFrom = $from->startOfWeek(CarbonImmutable::MONDAY);
        $weekTo = $to->endOfWeek(CarbonImmutable::SUNDAY);

        $shifts = $employment->shifts()
            ->with('attachments')
            ->where('is_voided', false)
            ->whereDate('work_date', '>=', $weekFrom->toDateString())
            ->whereDate('work_date', '<=', $weekTo->toDateString())
            ->orderBy('start_at')
            ->get();
        $holidays = DB::table('public_holidays')
            ->whereBetween('date', [$weekFrom->toDateString(), $weekTo->toDateString()])
            ->pluck('name', 'date')
            ->mapWithKeys(fn (string $name, string $date) => [substr($date, 0, 10) => $name]);
        $employment->loadMissing('wagePeriods');

        $results = $shifts->whereNotNull('end_at')
            ->groupBy(fn (Shift $shift) => $shift->work_date->toDateString())
            ->map(fn (Collection $dayShifts, string $date) => $this->calculateDay($employment, $date, $dayShifts, $holidays));

        $inRange = fn (string $date) => $date >= $from->toDateString() && $date <= $to->toDateString();
        $days = $results->filter(fn (DayResult $day, string $date) => $inRange($date))
            ->map(fn (DayResult $day, string $date) => $day->toArray() + $this->evidenceFor($day, $shifts, $date) + [
                'holiday_name' => $holidays[$date] ?? null,
            ]);

        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'days' => $days->values()->all(),
            'shifts' => $shifts->filter(fn (Shift $shift) => $inRange($shift->work_date->toDateString()))->values()->all(),
            'holidays' => $holidays->filter(fn (string $name, string $date) => $inRange($date))->all(),
            'week_warnings' => $this->weekWarnings($results, $from, $to),
            'totals' => [
                'worked_minutes' => $days->sum('worked_minutes'),
                'overtime_minutes' => $days->sum('overtime_minutes'),
                'uncovered_minutes' => $days->sum('uncovered_minutes'),
                'amount' => $days->sum('amount'),
                'days_without_order' => $days->where('overtime_minutes', '>', 0)->where('has_order_evidence', false)->count(),
            ],
        ];
    }

    /**
     * @param  Collection<int, Shift>  $shifts
     * @param  Collection<string, string>  $holidays
     */
    private function calculateDay(Employment $employment, string $date, Collection $shifts, Collection $holidays): DayResult
    {
        $day = CarbonImmutable::parse($date);
        $pattern = $employment->workPattern();
        $type = $shifts->pluck('day_type')->filter()->last() ?? match (true) {
            $holidays->has($date) => DayType::PublicHoliday,
            $pattern->isRestDay($day) => DayType::RestDay,
            default => DayType::Workday,
        };

        return $this->calculator->calculate(
            $day,
            $type,
            $shifts->sum(fn (Shift $shift) => $shift->workedMinutes()),
            $pattern,
            $employment->wageOn($day)->basisFor($day, $pattern),
        );
    }

    /**
     * @param  Collection<int, Shift>  $shifts
     * @return array{has_order_evidence: bool, order_article: string}
     */
    private function evidenceFor(DayResult $day, Collection $shifts, string $date): array
    {
        return [
            'has_order_evidence' => $shifts
                ->filter(fn (Shift $shift) => $shift->work_date->toDateString() === $date)
                ->contains(fn (Shift $shift) => $shift->attachments->contains('kind', Attachment::ORDER)),
            'order_article' => LaborLaw::for($day->date)->orderArticle(),
        ];
    }

    /**
     * @param  Collection<string, DayResult>  $results
     * @return list<array{week_start: string, overtime_minutes: int, message: string}>
     */
    private function weekWarnings(Collection $results, CarbonImmutable $from, CarbonImmutable $to): array
    {
        return $results
            ->filter(fn (DayResult $day) => $day->dayType === DayType::Workday)
            ->groupBy(fn (DayResult $day) => $day->date->startOfWeek(CarbonImmutable::MONDAY)->toDateString())
            ->map(fn (Collection $days) => $days->sum(fn (DayResult $day) => $day->overtimeMinutes))
            ->filter(fn (int $minutes) => $minutes > OvertimeCalculator::WEEKLY_LIMIT_MINUTES)
            ->map(fn (int $minutes, string $week) => [
                'week_start' => $week,
                'overtime_minutes' => $minutes,
                'message' => 'Lembur minggu ini melebihi batas 18 jam ('.LaborLaw::for(CarbonImmutable::parse($week))->limitArticle().').',
            ])
            ->values()
            ->all();
    }
}
