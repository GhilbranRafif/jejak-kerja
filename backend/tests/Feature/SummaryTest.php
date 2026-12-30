<?php

namespace Tests\Feature;

use App\Models\Employment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SummaryTest extends TestCase
{
    use RefreshDatabase;

    private Employment $employment;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-30 12:00:00');
        $user = User::factory()->create();
        $this->employment = $this->employmentFor($user);
        $this->actingAs($user);
    }

    private function summary(string $from, string $to)
    {
        return $this->getJson("/api/employments/{$this->employment->id}/summary?from={$from}&to={$to}")->assertOk();
    }

    public function test_menghitung_hari_kerja_dan_libur_nasional_otomatis(): void
    {
        $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');
        $this->addShift($this->employment, '2026-12-25T08:00:00', '2026-12-25T19:00:00');

        $this->summary('2026-12-01', '2026-12-31')
            ->assertJsonPath('days.0.amount', 158_960)
            ->assertJsonPath('days.0.day_type', 'workday')
            ->assertJsonPath('days.1.amount', 664_740)
            ->assertJsonPath('days.1.holiday_name', 'Kelahiran Yesus Kristus')
            ->assertJsonPath('totals.amount', 823_700)
            ->assertJsonPath('totals.days_without_order', 2);
    }

    public function test_beberapa_sif_sehari_digabung(): void
    {
        $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T17:00:00');
        $this->addShift($this->employment, '2026-12-23T18:00:00', '2026-12-23T21:00:00', 0);

        $this->summary('2026-12-23', '2026-12-23')->assertJsonCount(1, 'days')->assertJsonPath('days.0.overtime_minutes', 180);
    }

    public function test_sif_malam_masuk_tanggal_mulai_menurut_zona_waktu_kerja(): void
    {
        $this->addShift($this->employment, '2026-12-23T22:00:00', '2026-12-24T07:00:00');
        $this->addShift($this->employment, '2026-12-22T05:00:00', '2026-12-22T09:00:00', 0);

        $this->summary('2026-12-01', '2026-12-31')
            ->assertJsonPath('days.0.date', '2026-12-22')
            ->assertJsonPath('days.1.date', '2026-12-23');
    }

    public function test_upah_mengikuti_tanggal_berlaku(): void
    {
        $this->postJson("/api/employments/{$this->employment->id}/wages", [
            'effective_from' => '2026-12-16', 'type' => 'monthly', 'base_wage' => 6_000_000,
        ])->assertCreated();
        $this->addShift($this->employment, '2026-12-15T08:00:00', '2026-12-15T20:00:00');
        $this->addShift($this->employment, '2026-12-16T08:00:00', '2026-12-16T20:00:00');

        $this->summary('2026-12-01', '2026-12-31')
            ->assertJsonPath('days.0.monthly_basis', 5_000_000)
            ->assertJsonPath('days.1.monthly_basis', 6_000_000);
    }

    public function test_batas_mingguan_dihitung_walau_minggu_terpotong_rentang(): void
    {
        foreach (['07', '08', '09', '10', '11'] as $day) {
            $this->addShift($this->employment, "2026-12-{$day}T08:00:00", "2026-12-{$day}T21:00:00");
        }

        $this->summary('2026-12-10', '2026-12-31')
            ->assertJsonCount(2, 'days')
            ->assertJsonPath('week_warnings.0.week_start', '2026-12-07')
            ->assertJsonPath('week_warnings.0.overtime_minutes', 1200);
    }

    public function test_slip_gaji_dibandingkan_dengan_hitungan(): void
    {
        $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');
        $url = "/api/employments/{$this->employment->id}/payslips";
        $slip = ['period_start' => '2026-12-01', 'period_end' => '2026-12-31', 'overtime_paid' => 100_000];

        $this->postJson($url, $slip)->assertCreated()->assertJsonPath('expected_overtime', 158_960)->assertJsonPath('difference', 58_960);
        $this->postJson($url, ['overtime_paid' => 158_960] + $slip)->assertJsonPath('difference', 0);

        $this->getJson($url)->assertJsonCount(1);
    }

    public function test_thr(): void
    {
        $this->getJson("/api/employments/{$this->employment->id}/holiday-allowance?holiday_date=2027-03-10")
            ->assertJson(['eligible' => true, 'amount' => 5_000_000, 'pay_by' => '2027-03-03', 'is_estimate' => false]);
    }

    public function test_rentang_salah_ditolak(): void
    {
        $url = "/api/employments/{$this->employment->id}/summary";
        $this->getJson("{$url}?from=2026-12-31&to=2026-12-01")->assertUnprocessable();
        $this->getJson("{$url}?from=2024-01-01&to=2026-12-01")->assertUnprocessable();
    }
}
