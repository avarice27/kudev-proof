import { mockEvent } from 'h3'
import { afterEach, expect, it, vi } from 'vitest'
import { guestSessionBudget, withinBudget } from '../../server/services/budget'

function request(peer: string, headers: Record<string, string> = {}, path = '/api/guest') {
  const event = mockEvent(path, { headers })
  Object.assign(event.req, { ip: peer })
  return event
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

it('isolates anonymous reads from exchanges, guest sessions and other peers', () => {
  vi.useFakeTimers()
  const peer = '192.0.2.1'
  const read = request(peer)
  for (let i = 0; i < 60; i++) expect(withinBudget(read)).toBe(true)
  expect(withinBudget(request(peer, { 'x-real-ip': '192.0.2.2' }))).toBe(false)
  expect(withinBudget(request('192.0.2.2'))).toBe(true)
  expect(withinBudget(request(peer, {}, '/api/guest/exchange'))).toBe(true)
  expect(withinBudget(request(peer, { cookie: 'kp-review=fixture' }))).toBe(true)
  for (let i = 0; i < 120; i++) expect(guestSessionBudget('first')).toBe(true)
  expect(guestSessionBudget('first')).toBe(false)
  expect(guestSessionBudget('second')).toBe(true)
  vi.advanceTimersByTime(60000)
  expect(withinBudget(read)).toBe(true)
  expect(guestSessionBudget('first')).toBe(true)
})

it('accepts proxy client addresses only from the configured staging loopback gateway', () => {
  vi.stubEnv('APP_ENV', 'staging')
  vi.stubEnv('TRUST_LOOPBACK_PROXY', 'true')
  const first = request('127.0.0.1', { 'x-real-ip': '192.0.2.3' }, '/api/guest/exchange')
  for (let i = 0; i < 30; i++) expect(withinBudget(first)).toBe(true)
  expect(withinBudget(first)).toBe(false)
  expect(withinBudget(request('127.0.0.1', { 'x-real-ip': '192.0.2.4' }, '/api/guest/exchange'))).toBe(true)
  expect(withinBudget(request('192.0.2.3', { 'x-real-ip': '192.0.2.4' }, '/api/guest/exchange'))).toBe(false)
})
