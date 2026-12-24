<script setup lang="ts">
const { locale, setLocale, t } = useI18n()
</script>

<template>
  <div role="group" :aria-label="t('language')" class="segments languages">
    <button
      v-for="lang in (['id', 'en'] as const)" :key="lang"
      :aria-pressed="locale === lang"
      :aria-label="lang === 'id' ? 'Bahasa Indonesia' : 'English'"
      @click="setLocale(lang)"
    >{{ lang.toUpperCase() }}</button>
  </div>
</template>
