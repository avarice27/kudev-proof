import { currentUser, localApi } from '../services/context'
import { listWorkspaces } from '../domain/workspaces'

export default localApi(async (event, context) => {
  const user = await currentUser(event, context)
  return { name: user.name, workspaces: await listWorkspaces(context.db, user.id) }
})
