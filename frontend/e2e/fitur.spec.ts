import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { expectNoOverflow, openDemo } from './helpers'

test('mendaftar, mengisi pekerjaan, lalu keluar dan masuk lagi', async ({ page }) => {
  const email = `uji-${crypto.randomUUID()}@example.test`
  await page.goto('/daftar')
  await page.getByLabel('Nama').fill('Budi Uji')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Kata sandi', { exact: true }).fill('sandi-uji-panjang')
  await page.getByRole('button', { name: 'Buat akun' }).click()

  await page.getByLabel('Nama perusahaan').fill('CV Uji Coba')
  await page.getByLabel('Mulai bekerja').fill('2024-01-15')
  await page.getByText('6 hari').click()
  await page.getByLabel('Gaji pokok sebulan').fill('4500000')
  await expect(page.getByLabel('Gaji pokok sebulan')).toHaveValue('4.500.000')
  await page.getByRole('button', { name: 'Simpan dan buka kartu kerja' }).click()
  await expect(page.getByRole('button', { name: 'Catat masuk' })).toBeVisible()

  await page.goto('/pengaturan')
  await page.getByRole('button', { name: 'Keluar' }).click()
  await expect(page.getByRole('link', { name: 'Buat akun gratis' })).toBeVisible()
  await page.goto('/masuk')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Kata sandi', { exact: true }).fill('salah-total')
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Kata sandi', { exact: true }).fill('sandi-uji-panjang')
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Catat masuk' })).toBeVisible()
})

test('laporan bisa diperiksa dan perubahan berkas ketahuan', async ({ page }) => {
  await openDemo(page)
  await page.goto('/laporan')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Buat dan unduh laporan' }).click()
  const pdf = await readFile(await (await downloading).path())
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')

  await page.getByRole('link', { name: 'Periksa keaslian' }).click()
  await expect(page.getByRole('heading', { name: 'Laporan ini terdaftar' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Sari')
  await page.getByLabel('Pilih PDF').setInputFiles({ name: 'asli.pdf', mimeType: 'application/pdf', buffer: pdf })
  await expect(page.getByText('asli.pdf sama persis')).toBeVisible()
  await page.getByLabel('Pilih PDF').setInputFiles({ name: 'ubahan.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([pdf, Buffer.from(' ')]) })
  await expect(page.getByText('ubahan.pdf berbeda')).toBeVisible()
})

test('foto slip dibaca di perangkat dan dibandingkan', async ({ page }) => {
  await openDemo(page)
  await page.goto('/slip')
  await expect(page.getByText(/^Kurang Rp/)).toBeVisible()

  // Slip dibuat di canvas supaya tes tidak bergantung pada berkas slip orang sungguhan.
  const image = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 560 })
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.fillRect(0, 0, 1000, 560)
    context.fillStyle = 'black'
    context.font = '36px Arial'
    ;[['SLIP GAJI', ''], ['Periode', 'Oktober 2026'], ['Gaji Pokok', '4.500.000'], ['Lembur', '275.000'], ['Gaji Bersih', '5.120.000']].forEach(([label, value], row) => {
      context.fillText(label, 60, 80 + row * 95)
      context.fillText(value, 560, 80 + row * 95)
    })
    return canvas.toDataURL('image/png').split(',')[1]
  })
  const uploads: string[] = []
  page.on('request', (request) => { if (request.method() !== 'GET') uploads.push(request.url()) })
  await page.getByLabel(/Isi dari foto slip/).setInputFiles({ name: 'slip.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })

  await expect(page.getByLabel('Lembur yang dibayar')).toHaveValue('275.000', { timeout: 30_000 })
  await expect(page.getByLabel('Gaji bersih (boleh kosong)')).toHaveValue('5.120.000')
  await expect(page.getByLabel('Dari', { exact: true })).toHaveValue('2026-10-01')
  expect(uploads).toEqual([])

  await page.getByRole('button', { name: 'Bandingkan dan simpan' }).click()
  await expect(page.getByRole('heading', { name: '1 Okt 2026 sampai 31 Okt 2026' })).toBeVisible()
})

test('THR, keutuhan catatan, dan hapus akun', async ({ page }) => {
  await openDemo(page)
  await page.goto('/thr')
  await expect(page.getByText('Masa kerja', { exact: true })).toBeVisible()
  await expect(page.getByText('Rp5.000.000').first()).toBeVisible()

  await page.goto('/pengaturan')
  await page.getByRole('button', { name: 'Periksa sekarang' }).click()
  await expect(page.getByText(/catatan diperiksa, semuanya utuh/)).toBeVisible()
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await page.getByRole('button', { name: 'Hapus permanen' }).click()
  await expect(page.getByRole('link', { name: 'Buat akun gratis' })).toBeVisible()
  await page.goto('/kartu')
  await expect(page).toHaveURL(/\/masuk$/)
})

test('halaman depan muat di layar sempit', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expectNoOverflow(page)
})
