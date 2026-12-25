import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'

export function restoreDrill(reportId, digest) {
  const target = 'restore_' + randomBytes(8).toString('hex')
  function run(args, input) {
    return execFileSync('docker', [
      'compose', '-f', 'compose.staging.yaml', '--env-file', '.env.staging', 'exec', '-T', 'postgres', ...args,
    ], { input, maxBuffer: 64 * 1024 ** 2 })
  }
  const sql = (db, statement) => run(['psql', '-v', 'ON_ERROR_STOP=1', '-At', '-U', 'kudev', '-d', db, '-c', statement]).toString().trim()
  assert.equal(sql('kudev_staging', 'select current_database()'), 'kudev_staging')
  const dump = run(['pg_dump', '-Fc', '-U', 'kudev', 'kudev_staging'])
  run(['createdb', '-U', 'kudev', target])
  try {
    run(['pg_restore', '--exit-on-error', '-U', 'kudev', '-d', target], dump)
    assert.equal(sql(target, 'select current_database()'), target)
    assert.match(reportId, /^[a-f0-9-]{36}$/)
    assert.equal(sql(target, `select encode(sha256(artifact),'hex') from report where id = '${reportId}'`), digest)
    assert.equal(sql(target, `select sha256 from receipt where report_id = '${reportId}'`), digest)
    assert.equal(sql(target, `select count(*) from photo p join report r on r.visit_id=p.visit_id where r.id = '${reportId}' and p.active`), '6')
    console.info('Isolated restore verified PDF, receipt and six photo records')
  } finally {
    run(['dropdb', '-U', 'kudev', target])
  }
}
