import { z } from 'zod'

export const checks = ['filter', 'coil', 'drain'] as const
export const results = ['ok', 'issue', 'na'] as const
export const rooms = ['lobby', 'workspace', 'meeting'] as const
export const phases = ['before', 'after'] as const
export type Locale = 'id' | 'en'
export type Result = typeof results[number]

const answer = z.object({
  result: z.enum(results).nullable(),
  reason: z.string().max(120),
}).superRefine(({ result, reason }, context) => {
  if (!result) {
    context.addIssue({ code: 'custom', path: ['result'], message: 'chooseResult' })
  } else if (result !== 'ok' && !reason.trim()) {
    context.addIssue({ code: 'custom', path: ['reason'], message: 'needReason' })
  }
})

const unitSchema = z.object({
  id: z.string(),
  room: z.enum(rooms),
  answers: z.record(z.enum(checks), answer),
  followUp: z.string().max(160),
}).superRefine((unit, context) => {
  if (hasIssue(unit) && !unit.followUp.trim()) {
    context.addIssue({ code: 'custom', path: ['followUp'], message: 'needAction' })
  }
})

export type Unit = z.infer<typeof unitSchema>

export function hasIssue(unit: Unit) {
  return checks.some(key => unit.answers[key].result === 'issue')
}

export function unitResult(unit: Unit): Result | null {
  if (!complete(unit)) return null
  if (hasIssue(unit)) return 'issue'
  return checks.every(key => unit.answers[key].result === 'na') ? 'na' : 'ok'
}

export function errorsFor(unit: Unit) {
  const parsed = unitSchema.safeParse(unit)
  const errors: Record<string, string> = {}
  for (const problem of parsed.error?.issues ?? []) {
    errors[problem.path.join('-')] = problem.code === 'custom' ? problem.message : 'invalid'
  }
  return errors
}

export function complete(unit: Unit) {
  return unitSchema.safeParse(unit).success
}

export function demoUnits(): Unit[] {
  return rooms.map((room, index) => ({
    id: 'AC-0' + (index + 1),
    room,
    answers: {
      filter: { result: 'ok', reason: '' },
      coil: { result: 'ok', reason: '' },
      drain: room === 'meeting'
        ? { result: 'issue', reason: 'Aliran pembuangan lambat.' }
        : { result: 'ok', reason: '' },
    },
    followUp: room === 'meeting' ? 'Bersihkan saluran dan uji aliran kembali.' : '',
  }))
}

export function visitDate(locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
  }).format(new Date('2026-12-24T03:30:00Z'))
}
