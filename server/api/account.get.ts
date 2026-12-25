import { currentUser, localApi } from '../services/context'
import { listWorkspaces } from '../domain/workspaces'

export default localApi(async (event, context) => {
  const user = await currentUser(event, context)
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="account.json"')
  return {
    name: user.name, email: user.email, createdAt: user.createdAt,
    workspaces: await listWorkspaces(context.db, user.id),
  }
})
