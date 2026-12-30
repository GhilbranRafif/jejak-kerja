<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('public_holidays', function (Blueprint $table) {
            $table->date('date')->primary();
            $table->string('name');
        });

        Schema::create('employments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('company_name');
            $table->string('position')->nullable();
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('timezone', 40);
            $table->unsignedTinyInteger('days_per_week');
            $table->unsignedTinyInteger('rest_day');
            $table->unsignedTinyInteger('shortest_day')->nullable();
            $table->unsignedSmallInteger('default_break_minutes');
            $table->unsignedSmallInteger('overtime_threshold_minutes');
            $table->timestamps();
        });

        Schema::create('wage_periods', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->date('effective_from');
            $table->string('type', 10);
            $table->unsignedBigInteger('base_wage');
            $table->unsignedBigInteger('fixed_allowance')->default(0);
            $table->unsignedBigInteger('variable_allowance')->default(0);
            $table->timestamps();
            $table->unique(['employment_id', 'effective_from']);
        });

        Schema::create('shifts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->date('work_date');
            $table->dateTime('start_at');
            $table->dateTime('end_at')->nullable();
            $table->unsignedSmallInteger('break_minutes')->default(0);
            $table->string('day_type', 20)->nullable();
            $table->string('note', 500)->nullable();
            $table->string('source', 10);
            $table->boolean('is_corrected')->default(false);
            $table->boolean('is_voided')->default(false);
            $table->index(['employment_id', 'work_date']);
        });

        Schema::create('ledger_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('sequence');
            $table->uuid('client_id');
            $table->uuid('shift_id');
            $table->string('type', 30);
            $table->json('payload');
            $table->string('reason', 500)->nullable();
            $table->dateTime('device_at');
            $table->dateTime('received_at');
            $table->char('previous_hash', 64);
            $table->char('hash', 64);
            $table->unique(['employment_id', 'sequence']);
            $table->unique(['employment_id', 'client_id']);
            $table->index('shift_id');
        });

        Schema::create('attachments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('shift_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('original_name');
            $table->string('mime', 100);
            $table->unsignedInteger('size');
            $table->char('sha256', 64);
            $table->string('path');
            $table->timestamps();
        });

        Schema::create('payslips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedBigInteger('overtime_paid');
            $table->unsignedBigInteger('net_paid')->nullable();
            $table->string('note', 500)->nullable();
            $table->timestamps();
            $table->unique(['employment_id', 'period_start', 'period_end']);
        });

        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employment_id')->constrained()->cascadeOnDelete();
            $table->string('public_code', 24)->unique();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedBigInteger('total_overtime_amount');
            $table->unsignedInteger('last_sequence');
            $table->char('chain_head', 64);
            $table->char('file_sha256', 64);
            $table->string('path');
            $table->timestamp('issued_at');
        });
    }

    public function down(): void
    {
        foreach (['reports', 'payslips', 'attachments', 'ledger_events', 'shifts', 'wage_periods', 'employments', 'public_holidays'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
