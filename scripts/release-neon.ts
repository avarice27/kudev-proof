import { readFile } from 'node:fs/promises'
import { Client } from 'pg'
import { neonConfig, neonDeployment } from '../server/services/production'

// Manual upload of an inspected build. Never migrate or provision users here.
async function upload() {
  const [project, branch] = process.argv.slice(2)
  const env = process.env
  if (env.CI || env.VERCEL || env.NEON_FUNCTION_HOST_SUFFIX || !env.NEON_API_KEY
    || !project?.match(/^[a-z0-9-]+$/) || project !== env.NEON_PROJECT_ID
    || !branch || branch !== env.NEON_BRANCH_ID) throw new Error('Confirm release target')

  const settings = neonDeployment(env)
  const client = new Client({ ...neonConfig(env), connectionTimeoutMillis: 10000 })
  try {
    await client.connect()
    const result = await client.query(
      "select current_setting('neon.branch_id') as id, current_user as role, current_database() as db",
    )
    const target = result.rows[0]
    if (target.id !== branch || target.role !== 'kudev_app' || target.db !== 'kudev_production') {
      throw new Error('Unexpected database target')
    }
  } finally {
    await client.end()
  }

  const body = new FormData()
  body.set('zip', new Blob([await readFile('.output/neon.zip')]), 'neon.zip')
  body.set('runtime', 'nodejs24')
  body.set('environment', JSON.stringify(settings.environment))
  body.set('config', JSON.stringify(settings.config))
  const endpoint = 'https://console.neon.tech/api/v2/projects/' + project
    + '/branches/' + branch + '/functions/kudevproof/deployments'
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + env.NEON_API_KEY }, body,
  })
  if (!response.ok) throw new Error('Upload failed')
  console.info('Upload accepted. Check deployment status in Neon before testing the release.')
}

try {
  await upload()
} catch {
  console.error('Upload failed. Check the build, branch, database role, SMTP settings and project key.')
  process.exitCode = 1
}
