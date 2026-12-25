import { z } from 'zod'
import { download } from '../../../../domain/reports'
import { operationsApi } from '../../../../services/operations'

export default operationsApi('management', async (event, db, actor) => {
  const pdf = await download(db, actor, z.uuid().parse(getRouterParam(event, 'report')))
  setResponseHeaders(event, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + pdf.number + '.pdf"' })
  return pdf.data
})
