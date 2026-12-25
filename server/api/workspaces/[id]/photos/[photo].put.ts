import { z } from 'zod'
import { finishPhoto, normalize, pendingPhoto } from '../../../../domain/photos'
import { AccessError } from '../../../../domain/workspaces'
import { memberApi } from '../../../../services/operations'
import { quarantine } from '../../../../services/quarantine'

export default memberApi('visits', async (event, transact) => {
  const id = z.uuid().parse(getRouterParam(event, 'photo'))
  const row = await transact((tx, actor) => pendingPhoto(tx, actor, id))
  const remote = quarantine()
  if (Number(getHeader(event, 'content-length')) !== (remote ? 0 : row.originalSize)) throw new AccessError(422)
  const bytes = remote ? await remote.read(id, row.originalSize) : await readRawBody(event, false)
  if (!bytes || bytes.length !== row.originalSize) throw new AccessError(422)
  const jpeg = await normalize(bytes, row.mime)
  return transact((tx, actor) => finishPhoto(tx, actor, id, jpeg))
}, true)
