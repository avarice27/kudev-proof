import { sql } from 'drizzle-orm'
import { localApi } from '../services/context'

export default localApi(async (_, { db }) => {
  await db.execute(sql`select
    (select sha256 from photo limit 0),
    (select used from request_budget limit 0),
    (select tier from plan limit 0)`)
  return { ok: true }
})
