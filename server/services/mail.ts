import nodemailer from 'nodemailer'
import { stagingEnabled } from '../../shared/pilot'

export type Deliver = (email: string, kind: 'invite' | 'verify' | 'reset', token: string) => Promise<void>

export function localOrigin() {
  const origin = process.env.APP_BASE_URL
  if (origin && stagingEnabled()) return origin
  if (process.env.APP_ENV !== 'local' || !origin || !/^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin)) {
    throw new Error('Local KudevProof origin required')
  }
  return origin
}

export const sandbox: Deliver = async (email, kind, token) => {
  const link = localOrigin() + '/' + kind + '#' + encodeURIComponent(token)
  const mail = nodemailer.createTransport({ host: '127.0.0.1', port: stagingEnabled() ? 11026 : 11025, secure: false })
  await mail.sendMail({
    from: 'KudevProof <local@example.test>',
    to: { name: '', address: email },
    subject: 'KudevProof · ' + kind,
    text: link,
    html: '<a href="' + link + '">KudevProof · ' + kind + '</a>',
  })
}
