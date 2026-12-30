<?php

namespace App\Http\Controllers\Api;

use App\Domain\Labor\HolidayAllowance;
use App\Http\Controllers\Controller;
use App\Http\Requests\PeriodRequest;
use App\Models\Employment;
use App\Models\WagePeriod;
use App\Services\OvertimeSummary;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SummaryController extends Controller
{
    public function overtime(PeriodRequest $request, Employment $employment, OvertimeSummary $summary): JsonResponse
    {
        return response()->json($summary->between($employment, $request->from(), $request->to()));
    }

    public function holidayAllowance(Request $request, Employment $employment): JsonResponse
    {
        $data = $request->validate(['holiday_date' => ['required', 'date_format:Y-m-d']]);
        $holiday = CarbonImmutable::parse($data['holiday_date']);
        $wage = $employment->wageOn($holiday);
        $isDaily = $wage->type === WagePeriod::DAILY;

        $monthlyWage = $isDaily
            ? $wage->basisFor($holiday, $employment->workPattern())->monthlyAmount
            : $wage->base_wage + $wage->fixed_allowance;

        return response()->json(HolidayAllowance::calculate($monthlyWage, $employment->start_date, $holiday)->toArray() + [
            'monthly_wage' => $monthlyWage,
            'is_estimate' => $isDaily,
        ]);
    }
}
