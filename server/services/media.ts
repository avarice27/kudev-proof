import { createHash } from 'node:crypto'
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { AccessError } from '../domain/workspaces'
import { privateBucket } from './quarantine'

type Kind = 'photo' | 'report'
type Reference = { id: string, workspaceId: string, sha256: string | null, size: number, data: Buffer | null }

export const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

// Only verified bytes reach this namespace. A retry with different bytes cannot overwrite a committed object.
function objectKey(kind: Kind, workspaceId: string, id: string, digest: string) {
  return ['verified', workspaceId, kind, id, digest].join('/')
}

export async function storeMedia(kind: Kind, workspaceId: string, id: string, bytes: Buffer) {
  const sha256 = hash(bytes)
  if (process.env.APP_ENV !== 'production') return { data: bytes, sha256 }
  const remote = privateBucket()
  if (!remote) throw new Error('Private storage unavailable')
  await remote.client.send(new PutObjectCommand({
    Bucket: remote.Bucket, Key: objectKey(kind, workspaceId, id, sha256),
    Body: bytes, ContentType: kind === 'photo' ? 'image/jpeg' : 'application/pdf',
  }))
  return { data: null, sha256 }
}

export async function loadMedia(kind: Kind, row: Reference) {
  if (row.data) return row.data
  if (!row.sha256 || !row.size || process.env.APP_ENV !== 'production') throw new AccessError(404)
  const remote = privateBucket()
  if (!remote) throw new Error('Private storage unavailable')
  const result = await remote.client.send(new GetObjectCommand({
    Bucket: remote.Bucket, Key: objectKey(kind, row.workspaceId, row.id, row.sha256),
    Range: 'bytes=0-' + row.size,
  }))
  if (!result.Body || result.ContentLength !== row.size) {
    await result.Body?.transformToWebStream().cancel()
    throw new Error('Unexpected object size')
  }
  const bytes = Buffer.from(await result.Body.transformToByteArray())
  if (hash(bytes) !== row.sha256) throw new Error('Unexpected object digest')
  return bytes
}
