import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { connect } from '../server/db/connect'
import { plan, workspace } from '../server/db/schema'
import { usage } from '../server/domain/usage'
import { stagingEnabled, tiers } from '../shared/pilot'

const [slug, tier, expiry] = z.tuple([
  z.string().min(1), z.enum(['trial', 'starter', 'team']), z.iso.datetime(),
]).parse(process.argv.slice(2))
const db = await connect(stagingEnabled() ? 'staging' : 'local')
try {
  await db.transaction(async tx => {
    const [row] = await tx.select().from(workspace).where(eq(workspace.slug, slug)).for('update')
    if (!row) throw new Error('Unknown workspace')
    const current = await usage(tx, row.id)
    const { reportLimit, byteLimit, seats } = tiers[tier]
    if (current && (current.technicians > seats || current.bytes + current.reserved > byteLimit)) {
      throw new Error('Existing usage exceeds requested tier')
    }
    const values = { tier, validUntil: new Date(expiry), reportLimit, byteLimit }
    await tx.insert(plan).values({ workspaceId: row.id, ...values })
      .onConflictDoUpdate({ target: plan.workspaceId, set: values })
  })
} finally {
  await db.$client.end()
}
