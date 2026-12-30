<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['period_start', 'period_end', 'overtime_paid', 'net_paid', 'note'])]
class Payslip extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'period_start' => 'immutable_date:Y-m-d',
            'period_end' => 'immutable_date:Y-m-d',
            'overtime_paid' => 'integer',
            'net_paid' => 'integer',
        ];
    }
}
