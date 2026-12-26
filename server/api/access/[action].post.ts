import { z } from 'zod'
import { registration } from '../../../shared/access'
import { AccessError } from '../../domain/workspaces'
import { redeem } from '../../domain/invitations'
import { currentUser, localApi, sessionHeaders } from '../../services/context'
import { deliver } from '../../services/mail'

const token = z.string().min(1).max(2048)
const email = z.email().max(254).toLowerCase()
const password = registration.shape.password

// Only these operations are public. Never mount the unrestricted sign-up handler.
export default localApi(async (event, context) => {
  const action = getRouterParam(event, 'action')
  const body: unknown = await readBody(event)
  const { auth, db, origin } = context
  const headers = sessionHeaders(event)
  switch (action) {
    case 'register': {
      const { token, ...applicant } = registration.parse(body)
      await redeem(db, token, applicant, deliver, origin, process.env.BETTER_AUTH_SECRET)
      break
    }
    case 'accept': {
      const user = await currentUser(event, context)
      const { token } = registration.pick({ token: true }).parse(body)
      await redeem(db, token, { email: user.email, userId: user.id }, deliver, origin)
      break
    }
    case 'verify':
      await auth.api.verifyEmail({ query: z.object({ token }).strict().parse(body) })
      break
    case 'recover':
      await auth.api.requestPasswordReset({ body: z.object({ email }).strict().parse(body) })
      break
    case 'reset':
      await auth.api.resetPassword({ body: z.object({ token, newPassword: password }).strict().parse(body) })
      break
    case 'login':
    case 'logout': {
      const result = action === 'login'
        ? await auth.api.signInEmail({ body: z.object({ email, password }).strict().parse(body), headers, returnHeaders: true })
        : await auth.api.signOut({ headers, returnHeaders: true })
      for (const cookie of result.headers.getSetCookie()) appendResponseHeader(event, 'set-cookie', cookie)
      break
    }
    default: throw new AccessError(404)
  }
  return { ok: true }
})
