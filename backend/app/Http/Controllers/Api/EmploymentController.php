<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employment;
use App\Models\WagePeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class EmploymentController extends Controller
{
    private const array TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

    private const int MAX_WAGE = 1_000_000_000;

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules() + [
            'timezone' => ['required', Rule::in(self::TIMEZONES)],
        ] + $this->wageRules());

        $employment = DB::transaction(function () use ($request, $data) {
            $employment = $request->user()->employments()->create(Arr::except($data, array_keys($this->wageRules())));
            $employment->wagePeriods()->create($this->wageFrom($data) + ['effective_from' => $data['start_date']]);

            return $employment;
        });

        return response()->json($employment->load(['wagePeriods', 'openShift']), 201);
    }

    public function update(Request $request, Employment $employment): JsonResponse
    {
        // Zona waktu sengaja tidak bisa diubah: tanggal kerja di riwayat bergantung padanya.
        $employment->update($request->validate($this->rules()));

        return response()->json($employment->load(['wagePeriods', 'openShift']));
    }

    public function storeWage(Request $request, Employment $employment): JsonResponse
    {
        $data = $request->validate(['effective_from' => ['required', 'date_format:Y-m-d']] + $this->wageRules());
        $employment->wagePeriods()->updateOrCreate(['effective_from' => $data['effective_from']], $this->wageFrom($data));

        return response()->json($employment->load(['wagePeriods', 'openShift']), 201);
    }

    /** @return array<string, list<mixed>> */
    private function rules(): array
    {
        return [
            'company_name' => ['required', 'string', 'max:150'],
            'position' => ['nullable', 'string', 'max:100'],
            'start_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:tomorrow'],
            'end_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'days_per_week' => ['required', 'integer', Rule::in([5, 6])],
            'rest_day' => ['required', 'integer', 'between:1,7'],
            'shortest_day' => ['nullable', 'required_if:days_per_week,6', 'integer', 'between:1,7', 'different:rest_day'],
            'default_break_minutes' => ['required', 'integer', 'between:0,240'],
            'overtime_threshold_minutes' => ['required', 'integer', 'between:0,60'],
        ];
    }

    /** @return array<string, list<mixed>> */
    private function wageRules(): array
    {
        return [
            'type' => ['required', Rule::in([WagePeriod::MONTHLY, WagePeriod::DAILY])],
            'base_wage' => ['required', 'integer', 'min:1', 'max:'.self::MAX_WAGE],
            'fixed_allowance' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_WAGE],
            'variable_allowance' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_WAGE],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function wageFrom(array $data): array
    {
        $isMonthly = $data['type'] === WagePeriod::MONTHLY;

        return [
            'type' => $data['type'],
            'base_wage' => $data['base_wage'],
            'fixed_allowance' => $isMonthly ? (int) ($data['fixed_allowance'] ?? 0) : 0,
            'variable_allowance' => $isMonthly ? (int) ($data['variable_allowance'] ?? 0) : 0,
        ];
    }
}
