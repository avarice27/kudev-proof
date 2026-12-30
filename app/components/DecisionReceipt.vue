<script setup lang="ts">
import { reportDate, type Receipt } from '#shared/reports'

defineProps<{ receipt: Receipt, zone: string }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="notice stack break-words" role="status">
    <strong>{{ t(receipt.decision) }}</strong>
    <p>{{ receipt.name }} {{ receipt.role }} · {{ reportDate(receipt.decidedAt, locale, zone) }}</p>
    <p v-if="receipt.note">{{ receipt.note }}</p>
    <small class="break-all">SHA-256 · {{ receipt.sha256 }}</small>
  </div>
</template>
