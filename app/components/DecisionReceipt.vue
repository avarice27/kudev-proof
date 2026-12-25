<script setup lang="ts">
import type { Receipt } from '#shared/reports'

defineProps<{ receipt: Receipt }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="notice stack break-words" role="status">
    <strong>{{ t(receipt.decision) }}</strong>
    <p>{{ receipt.name }} {{ receipt.role }} · {{ new Date(receipt.decidedAt).toLocaleString(locale) }}</p>
    <p v-if="receipt.note">{{ receipt.note }}</p>
    <small class="break-all">SHA-256 · {{ receipt.sha256 }}</small>
  </div>
</template>
