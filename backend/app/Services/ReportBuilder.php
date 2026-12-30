<?php

namespace App\Services;

use App\Domain\Ledger\EventType;
use App\Models\Employment;
use App\Models\Report;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

final readonly class ReportBuilder
{
    /** Tanpa 0/O dan 1/I/L supaya mudah diketik ulang dari kertas. */
    private const string CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public function __construct(private OvertimeSummary $summary, private Ledger $ledger) {}

    public function build(Employment $employment, CarbonImmutable $from, CarbonImmutable $to): Report
    {
        $integrity = $this->ledger->verify($employment);
        if (! $integrity['valid']) {
            throw ValidationException::withMessages(['from' => 'Riwayat tidak utuh, jadi laporan tidak dibuat. '.$integrity['problem']]);
        }

        $summary = $this->summary->between($employment, $from, $to);
        if ($summary['days'] === []) {
            throw ValidationException::withMessages(['from' => 'Belum ada catatan jam kerja di rentang ini.']);
        }

        $code = $this->newCode();
        $verifyUrl = rtrim(config('app.frontend_url'), '/').'/verifikasi/'.$code;
        $issuedAt = CarbonImmutable::now()->startOfSecond();
        $shiftIds = array_column(array_map(fn ($shift) => $shift->only('id'), $summary['shifts']), 'id');

        $pdf = Pdf::loadView('reports.overtime', [
            'employment' => $employment,
            'summary' => $summary,
            'changes' => $employment->events()
                ->whereIn('shift_id', $shiftIds)
                ->whereIn('type', [EventType::ShiftAdded, EventType::ShiftCorrected, EventType::ShiftVoided])
                ->get(),
            'integrity' => $integrity,
            'code' => $code,
            'verifyUrl' => $verifyUrl,
            'issuedAt' => $issuedAt->setTimezone($employment->timezone),
            'qr' => 'data:image/svg+xml;base64,'.base64_encode($this->qr($verifyUrl)),
        ])->setPaper('a4')->output();

        $path = "laporan/{$employment->id}/{$code}.pdf";
        Storage::put($path, $pdf);

        return $employment->reports()->create([
            'public_code' => $code,
            'period_start' => $from,
            'period_end' => $to,
            'total_overtime_amount' => $summary['totals']['amount'],
            'last_sequence' => $integrity['events'],
            'chain_head' => $integrity['head'],
            'file_sha256' => hash('sha256', $pdf),
            'path' => $path,
            'issued_at' => $issuedAt,
        ]);
    }

    private function newCode(): string
    {
        $code = '';
        for ($i = 0; $i < 12; $i++) {
            $code .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
        }

        return $code;
    }

    private function qr(string $text): string
    {
        return (new Writer(new ImageRenderer(new RendererStyle(220, 0), new SvgImageBackEnd)))->writeString($text);
    }
}
