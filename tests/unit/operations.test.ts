import { expect, it } from 'vitest'
import { emptyCapture, missingFields, templateInput, timeError, toInstant, wallTime } from '../../shared/operations'

const template = templateInput.parse({ version: 1, checks: ['drain'], title: 'AC', requireNotes: true })

it('rejects unsupported, empty and duplicate template items', () => {
  for (const checks of [[], ['script'], ['filter', 'filter']]) {
    expect(templateInput.safeParse({ ...template, checks }).success).toBe(false)
  }
})

it('requires reasons, notes and issue follow-up on the correct unit', () => {
  const unit = emptyCapture('AC-03', template)
  expect(missingFields(unit, template)).toEqual(['drain', 'notes'])
  unit.answers.drain = { result: 'na', reason: ' ' }
  unit.notes = 'Room'
  expect(missingFields(unit, template)).toEqual(['drain-reason'])
  unit.answers.drain = { result: 'issue', reason: 'Blocked' }
  expect(missingFields(unit, template)).toEqual(['followUp'])
  unit.followUp = 'Flush drain'
  expect(missingFields(unit, template)).toEqual([])
})

it('uses workspace time and enforces chronological completion', () => {
  const arrival = toInstant('2026-01-02T00:30', 'Asia/Jakarta')
  expect(arrival).toBe('2026-01-01T17:30:00.000Z')
  expect(wallTime(arrival, 'Asia/Jayapura')).toBe('2026-01-02T02:30')
  expect(timeError({ arrival, completion: '2026-01-01T16:00:00Z', units: [] })).toBe('completion')
})
