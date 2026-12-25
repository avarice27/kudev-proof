export const tiers = {
  trial: { reportLimit: 10, byteLimit: 256 * 1024 ** 2, seats: 3 },
  starter: { reportLimit: 100, byteLimit: 512 * 1024 ** 2, seats: 3 },
  team: { reportLimit: 300, byteLimit: 1024 ** 3, seats: 10 },
}

export function stagingEnabled() {
  return process.env.APP_ENV === 'staging' && process.env.STAGING_GATE === 'fictional-only'
    && /^https:\/\/staging\.[a-z0-9.-]+$/.test(process.env.APP_BASE_URL ?? '')
    && ['database', 'r2'].includes(process.env.UPLOAD_MODE ?? '')
}
