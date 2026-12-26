import { randomUUID } from 'node:crypto'
import { stagingEnabled } from '../../shared/pilot'

export default defineNitroPlugin(nitro => {
  if (!stagingEnabled() && process.env.APP_ENV !== 'production') return
  nitro.hooks.hook('request', event => {
    event.context.started = performance.now()
    event.context.requestId = randomUUID()
    setResponseHeader(event, 'X-Request-Id', event.context.requestId)
  })
  nitro.hooks.hook('afterResponse', event => {
    const group = event.path.match(/^\/api\/(guest|access|workspaces|health)\b/)?.[1] ?? 'other'
    console.info(JSON.stringify({
      id: event.context.requestId, group, status: event.node.res.statusCode,
      durationMs: Math.round(performance.now() - event.context.started),
    }))
  })
})
