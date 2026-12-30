import { z } from 'zod'

const production = z.object({
  APP_ENV: z.literal('production'),
  APP_BASE_URL: z.url({ protocol: /^https$/, hostname: z.regexes.domain })
    .refine(value => new URL(value).origin === value && !new URL(value).hostname.endsWith('.test')),
  BETTER_AUTH_SECRET: z.string().min(32),
  STAGING_GATE: z.undefined().optional(),
  DIRECT_DATABASE_URL: z.undefined().optional(),
  DEMO_MODE: z.literal('false').optional(),
  UPLOAD_MODE: z.literal('r2'),
  R2_ENDPOINT: z.string().regex(/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/),
  R2_BUCKET: z.literal('kudev-proof-production'),
  R2_ACCESS_KEY_ID: z.string().min(16),
  R2_SECRET_ACCESS_KEY: z.string().min(32),
  SMTP_HOST: z.string().regex(z.regexes.domain).refine(host => !host.endsWith('.test')),
  SMTP_PORT: z.enum(['465', '587']),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: z.email().refine(value => !value.endsWith('.test')),
})

// Parse only the supported Neon fields. Connection-string options must never override TLS.
export function neonConfig(env: NodeJS.ProcessEnv, migration = false) {
  const endpoint = env.NEON_ENDPOINT_ID
  const url = URL.parse((migration ? env.DIRECT_DATABASE_URL : env.DATABASE_URL) ?? '')
  const user = migration ? 'kudev_owner' : 'kudev_app'
  if (!endpoint || !/^ep-[a-z0-9-]+$/.test(endpoint) || !url
    || endpoint.endsWith('-pooler') || url.protocol !== 'postgresql:' || url.username !== user || !url.password
    || url.pathname !== '/kudev_production' || (url.port && url.port !== '5432')
    || url.hostname.split('.')[0] !== endpoint + (migration ? '' : '-pooler')
    || !/^ep-[a-z0-9-]+\.(?:c-\d+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(url.hostname)
    || !['require', 'verify-full'].includes(url.searchParams.get('sslmode') ?? '')) {
    throw new Error('Expected the KudevProof Neon runtime database')
  }
  return {
    host: url.hostname, port: 5432, user: url.username,
    database: 'kudev_production', password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true }, enableChannelBinding: true,
  }
}

export function productionConfig(env = process.env) {
  const result = production.safeParse(env)
  if (!result.success) throw new Error('Incomplete KudevProof production configuration')
  return { ...result.data, database: neonConfig(env) }
}
