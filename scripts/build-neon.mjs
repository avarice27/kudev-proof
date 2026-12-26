import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'

// Build on Linux. The Neon Node 24 runtime loads the ARM64 glibc variant
// of Sharp even when the release operator builds on x64.
execFileSync('npm', ['run', 'build'], {
  env: { ...process.env, KUDEV_NEON_BUILD: '1' }, stdio: 'inherit',
})
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
for (const name of ['sharp-linux-arm64', 'sharp-libvips-linux-arm64']) {
  const path = 'node_modules/@img/' + name
  const { resolved, integrity } = lock.packages[path]
  const response = await fetch(resolved)
  if (!response.ok) throw new Error('Could not fetch ' + name)
  const bytes = Buffer.from(await response.arrayBuffer())
  if ('sha512-' + createHash('sha512').update(bytes).digest('base64') !== integrity) {
    throw new Error('Integrity check failed for ' + name)
  }
  const dest = '.output/server/' + path
  mkdirSync(dest, { recursive: true })
  execFileSync('tar', ['xz', '--strip-components=1', '-C', dest], { input: bytes })
}
execFileSync('python3', ['scripts/package-neon.py'], { stdio: 'inherit' })
