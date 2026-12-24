<script setup lang="ts">
import { phases, type Locale } from '#shared/visit'
defineProps<{ unit: string, language: Locale }>()
const { t } = useI18n()
</script>

<template>
  <div class="pair">
    <figure v-for="phase in phases" :key="phase">
      <div class="sample" :class="phase" aria-hidden="true">
        <span class="ac" />
        <b>DEMO</b>
      </div>
      <figcaption>{{ unit }} · {{ t(phase, {}, { locale: language }) }}</figcaption>
    </figure>
  </div>
</template>
