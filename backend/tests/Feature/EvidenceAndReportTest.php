<?php

namespace Tests\Feature;

use App\Models\Employment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EvidenceAndReportTest extends TestCase
{
    use RefreshDatabase;

    private Employment $employment;

    private string $base;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->travelTo('2026-12-30 12:00:00');
        $user = User::factory()->create();
        $this->employment = $this->employmentFor($user);
        $this->base = "/api/employments/{$this->employment->id}";
        $this->actingAs($user);
    }

    public function test_bukti_perintah_lembur_tercatat_di_riwayat(): void
    {
        $shift = $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');

        $id = $this->postJson("{$this->base}/shifts/{$shift}/attachments", ['kind' => 'order', 'file' => UploadedFile::fake()->image('wa.png')])
            ->assertCreated()->assertJsonMissingPath('path')->json('id');

        $this->getJson("{$this->base}/summary?from=2026-12-01&to=2026-12-31")
            ->assertJsonPath('days.0.has_order_evidence', true)
            ->assertJsonPath('totals.days_without_order', 0);
        $this->get("{$this->base}/attachments/{$id}")->assertOk()->assertDownload('wa.png');

        $this->deleteJson("{$this->base}/attachments/{$id}")->assertNoContent();
        $this->assertSame([], Storage::allFiles('bukti'));
        $this->assertSame(['shift_added', 'evidence_added', 'evidence_removed'], DB::table('ledger_events')->orderBy('sequence')->pluck('type')->all());
        $this->getJson("{$this->base}/integrity")->assertJsonPath('valid', true);
    }

    public function test_menolak_berkas_berbahaya_dan_orang_lain(): void
    {
        $shift = $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');
        // Berkas sungguhan: UploadedFile::fake() menebak jenis dari nama, bukan dari isinya.
        $disguised = tempnam(sys_get_temp_dir(), 'uji');
        file_put_contents($disguised, '<?php echo 1;');
        $this->postJson("{$this->base}/shifts/{$shift}/attachments", [
            'kind' => 'order', 'file' => new UploadedFile($disguised, 'surat.pdf', 'application/pdf', null, true),
        ])->assertUnprocessable();

        $id = $this->postJson("{$this->base}/shifts/{$shift}/attachments", ['kind' => 'order', 'file' => UploadedFile::fake()->image('wa.png')])->json('id');
        $other = $this->employmentFor(User::factory()->create());
        $this->actingAs($other->user);
        $this->get("/api/employments/{$other->id}/attachments/{$id}")->assertNotFound();
        $this->get("{$this->base}/attachments/{$id}")->assertNotFound();
    }

    public function test_laporan_bisa_diperiksa_publik_tanpa_membocorkan_data(): void
    {
        $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');
        $report = $this->postJson("{$this->base}/reports", ['from' => '2026-12-01', 'to' => '2026-12-31'])->assertCreated()->json();

        $pdf = $this->get("{$this->base}/reports/{$report['id']}/download")->assertOk()->streamedContent();
        $this->assertStringStartsWith('%PDF', $pdf);

        app('auth')->forgetGuards();
        $response = $this->getJson('/api/verify/'.strtolower($report['public_code']))->assertOk()->assertJsonPath('file_sha256', hash('sha256', $pdf));
        $this->assertSame(['code', 'issued_at', 'period_start', 'period_end', 'file_sha256', 'event_count'], array_keys($response->json()));
        $this->getJson('/api/verify/TIDAKADA')->assertNotFound();
    }

    public function test_laporan_ditolak_bila_riwayat_rusak_atau_kosong(): void
    {
        $body = ['from' => '2026-12-01', 'to' => '2026-12-31'];
        $this->postJson("{$this->base}/reports", $body)->assertUnprocessable();

        $this->addShift($this->employment, '2026-12-23T08:00:00', '2026-12-23T20:00:00');
        DB::table('ledger_events')->update(['reason' => 'diubah']);
        $this->postJson("{$this->base}/reports", $body)->assertUnprocessable();
        $this->assertDatabaseCount('reports', 0);
    }
}
