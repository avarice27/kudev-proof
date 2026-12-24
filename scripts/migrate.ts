import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { connect } from '../server/db/connect'

const db = await connect('local')
try {
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
} finally {
  await db.$client.end()
}
