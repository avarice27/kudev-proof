import { and, desc, eq, isNotNull } from 'drizzle-orm'
import { visitQuery } from '../../../../shared/operations'
import { report } from '../../../db/schema'
import { listVisits } from '../../../domain/visits'
import { operationsApi } from '../../../services/operations'

function cell(value: string) {
  const safe = /^[\s]*[=+\-@]/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export default operationsApi('management', async (event, db, actor) => {
  const query = visitQuery.parse(getQuery(event))
  const { rows } = await listVisits(db, actor, query)
  const lines = [['Visit', 'Client', 'Site', 'Planned UTC', 'Status', 'Report', 'Revision', 'SHA256']]
  for (const row of rows) {
    const versions = await db.select({ number: report.number, revision: report.revision, hash: report.sha256 }).from(report)
      .where(and(eq(report.workspaceId, actor.workspaceId), eq(report.visitId, row.id), isNotNull(report.publishedAt)))
      .orderBy(desc(report.revision))
    const visit = [row.id, row.client, row.site, row.plannedAt.toISOString(), row.state]
    if (!versions.length) lines.push([...visit, '', '', ''])
    for (const version of versions) lines.push([...visit, version.number, String(version.revision), version.hash!])
  }
  setResponseHeaders(event, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="visits.csv"' })
  return lines.map(line => line.map(cell).join(',')).join('\r\n')
})
