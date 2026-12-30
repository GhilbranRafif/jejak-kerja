<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AccountEraser;
use App\Services\DemoAccount;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:users'],
            'password' => ['required', 'string', PasswordRule::min(8)],
        ]);

        return $this->startSession($request, User::create($data), 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::guard('web')->validate($credentials)) {
            throw ValidationException::withMessages(['email' => 'Email atau kata sandi salah.']);
        }

        return $this->startSession($request, User::where('email', $credentials['email'])->firstOrFail());
    }

    public function demo(Request $request, DemoAccount $demo): JsonResponse
    {
        return $this->startSession($request, $demo->create(), 201);
    }

    public function logout(Request $request): Response
    {
        $this->endSession($request);

        return response()->noContent();
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->present($request->user()));
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        Password::sendResetLink($request->validate(['email' => ['required', 'email']]));

        // Jawaban selalu sama supaya orang lain tidak bisa menebak email yang terdaftar.
        return response()->json(['message' => 'Kalau email itu terdaftar, tautan untuk mengganti kata sandi sudah dikirim.']);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', PasswordRule::min(8)],
        ]);

        $status = Password::reset($data, function (User $user, string $password) {
            $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
            event(new PasswordReset($user));
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'Tautan sudah tidak berlaku. Minta tautan baru.']);
        }

        return response()->json(['message' => 'Kata sandi sudah diganti. Silakan masuk.']);
    }

    public function destroy(Request $request, AccountEraser $eraser): Response
    {
        $user = $request->user();
        if (! $user->isDemo()) {
            $request->validate(['password' => ['required', 'current_password:web']], ['password.current_password' => 'Kata sandi salah.']);
        }

        $this->endSession($request);
        $eraser->erase($user);

        return response()->noContent();
    }

    private function startSession(Request $request, User $user, int $status = 200): JsonResponse
    {
        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->json($this->present($user), $status);
    }

    private function endSession(Request $request): void
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }

    /** @return array<string, mixed> */
    private function present(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'is_demo' => $user->isDemo(),
            'employments' => $user->employments()->with(['wagePeriods', 'openShift'])->orderByDesc('start_date')->get(),
        ];
    }
}
