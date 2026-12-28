import { z } from 'zod'

const production = z.object({
  APP_ENV: z.literal('production'),
  APP_BASE_URL: z.url({ protocol: /^https$/, hostname: z.regexes.domain })
    .refine(value => new URL(value).origin === value && !new URL(value).hostname.endsWith('.test')),
  BETTER_AUTH_SECRET: z.string().min(32),
  STAGING_GATE: z.undefined().optional(),
  DIRECT_DATABASE_URL: z.undefined().optional(),
  DEMO_MODE: z.literal('false').optional(),
  SMTP_HOST: z.string().regex(z.regexes.domain).refine(host => !host.endsWith('.test')),
  SMTP_PORT: z.enum(['465', '587']),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  MAIL_FROM: z.email().refine(value => !value.endsWith('.test')),
})

const vercel = production.extend({
  UPLOAD_MODE: z.literal('r2'),
  R2_ENDPOINT: z.string().regex(/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/),
  R2_BUCKET: z.literal('kudev-proof-production'),
  R2_ACCESS_KEY_ID: z.string().min(16),
  R2_SECRET_ACCESS_KEY: z.string().min(32),
})

const neonRelease = production.extend({
  UPLOAD_MODE: z.literal('neon'),
  VERCEL_PREVIEW_ORIGIN: z.string().regex(/^https:\/\/[a-z0-9][a-z0-9-]*\.vercel\.app$/).optional(),
  VERCEL: z.undefined().optional(),
  VERCEL_ENV: z.undefined().optional(),
  NEON_BRANCH_ID: z.string().regex(/^br-[a-z0-9-]+$/),
  NEON_ENDPOINT_ID: z.string().regex(/^ep-[a-z0-9-]+$/),
  KUDEV_DATABASE_URL: z.string().min(1),
})

const neon = neonRelease.extend({
  NEON_FUNCTION_HOST_SUFFIX: z.string().regex(/^\.compute\.c-\d+\.ap-southeast-1\.aws\.neon\.tech$/),
  AWS_REGION: z.literal('ap-southeast-1'),
  AWS_ENDPOINT_URL_S3: z.url(),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
}).refine(env => {
  const suffix = env.NEON_FUNCTION_HOST_SUFFIX
  const origin = 'https://' + env.NEON_BRANCH_ID
  return env.APP_BASE_URL === origin + '-kudevproof' + suffix
    && env.AWS_ENDPOINT_URL_S3 === origin + suffix.replace('.compute.', '.storage.')
})

// Parse only the supported Neon fields. Connection-string options must never override TLS.
export function neonConfig(env: NodeJS.ProcessEnv, migration = false) {
  const endpoint = env.NEON_ENDPOINT_ID
  const runtimeUrl = env.UPLOAD_MODE === 'neon' ? env.KUDEV_DATABASE_URL : env.DATABASE_URL
  const url = URL.parse((migration ? env.DIRECT_DATABASE_URL : runtimeUrl) ?? '')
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

// Operator credentials and the provider's injected variables must stay out of the upload.
export function neonDeployment(env: NodeJS.ProcessEnv) {
  const result = neonRelease.safeParse(env)
  if (!result.success) throw new Error('Incomplete Neon deployment')
  const { APP_BASE_URL, APP_ENV, UPLOAD_MODE, NEON_BRANCH_ID, NEON_ENDPOINT_ID,
    BETTER_AUTH_SECRET, KUDEV_DATABASE_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = result.data
  const cell = neonConfig(env).host.split('.')[1]
  if (!/^c-\d+$/.test(cell ?? '') ||
    APP_BASE_URL !== 'https://' + NEON_BRANCH_ID + '-kudevproof.compute.' + cell + '.ap-southeast-1.aws.neon.tech') {
    throw new Error('Unexpected Neon function origin')
  }
  return {
    config: {
      APP_BASE_URL, APP_ENV, UPLOAD_MODE, NEON_ENDPOINT_ID,
      VERCEL_PREVIEW_ORIGIN: result.data.VERCEL_PREVIEW_ORIGIN ?? '',
    },
    environment: {
      BETTER_AUTH_SECRET, KUDEV_DATABASE_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM,
      DATABASE_URL: 'disabled', DATABASE_URL_UNPOOLED: 'disabled',
    },
  }
}

export function productionConfig(env = process.env) {
  const result = (env.UPLOAD_MODE === 'neon' ? neon : vercel).safeParse(env)
  if (!result.success) throw new Error('Incomplete KudevProof production configuration')
  return { ...result.data, database: neonConfig(env) }
}
