<script setup lang="ts">
import { ArrowRight, ChevronRight, MapPin, Plus } from '@lucide/vue'
import { states, wallTime, type Page, type VisitListItem } from '#shared/operations'

const { active } = useAccount()
const { read, url } = useOperations()
const { t, locale } = useI18n()
const schedule = ref(active.value!.role === 'technician')
const now = useState('schedule-date', () => new Date().toISOString())
onMounted(() => { now.value = new Date().toISOString() })
const today = computed(() => wallTime(now.value, active.value!.timeZone).slice(0, 10))
const page = ref(1)
const state = ref('')
const date = ref('')
const search = ref('')
const csv = computed(() => {
  const query = new URLSearchParams({ search: search.value, page: String(page.value) })
  if (state.value) query.set('state', state.value)
  if (date.value) query.set('date', date.value)
  return url('export') + '?' + query
})
watch([search, date, state, schedule, today], () => { page.value = 1 })
const { data, status, error, refresh } = await useAsyncData('jobs-' + active.value!.id, () =>
  read<Page<VisitListItem>>('jobs', schedule.value ? { page: page.value, date: today.value } : {
    page: page.value, search: search.value, date: date.value || undefined, state: state.value || undefined,
  }), { watch: [page, search, date, state, schedule, today] })
const ongoing = computed(() => schedule.value && data.value?.rows.find(row =>
  row.state === 'in_progress' || row.state === 'changes_requested'))
const remaining = computed(() => data.value?.rows.filter(row => row !== ongoing.value))
</script>

<template>
  <div v-if="active" class="stack">
    <div class="heading" :class="{ today: schedule }">
      <div>
        <h1>{{ t(schedule ? 'today' : 'jobs') }}</h1>
        <p v-if="schedule">{{ new Date(now).toLocaleDateString(locale, { dateStyle: 'full', timeZone: active.timeZone }) }}</p>
      </div>
      <NuxtLink v-if="active.role !== 'technician'" class="primary" to="/app/jobs/new"><Plus aria-hidden="true" />{{ t('newVisit') }}</NuxtLink>
      <button v-else class="text-link" @click="schedule = !schedule">{{ t(schedule ? 'viewAll' : 'today') }}</button>
    </div>
    <div v-if="!schedule" class="row-actions filters">
      <label class="field">{{ t('client') }} / {{ t('site') }}<input v-model.trim="search" type="search" maxlength="100"></label>
      <label class="field">{{ t('status') }}
        <select v-model="state">
          <option value="">{{ t('all') }}</option>
          <option v-for="key in states" :key="key" :value="key">{{ t(key) }}</option>
        </select>
      </label>
      <label class="field">{{ t('date') }} · {{ active.timeZone }}<input v-model="date" type="date"></label>
    </div>
    <p v-if="status === 'pending'" role="status">{{ t('busy') }}</p>
    <button v-else-if="error" class="secondary" @click="refresh()">{{ t(operationError(error)) }} {{ t('retry') }}</button>
    <p v-else-if="!data?.rows.length" role="status" class="muted">{{ t(schedule ? 'scheduleEmpty' : 'none') }}</p>
    <template v-else>
      <template v-if="ongoing">
        <p class="eyebrow">{{ t(ongoing.state) }}</p>
        <NuxtLink :to="'/app/jobs/' + ongoing.id" class="current-visit stack">
          <div class="heading">
            <h2>{{ ongoing.client }}</h2>
            <time class="eyebrow">{{ wallTime(ongoing.plannedAt, active.timeZone).slice(11) }}</time>
          </div>
          <span class="inline muted"><MapPin aria-hidden="true" />{{ ongoing.site }}</span>
          <span id="visit-progress">{{ t('count', { done: ongoing.completed, total: ongoing.total }, ongoing.total) }}</span>
          <progress aria-labelledby="visit-progress" :value="ongoing.completed" :max="ongoing.total" />
          <span class="primary"><ArrowRight aria-hidden="true" />{{ t('resumeVisit') }}</span>
        </NuxtLink>
      </template>
      <NuxtLink v-for="row in remaining" :key="row.id" class="visit-row" :to="'/app/jobs/' + row.id">
        <time v-if="schedule" class="eyebrow">{{ wallTime(row.plannedAt, active.timeZone).slice(11) }}</time>
        <div class="grow">
          <strong>{{ row.client }}</strong>
          <p class="muted">{{ row.site }} · {{ row.total }} {{ t('units', row.total) }}</p>
          <p v-if="!schedule" class="muted">{{ wallTime(row.plannedAt, active.timeZone).replace('T', ' ') }} · {{ row.technician || '—' }}</p>
          <p class="progress">{{ t(row.state) }}</p>
        </div>
        <ChevronRight aria-hidden="true" />
      </NuxtLink>
    </template>
    <ListPager v-model="page" :more="!!data?.more" />
    <a v-if="active.role !== 'technician' && data?.rows.length" class="text-link" :href="csv">{{ t('csv') }}</a>
  </div>
</template>

<style scoped>
.filters label { flex: 1 1 200px; min-width: 0; margin: 0; }
.current-visit { background: var(--soft); padding: 20px; border-radius: 10px; }
.current-visit h2 { font-size: 24px; }
.current-visit progress { width: 100%; accent-color: var(--brand); height: 10px; }
.visit-row { display: flex; gap: 20px; padding: 16px; align-items: center; border-bottom: 1px solid var(--line); }
.visit-row:hover { background: var(--soft); }
.visit-row .muted, .progress { font-size: 14px; }
.visit-row time { font-size: 16px; align-self: flex-start; }
.today { margin-bottom: 16px; }
@media (max-width: 767px) {
  .today { background: var(--rail); color: white; margin: -16px -16px 12px; padding: 24px 16px; }
  .today h1 { font-size: 32px; }
  .today .text-link { color: var(--mint); }
  .visit-row { padding-inline: 0; }
}
</style>
