import nodemailer from 'nodemailer'
import { stagingEnabled } from '../../shared/pilot'
import { productionConfig } from './production'

export type Deliver = (email: string, kind: 'invite' | 'verify' | 'reset', token: string) => Promise<void>

export function appOrigin() {
  if (process.env.APP_ENV === 'production') return productionConfig().APP_BASE_URL
  const origin = process.env.APP_BASE_URL
  if (origin && stagingEnabled()) return origin
  if (process.env.APP_ENV !== 'local' || !origin || !/^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin)) {
    throw new Error('Local KudevProof origin required')
  }
  return origin
}

export function trustedOrigin(origin: string | undefined) {
  if (!origin) return false
  if (process.env.APP_ENV !== 'production') return origin === appOrigin()
  const config = productionConfig()
  return origin === config.APP_BASE_URL
    || (config.UPLOAD_MODE === 'neon' && origin === config.VERCEL_PREVIEW_ORIGIN)
}

export const sandbox: Deliver = async (email, kind, token) => {
  if (process.env.APP_ENV === 'production') throw new Error('Sandbox mail disabled')
  const link = appOrigin() + '/' + kind + '#' + encodeURIComponent(token)
  const mail = nodemailer.createTransport({ host: '127.0.0.1', port: stagingEnabled() ? 11026 : 11025, secure: false })
  await mail.sendMail({
    from: 'KudevProof <local@example.test>',
    to: { name: '', address: email },
    subject: 'KudevProof · ' + kind,
    text: link,
    html: '<a href="' + link + '">KudevProof · ' + kind + '</a>',
  })
}

export const deliver: Deliver = async (email, kind, token) => {
  if (process.env.APP_ENV !== 'production') return sandbox(email, kind, token)
  const config = productionConfig()
  const mail = nodemailer.createTransport({
    host: config.SMTP_HOST, port: Number(config.SMTP_PORT),
    secure: config.SMTP_PORT === '465', requireTLS: true,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000,
  })
  const subject = { invite: 'Undangan ruang kerja', verify: 'Verifikasi email', reset: 'Atur ulang kata sandi' }[kind]
  const origin = config.UPLOAD_MODE === 'neon' && config.VERCEL_PREVIEW_ORIGIN
    ? config.VERCEL_PREVIEW_ORIGIN : config.APP_BASE_URL
  const link = origin + '/' + kind + '#' + encodeURIComponent(token)
  await mail.sendMail({
    from: { name: 'KudevProof', address: config.MAIL_FROM },
    to: { name: '', address: email }, subject: 'KudevProof · ' + subject,
    text: subject + '\n\n' + link + '\n\nJangan bagikan tautan ini. Keep this link private.',
  })
}
