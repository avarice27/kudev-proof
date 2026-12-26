import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { photo } from '../../db/schema'
import { photoFields } from '../../domain/photos'
import { loadMedia } from '../../services/media'
import { authorizeGuest } from '../../domain/guests'
import { AccessError } from '../../domain/workspaces'
import { localApi } from '../../services/context'
import { sessionFor } from '../../services/guest'

export default localApi(async (event, { db }) => db.transaction(async tx => {
  const { id, reportId } = z.object({ id: z.uuid(), reportId: z.uuid() }).parse(getQuery(event))
  const { grant, review } = await authorizeGuest(tx, sessionFor(event), reportId)
  if (!review.snapshot.units.some(unit => Object.values(unit.photos).includes(id))) throw new AccessError(404)
  const [row] = await tx.select(photoFields).from(photo)
    .where(and(eq(photo.workspaceId, grant.workspaceId), eq(photo.id, id)))
  if (!row) throw new AccessError(404)
  setResponseHeader(event, 'Content-Type', 'image/jpeg')
  return loadMedia('photo', row)
}))
