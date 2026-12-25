import { randomUUID } from 'node:crypto'
import { PDFDocument } from 'pdf-lib'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { renderPdf } from '../../server/services/pdf'
import { normalize } from '../../server/domain/photos'
import { reportDate, snapshotSchema } from '../../shared/reports'

it('displays a Jakarta receipt after the local date boundary', () => {
  const local = reportDate('2026-12-25T17:15:00Z', 'en', 'Asia/Jakarta')
  expect(local).toContain('Dec 26, 2026')
  expect(local).toContain('12:15')
  expect(local).toContain('Asia/Jakarta')
})

it('rejects malformed or mislabeled photos and strips location metadata on conversion', async () => {
  const png = await sharp({ create: { width: 2000, height: 100, channels: 3, background: 'red' } }).withMetadata().png().toBuffer()
  await expect(normalize(png, 'image/webp')).rejects.toMatchObject({ status: 422 })
  await expect(normalize(Buffer.from('bad'), 'image/jpeg')).rejects.toMatchObject({ status: 422 })
  const result = await sharp(await normalize(png, 'image/png')).metadata()
  expect(result.width).toBe(1280)
  expect(result.format).toBe('jpeg')
  expect(result.exif).toBeUndefined()
})

it.each(['id', 'en'])('renders bounded A4 pages with 20 long unit records in %s', async locale => {
  const before = randomUUID()
  const after = randomUUID()
  const instant = new Date().toISOString()
  const snapshot = snapshotSchema.parse({
    version: 1, revision: 1, number: 'KP-000001', zone: 'Asia/Jakarta', company: 'Nusa', client: 'Maple',
    site: 'Office', address: 'Lantai 2', technician: 'Demo', arrival: instant, completion: instant,
    settings: { visitId: randomUUID(), lock: 3, locale, title: 'Laporan Pekerjaan', summary: true },
    template: { version: 1, title: 'AC', checks: ['drain'], requireNotes: true },
    units: Array.from({ length: 20 }, () => ({
      name: 'W'.repeat(100), room: 'W'.repeat(160),
      capture: {
        id: randomUUID(), notes: 'W'.repeat(300), followUp: 'W'.repeat(160),
        answers: { drain: { result: 'issue', reason: 'W'.repeat(120) } },
      },
      photos: { before, after },
    })),
  })
  const data = await sharp({ create: { width: 256, height: 160, channels: 3, background: 'teal' } }).jpeg().toBuffer()
  const pdf = await PDFDocument.load(await renderPdf(snapshot, new Map([[before, data], [after, data]])))
  expect(pdf.getPageCount()).toBeGreaterThanOrEqual(20)
  expect(pdf.getPageCount()).toBeLessThanOrEqual(40)
  expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28, 1)
  expect(pdf.getTitle()).toBe('Laporan Pekerjaan')
  snapshot.units[0]!.capture.notes = 'AC · 排水'
  await expect(renderPdf(snapshot, new Map([[before, data], [after, data]]))).rejects.toMatchObject({ status: 422 })
}, 30000)
