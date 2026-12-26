import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { report } from '../../db/schema'
import { reportFields } from '../../domain/reports'
import { loadMedia } from '../../services/media'
import { authorizeGuest } from '../../domain/guests'
import { AccessError } from '../../domain/workspaces'
import { localApi } from '../../services/context'
import { sessionFor } from '../../services/guest'
import { pdfResponse } from '../../services/pdfResponse'

export default localApi(async (event, { db }) => db.transaction(async tx => {
  const id = z.uuid().parse(getQuery(event).id)
  const { grant } = await authorizeGuest(tx, sessionFor(event), id)
  const [row] = await tx.select(reportFields).from(report)
    .where(and(eq(report.workspaceId, grant.workspaceId), eq(report.id, id)))
  if (!row) throw new AccessError(404)
  const mode = getQuery(event).download === 'yes' ? 'attachment' : 'inline'
  setResponseHeaders(event, { 'Content-Type': 'application/pdf', 'Content-Disposition': mode + '; filename="' + row.number + '.pdf"' })
  return pdfResponse(await loadMedia('report', row))
}))
