import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import * as schema from './schema'

export function databaseConfig(target: 'local' | 'test', value?: string) {
  const port = target === 'test' ? 55433 : 55432
  const database = 'kudev_' + target
  const pattern = new RegExp('^postgres://kudev:([a-zA-Z0-9_-]+)@127\\.0\\.0\\.1:' + port + '/' + database + '$')
  const password = pattern.exec(value ?? '')?.[1]
  if (!password || process.env.APP_ENV === 'production') {
    throw new Error('Expected an isolated KudevProof loopback database')
  }
  return { host: '127.0.0.1', port, database, user: 'kudev', password }
}

export async function connect(target: 'local' | 'test') {
  if (target === 'local' && process.env.APP_ENV !== 'local') throw new Error('Local mode required')
  const config = databaseConfig(target, target === 'test' ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL)
  const pool = new Pool({ ...config, max: 8, connectionTimeoutMillis: 3000 })
  try {
    const result = await pool.query('select current_database() as db, current_user as username')
    if (result.rows[0].db !== config.database || result.rows[0].username !== config.user) {
      throw new Error('Unexpected database target')
    }
    return drizzle(pool, { schema })
  } catch {
    await pool.end()
    throw new Error('Cannot verify local database. Check Docker and environment settings.')
  }
}
export type Database = Awaited<ReturnType<typeof connect>>
