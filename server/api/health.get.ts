import { sql } from 'drizzle-orm'
import { localApi } from '../services/context'

export default localApi(async (_, { db }) => {
  await db.execute(sql`select 1 from "plan" limit 1`)
  return { ok: true }
})
