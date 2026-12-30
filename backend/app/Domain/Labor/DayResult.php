<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

final readonly class DayResult
{
    /**
     * @param  list<OvertimeLine>  $lines
     * @param  list<string>  $warnings
     */
    public function __construct(
        public CarbonImmutable $date,
        public DayType $dayType,
        public int $workedMinutes,
        public int $overtimeMinutes,
        public int $uncoveredMinutes,
        public array $lines,
        public int $amount,
        public WageBasis $basis,
        public string $legalBasis,
        public array $warnings,
    ) {}

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'date' => $this->date->toDateString(),
            'day_type' => $this->dayType->value,
            'day_type_label' => $this->dayType->label(),
            'worked_minutes' => $this->workedMinutes,
            'overtime_minutes' => $this->overtimeMinutes,
            'uncovered_minutes' => $this->uncoveredMinutes,
            'lines' => array_map(fn (OvertimeLine $line) => $line->toArray(), $this->lines),
            'amount' => $this->amount,
            'monthly_basis' => $this->basis->monthlyAmount,
            'hourly_wage' => Rupiah::divide($this->basis->monthlyAmount, OvertimeCalculator::HOURS_PER_MONTH),
            'basis_explanation' => $this->basis->explanation,
            'basis_article' => $this->basis->legalBasis,
            'basis_caution' => $this->basis->caution,
            'article' => $this->legalBasis,
            'warnings' => $this->warnings,
        ];
    }
}
