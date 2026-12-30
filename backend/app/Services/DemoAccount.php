<?php

namespace App\Services;

use App\Domain\Ledger\EventType;
use App\Models\Employment;
use App\Models\User;
use App\Models\WagePeriod;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Akun percobaan berisi data fiktif delapan minggu terakhir. Dihapus otomatis setelah 24 jam.
 */
final readonly class DemoAccount
{
    private const string TIMEZONE = 'Asia/Jakarta';

    /** Menit lembur per hari kerja, diulang tiap dua minggu. */
    private const array OVERTIME_PATTERN = [0, 60, 150, 0, 120, 0, 180, 0, 90, 240];

    public function __construct(private Ledger $ledger) {}

    public function create(): User
    {
        return DB::transaction(function () {
            $user = new User([
                'name' => 'Sari Contoh',
                'email' => 'demo-'.Str::lower(Str::random(16)).'@example.invalid',
                'password' => Str::random(40),
            ]);
            $user->demo_expires_at = now()->addDay();
            $user->save();

            $today = CarbonImmutable::now(self::TIMEZONE)->startOfDay();
            $employment = $user->employments()->create([
                'company_name' => 'PT Contoh Garmen Sejahtera',
                'position' => 'Operator jahit',
                'start_date' => $today->subMonths(20)->toDateString(),
                'timezone' => self::TIMEZONE,
                'days_per_week' => 5,
                'rest_day' => 7,
                'shortest_day' => null,
                'default_break_minutes' => 60,
                'overtime_threshold_minutes' => 15,
            ]);
            $employment->wagePeriods()->create([
                'effective_from' => $employment->start_date,
                'type' => WagePeriod::MONTHLY,
                'base_wage' => 4_500_000,
                'fixed_allowance' => 500_000,
                'variable_allowance' => 400_000,
            ]);

            $this->fillShifts($employment, $today);
            $this->fillPayslip($employment, $today);

            return $user;
        });
    }

    private function fillShifts(Employment $employment, CarbonImmutable $today): void
    {
        $workdays = 0;
        $holidays = DB::table('public_holidays')->pluck('name', 'date');
        for ($day = $today->subWeeks(8)->startOfWeek(); $day->lessThan($today); $day = $day->addDay()) {
            $isWorkday = $day->isWeekday();
            if (! $isWorkday && $day->weekOfYear % 3 !== 0) {
                continue;
            }
            if ($day->isSunday() || $holidays->has($day->toDateString())) {
                continue;
            }

            $overtime = $isWorkday ? self::OVERTIME_PATTERN[$workdays++ % count(self::OVERTIME_PATTERN)] : 0;
            $start = $day->setTime(7, 50 + $day->day % 10);
            $end = $isWorkday ? $start->addMinutes(9 * 60 + $overtime) : $start->addHours(6);

            // Satu hari dicatat susulan supaya pengunjung melihat bagaimana riwayat menandainya.
            if ($workdays === 23 && $isWorkday) {
                $this->append($employment, EventType::ShiftAdded, (string) Str::uuid(), [
                    'start_at' => $start->toIso8601String(), 'end_at' => $end->toIso8601String(), 'break_minutes' => 60, 'note' => 'HP tertinggal di rumah',
                ], $end->addDay());

                continue;
            }

            $shiftId = (string) Str::uuid();
            $this->append($employment, EventType::ClockedIn, $shiftId, ['start_at' => $start->toIso8601String()], $start);
            $this->append($employment, EventType::ClockedOut, $shiftId, ['end_at' => $end->toIso8601String(), 'break_minutes' => $isWorkday ? 60 : 30], $end);

            if ($workdays === 17 && $isWorkday) {
                $this->append($employment, EventType::ShiftCorrected, $shiftId, ['break_minutes' => 30], $end->addHours(2), 'Istirahat hanya 30 menit karena kejar target');
            }
        }
    }

    /** Slip bulan lalu sengaja dibayar kurang, supaya fitur pembandingnya terlihat. */
    private function fillPayslip(Employment $employment, CarbonImmutable $today): void
    {
        $month = $today->subMonthNoOverflow();
        $from = CarbonImmutable::parse($month->startOfMonth()->toDateString());
        $to = CarbonImmutable::parse($month->endOfMonth()->toDateString());
        $expected = app(OvertimeSummary::class)->between($employment, $from, $to)['totals']['amount'];

        $employment->payslips()->create([
            'period_start' => $from,
            'period_end' => $to,
            'overtime_paid' => intdiv(intdiv($expected * 6, 10), 1000) * 1000,
            'net_paid' => null,
            'note' => 'Contoh slip fiktif',
        ]);
    }

    /** @param array<string, mixed> $payload */
    private function append(Employment $employment, EventType $type, string $shiftId, array $payload, CarbonImmutable $at, ?string $reason = null): void
    {
        $this->ledger->append($employment, $type, (string) Str::uuid(), $shiftId, $payload, $at, $reason, $at);
    }
}
