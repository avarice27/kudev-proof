import { z } from 'zod'
import { connect } from '../server/db/connect'
import { plan, templateVersion, workspace } from '../server/db/schema'
import { issueInvite, resendOwnerInvite } from '../server/domain/invitations'
import { deliver } from '../server/services/mail'
import { tiers } from '../shared/pilot'

// Provision one approved workspace. A duplicate slug must never grant ownership.
async function inviteOwner() {
  const { OWNER_EMAIL: email, WORKSPACE_NAME: name, WORKSPACE_SLUG: slug } = z.object({
    OWNER_EMAIL: z.email().toLowerCase().refine(value => !value.endsWith('.test')),
    WORKSPACE_NAME: z.string().trim().min(1).max(80),
    WORKSPACE_SLUG: z.string().regex(/^[a-z0-9-]{1,60}$/),
  }).parse(process.env)
  const resend = process.argv[3] === '--resend-expired'
  if (process.env.CI || process.env.VERCEL || process.argv[2] !== slug || process.argv.length !== (resend ? 4 : 3)) {
    throw new Error('Confirm workspace slug')
  }
  const db = await connect('production')
  try {
    if (resend) {
      await resendOwnerInvite(db, deliver, slug, name, email)
      return
    }
    await db.transaction(async tx => {
      const [created] = await tx.insert(workspace).values({ name, slug }).returning()
      const workspaceId = created!.id
      const { reportLimit, byteLimit } = tiers.trial
      await tx.insert(plan).values({
        workspaceId, reportLimit, byteLimit, validUntil: new Date(Date.now() + 30 * 86400000),
      })
      await tx.insert(templateVersion).values({
        workspaceId, version: 1,
        config: { title: 'Perawatan AC', version: 1, checks: ['filter', 'coil', 'drain'], requireNotes: false },
      })
      await issueInvite(tx, deliver, workspaceId, email, 'owner')
    })
  } finally {
    await db.$client.end()
  }
}

try {
  await inviteOwner()
} catch {
  console.error('Owner invitation failed. Check the approved workspace, environment and email delivery.')
  process.exitCode = 1
}
