<script setup lang="ts">
import { ArrowRight, CalendarDays, MapPin, Wind } from '@lucide/vue'
import { visitDate } from '#shared/visit'
const { t, locale } = useI18n()
const { finished, units, issues } = useVisit()
</script>

<template>
  <div>
    <h1>{{ t('visits') }}</h1>
    <article class="panel visit">
      <div class="stack">
        <div class="inline muted"><Wind />{{ t('service') }} · #0042</div>
        <h2>Maple Office Demo</h2>
        <div class="inline"><MapPin />{{ t('floor') }} · {{ units.length }} {{ t('units', units.length) }}</div>
        <div class="inline"><CalendarDays />{{ visitDate(locale) }} WIB</div>
      </div>
      <div class="stack">
        <strong>{{ t('count', { done: finished, total: units.length }, units.length) }}</strong>
        <span v-if="issues" class="issue">{{ t('issue') }} · {{ issues }}</span>
        <UButton class="primary" to="/app/visits/0042/capture">
          {{ t('open') }} <ArrowRight />
        </UButton>
      </div>
    </article>
    <p class="muted footnote">{{ t('limitations') }}</p>
  </div>
</template>
