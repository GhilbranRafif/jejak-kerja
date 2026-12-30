<?php

namespace App\Http\Controllers\Api;

use App\Domain\Ledger\EventType;
use App\Http\Controllers\Controller;
use App\Models\Attachment;
use App\Models\Employment;
use App\Services\Ledger;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class AttachmentController extends Controller
{
    private const int MAX_PER_SHIFT = 10;

    public function __construct(private readonly Ledger $ledger) {}

    public function store(Request $request, Employment $employment, string $shiftId): JsonResponse
    {
        $shift = $employment->shifts()->where('is_voided', false)->findOrFail($shiftId);
        $data = $request->validate([
            'kind' => ['required', Rule::in(Attachment::KINDS)],
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);
        if ($shift->attachments()->count() >= self::MAX_PER_SHIFT) {
            throw ValidationException::withMessages(['file' => 'Satu catatan paling banyak punya 10 bukti.']);
        }

        $file = $data['file'];
        $sha256 = hash_file('sha256', $file->getRealPath());
        $path = $file->store("bukti/{$employment->id}");

        try {
            $attachment = DB::transaction(function () use ($employment, $shift, $data, $file, $sha256, $path) {
                $id = (string) Str::uuid();
                $this->record($employment, EventType::EvidenceAdded, $shift->id, ['evidence_id' => $id, 'kind' => $data['kind'], 'sha256' => $sha256]);

                return $employment->attachments()->create([
                    'id' => $id,
                    'shift_id' => $shift->id,
                    'kind' => $data['kind'],
                    'original_name' => Str::limit(basename($file->getClientOriginalName()), 200, ''),
                    'mime' => $file->getMimeType(),
                    'size' => $file->getSize(),
                    'sha256' => $sha256,
                    'path' => $path,
                ]);
            });
        } catch (Throwable $exception) {
            Storage::delete($path);
            throw $exception;
        }

        return response()->json($attachment, 201);
    }

    public function show(Employment $employment, string $attachmentId): StreamedResponse
    {
        $attachment = $employment->attachments()->findOrFail($attachmentId);

        return Storage::download($attachment->path, $attachment->original_name, ['Content-Type' => $attachment->mime]);
    }

    public function destroy(Employment $employment, string $attachmentId): Response
    {
        $attachment = $employment->attachments()->findOrFail($attachmentId);

        DB::transaction(function () use ($employment, $attachment) {
            $this->record($employment, EventType::EvidenceRemoved, $attachment->shift_id, ['evidence_id' => $attachment->id, 'sha256' => $attachment->sha256]);
            $attachment->delete();
        });
        Storage::delete($attachment->path);

        return response()->noContent();
    }

    /** @param array<string, string> $payload */
    private function record(Employment $employment, EventType $type, string $shiftId, array $payload): void
    {
        $this->ledger->append($employment, $type, (string) Str::uuid(), $shiftId, $payload, CarbonImmutable::now());
    }
}
