import { expect, test } from '@playwright/test'
import { dayButton, expectNoOverflow, lastWorkday, monthOf, openDemo } from './helpers'

test('mencatat masuk saat offline lalu terkirim setelah tersambung', async ({ page, context }) => {
  await openDemo(page)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Catat masuk' }).click()
  await expect(page.getByText('1 catatan tersimpan di perangkat ini')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Catat pulang' })).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText('1 catatan tersimpan di perangkat ini')).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Catat pulang' })).toBeVisible()
  await expectNoOverflow(page)
})

test('mengoreksi jam mengubah hitungan dan meninggalkan riwayat', async ({ page }) => {
  await openDemo(page)
  const date = lastWorkday()
  await page.goto(`/kartu?bulan=${monthOf(date)}`)
  await dayButton(page, date).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Koreksi jam' }).click()
  await dialog.getByLabel('Masuk').fill('08:00')
  await dialog.getByLabel('Pulang').fill('20:00')
  await dialog.getByLabel('Istirahat (menit)').fill('60')
  await dialog.getByLabel('Alasan koreksi').fill('Lupa mencatat pulang')
  await dialog.getByRole('button', { name: 'Simpan koreksi' }).click()

  // Upah Rp5.000.000, tiga jam lembur di hari kerja.
  await expect(dialog.getByText('Rp158.960')).toBeVisible()
  await dialog.getByText('Riwayat perubahan').click()
  await expect(dialog.getByText('Alasan: Lupa mencatat pulang')).toBeVisible()
  await expectNoOverflow(page)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('melampirkan lalu menghapus bukti perintah lembur', async ({ page }) => {
  await openDemo(page)
  const date = lastWorkday()
  await page.goto(`/kartu?bulan=${monthOf(date)}`)
  await dayButton(page, date).click()
  const dialog = page.getByRole('dialog')
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  await dialog.getByLabel('Pilih berkas').setInputFiles({ name: 'surat-tugas.png', mimeType: 'image/png', buffer: pixel })
  await expect(dialog.getByRole('button', { name: /^surat-tugas\.png/ })).toBeVisible()

  page.on('dialog', (question) => question.accept())
  await dialog.getByRole('button', { name: 'Hapus surat-tugas.png' }).click()
  await expect(dialog.getByRole('button', { name: /^surat-tugas\.png/ })).toBeHidden()
})
