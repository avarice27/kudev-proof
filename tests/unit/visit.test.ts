import { describe, expect, it } from 'vitest'
import { complete, demoUnits, errorsFor, hasIssue, unitResult, visitDate } from '../../shared/visit'

describe('visit review', () => {
  it('starts with two clear units and one drainage issue', () => {
    const units = demoUnits()
    expect(units.map(unit => unit.id)).toEqual(['AC-01', 'AC-02', 'AC-03'])
    expect(units.map(hasIssue)).toEqual([false, false, true])
    expect(units[2]!.answers.drain.result).toBe('issue')
    expect(units.every(complete)).toBe(true)
  })

  it('requires a result for every item', () => {
    const unit = demoUnits()[0]!
    unit.answers.filter.result = null
    expect(errorsFor(unit)).toEqual({ 'answers-filter-result': 'chooseResult' })
  })

  it('requires a reason for N/A without requiring follow-up', () => {
    const unit = demoUnits()[0]!
    unit.answers.coil = { result: 'na', reason: '   ' }
    expect(errorsFor(unit)).toEqual({ 'answers-coil-reason': 'needReason' })
    unit.answers.coil.reason = 'Sealed'
    expect(complete(unit)).toBe(true)
  })

  it('associates both missing fields with the affected unit', () => {
    const unit = demoUnits()[2]!
    unit.answers.drain.reason = ' '
    unit.followUp = ''
    expect(errorsFor(unit)).toEqual({ 'answers-drain-reason': 'needReason', followUp: 'needAction' })
    unit.answers.drain.result = 'ok'
    expect(complete(unit)).toBe(true)
    expect(hasIssue(unit)).toBe(false)
  })

  it('bounds print content even for non-form input', () => {
    const unit = demoUnits()[2]!
    unit.followUp = 'a'.repeat(161)
    expect(complete(unit)).toBe(false)
  })

  it('does not count a fully skipped unit as OK', () => {
    const unit = demoUnits()[0]!
    for (const item of Object.values(unit.answers)) {
      item.result = 'na'
      item.reason = 'Not installed'
    }
    expect(unitResult(unit)).toBe('na')
  })

  it('formats Jakarta local time in both languages', () => {
    expect(visitDate('id')).toContain('10.30')
    expect(visitDate('en')).toContain('10:30')
  })
})
