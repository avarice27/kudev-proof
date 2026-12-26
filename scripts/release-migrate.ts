import { Client } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { neonConfig } from '../server/services/production'

// Manual operator command. The application and build never receive the owner URL.
async function migrateRelease() {
  const [branch, endpoint] = process.argv.slice(2)
  if (process.env.CI || process.env.VERCEL || process.env.APP_ENV !== 'production'
    || !branch?.match(/^br-[a-z0-9-]+$/) || branch !== process.env.NEON_BRANCH_ID
    || !endpoint || endpoint !== process.env.NEON_ENDPOINT_ID) {
    throw new Error('Confirm the Neon branch and direct endpoint outside CI')
  }
  const config = neonConfig(process.env, true)
  const client = new Client({ ...config, connectionTimeoutMillis: 10000 })
  try {
    await client.connect()
    const { rows: [target] } = await client.query(`
      select current_database() as db, current_user as username, current_setting('neon.branch_id') as branch
    `)
    if (target.db !== config.database || target.username !== config.user || target.branch !== branch) {
      throw new Error('Unexpected database target')
    }
    const { rows: [role] } = await client.query(`
      select rolname from pg_roles where rolname = 'kudev_app'
      and not (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls)
      and not exists (select 1 from pg_auth_members where member = pg_roles.oid)
      and not has_schema_privilege(rolname, 'public', 'CREATE')
    `)
    if (!role) throw new Error('Restricted runtime role required')
    await client.query('select pg_advisory_lock(537050)')
    await migrate(drizzle(client), { migrationsFolder: 'server/db/migrations' })
    await client.query('grant usage on schema public to kudev_app')
    await client.query('grant select, insert, update, delete on all tables in schema public to kudev_app')
    console.info('KudevProof migrations and grants applied')
  } finally {
    await client.end()
  }
}

try {
  await migrateRelease()
} catch {
  console.error('Release migration failed. Verify the target, restricted role, migration history and grants.')
  process.exitCode = 1
}
