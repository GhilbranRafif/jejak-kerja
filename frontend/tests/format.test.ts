import { describe, expect, it } from 'vitest'
import { clock, dateIn, daysBetween, duration, isoWeekday, monthRange, rupiah, shiftMonth, toIso } from '../src/lib/format'

describe('format', () => {
  it('menulis rupiah dan durasi', () => {
    expect(rupiah(158960)).toBe('Rp158.960')
    expect(rupiah(-5000)).toBe('-Rp5.000')
    expect([duration(45), duration(120), duration(150)]).toEqual(['45 mnt', '2 jam', '2 jam 30 mnt'])
  })

  it('memakai jam tempat kerja, bukan jam perangkat', () => {
    expect(toIso('2026-11-04', '08:00', 'Asia/Jayapura')).toBe('2026-11-03T23:00:00.000Z')
    expect(clock('2026-11-03T23:00:00Z', 'Asia/Jayapura')).toBe('08:00')
    expect(clock('2026-11-03T17:00:00Z', 'Asia/Jakarta')).toBe('00:00')
    expect(dateIn(new Date('2026-11-03T17:30:00Z'), 'Asia/Jakarta')).toBe('2026-11-04')
  })

  it('menghitung bulan dan hari', () => {
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(isoWeekday('2026-11-08')).toBe(7)
    expect(daysBetween('2026-12-30', '2027-01-01')).toHaveLength(3)
  })
})
