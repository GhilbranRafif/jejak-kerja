<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExportController extends Controller
{
    /** Seluruh data milik pengguna dalam satu berkas JSON. */
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $employments = $user->employments()
            ->with(['wagePeriods', 'shifts', 'events', 'attachments', 'payslips', 'reports'])
            ->get()
            ->map(fn (Employment $employment) => $employment->toArray());

        return response()->json([
            'exported_at' => now(),
            'account' => $user->only('name', 'email', 'created_at'),
            'employments' => $employments,
        ], headers: ['Content-Disposition' => 'attachment; filename="jejakkerja-data.json"']);
    }
}
