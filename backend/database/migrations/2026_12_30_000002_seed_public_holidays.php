<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Libur nasional menurut SKB 3 Menteri untuk 2026 dan 2027 (cuti bersama tidak termasuk).
 */
return new class extends Migration
{
    private const array HOLIDAYS = [
        '2026-01-01' => 'Tahun Baru 2026 Masehi',
        '2026-01-16' => 'Isra Mikraj Nabi Muhammad SAW',
        '2026-02-17' => 'Tahun Baru Imlek 2577 Kongzili',
        '2026-03-19' => 'Hari Suci Nyepi',
        '2026-03-21' => 'Idulfitri 1447 H',
        '2026-03-22' => 'Idulfitri 1447 H',
        '2026-04-03' => 'Wafat Yesus Kristus',
        '2026-04-05' => 'Kebangkitan Yesus Kristus (Paskah)',
        '2026-05-01' => 'Hari Buruh Internasional',
        '2026-05-14' => 'Kenaikan Yesus Kristus',
        '2026-05-27' => 'Iduladha 1447 H',
        '2026-05-31' => 'Hari Raya Waisak 2570 BE',
        '2026-06-01' => 'Hari Lahir Pancasila',
        '2026-06-16' => 'Tahun Baru Islam 1448 H',
        '2026-08-17' => 'Proklamasi Kemerdekaan',
        '2026-08-25' => 'Maulid Nabi Muhammad SAW',
        '2026-12-25' => 'Kelahiran Yesus Kristus',
        '2027-01-01' => 'Tahun Baru 2027 Masehi',
        '2027-01-05' => 'Isra Mikraj Nabi Muhammad SAW',
        '2027-02-06' => 'Tahun Baru Imlek 2578 Kongzili',
        '2027-03-08' => 'Hari Suci Nyepi',
        '2027-03-10' => 'Idulfitri 1448 H',
        '2027-03-11' => 'Idulfitri 1448 H',
        '2027-03-26' => 'Wafat Yesus Kristus',
        '2027-03-28' => 'Kebangkitan Yesus Kristus (Paskah)',
        '2027-05-01' => 'Hari Buruh Internasional',
        '2027-05-06' => 'Kenaikan Yesus Kristus',
        '2027-05-17' => 'Iduladha 1448 H',
        '2027-05-20' => 'Hari Raya Waisak 2571 BE',
        '2027-06-01' => 'Hari Lahir Pancasila',
        '2027-06-06' => 'Tahun Baru Islam 1449 H',
        '2027-08-15' => 'Maulid Nabi Muhammad SAW',
        '2027-08-17' => 'Proklamasi Kemerdekaan',
        '2027-12-25' => 'Kelahiran Yesus Kristus',
        '2027-12-26' => 'Isra Mikraj Nabi Muhammad SAW',
    ];

    public function up(): void
    {
        DB::table('public_holidays')->insert(array_map(
            fn (string $date, string $name) => ['date' => $date, 'name' => $name],
            array_keys(self::HOLIDAYS),
            self::HOLIDAYS,
        ));
    }

    public function down(): void
    {
        DB::table('public_holidays')->whereIn('date', array_keys(self::HOLIDAYS))->delete();
    }
};
