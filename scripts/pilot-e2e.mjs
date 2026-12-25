import assert from 'node:assert/strict'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { eq, inArray } from 'drizzle-orm'
import { connect } from '../server/db/connect.ts'
import { workspace, plan, user, membership } from '../server/db/schema.ts'
import { issueInvite, redeem } from '../server/domain/invitations.ts'
import { tiers } from '../shared/pilot.ts'
import './photos.mjs'

const origin = 'https://staging.example.test'
assert.equal(process.env.APP_BASE_URL, origin)
assert.equal(process.env.UPLOAD_MODE, 'database')
const base = 'http://127.0.0.1:3105'
const db = await connect('staging')
const id = randomUUID()
const other = randomUUID()
const prefix = '/api/workspaces/' + id + '/'
const users = []

async function request(path, cookie = '', body, expected = 200) {
  const binary = Buffer.isBuffer(body)
  const response = await fetch(base + path, {
    method: binary ? 'PUT' : body ? 'POST' : 'GET',
    headers: { cookie, origin, 'content-type': binary ? 'application/octet-stream' : 'application/json' },
    body: binary ? body : JSON.stringify(body), redirect: 'error',
  })
  assert.equal(response.status, expected, path + ' returned ' + response.status)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.match(response.headers.get('x-robots-tag'), /noindex/)
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  return response
}

function cookieFrom(response) {
  const cookie = response.headers.getSetCookie().at(-1)
  assert.ok(cookie && /httponly/i.test(cookie) && /secure/i.test(cookie), 'Expected private cookie')
  return cookie.split(';')[0]
}

async function member(role) {
  const email = randomUUID() + '@example.test'
  const password = randomBytes(32).toString('hex')
  let token
  const sink = async (_, __, value) => { token = value }
  await issueInvite(db, sink, id, email, role)
  await redeem(db, token, { name: 'Demo ' + role, password }, sink, origin, process.env.BETTER_AUTH_SECRET)
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email))
  users.push(row.id)
  await request('/api/access/verify', '', { token })
  return { id: row.id, cookie: cookieFrom(await request('/api/access/login', '', { email, password })) }
}

try {
  await db.insert(workspace).values([id, other].map(key => ({ id: key, name: 'Nusa Service Demo', slug: key })))
  const { reportLimit, byteLimit } = tiers.trial
  await db.insert(plan).values({ workspaceId: id, reportLimit, byteLimit, validUntil: new Date(Date.now() + 86400000) })
  const owner = (await member('owner')).cookie
  const tech = await member('technician')
  const api = async (path, body, cookie = owner) => (await request(prefix + path, cookie, body)).json()
  const record = (kind, name, parent) => api('directory', { kind, name, parent, archived: false, detail: 'Demo' })
  const client = await record('client', 'Maple Office Demo')
  const site = await record('site', 'Maple Office', client.id)
  const units = []
  for (const name of ['AC-01', 'AC-02', 'AC-03']) units.push((await record('unit', name, site.id)).id)
  const template = await api('template', { title: 'Perawatan AC', version: 0, checks: ['filter', 'coil', 'drain'], requireNotes: false })
  const { id: visitId } = await api('jobs', {
    siteId: site.id, unitIds: units, templateId: template.id, plannedAt: new Date().toISOString(),
  })
  const path = 'jobs/' + visitId
  let { lock } = await api(path, { action: 'assign', lock: 1, technician: tech.id })
  const detail = await api(path, undefined, tech.cookie)
  const draft = { arrival: new Date().toISOString(), units: [], completion: new Date().toISOString() }
  const ids = []
  for (const unit of detail.units) {
    const capture = unit.capture
    for (const answer of Object.values(capture.answers)) answer.result = 'ok'
    if (unit.name === 'AC-03') {
      capture.answers.drain = { result: 'issue', reason: 'Aliran lambat' }
      capture.followUp = 'Bersihkan saluran pembuangan'
    }
    draft.units.push(capture)
    for (const phase of ['before', 'after']) {
      const data = await readFile('.local/photos/' + unit.name + ' ' + phase + '.jpg')
      const ticket = await api('photos', {
        visitId, unitId: capture.id, lock, phase, mime: 'image/jpeg', bytes: data.length,
      }, tech.cookie)
      ids.push(ticket.id)
      lock = (await api('photos/' + ticket.id, data, tech.cookie)).lock
    }
  }
  lock = (await api(path, { action: 'submit', draft, lock }, tech.cookie)).lock
  const settings = { visitId, lock, title: 'BAST · Perawatan AC', locale: 'id', summary: true }
  await request(prefix + 'preview', owner, { ...settings, title: 'AC · 排水' }, 422)
  const start = performance.now()
  const preview = await request(prefix + 'preview', owner, settings)
  const approval = preview.headers.get('x-approval')
  const english = await request(prefix + 'preview', owner, { ...settings, locale: 'en' })
  await writeFile('.local/english-preview.pdf', Buffer.from(await english.arrayBuffer()))
  const { id: reportId } = await api('publish', { settings, approval })
  const pdf = Buffer.from(await (await request(prefix + 'reports/' + reportId, owner)).arrayBuffer())
  await writeFile('.local/fictional-report.pdf', pdf)
  const digest = createHash('sha256').update(pdf).digest('hex')
  console.info('Two previews, publish and download (ms)', Math.round(performance.now() - start), 'PDF bytes', pdf.length)
  assert.ok((await (await request(prefix + 'export', owner)).text()).includes(digest))
  await request(prefix + 'export', tech.cookie, undefined, 403)
  await request('/api/workspaces/' + other + '/export', owner, undefined, 404)
  const account = await (await request('/api/account', owner)).json()
  assert.deepEqual(account.workspaces.map(row => row.id), [id])
  const { token } = await api('links', { reportId, action: 'share' })
  const guest = async () => cookieFrom(await request('/api/guest/exchange', '', { token }))
  const first = await guest()
  const second = await guest()
  const view = await (await request('/api/guest', first)).json()
  assert.equal(view.sha256, digest)
  assert.deepEqual(view.snapshot.units.flatMap(unit => [unit.photos.before, unit.photos.after]), ids)
  await request('/api/guest/photo?reportId=' + reportId + '&id=' + ids[0], first)
  await request('/api/guest/photo?reportId=' + reportId + '&id=' + randomUUID(), first, undefined, 404)
  const downloaded = await request('/api/guest/pdf?id=' + reportId, first)
  assert.ok(pdf.equals(Buffer.from(await downloaded.arrayBuffer())))
  const response = { reportId, decision: 'acknowledged', consent: true, name: 'Demo', role: '', note: '' }
  await request('/api/guest/decision', first, response)
  await request('/api/guest/decision', second, { ...response, decision: 'correction_requested', note: 'Correction' }, 409)
  await api('links', { reportId, action: 'revoke' })
  await request('/api/guest', first, undefined, 404)
  await db.update(membership).set({ active: false }).where(eq(membership.userId, tech.id))
  await request(prefix + path, tech.cookie, undefined, 404)
  if (process.argv.includes('--restore')) {
    const { restoreDrill } = await import('./restore.mjs')
    restoreDrill(reportId, digest)
  }
  console.info('Pilot HTTP assertions passed')
} finally {
  try {
    await db.delete(workspace).where(eq(workspace.id, id))
    assert.equal((await db.select().from(workspace).where(eq(workspace.id, other))).length, 1)
    await db.delete(workspace).where(eq(workspace.id, other))
    if (users.length) await db.delete(user).where(inArray(user.id, users))
  } finally {
    await db.$client.end()
  }
}
