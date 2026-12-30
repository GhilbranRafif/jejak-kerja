<?php

use App\Models\User;
use App\Services\AccountEraser;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('demo:prune', function (AccountEraser $eraser) {
    $expired = User::query()->where('demo_expires_at', '<', now())->get();
    $expired->each(fn (User $user) => $eraser->erase($user));
    $this->info("{$expired->count()} akun demo dihapus.");
})->purpose('Hapus akun demo yang sudah lewat 24 jam');

Schedule::command('demo:prune')->hourly();
