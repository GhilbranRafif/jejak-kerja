<?php

namespace App\Domain\Ledger;

use App\Domain\Labor\DayType;
use Carbon\CarbonImmutable;

/**
 * Menerapkan satu peristiwa ke keadaan sif. Dipakai saat mencatat dan saat memeriksa ulang riwayat,
 * sehingga keduanya selalu memakai aturan yang sama.
 *
 * @phpstan-type ShiftState array{work_date: string, start_at: string, end_at: string|null, break_minutes: int, day_type: string|null, note: string|null, source: string, is_corrected: bool, is_voided: bool}
 */
final readonly class ShiftProjector
{
    private const int MAX_SHIFT_HOURS = 24;

    public function __construct(private string $timezone) {}

    /**
     * @param  ShiftState|null  $state
     * @param  array<string, mixed>  $payload
     * @return ShiftState
     */
    public function apply(?array $state, EventType $type, array $payload): array
    {
        $creates = in_array($type, [EventType::ClockedIn, EventType::ShiftAdded], true);
        if ($creates && $state !== null) {
            throw new LedgerException('Catatan ini sudah ada.');
        }
        if (! $creates && $state === null) {
            throw new LedgerException('Catatan kerja tidak ditemukan.');
        }
        if ($state !== null && $state['is_voided']) {
            throw new LedgerException('Catatan ini sudah dibatalkan.');
        }

        $next = match ($type) {
            EventType::ClockedIn => $this->fresh('clock', ['start_at' => $payload['start_at']] + ['note' => $payload['note'] ?? null]),
            EventType::ShiftAdded => $this->fresh('manual', $payload),
            EventType::ClockedOut => $this->clockOut($state, $payload),
            EventType::ShiftCorrected => ['is_corrected' => true] + $this->only($payload) + $state,
            EventType::ShiftVoided => ['is_voided' => true] + $state,
            EventType::EvidenceAdded, EventType::EvidenceRemoved => $state,
        };

        return $this->validated($next);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function fresh(string $source, array $payload): array
    {
        return $this->only($payload) + [
            'work_date' => '',
            'start_at' => '',
            'end_at' => null,
            'break_minutes' => 0,
            'day_type' => null,
            'note' => null,
            'source' => $source,
            'is_corrected' => false,
            'is_voided' => false,
        ];
    }

    /**
     * @param  array<string, mixed>  $state
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function clockOut(array $state, array $payload): array
    {
        if ($state['end_at'] !== null) {
            throw new LedgerException('Jam pulang sudah tercatat. Pakai koreksi untuk mengubahnya.');
        }

        return $this->only($payload) + $state;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function only(array $payload): array
    {
        return array_intersect_key($payload, array_flip(['start_at', 'end_at', 'break_minutes', 'day_type', 'note']));
    }

    /**
     * @param  array<string, mixed>  $state
     * @return ShiftState
     */
    private function validated(array $state): array
    {
        $start = CarbonImmutable::parse($state['start_at'], 'UTC');
        $end = $state['end_at'] === null ? null : CarbonImmutable::parse($state['end_at'], 'UTC');

        if ($end !== null) {
            if ($end->lessThanOrEqualTo($start)) {
                throw new LedgerException('Jam pulang harus setelah jam masuk.');
            }
            if ($start->diffInHours($end) > self::MAX_SHIFT_HOURS) {
                throw new LedgerException('Satu catatan maksimal 24 jam. Periksa tanggal pulangnya.');
            }
            if ($state['break_minutes'] >= $start->diffInMinutes($end)) {
                throw new LedgerException('Waktu istirahat lebih lama dari waktu kerja.');
            }
        }
        if ($state['day_type'] !== null && DayType::tryFrom($state['day_type']) === null) {
            throw new LedgerException('Jenis hari tidak dikenal.');
        }

        // Sif lewat tengah malam tetap milik tanggal mulainya, menurut zona waktu tempat kerja.
        return ['work_date' => $start->setTimezone($this->timezone)->toDateString()] + $state;
    }
}
