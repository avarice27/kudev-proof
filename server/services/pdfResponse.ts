import { Readable } from 'node:stream'

// Nitro's Vercel adapter streams responses. Buffered responses have a 4.5 MB limit.
export function pdfResponse(bytes: Buffer) {
  return Readable.from((function* () {
    const chunkSize = 64 * 1024
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      yield bytes.subarray(offset, offset + chunkSize)
    }
  })())
}
