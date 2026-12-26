import type { Role, timeZones } from '#shared/access'
import type { Locale } from '#shared/visit'
import { stagingEnabled } from '#shared/pilot'

interface Workspace {
  id: string
  name: string
  role: Role
  timeZone: typeof timeZones[number]
  locale: Locale
}
interface Profile {
  name: string
  workspaces: Workspace[]
}

export function useProductionMode() {
  return useState('production', () => import.meta.server && useRequestEvent()?.context.production === true)
}

export function useLocalMode() {
  const production = useProductionMode()
  return useState('local-auth', () => import.meta.server && (production.value || (import.meta.dev && process.env.APP_ENV === 'local') || stagingEnabled()))
}

export function useAccount() {
  const profile = useState<Profile | null>('profile', () => null)
  const selected = useState('workspace-id', () => '')
  const active = computed(() => profile.value?.workspaces.find(item => item.id === selected.value))
  const fetch = useRequestFetch()

  async function refresh() {
    try {
      profile.value = await fetch('/api/me')
      if (!active.value) selected.value = profile.value?.workspaces[0]?.id ?? ''
    } catch (error) {
      profile.value = null
      selected.value = ''
      if ((error as { statusCode?: number }).statusCode !== 401) throw error
    }
  }
  return { profile, selected, active, refresh }
}
