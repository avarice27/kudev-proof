import { randomBytes } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { S3Client, type GetObjectCommand, type PutObjectCommand } from '@aws-sdk/client-s3'
import { loadMedia, storeMedia } from '../../server/services/media'
import { pdfResponse } from '../../server/services/pdfResponse'
import { productionConfig, neonConfig } from '../../server/services/production'
import { quarantine } from '../../server/services/quarantine'

const env = {
  APP_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production',
  APP_BASE_URL: 'https://app.example.com', BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  NEON_ENDPOINT_ID: 'ep-fictional',
  DATABASE_URL: 'postgresql://kudev_app:fixture@ep-fictional-pooler.c-7.ap-southeast-1.aws.neon.tech/kudev_production?sslmode=require',
  UPLOAD_MODE: 'r2', R2_ENDPOINT: 'https://' + '0'.repeat(32) + '.r2.cloudflarestorage.com',
  R2_BUCKET: 'kudev-proof-production', R2_ACCESS_KEY_ID: 'x'.repeat(32), R2_SECRET_ACCESS_KEY: 'y'.repeat(64),
  SMTP_HOST: 'smtp.example.com', SMTP_PORT: '465', SMTP_USER: 'fixture', SMTP_PASSWORD: 'fixture',
  MAIL_FROM: 'service@example.com',
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

it('requires production services and separates pooled application access from direct migrations', () => {
  expect(productionConfig(env).database.ssl.rejectUnauthorized).toBe(true)
  const direct = env.DATABASE_URL.replace('-pooler', '').replace('kudev_app', 'kudev_owner')
  expect(neonConfig({ ...env, DIRECT_DATABASE_URL: direct }, true).user).toBe('kudev_owner')
  expect(() => neonConfig({ ...env, DIRECT_DATABASE_URL: env.DATABASE_URL }, true)).toThrow()
  for (const override of [
    { APP_BASE_URL: 'http://localhost' }, { APP_BASE_URL: 'https://app.example.com/path' },
    { STAGING_GATE: 'fictional-only' }, { DEMO_MODE: 'true' }, { SMTP_PORT: '11025' }, { SMTP_PASSWORD: '' },
    { UPLOAD_MODE: 'database' }, { R2_BUCKET: 'kudev-staging-demo' }, { R2_ACCESS_KEY_ID: '' },
    { DATABASE_URL: direct }, { DIRECT_DATABASE_URL: direct }, { NEON_ENDPOINT_ID: 'ep-different' },
    { DATABASE_URL: env.DATABASE_URL.replace('require', 'disable') },
    { DATABASE_URL: env.DATABASE_URL.replace('neon.tech', 'neon.tech.example.com') },
  ]) expect(() => productionConfig({ ...env, ...override })).toThrow()
})

it('signs a size-bound raw upload and verifies R2 content before delivery', async () => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
  const url = new URL(await quarantine()!.sign('fixture', 'image/jpeg', 5242880))
  expect(url.pathname).toBe('/kudev-proof-production/pending/fixture')
  expect(url.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(expect.arrayContaining(['content-length', 'content-type']))
  const bytes = Buffer.from('verified')
  const send = vi.spyOn(S3Client.prototype, 'send')
  send.mockResolvedValueOnce({} as never)
  const stored = await storeMedia('photo', 'workspace', 'fixture', bytes)
  const put = send.mock.calls[0]![0] as PutObjectCommand
  expect(put.input.Key).toBe('verified/workspace/photo/fixture/' + stored.sha256)
  expect(stored.data).toBeNull()
  const row = { ...stored, id: 'fixture', workspaceId: 'workspace', size: bytes.length }
  for (const data of [bytes, Buffer.from('tampered')]) {
    send.mockResolvedValueOnce({ ContentLength: bytes.length, Body: { transformToByteArray: async () => data } } as never)
    const loaded = loadMedia('photo', row)
    if (data === bytes) await expect(loaded).resolves.toEqual(bytes)
    else await expect(loaded).rejects.toThrow('digest')
    const get = send.mock.calls.at(-1)![0] as GetObjectCommand
    expect(get.input.Key).toBe(put.input.Key)
  }
})

it('streams large PDF downloads without dropping bytes at chunk boundaries', async () => {
  const bytes = randomBytes(5 * 1024 * 1024 + 1)
  const chunks: Buffer[] = []
  for await (const chunk of pdfResponse(bytes)) chunks.push(chunk)
  expect(chunks.length).toBeGreaterThan(1)
  expect(Buffer.concat(chunks).equals(bytes)).toBe(true)
})
