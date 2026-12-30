<script setup lang="ts">
import { Building2, CalendarDays, ClipboardList, Files, Inbox, LogOut, Settings2, Users } from '@lucide/vue'
import { allows } from '#shared/access'

const development = import.meta.dev
const production = useProductionMode()
const local = useLocalMode()
const { profile, selected, active } = useAccount()
const { t, locale, setLocale } = useI18n()
const failed = ref(false)
const busy = ref(false)
watch(() => active.value?.id, async () => {
  if (active.value) await setLocale(active.value.locale)
}, { immediate: true })

async function logout() {
  busy.value = true
  failed.value = false
  try {
    await $fetch('/api/access/logout', { method: 'POST', body: {} })
    profile.value = null
    selected.value = ''
    await navigateTo('/login', { replace: true })
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
const route = useRoute()
const accountPage = computed(() => ['/login', '/invite', '/verify', '/reset'].includes(route.path))
const nuxt = useNuxtApp()
if (import.meta.client) {
  nuxt.hook('page:finish', () => {
    requestAnimationFrame(() => {
      const heading = document.querySelector('main h1')
      if (!(heading instanceof HTMLElement)) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
  })
}
const demoLinks = [
  { label: 'visits', to: '/app/visits', icon: ClipboardList },
  { label: 'reports', to: '/app/reports/0042', icon: Files },
  { label: 'more', to: '/app/settings', icon: Settings2 },
]
const links = computed(() => {
  if (!local.value) return demoLinks
  if (!profile.value || route.path === '/review' || accountPage.value) return []
  const items = [{ label: 'workspaceLabel', to: '/app', icon: Building2 }]
  if (active.value) items.push({ label: 'jobs', to: '/app/jobs', icon: CalendarDays })
  if (active.value && allows(active.value.role, 'review')) {
    items.push({ label: 'inbox', to: '/app/review', icon: Inbox })
    items.push({ label: 'clients', to: '/app/clients', icon: Users })
    items.push({ label: 'templates', to: '/app/templates', icon: Files })
  }
  items.push({ label: 'settingsLabel', to: '/app/settings', icon: Settings2 })
  return items
})
const current = (path: string) => path === '/app' ? route.path === path : route.path.startsWith(path)
useHead(() => ({
  htmlAttrs: { lang: locale.value },
  title: local.value ? 'KudevProof' : 'KudevProof · ' + t('demo'),
  meta: [{ name: 'referrer', content: 'no-referrer' }],
}))
</script>

<template>
  <div v-if="development || local" class="shell" :class="{ public: !links.length, access: accountPage }">
    <header class="rail">
      <div class="logo">
        <svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">
          <path d="M0 0H19L12 7H7V25L0 32ZM9 14L15 20L31 4V14L15 30L9 24Z" />
        </svg>
        KudevProof
      </div>
      <NuxtLink v-if="links.length && active" to="/app" class="company">
        <Building2 aria-hidden="true" /> {{ active.name }}
      </NuxtLink>
      <nav v-if="links.length">
        <NuxtLink
          v-for="link in links" :key="link.to" :to="link.to"
          :class="{ active: current(link.to) }"
          :aria-current="current(link.to) ? 'page' : undefined"
        >
          <component :is="link.icon" aria-hidden="true" />{{ t(link.label) }}
        </NuxtLink>
      </nav>
      <div class="rail-tools">
        <LanguagePicker />
        <button v-if="profile && route.path !== '/review'" :aria-label="t('logout')" :title="t('logout')" :disabled="busy" @click="logout">
          <LogOut aria-hidden="true" />
        </button>
      </div>
      <div v-if="links.length && profile && active" class="identity">
        <strong>{{ profile.name }}</strong>
        <span>{{ t(active.role) }}</span>
      </div>
    </header>
    <main>
      <div v-if="local && !production" class="notice heading">
        {{ t(development ? 'local' : 'staging') }}
        <NuxtLink v-if="route.path !== '/review'" class="text-link" to="/pilot">{{ t('pilot') }}</NuxtLink>
      </div>
      <div v-else-if="!local" class="notice">
        <strong>{{ t('demo') }}</strong> {{ t('warning') }}
      </div>
      <p v-if="failed" role="alert" class="issue">{{ t('failed') }}</p>
      <NuxtPage />
    </main>
  </div>
  <main v-else>{{ t('disabled') }}</main>
</template>
