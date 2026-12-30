<?php

namespace App\Domain\Labor;

final readonly class OvertimeLine
{
    /** @param int $halves Pengali dikali dua, supaya 1,5 tetap bilangan bulat (3). */
    public function __construct(
        public string $label,
        public int $minutes,
        public int $halves,
    ) {}

    /** @return array{label: string, minutes: int, multiplier: float} */
    public function toArray(): array
    {
        return ['label' => $this->label, 'minutes' => $this->minutes, 'multiplier' => $this->halves / 2];
    }
}
