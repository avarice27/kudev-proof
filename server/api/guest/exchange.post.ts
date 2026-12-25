import { z } from 'zod'
import { exchange } from '../../domain/guests'
import { localApi } from '../../services/context'
import { guestCookie } from '../../services/guest'

export default localApi(async (event, { db }) => {
  deleteCookie(event, guestCookie, { path: '/api/guest' })
  const { token } = z.object({ token: z.string().max(100) }).strict().parse(await readBody(event))
  const session = await db.transaction(tx => exchange(tx, token))
  setCookie(event, guestCookie, session, {
    httpOnly: true, secure: true, sameSite: 'strict', path: '/api/guest', maxAge: 1800,
  })
  return { ok: true }
})
