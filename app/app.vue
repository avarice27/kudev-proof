<script setup lang="ts">
import { Building2, ClipboardList, FileCheck2, Files, Settings2, Users } from '@lucide/vue'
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
  if (!profile.value || route.path === '/review') return []
  const items = [{ label: 'workspaceLabel', to: '/app', icon: Building2 }]
  if (active.value) items.push({ label: 'jobs', to: '/app/jobs', icon: ClipboardList })
  if (active.value && allows(active.value.role, 'review')) {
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
  <div v-if="development || local" class="shell" :class="{ public: !links.length }">
    <header class="rail">
      <div class="logo"><FileCheck2 aria-hidden="true" /> KudevProof</div>
      <strong v-if="!local || (active && route.path !== '/review')" class="company">{{ local ? active?.name : 'Nusa Service Demo' }}</strong>
      <nav v-if="links.length">
        <NuxtLink
          v-for="link in links" :key="link.to" :to="link.to"
          :class="{ active: current(link.to) }"
          :aria-current="current(link.to) ? 'page' : undefined"
        >
          <component :is="link.icon" aria-hidden="true" />{{ t(link.label) }}
        </NuxtLink>
      </nav>
      <LanguagePicker />
    </header>
    <main>
      <div v-if="local && (!production || (profile && route.path !== '/review'))" class="notice heading">
        <template v-if="!production">{{ t(development ? 'local' : 'staging') }}</template>
        <NuxtLink v-if="!production && route.path !== '/review'" class="text-link" to="/pilot">{{ t('pilot') }}</NuxtLink>
        <button v-if="profile && route.path !== '/review'" class="text-link" :disabled="busy" @click="logout">{{ t('logout') }}</button>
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
