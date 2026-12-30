<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['id', 'shift_id', 'kind', 'original_name', 'mime', 'size', 'sha256', 'path'])]
#[Hidden(['path', 'employment_id', 'updated_at'])]
class Attachment extends Model
{
    use HasUuids;

    /** Perintah lembur wajib ada menurut aturan, jadi jenis ini ditandai khusus di ringkasan. */
    public const string ORDER = 'order';

    public const array KINDS = [self::ORDER, 'attendance', 'other'];
}
