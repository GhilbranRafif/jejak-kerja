<?php

namespace App\Models;

use App\Domain\Labor\DayType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Keadaan terakhir sebuah sif. Sumber kebenarannya adalah LedgerEvent; tabel ini hanya hasil bacaannya.
 */
#[Fillable(['id', 'work_date', 'start_at', 'end_at', 'break_minutes', 'day_type', 'note', 'source', 'is_corrected', 'is_voided'])]
class Shift extends Model
{
    use HasUuids;

    public $timestamps = false;

    /** @return HasMany<Attachment, $this> */
    public function attachments(): HasMany
    {
        return $this->hasMany(Attachment::class);
    }

    public function workedMinutes(): int
    {
        return $this->end_at === null
            ? 0
            : (int) $this->start_at->diffInMinutes($this->end_at) - $this->break_minutes;
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'work_date' => 'immutable_date:Y-m-d',
            'start_at' => 'immutable_datetime',
            'end_at' => 'immutable_datetime',
            'day_type' => DayType::class,
            'break_minutes' => 'integer',
            'is_corrected' => 'boolean',
            'is_voided' => 'boolean',
        ];
    }
}
