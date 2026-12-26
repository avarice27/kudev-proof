import '#nitro-internal-pollyfills'
import { useNitroApp } from 'nitropack/runtime'

// Neon injects an owner connection. Only the separately provisioned app role
// may reach KudevProof's database, even on a fork of the release branch.
delete process.env.DATABASE_URL
delete process.env.DATABASE_URL_UNPOOLED
const app = useNitroApp()

export default {
  async fetch(request) {
    const url = new URL(request.url)
    if (process.env.APP_ENV !== 'production' || process.env.UPLOAD_MODE !== 'neon'
      || !process.env.NEON_BRANCH_ID || !process.env.NEON_FUNCTION_HOST_SUFFIX
      || url.origin !== process.env.APP_BASE_URL || url.host !== request.headers.get('host')) {
      return new Response(null, { status: 404 })
    }
    const headers = new Headers(request.headers)
    headers.delete('x-forwarded-host')
    headers.set('x-forwarded-proto', 'https')
    const result = await app.localCall({
      url: url.pathname + url.search, method: request.method, headers,
      body: request.body, protocol: 'https',
    })
    const outgoing = new Headers()
    for (const [name, values] of Object.entries(result.headers)) {
      for (const value of [values].flat()) {
        if (value !== undefined) outgoing.append(name, value)
      }
    }
    return new Response(result.body, { status: result.status, headers: outgoing })
  },
}
