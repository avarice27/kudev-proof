import { z } from 'zod'
import { checks, results } from './visit'

export const pageSize = 10
export const paging = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  search: z.string().trim().max(100).default(''),
})
const label = z.string().trim().min(1).max(100)
export const catalogQuery = paging.extend({
  kind: z.enum(['client', 'site', 'unit']),
  parent: z.uuid().optional(),
  archived: z.enum(['yes', 'no']).default('no'),
}).strict()
export const recordInput = z.object({
  kind: catalogQuery.shape.kind,
  parent: z.uuid().optional(),
  id: z.uuid().optional(),
  name: label,
  detail: z.string().trim().max(160),
  archived: z.boolean(),
}).strict()
export type CatalogRow = { id: string, name: string, detail: string, archived: boolean }
export type CatalogQuery = z.infer<typeof catalogQuery>
export type Page<T> = { rows: T[], more: boolean }

export const states = ['draft', 'assigned', 'in_progress', 'submitted', 'changes_requested', 'cancelled', 'published'] as const
export type VisitState = typeof states[number]
export interface VisitSummary {
  id: string
  client: string
  site: string
  plannedAt: string
  state: VisitState
  assignedTo: string | null
  technician: string | null
  lock: number
}
export interface VisitListItem extends VisitSummary {
  total: number
  completed: number
  issues: number
}
export interface VisitDetail extends VisitSummary {
  address: string
  config: Template
  staff: { id: string, name: string }[]
  units: { name: string, room: string, capture: Capture, photos: Partial<Record<'before' | 'after', string>> }[]
  reason?: string
  arrival: string | null
  completion: string | null
}
export const templateInput = z.object({
  title: label,
  checks: z.array(z.enum(checks)).min(1).max(checks.length).refine(list => new Set(list).size === list.length),
  requireNotes: z.boolean(),
  version: z.int().min(0),
}).strict()
export type Template = z.infer<typeof templateInput>

const unitIds = z.array(z.uuid()).min(1).max(20).refine(list => new Set(list).size === list.length)
export const newVisit = z.object({
  siteId: z.uuid(),
  unitIds,
  templateId: z.uuid(),
  plannedAt: z.iso.datetime(),
}).strict()
export const visitQuery = paging.extend({
  state: z.enum(states).optional(),
  date: z.iso.date().optional(),
}).strict()
export const unitCapture = z.object({
  id: z.uuid(),
  answers: z.partialRecord(z.enum(checks), z.object({
    result: z.enum(results).nullable(),
    reason: z.string().max(120),
  }).strict()),
  followUp: z.string().max(160),
  notes: z.string().max(300),
}).strict()
export type Capture = z.infer<typeof unitCapture>
export const captureInput = z.object({
  units: z.array(unitCapture).min(1).max(20),
  arrival: z.iso.datetime().nullable(),
  completion: z.iso.datetime().nullable(),
}).strict()
export type Draft = z.infer<typeof captureInput>

const lock = z.int().positive()
export const transition = z.discriminatedUnion('action', [
  z.object({ action: z.literal('assign'), lock, technician: z.uuid() }).strict(),
  z.object({ action: z.literal('cancel'), lock }).strict(),
  z.object({ action: z.literal('return'), lock, reason: z.string().trim().min(1).max(300) }).strict(),
  z.object({ action: z.enum(['save', 'submit']), lock, draft: captureInput }).strict(),
])
export type Change = z.infer<typeof transition>

export function emptyCapture(id: string, template: Template): Capture {
  return {
    id, notes: '', followUp: '',
    answers: Object.fromEntries(template.checks.map(key => [key, { result: null, reason: '' }])),
  }
}

export function missingFields(unit: Capture, template: Template) {
  const fields: string[] = []
  let issue = false
  for (const key of template.checks) {
    const answer = unit.answers[key]
    if (!answer?.result) fields.push(key)
    else if (answer.result !== 'ok' && !answer.reason.trim()) fields.push(key + '-reason')
    if (answer?.result === 'issue') issue = true
  }
  if (issue && !unit.followUp.trim()) fields.push('followUp')
  if (template.requireNotes && !unit.notes.trim()) fields.push('notes')
  return fields
}

export function timeError(draft: Draft) {
  if (!draft.arrival) return 'arrival'
  if (!draft.completion || Date.parse(draft.completion) < Date.parse(draft.arrival)) return 'completion'
}

// All supported workspace zones have fixed offsets, independent of browser location.
export function toInstant(local: string, zone: string) {
  const offsets: Record<string, string> = {
    'Asia/Jakarta': '+07:00', 'Asia/Makassar': '+08:00', 'Asia/Jayapura': '+09:00', UTC: 'Z',
  }
  return new Date(local + offsets[zone]).toISOString()
}

export function wallTime(value: string, zone: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone, dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(value)).replace(' ', 'T')
}
