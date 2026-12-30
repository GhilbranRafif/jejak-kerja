<?php

namespace App\Services;

use App\Domain\Ledger\EventType;
use App\Domain\Ledger\HashChain;
use App\Domain\Ledger\LedgerException;
use App\Domain\Ledger\ShiftProjector;
use App\Models\Employment;
use App\Models\LedgerEvent;
use App\Models\Shift;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Satu-satunya pintu untuk menulis jam kerja.
 */
final class Ledger
{
    private const int CLOCK_TOLERANCE_MINUTES = 5;

    /**
     * Mencatat peristiwa. Aman diulang: client_id yang sama mengembalikan peristiwa yang sudah ada.
     *
     * @param  array<string, mixed>  $payload
     */
    public function append(
        Employment $employment,
        EventType $type,
        string $clientId,
        string $shiftId,
        array $payload,
        CarbonImmutable $deviceAt,
        ?string $reason = null,
        ?CarbonImmutable $receivedAt = null,
    ): LedgerEvent {
        $receivedAt = ($receivedAt ?? CarbonImmutable::now())->utc()->startOfSecond();
        $deviceAt = $deviceAt->utc()->startOfSecond();
        $payload = $this->normalizeTimes($payload);

        if ($type->needsReason() && blank($reason)) {
            throw new LedgerException('Tulis alasan perubahan supaya riwayatnya jelas.');
        }

        return DB::transaction(function () use ($employment, $type, $clientId, $shiftId, $payload, $deviceAt, $reason, $receivedAt) {
            // Kunci pekerjaan supaya dua permintaan bersamaan tidak memakai nomor urut yang sama.
            Employment::query()->whereKey($employment->id)->lockForUpdate()->firstOrFail();

            if ($existing = $employment->events()->where('client_id', $clientId)->first()) {
                return $existing;
            }

            $shift = Shift::query()->find($shiftId);
            if ($shift !== null && $shift->employment_id !== $employment->id) {
                throw new LedgerException('Catatan kerja tidak ditemukan.');
            }

            $state = (new ShiftProjector($employment->timezone))->apply($shift ? $this->stateOf($shift) : null, $type, $payload);
            $this->assertFits($employment, $shiftId, $state, $receivedAt);

            $previous = $employment->events()->reorder()->latest('sequence')->first();
            $attributes = [
                'sequence' => ($previous->sequence ?? 0) + 1,
                'client_id' => $clientId,
                'shift_id' => $shiftId,
                'type' => $type,
                'payload' => $payload,
                'reason' => $reason,
                'device_at' => $deviceAt,
                'received_at' => $receivedAt,
                'previous_hash' => $previous->hash ?? HashChain::GENESIS,
            ];
            $event = new LedgerEvent($attributes);
            $event->hash = HashChain::hash($event->previous_hash, $this->contentOf($event));

            $shift ? $shift->update($state) : $employment->shifts()->create(['id' => $shiftId] + $state);

            return $employment->events()->save($event);
        });
    }

    /**
     * Memutar ulang seluruh riwayat dan membandingkannya dengan data yang tersimpan.
     *
     * @return array{valid: bool, events: int, head: string, problem: string|null}
     */
    public function verify(Employment $employment): array
    {
        $projector = new ShiftProjector($employment->timezone);
        $previousHash = HashChain::GENESIS;
        $states = [];
        $count = 0;
        $fail = fn (string $problem) => ['valid' => false, 'events' => $count, 'head' => $previousHash, 'problem' => $problem];

        foreach ($employment->events()->lazy() as $event) {
            $count++;
            if ($event->sequence !== $count) {
                return $fail("Ada peristiwa yang hilang sebelum nomor {$event->sequence}.");
            }
            if ($event->previous_hash !== $previousHash || $event->hash !== HashChain::hash($previousHash, $this->contentOf($event))) {
                return $fail("Isi peristiwa nomor {$event->sequence} tidak cocok dengan sidiknya.");
            }
            $states[$event->shift_id] = $projector->apply($states[$event->shift_id] ?? null, $event->type, $event->payload);
            $previousHash = $event->hash;
        }

        $shifts = $employment->shifts()->get()->keyBy('id');
        if ($shifts->count() !== count($states)) {
            return $fail('Jumlah catatan kerja tidak cocok dengan riwayat.');
        }
        foreach ($states as $id => $state) {
            if (! $shifts->has($id) || $this->sorted($this->stateOf($shifts[$id])) !== $this->sorted($state)) {
                return $fail("Catatan tanggal {$state['work_date']} tidak cocok dengan riwayat.");
            }
        }

        return ['valid' => true, 'events' => $count, 'head' => $previousHash, 'problem' => null];
    }

    /** @return array<string, mixed> */
    private function contentOf(LedgerEvent $event): array
    {
        return [
            'sequence' => $event->sequence,
            'client_id' => $event->client_id,
            'shift_id' => $event->shift_id,
            'type' => $event->type->value,
            'payload' => $event->payload,
            'reason' => $event->reason,
            'device_at' => $this->format($event->device_at),
            'received_at' => $this->format($event->received_at),
        ];
    }

    /** @return array<string, mixed> */
    private function stateOf(Shift $shift): array
    {
        return [
            'work_date' => $shift->work_date->toDateString(),
            'start_at' => $this->format($shift->start_at),
            'end_at' => $shift->end_at === null ? null : $this->format($shift->end_at),
            'break_minutes' => $shift->break_minutes,
            'day_type' => $shift->day_type?->value,
            'note' => $shift->note,
            'source' => $shift->source,
            'is_corrected' => $shift->is_corrected,
            'is_voided' => $shift->is_voided,
        ];
    }

    /** @param array<string, mixed> $state */
    private function assertFits(Employment $employment, string $shiftId, array $state, CarbonImmutable $receivedAt): void
    {
        if ($state['is_voided']) {
            return;
        }

        $latest = $state['end_at'] ?? $state['start_at'];
        if (CarbonImmutable::parse($latest)->greaterThan($receivedAt->addMinutes(self::CLOCK_TOLERANCE_MINUTES))) {
            throw new LedgerException('Jam yang dicatat ada di masa depan. Periksa jam perangkatmu.');
        }

        $others = $employment->shifts()->where('is_voided', false)->whereKeyNot($shiftId);
        if ($state['end_at'] === null && (clone $others)->whereNull('end_at')->exists()) {
            throw new LedgerException('Masih ada catatan yang belum diberi jam pulang.');
        }

        $start = CarbonImmutable::parse($state['start_at']);
        $end = CarbonImmutable::parse($state['end_at'] ?? $state['start_at']);
        $overlaps = (clone $others)->whereNotNull('end_at')
            ->where('end_at', '>', $start)
            ->where('start_at', '<', $end->equalTo($start) ? $end->addSecond() : $end)
            ->exists();
        if ($overlaps) {
            throw new LedgerException('Jam ini bertumpuk dengan catatan lain.');
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function normalizeTimes(array $payload): array
    {
        foreach (['start_at', 'end_at'] as $key) {
            if (isset($payload[$key])) {
                $payload[$key] = $this->format(CarbonImmutable::parse($payload[$key]));
            }
        }

        return $payload;
    }

    private function format(CarbonImmutable $time): string
    {
        return $time->utc()->format('Y-m-d\TH:i:s\Z');
    }

    /**
     * @param  array<string, mixed>  $state
     * @return array<string, mixed>
     */
    private function sorted(array $state): array
    {
        ksort($state);

        return $state;
    }
}
