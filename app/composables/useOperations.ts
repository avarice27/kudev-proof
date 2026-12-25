export function useOperations() {
  const { active } = useAccount()
  const fetch = useRequestFetch()
  const url = (path: string) => '/api/workspaces/' + active.value!.id + '/' + path
  function read<T>(path: string, query: Record<string, unknown> = {}) {
    return fetch<T>(url(path), { query, retry: 0 })
  }
  function write<T>(path: string, body: object) {
    return $fetch<T>(url(path), { method: 'POST', body, retry: 0 })
  }
  return { read, write, url }
}

export function operationError(error: unknown) {
  const status = (error as { statusCode?: number })?.statusCode
  if (status === 409) return 'conflict'
  if (status === 402) return 'quota'
  if (status === 422) return 'invalid'
  if (status === 429) return 'slow'
  if (status === 401 || status === 403 || status === 404) return 'denied'
  return 'failed'
}
