<script setup lang="ts">
const { t } = useI18n()
const local = useLocalMode()
const { active } = useAccount()
</script>

<template>
  <div>
    <h1>{{ t(local ? 'settingsLabel' : 'more') }}</h1>
    <WorkspaceSettings v-if="local" />
    <section v-else class="panel stack">
      <h2>{{ t('language') }}</h2>
      <LanguagePicker />
      <p>{{ t('limitations') }}</p>
    </section>
    <div v-if="local" class="stack mt-4">
      <PilotUsage v-if="active && active.role !== 'technician'" :key="active.id" />
      <a class="secondary" href="/api/account">{{ t('exportAccount') }}</a>
    </div>
  </div>
</template>
