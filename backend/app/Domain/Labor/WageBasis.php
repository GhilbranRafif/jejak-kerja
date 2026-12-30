<?php

namespace App\Domain\Labor;

use Carbon\CarbonImmutable;

/**
 * Upah sebulan yang menjadi dasar upah sejam, beserta alasannya.
 */
final readonly class WageBasis
{
    private function __construct(
        public int $monthlyAmount,
        public string $explanation,
        public string $legalBasis,
        public ?string $caution = null,
    ) {}

    public static function monthly(int $base, int $fixedAllowance, int $variableAllowance, CarbonImmutable $workDate): self
    {
        $fixed = $base + $fixedAllowance;
        $total = $fixed + $variableAllowance;
        $threeQuarters = Rupiah::divide($total * 3, 4);

        if (LaborLaw::for($workDate) === LaborLaw::Uu27Of2026) {
            return new self(
                $fixed,
                'Upah pokok ditambah tunjangan tetap.',
                'UU 27/2026 Pasal 116 ayat (3)',
                $fixed < $threeQuarters
                    ? 'PP 35/2021 mengenal dasar 75% dari seluruh upah, yang hasilnya lebih tinggi untukmu. UU 27/2026 tidak mengulang aturan itu, jadi tidak dipakai di sini. Tanyakan ke Disnaker.'
                    : null,
            );
        }

        if ($fixed < $threeQuarters) {
            return new self(
                $threeQuarters,
                'Upah pokok dan tunjangan tetap kurang dari 75% seluruh upah, jadi dasarnya 75% seluruh upah.',
                'PP 35/2021 Pasal 32 ayat (4)',
            );
        }

        return new self($fixed, 'Upah pokok ditambah tunjangan tetap.', 'PP 35/2021 Pasal 32 ayat (3)');
    }

    public static function daily(int $dailyWage, WorkPattern $pattern): self
    {
        $multiplier = $pattern->daysPerWeek === 6 ? 25 : 21;

        return new self(
            $dailyWage * $multiplier,
            "Upah sehari dikali {$multiplier} karena bekerja {$pattern->daysPerWeek} hari seminggu.",
            'PP 35/2021 Pasal 33 ayat (1)',
        );
    }
}
