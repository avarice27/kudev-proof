<script setup lang="ts">
import { tiers } from '#shared/pilot'

const { t } = useI18n()
const { profile } = useAccount()
const local = useLocalMode()
</script>

<template>
  <div class="stack">
    <header class="stack max-w-2xl">
      <h1>{{ t('pitch') }}</h1>
      <p>{{ t('overview') }}</p>
      <NuxtLink v-if="local" :to="profile ? '/app' : '/login'" class="primary self-start">{{ t(profile ? 'workspaceLabel' : 'login') }}</NuxtLink>
    </header>
    <h2>{{ t('pricing') }}</h2>
    <div class="grid gap-4 lg:grid-cols-3">
      <section v-for="(tier, key) in tiers" :key="key" class="panel stack">
        <h2 class="capitalize">{{ key }}</h2>
        <strong>{{ t(key + 'Price') }}</strong>
        <p>{{ tier.reportLimit }} {{ t(key === 'trial' ? 'totalReports' : 'monthlyReports') }}</p>
        <p>{{ t('technician') }} · {{ tier.seats }}</p>
        <p>{{ tier.byteLimit / 1048576 }} MiB</p>
      </section>
    </div>
    <section class="panel stack">
      <h2>{{ t('terms') }}</h2>
      <p>{{ t('termsDraft') }}</p>
      <h2>{{ t('privacy') }}</h2>
      <p>{{ t('privacyDraft') }}</p>
      <p>{{ t('supportDraft') }}</p>
    </section>
  </div>
</template>
