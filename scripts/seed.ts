import { and, eq } from 'drizzle-orm'
import { connect } from '../server/db/connect'
import { invitation, membership, workspace } from '../server/db/schema'
import { issueInvite } from '../server/domain/invitations'
import { sandbox } from '../server/services/mail'

const db = await connect('local')
try {
  await db.transaction(async tx => {
    const [demo] = await tx.insert(workspace).values({ slug: 'nusa-demo', name: 'Nusa Service Demo' })
      .onConflictDoUpdate({ target: workspace.slug, set: { name: 'Nusa Service Demo' } }).returning()
    if (!demo) throw new Error('Missing demo workspace')
    const owners = await tx.select().from(membership)
      .where(and(eq(membership.workspaceId, demo.id), eq(membership.role, 'owner')))
    if (owners.length) return
    await tx.delete(invitation).where(and(eq(invitation.workspaceId, demo.id), eq(invitation.role, 'owner')))
    await issueInvite(tx, sandbox, demo.id, 'owner@example.test', 'owner')
  })
} finally {
  await db.$client.end()
}
