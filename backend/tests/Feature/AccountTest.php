<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->withHeader('Origin', 'http://localhost:5173');
        config(['sanctum.stateful' => ['localhost:5173']]);
    }

    public function test_daftar_masuk_dan_keluar(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/register', ['name' => 'Rina', 'email' => 'rina@example.com', 'password' => 'rahasia-123'])
            ->assertCreated()->assertJsonPath('employments', []);
        $this->getJson('/api/me')->assertOk()->assertJsonPath('email', 'rina@example.com');

        $this->postJson('/api/logout')->assertNoContent();
        app('auth')->forgetGuards();
        $this->getJson('/api/me')->assertUnauthorized();

        $this->postJson('/api/login', ['email' => 'rina@example.com', 'password' => 'salah'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'rina@example.com', 'password' => 'rahasia-123'])->assertOk();
    }

    public function test_membuat_pekerjaan(): void
    {
        $this->actingAs(User::factory()->create());
        $body = [
            'company_name' => 'PT Maju', 'start_date' => '2026-01-05', 'timezone' => 'Asia/Makassar', 'days_per_week' => 6,
            'rest_day' => 7, 'shortest_day' => 6, 'default_break_minutes' => 60, 'overtime_threshold_minutes' => 0, 'type' => 'daily', 'base_wage' => 150_000, 'fixed_allowance' => 999,
        ];

        $this->postJson('/api/employments', $body)->assertCreated()
            ->assertJsonPath('wage_periods.0.fixed_allowance', 0)->assertJsonPath('start_date', '2026-01-05');
        $this->postJson('/api/employments', ['shortest_day' => 7] + $body)->assertJsonValidationErrors('shortest_day');
        $this->postJson('/api/employments', ['shortest_day' => null] + $body)->assertJsonValidationErrors('shortest_day');
        $this->postJson('/api/employments', ['timezone' => 'Europe/Paris'] + $body)->assertJsonValidationErrors('timezone');
    }

    public function test_demo_berisi_riwayat_utuh_dan_dihapus_setelah_sehari(): void
    {
        $this->travelTo('2026-12-30 05:00:00');
        $employment = $this->postJson('/api/demo')->assertCreated()->assertJsonPath('is_demo', true)->json('employments.0.id');

        $this->getJson("/api/employments/{$employment}/integrity")->assertJsonPath('valid', true);
        $this->assertGreaterThan(0, $this->getJson("/api/employments/{$employment}/payslips")->json('0.difference'));
        $this->postJson("/api/employments/{$employment}/reports", ['from' => '2026-11-01', 'to' => '2026-11-30'])->assertCreated();

        $this->artisan('demo:prune');
        $this->assertDatabaseCount('users', 1);
        $this->travel(25)->hours();
        $this->artisan('demo:prune');
        $this->assertDatabaseEmpty('users');
        $this->assertDatabaseEmpty('ledger_events');
        $this->assertSame([], Storage::allFiles());
    }

    public function test_hapus_akun_butuh_kata_sandi(): void
    {
        $user = User::factory()->create(['password' => 'rahasia-123']);
        $this->employmentFor($user);
        $this->actingAs($user, 'web');

        $this->getJson('/api/me/export')->assertOk()->assertJsonPath('employments.0.company_name', 'PT Uji');
        $this->deleteJson('/api/me', ['password' => 'salah'])->assertUnprocessable();
        $this->deleteJson('/api/me', ['password' => 'rahasia-123'])->assertNoContent();
        $this->assertDatabaseEmpty('employments');
    }

    public function test_ganti_kata_sandi(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $unknown = $this->postJson('/api/forgot-password', ['email' => 'tidakada@example.com'])->assertOk()->json();
        $this->assertSame($unknown, $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk()->json());

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $mail) use ($user) {
            $letter = $mail->toMail($user);
            $this->assertSame('Ganti kata sandi', $letter->subject);
            $this->assertStringNotContainsStringIgnoringCase('password', strip_tags((string) $letter->render()));

            $body = ['token' => $mail->token, 'email' => $user->email, 'password' => 'sandi-baru-1'];
            $this->postJson('/api/reset-password', $body)->assertOk();
            $this->postJson('/api/reset-password', $body)->assertUnprocessable();

            return true;
        });
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'sandi-baru-1'])->assertOk();
    }
}
