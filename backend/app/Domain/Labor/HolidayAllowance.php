<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

/**
 * THR Keagamaan menurut Permenaker 6/2016.
 */
final readonly class HolidayAllowance
{
    private function __construct(
        public bool $eligible,
        public int $serviceMonths,
        public int $amount,
        public CarbonImmutable $payBy,
        public int $lateFine,
        public string $explanation,
    ) {}

    public static function calculate(int $monthlyWage, CarbonImmutable $startDate, CarbonImmutable $holiday): self
    {
        $months = $startDate->greaterThan($holiday) ? 0 : (int) $startDate->diffInMonths($holiday);
        $payBy = $holiday->subDays(7);

        if ($months < 1) {
            return new self(false, $months, 0, $payBy, 0, 'THR berlaku setelah bekerja minimal 1 bulan terus-menerus (Pasal 2 ayat 1).');
        }

        $amount = $months >= 12 ? $monthlyWage : Rupiah::divide($monthlyWage * $months, 12);

        return new self(
            true,
            $months,
            $amount,
            $payBy,
            Rupiah::divide($amount * 5, 100),
            $months >= 12
                ? 'Masa kerja 12 bulan atau lebih: satu bulan upah (Pasal 3 ayat 1 huruf a).'
                : "Masa kerja {$months} bulan: {$months}/12 dari satu bulan upah (Pasal 3 ayat 1 huruf b).",
        );
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'eligible' => $this->eligible,
            'service_months' => $this->serviceMonths,
            'amount' => $this->amount,
            'pay_by' => $this->payBy->toDateString(),
            'late_fine' => $this->lateFine,
            'explanation' => $this->explanation,
            'regulation' => 'Permenaker 6/2016',
        ];
    }
}
