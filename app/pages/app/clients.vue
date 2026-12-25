<script setup lang="ts">
import type { CatalogRow } from '#shared/operations'

const { t } = useI18n()
const client = ref<CatalogRow>()
const site = ref<CatalogRow>()
const heading = ref<HTMLElement>()

function back() {
  if (site.value) site.value = undefined
  else client.value = undefined
  heading.value?.focus()
}
</script>

<template>
  <div class="stack">
    <h1 ref="heading" tabindex="-1">{{ t('clients') }}</h1>
    <div v-if="client">
      <button class="text-link" @click="back">← {{ t('back') }}</button>
      <p>{{ client.name }} {{ site ? ' / ' + site.name : '' }}</p>
    </div>
    <DirectoryList v-if="!client" kind="client" @choose="client = $event" />
    <DirectoryList v-else-if="!site" kind="site" :parent="client.id" @choose="site = $event" />
    <DirectoryList v-else kind="unit" :parent="site.id" />
  </div>
</template>
