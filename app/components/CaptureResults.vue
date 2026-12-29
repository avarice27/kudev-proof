<script setup lang="ts">
import { CircleAlert, CircleCheck } from '@lucide/vue'
import type { Capture, Template } from '#shared/operations'

defineProps<{ capture: Capture, checks: Template['checks'] }>()
const { t } = useI18n()
</script>

<template>
  <div class="results">
    <div v-for="key in checks" :key="key" class="result">
      <div class="heading">
        <span>{{ t(key) }}</span>
        <strong v-if="capture.answers[key]?.result === 'issue'" class="inline issue"><CircleAlert aria-hidden="true" />{{ t('issue') }}</strong>
        <strong v-else-if="capture.answers[key]?.result === 'ok'" class="inline progress"><CircleCheck aria-hidden="true" />{{ t('ok') }}</strong>
        <span v-else>{{ t(capture.answers[key]?.result || 'empty') }}</span>
      </div>
      <p v-if="capture.answers[key]?.reason" :class="{ finding: capture.answers[key]?.result === 'issue' }">{{ capture.answers[key]?.reason }}</p>
    </div>
    <p v-if="capture.followUp" class="follow-up"><strong>{{ t('action') }}</strong> · {{ capture.followUp }}</p>
    <p v-if="capture.notes">{{ capture.notes }}</p>
  </div>
</template>

<style scoped>
.results { margin-top: 12px; font-size: 16px; }
.result { padding: 12px 0; border-top: 1px solid var(--line); }
.result strong { font-size: 15px; }
.results p { padding: 12px; margin-top: 8px; white-space: pre-line; }
.finding { background: var(--blush); color: var(--issue); border-left: 3px solid; }
.follow-up { background: var(--canvas); }
</style>
