import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { connect } from '../server/db/connect'
import { stagingEnabled } from '../shared/pilot'

const db = await connect(stagingEnabled() ? 'staging' : 'local')
try {
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
} finally {
  await db.$client.end()
}
