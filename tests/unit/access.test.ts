import { it, expect } from 'vitest'
import { allows, invitationInput, preferences, registration } from '../../shared/access'
import { databaseConfig } from '../../server/db/connect'

it('allows passwords from 10 through 128 characters', () => {
  const password = registration.shape.password
  expect(password.safeParse('a'.repeat(9)).success).toBe(false)
  expect(password.safeParse('a'.repeat(10)).success).toBe(true)
  expect(password.safeParse('a'.repeat(128)).success).toBe(true)
  expect(password.safeParse('a'.repeat(129)).success).toBe(false)
})

it('restricts team and settings changes to owners', () => {
  expect(allows('owner', 'team')).toBe(true)
  expect(allows('manager', 'team')).toBe(false)
  expect(allows('manager', 'settings')).toBe(false)
  expect(allows('manager', 'review')).toBe(true)
  expect(allows('technician', 'review')).toBe(false)
})

it('rejects role escalation and unexpected workspace settings', () => {
  expect(invitationInput.safeParse({ email: 'new@example.test', role: 'owner' }).success).toBe(false)
  expect(preferences.safeParse({ timeZone: 'UTC', locale: 'en', role: 'owner' }).success).toBe(false)
  expect(preferences.safeParse({ timeZone: 'GMT+10', locale: 'en' }).success).toBe(false)
})

it('rejects nonlocal, ambiguous and mismatched database targets', () => {
  const local = 'postgres://kudev:dummy@127.0.0.1:55432/kudev_local'
  for (const value of [undefined, local + '?host=other', local.replace('127.0.0.1', 'other')]) {
    expect(() => databaseConfig('local', value)).toThrow()
  }
  expect(() => databaseConfig('test', local)).toThrow()
})
