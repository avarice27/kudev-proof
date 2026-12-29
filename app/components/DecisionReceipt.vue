<script setup lang="ts">
import { reportDate, type Receipt } from '#shared/reports'
import { CircleCheck, CircleAlert } from '@lucide/vue'

defineProps<{ receipt: Receipt, zone: string }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="receipt stack break-words" :class="{ correction: receipt.decision === 'correction_requested' }" role="status">
    <h2 class="inline">
      <CircleCheck v-if="receipt.decision === 'acknowledged'" aria-hidden="true" />
      <CircleAlert v-else aria-hidden="true" />
      {{ t(receipt.decision) }}
    </h2>
    <p>{{ receipt.name }} {{ receipt.role }} · {{ reportDate(receipt.decidedAt, locale, zone) }}</p>
    <p v-if="receipt.note">{{ receipt.note }}</p>
    <details>
      <summary class="cursor-pointer">{{ t('documentDetails') }}</summary>
      <small class="break-all">SHA-256 · {{ receipt.sha256 }}</small>
    </details>
  </div>
</template>

<style scoped>
.receipt { padding: 20px; background: var(--soft); border-radius: 8px; color: var(--hover); }
.correction { background: var(--warning-bg); color: var(--warning); }
</style>
