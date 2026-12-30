import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import * as schema from './schema'
import { stagingEnabled } from '../../shared/pilot'
import { productionConfig } from '../services/production'

type Target = 'local' | 'test' | 'staging'

export function databaseConfig(target: Target, value?: string) {
  const port = { local: 55432, test: 55433, staging: 55434 }[target]
  const database = 'kudev_' + target
  const pattern = new RegExp('^postgres://kudev:([a-zA-Z0-9_-]+)@127\\.0\\.0\\.1:' + port + '/' + database + '$')
  const password = pattern.exec(value ?? '')?.[1]
  if (!password || process.env.APP_ENV === 'production') {
    throw new Error('Expected an isolated KudevProof loopback database')
  }
  return { host: '127.0.0.1', port, database, user: 'kudev', password }
}

export async function connect(target: Target | 'production') {
  if (target === 'local' && process.env.APP_ENV !== 'local') throw new Error('Local mode required')
  if (target === 'staging' && !stagingEnabled()) throw new Error('Staging gate closed')
  const config = target === 'production' ? productionConfig().database : databaseConfig(target, {
    test: process.env.TEST_DATABASE_URL, local: process.env.DATABASE_URL, staging: process.env.STAGING_DATABASE_URL,
  }[target])
  const pool = new Pool({
    ...config, max: target === 'production' ? 3 : 8,
    connectionTimeoutMillis: target === 'production' ? 10000 : 3000,
  })
  pool.on('error', () => console.error('Idle database connection closed'))
  try {
    const result = await pool.query('select current_database() as db, current_user as username')
    if (result.rows[0].db !== config.database || result.rows[0].username !== config.user) {
      throw new Error('Unexpected database target')
    }
    if (target === 'production' && process.env.UPLOAD_MODE === 'neon') {
      const branch = await pool.query("select current_setting('neon.branch_id') as id")
      if (branch.rows[0]?.id !== process.env.NEON_BRANCH_ID) throw new Error('Unexpected Neon branch')
    }
    return drizzle(pool, { schema })
  } catch {
    await pool.end()
    throw new Error('Cannot verify the configured database')
  }
}
export type Database = Awaited<ReturnType<typeof connect>>
