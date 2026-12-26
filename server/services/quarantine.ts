import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { AccessError } from '../domain/workspaces'

let productionClient: S3Client | undefined

export function privateBucket() {
  const production = process.env.APP_ENV === 'production'
  if (!production && (process.env.APP_ENV !== 'staging' || process.env.UPLOAD_MODE !== 'r2')) return null
  const { R2_ENDPOINT: endpoint, R2_BUCKET: Bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env
  if (!endpoint || !/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(endpoint)
    || !Bucket || (production ? Bucket !== 'kudev-proof-production' : !Bucket.startsWith('kudev-staging-'))
    || !accessKeyId || !secretAccessKey) throw new AccessError(403)
  const client = (production && productionClient) || new S3Client({
    endpoint, region: 'auto', credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', forcePathStyle: true,
  })
  if (production) productionClient = client
  return { client, Bucket }
}

// Raw keys expire under the quarantine bucket's lifecycle rule.
export function quarantine() {
  const remote = privateBucket()
  if (!remote) return null
  const { client, Bucket } = remote
  return {
    sign(id: string, mime: string, bytes: number) {
      return getSignedUrl(client, new PutObjectCommand({
        Bucket, Key: 'pending/' + id, ContentType: mime, ContentLength: bytes,
      }), { expiresIn: 120, signableHeaders: new Set(['content-type', 'content-length']) })
    },
    async read(id: string, bytes: number) {
      const result = await client.send(new GetObjectCommand({ Bucket, Key: 'pending/' + id, Range: 'bytes=0-' + bytes }))
      if (!result.Body || result.ContentLength !== bytes) {
        await result.Body?.transformToWebStream().cancel()
        throw new AccessError(422)
      }
      return Buffer.from(await result.Body.transformToByteArray())
    },
  }
}
