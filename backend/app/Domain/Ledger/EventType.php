<?php

namespace App\Domain\Ledger;

enum EventType: string
{
    case ClockedIn = 'clocked_in';
    case ClockedOut = 'clocked_out';
    case ShiftAdded = 'shift_added';
    case ShiftCorrected = 'shift_corrected';
    case ShiftVoided = 'shift_voided';
    case EvidenceAdded = 'evidence_added';
    case EvidenceRemoved = 'evidence_removed';

    public function label(): string
    {
        return match ($this) {
            self::ClockedIn => 'Masuk kerja',
            self::ClockedOut => 'Pulang kerja',
            self::ShiftAdded => 'Ditambah manual',
            self::ShiftCorrected => 'Dikoreksi',
            self::ShiftVoided => 'Dibatalkan',
            self::EvidenceAdded => 'Bukti dilampirkan',
            self::EvidenceRemoved => 'Bukti dihapus',
        };
    }

    public function needsReason(): bool
    {
        return in_array($this, [self::ShiftCorrected, self::ShiftVoided], true);
    }
}
