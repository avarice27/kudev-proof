import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { AccessError } from '../domain/workspaces'

// Optional staging ingress only. Raw keys expire under the quarantine bucket's lifecycle rule.
export function quarantine() {
  if (process.env.APP_ENV !== 'staging' || process.env.UPLOAD_MODE !== 'r2') return null
  const { R2_ENDPOINT: endpoint, R2_BUCKET: Bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env
  if (!endpoint || !/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(endpoint)
    || !Bucket?.startsWith('kudev-staging-') || !accessKeyId || !secretAccessKey) throw new AccessError(403)
  const client = new S3Client({
    endpoint, region: 'auto', credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', forcePathStyle: true,
  })
  return {
    sign(id: string, mime: string, bytes: number) {
      return getSignedUrl(client, new PutObjectCommand({
        Bucket, Key: 'pending/' + id, ContentType: mime, ContentLength: bytes,
      }), { expiresIn: 120, signableHeaders: new Set(['content-type', 'content-length']) })
    },
    async read(id: string, bytes: number) {
      const result = await client.send(new GetObjectCommand({ Bucket, Key: 'pending/' + id, Range: 'bytes=0-' + bytes }))
      if (!result.Body || result.ContentLength !== bytes) throw new AccessError(422)
      return Buffer.from(await result.Body.transformToByteArray())
    },
  }
}
