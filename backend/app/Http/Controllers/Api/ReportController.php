<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PeriodRequest;
use App\Models\Employment;
use App\Models\Report;
use App\Services\ReportBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Employment $employment): JsonResponse
    {
        return response()->json($employment->reports()->latest('issued_at')->latest('id')->limit(50)->get());
    }

    public function store(PeriodRequest $request, Employment $employment, ReportBuilder $builder): JsonResponse
    {
        return response()->json($builder->build($employment, $request->from(), $request->to()), 201);
    }

    public function download(Employment $employment, int $reportId): StreamedResponse
    {
        $report = $employment->reports()->findOrFail($reportId);

        return Storage::download($report->path, "laporan-jam-kerja-{$report->period_start->toDateString()}-{$report->period_end->toDateString()}.pdf");
    }

    /** Publik: tidak menampilkan nama, perusahaan, atau upah. */
    public function verify(string $code): JsonResponse
    {
        $report = Report::query()->where('public_code', strtoupper($code))->first();
        if ($report === null) {
            return response()->json(['message' => 'Kode laporan tidak ditemukan.'], 404);
        }

        return response()->json([
            'code' => $report->public_code,
            'issued_at' => $report->issued_at,
            'period_start' => $report->period_start->toDateString(),
            'period_end' => $report->period_end->toDateString(),
            'file_sha256' => $report->file_sha256,
            'event_count' => $report->last_sequence,
        ]);
    }
}
