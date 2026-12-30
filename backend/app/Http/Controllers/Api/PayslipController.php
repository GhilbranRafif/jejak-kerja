<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employment;
use App\Models\Payslip;
use App\Services\OvertimeSummary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PayslipController extends Controller
{
    public function __construct(private readonly OvertimeSummary $summary) {}

    public function index(Employment $employment): JsonResponse
    {
        return response()->json(
            $employment->payslips()->orderByDesc('period_start')->limit(24)->get()
                ->map(fn (Payslip $payslip) => $this->compared($employment, $payslip)),
        );
    }

    public function store(Request $request, Employment $employment): JsonResponse
    {
        $data = $request->validate([
            'period_start' => ['required', 'date_format:Y-m-d'],
            'period_end' => ['required', 'date_format:Y-m-d', 'after_or_equal:period_start'],
            'overtime_paid' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'net_paid' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $payslip = $employment->payslips()->updateOrCreate(
            ['period_start' => $data['period_start'], 'period_end' => $data['period_end']],
            $data,
        );

        return response()->json($this->compared($employment, $payslip), 201);
    }

    public function destroy(Employment $employment, int $payslipId): Response
    {
        $employment->payslips()->findOrFail($payslipId)->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function compared(Employment $employment, Payslip $payslip): array
    {
        $totals = $this->summary->between($employment, $payslip->period_start, $payslip->period_end)['totals'];

        return $payslip->toArray() + [
            'expected_overtime' => $totals['amount'],
            'overtime_minutes' => $totals['overtime_minutes'],
            'difference' => $totals['amount'] - $payslip->overtime_paid,
        ];
    }
}
