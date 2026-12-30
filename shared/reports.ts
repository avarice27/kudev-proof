import { z } from 'zod'
import { phases } from './visit'
import { templateInput, unitCapture } from './operations'

export const maxPhoto = 5 * 1024 * 1024
export const maxNormalized = 600 * 1024

export function reportDate(timestamp: string, locale: string, timeZone: string) {
  const format = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    dateStyle: 'medium', timeStyle: 'short', timeZone,
  })
  return format.format(new Date(timestamp)) + ' · ' + timeZone
}

export const photoInput = z.object({
  visitId: z.uuid(), unitId: z.uuid(), lock: z.int().positive(), phase: z.enum(phases),
  mime: z.enum(['image/jpeg', 'image/webp', 'image/png']), bytes: z.int().positive().max(maxPhoto),
}).strict()
export type PhotoInput = z.infer<typeof photoInput>
export const publishInput = z.object({
  visitId: z.uuid(), lock: z.int().positive(), locale: z.enum(['id', 'en']),
  title: z.string().trim().min(1).max(100), summary: z.boolean(),
}).strict()
export type PublishInput = z.infer<typeof publishInput>
export const snapshotSchema = z.object({
  version: z.literal(1), number: z.string(), revision: z.int().positive(),
  company: z.string(), zone: z.string(), client: z.string(), site: z.string(), address: z.string(),
  technician: z.string(), arrival: z.iso.datetime(), completion: z.iso.datetime(),
  settings: publishInput, template: templateInput,
  units: z.array(z.object({
    name: z.string(), room: z.string(), capture: unitCapture,
    photos: z.record(z.enum(phases), z.uuid()),
  })).min(1).max(20),
})
export type Snapshot = z.infer<typeof snapshotSchema>
export const decisionInput = z.object({
  reportId: z.uuid(), decision: z.enum(['acknowledged', 'correction_requested']),
  name: z.string().trim().min(1).max(80), role: z.string().trim().max(80),
  note: z.string().trim().max(300), consent: z.literal(true),
}).strict().refine(value => value.decision === 'acknowledged' || !!value.note)
export type Decision = z.infer<typeof decisionInput>
export type Receipt = Decision & { sha256: string, decidedAt: string }
export interface Published {
  id: string
  number: string
  revision: number
  sha256: string
  publishedAt: string
  active: boolean
  receipt: Receipt | null
  expires: string | null
}
export interface GuestReview {
  id: string
  snapshot: Snapshot
  sha256: string
  receipt: Receipt | null
}
