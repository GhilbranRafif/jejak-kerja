<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Menghapus akun beserta seluruh berkasnya. */
final class AccountEraser
{
    public function erase(User $user): void
    {
        $employmentIds = $user->employments()->pluck('id');

        DB::transaction(function () use ($user) {
            DB::table('sessions')->where('user_id', $user->id)->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            $user->delete();
        });

        foreach ($employmentIds as $id) {
            Storage::deleteDirectory("bukti/{$id}");
            Storage::deleteDirectory("laporan/{$id}");
        }
    }
}
