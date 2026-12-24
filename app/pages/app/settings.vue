<script setup lang="ts">
const { t } = useI18n()
const local = useLocalMode()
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
  </div>
</template>
