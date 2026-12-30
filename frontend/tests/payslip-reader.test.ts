import { describe, expect, it } from 'vitest'
import { readPayslip } from '../src/lib/payslip-reader'

describe('readPayslip', () => {
  it('membaca slip dengan titik ribuan', () => {
    const text = 'SLIP GAJI\nPeriode : November 2026\nGaji Pokok   4.500.000\nLembur 12 jam   Rp 450.000\nGaji Bersih  Rp 5.310.250'
    expect(readPayslip(text)).toEqual({ overtime_paid: 450_000, net_paid: 5_310_250, month: '2026-11' })
  })

  it('membaca format koma dengan sen', () => {
    expect(readPayslip('Overtime 1,250,000.00\nTake Home Pay 7,500,000.00\n11/2026')).toEqual({
      overtime_paid: 1_250_000, net_paid: 7_500_000, month: '2026-11',
    })
  })

  it('mengambil angka di baris berikutnya bila label berdiri sendiri', () => {
    expect(readPayslip('Upah Lembur\n325.000').overtime_paid).toBe(325_000)
  })

  it('tidak menganggap jumlah jam sebagai uang', () => {
    expect(readPayslip('Lembur 12 jam\nPotongan BPJS 120.000').overtime_paid).toBeNull()
  })

  it('mengembalikan kosong bila tidak yakin', () => {
    expect(readPayslip('foto buram')).toEqual({ overtime_paid: null, net_paid: null, month: null })
  })
})
