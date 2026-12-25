import { getCookie, type H3Event } from 'h3'
import { AccessError } from '../domain/workspaces'

export const guestCookie = 'kp-review'
export function sessionFor(event: H3Event) {
  const value = getCookie(event, guestCookie)
  if (!value) throw new AccessError(404)
  return value
}
