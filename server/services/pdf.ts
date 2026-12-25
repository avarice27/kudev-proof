import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, PageSizes, rgb, type PDFPage } from 'pdf-lib'
import type { Snapshot } from '../../shared/reports'
import { phases } from '../../shared/visit'
import id from '../../i18n/locales/id.json'
import en from '../../i18n/locales/en.json'
import { AccessError } from '../domain/workspaces'

const requireFont = createRequire(import.meta.url)
const ink = rgb(0.094, 0.141, 0.176)
const teal = rgb(0.078, 0.42, 0.384)
const issue = rgb(0.64, 0.176, 0.14)
const [width, height] = PageSizes.A4
const margin = 43
const content = width - 2 * margin

export async function renderPdf(snapshot: Snapshot, photos: Map<string, Buffer>) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const font = await doc.embedFont(await readFile(requireFont.resolve('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff')), { subset: true })
  const { settings, units, zone } = snapshot
  const supported = new Set(font.getCharacterSet())
  const labels = settings.locale === 'id' ? id : en
  doc.setTitle(settings.title)
  doc.setCreationDate(new Date(snapshot.completion))
  doc.setModificationDate(new Date(snapshot.completion))
  const format = new Intl.DateTimeFormat(settings.locale === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: zone,
  })
  let page: PDFPage
  let y = 0
  function start() {
    page = doc.addPage(PageSizes.A4)
    page.drawText('KudevProof   /   ' + snapshot.number + '   ·   v' + snapshot.revision, { x: margin, y: height - 54, font, size: 11, color: teal })
    page.drawLine({ start: { x: margin, y: height - 66 }, end: { x: width - margin, y: height - 66 }, color: teal, thickness: 1 })
    y = height - 94
  }
  function text(value: string, size = 11, color = ink) {
    const normalized = value.normalize('NFC').replace(/\s+/g, ' ').trim()
    for (const char of normalized) {
      if (!supported.has(char.codePointAt(0)!)) throw new AccessError(422)
    }
    const words = normalized.split(' ')
    let line = ''
    const flush = () => {
      if (y < 80) start()
      page.drawText(line, { font, size, x: margin, y, color })
      y -= size + 6
      line = ''
    }
    for (const word of words) {
      if (font.widthOfTextAtSize(line + ' ' + word, size) > content && line) flush()
      if (line) line += ' '
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > content) flush()
        line += char
      }
    }
    if (line) flush()
  }
  start()
  text(settings.title, 20, teal)
  text(snapshot.company, 14)
  text(snapshot.client + ' · ' + snapshot.site, 12)
  text(snapshot.address)
  text(labels.technician + ' · ' + snapshot.technician)
  text(labels.arrival + ' ' + format.format(new Date(snapshot.arrival)) + '  /  ' + labels.completion + ' ' + format.format(new Date(snapshot.completion)) + '  ' + zone, 10)
  if (settings.summary) {
    const issues = units.filter(unit => Object.values(unit.capture.answers).some(a => a?.result === 'issue'))
    text(labels.unit + ' ' + units.length + '     ' + labels.issue + ' ' + issues.length, 12, teal)
  }
  for (const [index, unit] of units.entries()) {
    if (index || y < 430) start()
    y -= 12
    text(labels.unit + ' ' + (index + 1) + ' / ' + units.length + '   ·   ' + unit.name, 15, teal)
    text(unit.room)
    const slot = (content - 12) / 2
    for (const [i, phase] of phases.entries()) {
      const bytes = photos.get(unit.photos[phase])
      if (!bytes) throw new AccessError(422)
      // pdf-lib reads the underlying ArrayBuffer from offset zero. pg can return a pooled slice.
      const image = await doc.embedJpg(Uint8Array.from(bytes))
      const fitted = image.scaleToFit(slot, 150)
      const x = margin + i * (slot + 12)
      page!.drawImage(image, { ...fitted, x: x + (slot - fitted.width) / 2, y: y - 150 })
      page!.drawText(labels.unit + ' ' + (index + 1) + '   ·   ' + labels[phase], { x, y: y - 166, font, size: 10, color: teal })
    }
    y -= 198
    for (const key of snapshot.template.checks) {
      const answer = unit.capture.answers[key]!
      text(labels[key] + '   /   ' + labels[answer.result!] + (answer.reason ? '   ·   ' + answer.reason : ''), 11, answer.result === 'issue' ? issue : ink)
    }
    if (unit.capture.followUp) text(labels.action + '   ·   ' + unit.capture.followUp, 11, issue)
    if (unit.capture.notes) text(labels.notes + '   ·   ' + unit.capture.notes)
  }
  y -= 10
  text(labels.pendingReceipt, 10, teal)
  for (const [index, sheet] of doc.getPages().entries()) {
    sheet.drawText(snapshot.number + '   /   ' + labels.page + ' ' + (index + 1) + ' / ' + doc.getPageCount(), {
      font, size: 9, x: margin, y: margin, color: teal,
    })
  }
  const result = Buffer.from(await doc.save())
  if (result.length > 25 * 1024 ** 2) throw new AccessError(422)
  return result
}
