<?php

namespace Tests;

use App\Models\Employment;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Str;

abstract class TestCase extends BaseTestCase
{
    /** @param array<string, mixed> $attributes */
    protected function employmentFor(User $user, array $attributes = [], int $wage = 5_000_000): Employment
    {
        $employment = $user->employments()->create($attributes + [
            'company_name' => 'PT Uji',
            'start_date' => '2025-01-01',
            'timezone' => 'Asia/Jakarta',
            'days_per_week' => 5,
            'rest_day' => 7,
            'default_break_minutes' => 60,
            'overtime_threshold_minutes' => 0,
        ]);
        $employment->wagePeriods()->create(['effective_from' => '2025-01-01', 'type' => 'monthly', 'base_wage' => $wage]);

        return $employment;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    protected function event(string $type, string $shiftId, array $payload = [], ?string $reason = null): array
    {
        return [
            'client_id' => (string) Str::uuid(),
            'shift_id' => $shiftId,
            'type' => $type,
            'device_at' => now()->toIso8601String(),
            'payload' => $payload,
            'reason' => $reason,
        ];
    }

    /** Sif manual dengan jam WIB. */
    protected function addShift(Employment $employment, string $start, string $end, int $break = 60): string
    {
        $id = (string) Str::uuid();
        $this->postJson("/api/employments/{$employment->id}/events", ['events' => [
            $this->event('shift_added', $id, ['start_at' => "{$start}+07:00", 'end_at' => "{$end}+07:00", 'break_minutes' => $break]),
        ]])->assertOk()->assertJsonPath('results.0.error', null);

        return $id;
    }
}
