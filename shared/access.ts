import { z } from 'zod'

export const roles = ['owner', 'manager', 'technician'] as const
export type Role = typeof roles[number]
export const timeZones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'UTC'] as const
export const preferences = z.object({
  locale: z.enum(['id', 'en']),
  timeZone: z.enum(timeZones),
}).strict()
export const invitationInput = z.object({
  email: z.email().max(254).toLowerCase(),
  role: z.enum(['manager', 'technician']),
}).strict()
export const minPasswordLength = 10
export const registration = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  name: z.string().trim().min(1).max(80),
  password: z.string().min(minPasswordLength).max(128),
}).strict()

export function allows(role: Role, action: 'team' | 'settings' | 'review') {
  return role === 'owner' || (role === 'manager' && action === 'review')
}
