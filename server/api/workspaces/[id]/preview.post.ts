import { publishInput } from '../../../../shared/reports'
import { preview } from '../../../domain/reports'
import { memberApi } from '../../../services/operations'
import { renderPdf } from '../../../services/pdf'
import { pdfResponse } from '../../../services/pdfResponse'

export default memberApi('management', async (event, transact) => {
  const settings = publishInput.parse(await readBody(event))
  const draft = await transact((db, actor) => preview(db, actor, settings))
  const data = await renderPdf(draft.snapshot, draft.photos)
  setResponseHeaders(event, { 'Content-Type': 'application/pdf', 'X-Approval': draft.approval })
  return pdfResponse(data)
})
