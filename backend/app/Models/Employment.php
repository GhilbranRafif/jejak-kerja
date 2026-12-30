<?php

namespace App\Models;

use App\Domain\Labor\WorkPattern;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['company_name', 'position', 'start_date', 'end_date', 'timezone', 'days_per_week', 'rest_day', 'shortest_day', 'default_break_minutes', 'overtime_threshold_minutes'])]
class Employment extends Model
{
    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<WagePeriod, $this> */
    public function wagePeriods(): HasMany
    {
        return $this->hasMany(WagePeriod::class)->orderBy('effective_from');
    }

    /** @return HasMany<Shift, $this> */
    public function shifts(): HasMany
    {
        return $this->hasMany(Shift::class);
    }

    /** @return HasOne<Shift, $this> */
    public function openShift(): HasOne
    {
        return $this->hasOne(Shift::class)->whereNull('end_at')->where('is_voided', false);
    }

    /** @return HasMany<LedgerEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(LedgerEvent::class)->orderBy('sequence');
    }

    /** @return HasMany<Attachment, $this> */
    public function attachments(): HasMany
    {
        return $this->hasMany(Attachment::class);
    }

    /** @return HasMany<Payslip, $this> */
    public function payslips(): HasMany
    {
        return $this->hasMany(Payslip::class);
    }

    /** @return HasMany<Report, $this> */
    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    public function workPattern(): WorkPattern
    {
        return new WorkPattern($this->days_per_week, $this->rest_day, $this->shortest_day ?? 6, $this->overtime_threshold_minutes);
    }

    /** Upah yang berlaku pada suatu tanggal; sebelum catatan upah pertama, dipakai upah pertama. */
    public function wageOn(CarbonImmutable $date): WagePeriod
    {
        return $this->wagePeriods->last(fn (WagePeriod $wage) => $wage->effective_from->lessThanOrEqualTo($date))
            ?? $this->wagePeriods->firstOrFail();
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['start_date' => 'immutable_date:Y-m-d', 'end_date' => 'immutable_date:Y-m-d'];
    }
}
