<script setup lang="ts">
import { ClipboardList, FileCheck2, Files, Settings2 } from '@lucide/vue'

const demo = import.meta.dev
const { t, locale } = useI18n()
const route = useRoute()
const links = [
  { label: 'visits', to: '/app/visits', icon: ClipboardList },
  { label: 'reports', to: '/app/reports/0042', icon: Files },
  { label: 'more', to: '/app/settings', icon: Settings2 },
]
useHead(() => ({ htmlAttrs: { lang: locale.value }, title: 'KudevProof · ' + t('demo') }))
</script>

<template>
  <div v-if="demo" class="shell">
    <header class="rail">
      <div class="logo"><FileCheck2 aria-hidden="true" /> KudevProof</div>
      <strong class="company">Nusa Service Demo</strong>
      <nav>
        <NuxtLink
          v-for="link in links" :key="link.to" :to="link.to"
          :class="{ active: route.path.startsWith(link.to) }"
        >
          <component :is="link.icon" aria-hidden="true" />{{ t(link.label) }}
        </NuxtLink>
      </nav>
      <LanguagePicker />
    </header>
    <main>
      <div class="notice">
        <strong>{{ t('demo') }}</strong> {{ t('warning') }}
      </div>
      <NuxtPage />
    </main>
  </div>
  <main v-else>{{ t('disabled') }}</main>
</template>
