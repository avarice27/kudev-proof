<script setup lang="ts">
definePageMeta({ key: route => route.path })
const { t } = useI18n()
const route = useRoute()
</script>

<template>
  <div class="stack">
    <NuxtLink class="back" to="/app/jobs">← {{ t('jobs') }}</NuxtLink>
    <JobDetail :id="String(route.params.job)" />
  </div>
</template>
