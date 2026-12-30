<?php

namespace Tests\Feature;

use App\Models\Employment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use LogicException;
use Tests\TestCase;

class LedgerTest extends TestCase
{
    use RefreshDatabase;

    private Employment $employment;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-11-10 12:00:00');
        $user = User::factory()->create();
        $this->employment = $this->employmentFor($user);
        $this->actingAs($user);
    }

    private function send(array ...$events)
    {
        return $this->postJson("/api/employments/{$this->employment->id}/events", ['events' => $events])->assertOk();
    }

    private function url(string $path): string
    {
        return "/api/employments/{$this->employment->id}/{$path}";
    }

    public function test_masuk_dan_pulang_menjadi_satu_sif(): void
    {
        $id = (string) Str::uuid();

        $this->send(
            $this->event('clocked_in', $id, ['start_at' => '2026-11-09T01:00:00Z']),
            $this->event('clocked_out', $id, ['end_at' => '2026-11-09T12:00:00Z', 'break_minutes' => 60]),
        )->assertJsonPath('results.1.accepted', true);

        $this->assertDatabaseHas('shifts', ['id' => $id, 'break_minutes' => 60, 'source' => 'clock']);
        $this->getJson($this->url('integrity'))->assertJson(['valid' => true, 'events' => 2]);
    }

    public function test_kirim_ulang_tidak_membuat_catatan_ganda(): void
    {
        $event = $this->event('clocked_in', (string) Str::uuid(), ['start_at' => '2026-11-10T01:00:00Z']);

        $this->send($event)->assertJsonPath('results.0.sequence', 1);
        $this->send($event)->assertJsonPath('results.0.accepted', true)->assertJsonPath('results.0.sequence', 1);

        $this->assertDatabaseCount('ledger_events', 1);
    }

    public function test_satu_peristiwa_ditolak_tidak_menahan_yang_lain(): void
    {
        $this->send(
            $this->event('shift_added', (string) Str::uuid(), ['start_at' => '2026-11-09T10:00:00Z', 'end_at' => '2026-11-09T09:00:00Z']),
            $this->event('shift_added', (string) Str::uuid(), ['start_at' => '2026-11-08T01:00:00Z', 'end_at' => '2026-11-08T09:00:00Z']),
        )
            ->assertJsonPath('results.0.accepted', false)
            ->assertJsonPath('results.0.error', 'Jam pulang harus setelah jam masuk.')
            ->assertJsonPath('results.1.accepted', true);
    }

    public function test_menolak_jam_bertumpuk_masa_depan_dan_dua_sif_terbuka(): void
    {
        $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');

        $this->send(
            $this->event('shift_added', (string) Str::uuid(), ['start_at' => '2026-11-09T16:00:00+07:00', 'end_at' => '2026-11-09T18:00:00+07:00']),
            $this->event('clocked_in', (string) Str::uuid(), ['start_at' => '2026-11-10T13:00:00Z']),
            $this->event('clocked_in', (string) Str::uuid(), ['start_at' => '2026-11-10T01:00:00Z']),
            $this->event('clocked_in', (string) Str::uuid(), ['start_at' => '2026-11-10T02:00:00Z']),
        )
            ->assertJsonPath('results.0.error', 'Jam ini bertumpuk dengan catatan lain.')
            ->assertJsonPath('results.1.error', 'Jam yang dicatat ada di masa depan. Periksa jam perangkatmu.')
            ->assertJsonPath('results.2.accepted', true)
            ->assertJsonPath('results.3.error', 'Masih ada catatan yang belum diberi jam pulang.');
    }

    public function test_sif_berdampingan_diterima(): void
    {
        $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T12:00:00', 0);
        $this->addShift($this->employment, '2026-11-09T12:00:00', '2026-11-09T17:00:00', 0);

        $this->assertDatabaseCount('shifts', 2);
    }

    public function test_koreksi_butuh_alasan_dan_riwayat_lama_tetap_ada(): void
    {
        $id = $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');

        $this->send($this->event('shift_corrected', $id, ['break_minutes' => 30]))
            ->assertJsonPath('results.0.error', 'Tulis alasan perubahan supaya riwayatnya jelas.');
        $this->send($this->event('shift_corrected', $id, ['break_minutes' => 30], 'Istirahat dipotong'))
            ->assertJsonPath('results.0.accepted', true);

        $this->assertDatabaseHas('shifts', ['id' => $id, 'break_minutes' => 30, 'is_corrected' => true]);
        $this->getJson($this->url("events?shift_id={$id}"))
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.payload.break_minutes', 60);
    }

    public function test_sif_batal_tidak_ikut_dihitung_dan_tidak_bisa_diubah_lagi(): void
    {
        $id = $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T20:00:00');
        $this->send($this->event('shift_voided', $id, [], 'Salah tanggal'));

        $this->getJson($this->url('summary?from=2026-11-01&to=2026-11-30'))->assertJsonPath('totals.amount', 0);
        $this->send($this->event('shift_corrected', $id, ['break_minutes' => 0], 'coba lagi'))
            ->assertJsonPath('results.0.error', 'Catatan ini sudah dibatalkan.');
        $this->getJson($this->url('integrity'))->assertJsonPath('valid', true);
    }

    public function test_mengubah_riwayat_langsung_di_database_ketahuan(): void
    {
        $this->addShift($this->employment, '2026-11-08T08:00:00', '2026-11-08T17:00:00');
        $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');
        DB::table('ledger_events')->where('sequence', 1)->update(['device_at' => '2026-11-01 00:00:00']);

        $this->getJson($this->url('integrity'))
            ->assertJson(['valid' => false, 'problem' => 'Isi peristiwa nomor 1 tidak cocok dengan sidiknya.']);
    }

    public function test_mengubah_atau_menghapus_catatan_langsung_di_database_ketahuan(): void
    {
        $id = $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');
        DB::table('shifts')->where('id', $id)->update(['break_minutes' => 0]);
        $this->getJson($this->url('integrity'))->assertJsonPath('valid', false);

        DB::table('shifts')->where('id', $id)->delete();
        $this->getJson($this->url('integrity'))->assertJsonPath('valid', false);
    }

    public function test_peristiwa_tidak_bisa_diubah_lewat_model(): void
    {
        $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');

        $this->expectException(LogicException::class);
        $this->employment->events()->first()->update(['reason' => 'ubah diam-diam']);
    }

    public function test_tidak_bisa_menyentuh_pekerjaan_atau_sif_orang_lain(): void
    {
        $other = $this->employmentFor(User::factory()->create());
        $mine = $this->addShift($this->employment, '2026-11-09T08:00:00', '2026-11-09T17:00:00');

        $this->getJson("/api/employments/{$other->id}/summary?from=2026-11-01&to=2026-11-30")->assertNotFound();
        $this->postJson("/api/employments/{$other->id}/events", ['events' => [$this->event('shift_voided', $mine, [], 'x')]])->assertNotFound();

        $this->actingAs($other->user);
        $this->postJson("/api/employments/{$other->id}/events", ['events' => [$this->event('shift_voided', $mine, [], 'iseng')]])
            ->assertJsonPath('results.0.error', 'Catatan kerja tidak ditemukan.');
        $this->assertDatabaseHas('shifts', ['id' => $mine, 'is_voided' => false]);
    }
}
