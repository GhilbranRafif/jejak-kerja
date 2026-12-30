<?php

use App\Http\Controllers\Api\AttachmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EmploymentController;
use App\Http\Controllers\Api\ExportController;
use App\Http\Controllers\Api\LedgerController;
use App\Http\Controllers\Api\PayslipController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SummaryController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);
    Route::post('forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('reset-password', [AuthController::class, 'resetPassword']);
});
Route::post('demo', [AuthController::class, 'demo'])->middleware('throttle:demo');
Route::get('verify/{code}', [ReportController::class, 'verify'])->middleware('throttle:verify');

Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::get('me', [AuthController::class, 'me']);
    Route::delete('me', [AuthController::class, 'destroy']);
    Route::get('me/export', ExportController::class);
    Route::post('logout', [AuthController::class, 'logout']);

    Route::post('employments', [EmploymentController::class, 'store']);
    Route::prefix('employments/{employment}')->group(function () {
        Route::put('/', [EmploymentController::class, 'update']);
        Route::post('wages', [EmploymentController::class, 'storeWage']);

        Route::get('events', [LedgerController::class, 'index']);
        Route::post('events', [LedgerController::class, 'store']);
        Route::get('integrity', [LedgerController::class, 'verify']);

        Route::get('summary', [SummaryController::class, 'overtime']);
        Route::get('holiday-allowance', [SummaryController::class, 'holidayAllowance']);

        Route::post('shifts/{shiftId}/attachments', [AttachmentController::class, 'store'])->whereUuid('shiftId');
        Route::get('attachments/{attachmentId}', [AttachmentController::class, 'show'])->whereUuid('attachmentId');
        Route::delete('attachments/{attachmentId}', [AttachmentController::class, 'destroy'])->whereUuid('attachmentId');

        Route::get('payslips', [PayslipController::class, 'index']);
        Route::post('payslips', [PayslipController::class, 'store']);
        Route::delete('payslips/{payslipId}', [PayslipController::class, 'destroy'])->whereNumber('payslipId');

        Route::get('reports', [ReportController::class, 'index']);
        Route::post('reports', [ReportController::class, 'store'])->middleware('throttle:reports');
        Route::get('reports/{reportId}/download', [ReportController::class, 'download'])->whereNumber('reportId');
    });
});
