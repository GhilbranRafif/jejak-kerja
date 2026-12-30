<?php

namespace App\Providers;

use App\Models\Employment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Date::use(CarbonImmutable::class);
        Model::shouldBeStrict(! $this->app->isProduction());

        // Pekerjaan selalu dicari dari milik pengguna yang masuk, jadi milik orang lain berakhir 404.
        Route::bind('employment', fn (string $id): Employment => request()->user()->employments()->findOrFail($id));

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('auth', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('demo', fn (Request $request) => Limit::perHour(config('app.demo_per_hour'))->by($request->ip()));
        RateLimiter::for('verify', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
        RateLimiter::for('reports', fn (Request $request) => Limit::perMinute(10)->by('reports:'.$request->user()->id));

        ResetPassword::createUrlUsing(fn (User $user, string $token) => rtrim(config('app.frontend_url'), '/')
            .'/ganti-sandi?token='.$token.'&email='.urlencode($user->email));
    }
}
