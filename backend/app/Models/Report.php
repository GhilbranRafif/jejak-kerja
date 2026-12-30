<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['public_code', 'period_start', 'period_end', 'total_overtime_amount', 'last_sequence', 'chain_head', 'file_sha256', 'path', 'issued_at'])]
#[Hidden(['path', 'employment_id'])]
class Report extends Model
{
    public $timestamps = false;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'period_start' => 'immutable_date:Y-m-d',
            'period_end' => 'immutable_date:Y-m-d',
            'issued_at' => 'immutable_datetime',
            'total_overtime_amount' => 'integer',
        ];
    }
}
