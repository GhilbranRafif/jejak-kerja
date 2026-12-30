<?php

namespace App\Models;

use App\Domain\Ledger\EventType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use LogicException;

#[Fillable(['sequence', 'client_id', 'shift_id', 'type', 'payload', 'reason', 'device_at', 'received_at', 'previous_hash', 'hash'])]
class LedgerEvent extends Model
{
    public $timestamps = false;

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Peristiwa tidak boleh diubah.'));
        static::deleting(fn () => throw new LogicException('Peristiwa tidak boleh dihapus satu per satu.'));
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'type' => EventType::class,
            'payload' => 'array',
            'sequence' => 'integer',
            'device_at' => 'immutable_datetime',
            'received_at' => 'immutable_datetime',
        ];
    }
}
