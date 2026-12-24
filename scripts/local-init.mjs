import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const secret = () => randomBytes(32).toString('hex')
const password = secret()
const env = [
  'APP_ENV=local',
  'APP_BASE_URL=http://localhost:3000',
  'POSTGRES_PASSWORD=' + password,
  'DATABASE_URL=postgres://kudev:' + password + '@127.0.0.1:55432/kudev_local',
  'TEST_DATABASE_URL=postgres://kudev:' + password + '@127.0.0.1:55433/kudev_test',
  'BETTER_AUTH_SECRET=' + secret(),
]
writeFileSync('.env', env.join('\n') + '\n', { flag: 'wx', mode: 0o600 })
