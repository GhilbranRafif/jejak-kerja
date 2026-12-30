<?php

namespace App\Http\Controllers\Api;

use App\Domain\Labor\DayType;
use App\Domain\Ledger\EventType;
use App\Domain\Ledger\LedgerException;
use App\Http\Controllers\Controller;
use App\Models\Employment;
use App\Models\LedgerEvent;
use App\Services\Ledger;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LedgerController extends Controller
{
    /** Bukti dicatat lewat AttachmentController, bukan dikirim langsung oleh perangkat. */
    private const array DEVICE_TYPES = [
        EventType::ClockedIn, EventType::ClockedOut, EventType::ShiftAdded, EventType::ShiftCorrected, EventType::ShiftVoided,
    ];

    public function __construct(private readonly Ledger $ledger) {}

    /**
     * Menerima antrean dari perangkat. Tiap peristiwa dinilai sendiri, jadi satu yang ditolak
     * tidak menahan yang lain.
     */
    public function store(Request $request, Employment $employment): JsonResponse
    {
        $data = $request->validate([
            'events' => ['required', 'array', 'min:1', 'max:100'],
            'events.*.client_id' => ['required', 'uuid', 'distinct'],
            'events.*.shift_id' => ['required', 'uuid'],
            'events.*.type' => ['required', Rule::enum(EventType::class)->only(self::DEVICE_TYPES)],
            'events.*.device_at' => ['required', 'date'],
            'events.*.reason' => ['nullable', 'string', 'max:500'],
            'events.*.payload' => ['present', 'array:start_at,end_at,break_minutes,day_type,note'],
            'events.*.payload.start_at' => ['required_if:events.*.type,clocked_in,shift_added', 'date'],
            'events.*.payload.end_at' => ['required_if:events.*.type,clocked_out,shift_added', 'date'],
            'events.*.payload.break_minutes' => ['integer', 'between:0,600'],
            'events.*.payload.day_type' => ['nullable', Rule::enum(DayType::class)],
            'events.*.payload.note' => ['nullable', 'string', 'max:500'],
        ]);

        $results = array_map(function (array $item) use ($employment) {
            if (isset($item['payload']['break_minutes'])) {
                $item['payload']['break_minutes'] = (int) $item['payload']['break_minutes'];
            }
            try {
                $event = $this->ledger->append(
                    $employment,
                    EventType::from($item['type']),
                    $item['client_id'],
                    $item['shift_id'],
                    $item['payload'],
                    CarbonImmutable::parse($item['device_at']),
                    $item['reason'] ?? null,
                );

                return ['client_id' => $item['client_id'], 'accepted' => true, 'sequence' => $event->sequence, 'error' => null];
            } catch (LedgerException $exception) {
                return ['client_id' => $item['client_id'], 'accepted' => false, 'sequence' => null, 'error' => $exception->getMessage()];
            }
        }, $data['events']);

        return response()->json(['results' => $results]);
    }

    public function index(Request $request, Employment $employment): JsonResponse
    {
        $data = $request->validate(['shift_id' => ['nullable', 'uuid']]);

        $events = $employment->events()->reorder()->latest('sequence')
            ->when($data['shift_id'] ?? null, fn ($query, string $id) => $query->where('shift_id', $id))
            ->paginate(50);

        return response()->json($events->through(fn (LedgerEvent $event) => [
            'sequence' => $event->sequence,
            'shift_id' => $event->shift_id,
            'type' => $event->type->value,
            'label' => $event->type->label(),
            'payload' => (object) $event->payload,
            'reason' => $event->reason,
            'device_at' => $event->device_at,
            'received_at' => $event->received_at,
            'late_minutes' => max(0, (int) $event->device_at->diffInMinutes($event->received_at)),
            'hash' => $event->hash,
        ]));
    }

    public function verify(Employment $employment): JsonResponse
    {
        return response()->json($this->ledger->verify($employment));
    }
}
