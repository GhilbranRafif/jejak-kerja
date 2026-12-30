<?php

namespace App\Models;

use App\Domain\Labor\WageBasis;
use App\Domain\Labor\WorkPattern;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['effective_from', 'type', 'base_wage', 'fixed_allowance', 'variable_allowance'])]
class WagePeriod extends Model
{
    public const string MONTHLY = 'monthly';

    public const string DAILY = 'daily';

    public function basisFor(CarbonImmutable $date, WorkPattern $pattern): WageBasis
    {
        return $this->type === self::DAILY
            ? WageBasis::daily($this->base_wage, $pattern)
            : WageBasis::monthly($this->base_wage, $this->fixed_allowance, $this->variable_allowance, $date);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'effective_from' => 'immutable_date:Y-m-d',
            'base_wage' => 'integer',
            'fixed_allowance' => 'integer',
            'variable_allowance' => 'integer',
        ];
    }
}
