import { allows } from '#shared/access'

export default defineNuxtRouteMiddleware(async to => {
  const local = useLocalMode()
  if (!import.meta.dev && !local.value) return
  if (to.path === '/pilot') return useProductionMode().value ? navigateTo('/login') : undefined
  if (to.path === '/') return navigateTo(local.value ? '/app' : '/app/visits', { replace: true })
  if (!local.value) {
    if (!to.path.startsWith('/app/visits') && !to.path.startsWith('/app/reports') && to.path !== '/app/settings') {
      return navigateTo('/app/visits')
    }
    return
  }
  if (['/login', '/reset', '/verify', '/review'].includes(to.path)) return
  const { refresh, profile, active } = useAccount()
  await refresh()
  if (to.path === '/invite') return
  if (!profile.value) return navigateTo('/login')
  if (active.value && to.path === '/app/jobs/new' && active.value.role === 'technician') return navigateTo('/app/jobs')
  if (active.value && (to.path === '/app/jobs' || to.path.startsWith('/app/jobs/'))) return
  if (active.value && allows(active.value.role, 'review') && ['/app/clients', '/app/templates', '/app/review'].includes(to.path)) return
  if (to.path === '/app/team' && active.value && allows(active.value.role, 'team')) return
  if (to.path !== '/app' && to.path !== '/app/settings') return navigateTo('/app')
})
