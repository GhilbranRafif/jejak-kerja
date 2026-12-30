import { expect, type Page } from '@playwright/test'

export async function openDemo(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coba dengan data contoh' }).click()
  await expect(page.getByRole('button', { name: 'Catat masuk' })).toBeVisible({ timeout: 15_000 })
}

export const addDays = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}

/** Hari kerja terakhir sebelum hari ini yang pasti terisi di akun contoh. */
export function lastWorkday(): Date {
  let back = 1
  while ([0, 6].includes(addDays(-back).getDay())) back++
  return addDays(-back)
}

export const dayButton = (page: Page, date: Date) =>
  page.getByRole('button', { name: `Buka ${new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)}` })

export const monthOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}
