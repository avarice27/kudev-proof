import { and, eq } from 'drizzle-orm'
import { connect } from '../server/db/connect'
import { client, invitation, membership, plan, site, templateVersion, unit, workspace } from '../server/db/schema'
import { issueInvite } from '../server/domain/invitations'
import { sandbox } from '../server/services/mail'
import { stagingEnabled, tiers } from '../shared/pilot'

const db = await connect(stagingEnabled() ? 'staging' : 'local')
try {
  await db.transaction(async tx => {
    const [demo] = await tx.insert(workspace).values({ slug: 'nusa-demo', name: 'Nusa Service Demo' })
      .onConflictDoUpdate({ target: workspace.slug, set: { name: 'Nusa Service Demo' } }).returning()
    if (!demo) throw new Error('Missing demo workspace')
    const workspaceId = demo.id
    await tx.insert(plan).values({
      workspaceId, reportLimit: tiers.trial.reportLimit, byteLimit: tiers.trial.byteLimit,
      validUntil: new Date(Date.now() + 30 * 86400000),
    }).onConflictDoNothing()
    const [first] = await tx.insert(templateVersion).values({
      workspaceId, version: 1,
      config: { title: 'Perawatan AC', version: 1, checks: ['filter', 'coil', 'drain'], requireNotes: false },
    }).onConflictDoNothing().returning()
    if (first) {
      const [customer] = await tx.insert(client).values({ workspaceId, name: 'Maple Office Demo', detail: 'Demo' }).returning()
      const [office] = await tx.insert(site).values({
        workspaceId, clientId: customer!.id, name: 'Maple Office', detail: 'Lantai 2',
      }).returning()
      await tx.insert(unit).values(['Lobi', 'Ruang kerja', 'Ruang rapat'].map((detail, index) => ({
        workspaceId, siteId: office!.id, name: 'AC-0' + (index + 1), detail,
      })))
    }
    const owners = await tx.select().from(membership)
      .where(and(eq(membership.workspaceId, demo.id), eq(membership.role, 'owner')))
    if (owners.length) return
    await tx.delete(invitation).where(and(eq(invitation.workspaceId, demo.id), eq(invitation.role, 'owner')))
    await issueInvite(tx, sandbox, demo.id, 'owner@example.test', 'owner')
  })
} finally {
  await db.$client.end()
}
