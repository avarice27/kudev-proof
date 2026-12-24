export function useWorkspaceForm(action: 'team' | 'settings') {
  const { active, refresh } = useAccount()
  const busy = ref(false)
  const error = ref('')
  const success = ref(false)
  async function save(body: Record<string, string>) {
    if (busy.value || !active.value) return
    busy.value = true
    success.value = false
    error.value = ''
    try {
      await $fetch('/api/workspaces/' + active.value.id + '/' + action, { method: 'POST', body })
      if (action === 'settings') await refresh()
      success.value = true
    } catch (exception) {
      const status = (exception as { statusCode?: number }).statusCode
      if (status === 401) await navigateTo('/login')
      else if (status === 403 || status === 404) error.value = 'denied'
      else if (status === 429) error.value = 'slow'
      else error.value = 'failed'
    } finally {
      busy.value = false
    }
  }
  return { save, busy, error, success }
}
