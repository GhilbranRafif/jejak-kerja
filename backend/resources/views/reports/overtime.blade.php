@php
    $rp = fn (int $n) => 'Rp'.number_format($n, 0, ',', '.');
    $hm = fn (int $m) => intdiv($m, 60).'j '.str_pad((string) ($m % 60), 2, '0', STR_PAD_LEFT).'m';
    $tgl = fn ($d) => \Carbon\CarbonImmutable::parse($d)->locale('id')->translatedFormat('D, j M Y');
    $jam = fn ($d) => $d->setTimezone($employment->timezone)->format('H.i');
    $byDate = collect($summary['shifts'])->groupBy(fn ($s) => $s->work_date->toDateString());
@endphp
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan jam kerja dan lembur</title>
<style>
    @page { margin: 34px 38px 46px; }
    body { font-family: "DejaVu Sans", sans-serif; font-size: 9px; color: #1d2330; line-height: 1.45; }
    h1 { font-size: 17px; margin: 0 0 2px; color: #3a2f8f; }
    h2 { font-size: 11px; margin: 16px 0 5px; }
    p { margin: 0 0 5px; }
    table { width: 100%; border-collapse: collapse; }
    .data th { text-align: left; background: #e3ebe2; font-weight: bold; }
    .data th, .data td { border-bottom: 1px solid #c4cfc4; padding: 4px 5px; vertical-align: top; }
    .data tr { page-break-inside: avoid; }
    th.num, .num { text-align: right; white-space: nowrap; }
    .red { color: #b3162c; font-weight: bold; }
    .muted { color: #5a6472; }
    .total { font-size: 15px; color: #b3162c; font-weight: bold; }
    .hash { font-size: 7px; word-wrap: break-word; }
    .footer { position: fixed; bottom: -28px; left: 0; right: 0; font-size: 7px; color: #5a6472; }
</style>
</head>
<body>
<div class="footer">Kode {{ $code }}. Periksa keaslian di {{ $verifyUrl }}</div>
<table><tr>
    <td style="vertical-align: top">
        <h1>Laporan jam kerja dan lembur</h1>
        <p>{{ $tgl($summary['from']) }} sampai {{ $tgl($summary['to']) }}</p>
        <p>
            <strong>{{ $employment->user->name }}</strong>@if ($employment->position), {{ $employment->position }}@endif<br>
            {{ $employment->company_name }}<br>
            Pola kerja {{ $employment->days_per_week }} hari seminggu
        </p>
        <p>Upah lembur menurut hitungan<br><span class="total">{{ $rp($summary['totals']['amount']) }}</span></p>
        <p>Total kerja {{ $hm($summary['totals']['worked_minutes']) }}, lembur {{ $hm($summary['totals']['overtime_minutes']) }}</p>
    </td>
    <td style="width: 110px; text-align: center; vertical-align: top">
        <img src="{{ $qr }}" width="96" height="96" alt="">
        <p class="muted" style="margin-top: 4px">Pindai untuk memeriksa<br>{{ $code }}</p>
    </td>
</tr></table>

<h2>Rincian per hari</h2>
<table class="data">
    <thead><tr><th>Tanggal</th><th>Jam</th><th class="num">Kerja</th><th class="num">Lembur</th><th>Cara hitung</th><th class="num">Upah lembur</th></tr></thead>
    <tbody>
    @foreach ($summary['days'] as $day)
        <tr>
            <td>{{ $tgl($day['date']) }}<br><span class="muted">{{ $day['holiday_name'] ?? $day['day_type_label'] }}</span></td>
            <td>@foreach ($byDate[$day['date']]->whereNotNull('end_at') as $s){{ $jam($s->start_at) }}–{{ $jam($s->end_at) }}<br>@endforeach</td>
            <td class="num">{{ $hm($day['worked_minutes']) }}</td>
            <td class="num">{{ $day['overtime_minutes'] ? $hm($day['overtime_minutes']) : '-' }}</td>
            <td>
                @foreach ($day['lines'] as $line){{ $hm($line['minutes']) }} x {{ str_replace('.', ',', (string) $line['multiplier']) }}@if (! $loop->last); @endif @endforeach
                @if ($day['overtime_minutes'])<br><span class="muted">Upah sejam {{ $rp($day['hourly_wage']) }}. {{ $day['article'] }}</span>@endif
                @foreach ($day['warnings'] as $warning)<br>{{ $warning }}@endforeach
            </td>
            <td class="num {{ $day['amount'] ? 'red' : '' }}">{{ $day['amount'] ? $rp($day['amount']) : '-' }}</td>
        </tr>
    @endforeach
    </tbody>
</table>

@if ($summary['week_warnings'] !== [])
    <h2>Batas mingguan</h2>
    @foreach ($summary['week_warnings'] as $warning)
        <p>Minggu mulai {{ $tgl($warning['week_start']) }}: {{ $hm($warning['overtime_minutes']) }}. {{ $warning['message'] }}</p>
    @endforeach
@endif

<h2>Catatan yang ditambah manual, dikoreksi, atau dibatalkan</h2>
@forelse ($changes as $event)
    @if ($loop->first)<table class="data"><thead><tr><th>Diterima server</th><th>Tindakan</th><th>Alasan atau catatan</th></tr></thead><tbody>@endif
    <tr>
        <td>{{ $event->received_at->setTimezone($employment->timezone)->format('d/m/Y H.i') }}</td>
        <td>{{ $event->type->label() }}</td>
        <td>{{ $event->reason ?? $event->payload['note'] ?? '-' }}</td>
    </tr>
    @if ($loop->last)</tbody></table>@endif
@empty
    <p>Tidak ada. Semua jam di laporan ini dicatat langsung saat masuk dan pulang.</p>
@endforelse

<h2>Cara membaca laporan ini</h2>
<p>Jam kerja dimasukkan sendiri oleh pekerja.@if ($employment->overtime_threshold_minutes > 0) Kelebihan di bawah {{ $employment->overtime_threshold_minutes }} menit pada hari kerja tidak dihitung sebagai lembur.@endif Setiap perubahan tersimpan sebagai riwayat, dan riwayat {{ $integrity['events'] }} peristiwa diperiksa utuh saat laporan dibuat pada {{ $issuedAt->format('d/m/Y H.i') }}. Laporan ini bukti pendukung dan bukan keputusan hukum. Cocokkan dengan perintah lembur, daftar hadir, dan perjanjian kerja.</p>
<p class="hash">Sidik riwayat terakhir: {{ $integrity['head'] }}</p>
</body>
</html>
