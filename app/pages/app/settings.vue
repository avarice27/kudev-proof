<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <div>
    <h1>{{ t('more') }}</h1>
    <section class="panel stack">
      <h2>{{ t('language') }}</h2>
      <LanguagePicker />
      <p>{{ t('limitations') }}</p>
    </section>
  </div>
</template>
