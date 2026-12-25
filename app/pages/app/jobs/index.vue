<script setup lang="ts">
import { states, wallTime, type Page, type VisitSummary } from '#shared/operations'

const { active } = useAccount()
const { read, url } = useOperations()
const { t } = useI18n()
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
watch([search, date, state], () => { page.value = 1 })
const { data, status, error, refresh } = await useAsyncData('jobs-' + active.value!.id, () =>
  read<Page<VisitSummary>>('jobs', {
    page: page.value, search: search.value, date: date.value || undefined, state: state.value || undefined,
  }), { watch: [page, search, date, state] })
</script>

<template>
  <div v-if="active" class="stack">
    <div class="heading">
      <h1>{{ t('jobs') }}</h1>
      <NuxtLink v-if="active.role !== 'technician'" class="primary" to="/app/jobs/new">{{ t('newVisit') }}</NuxtLink>
    </div>
    <div class="row-actions filters">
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
    <p v-else-if="!data?.rows.length" role="status">{{ t('none') }}</p>
    <template v-else>
      <NuxtLink v-for="row in data.rows" :key="row.id" class="panel heading" :to="'/app/jobs/' + row.id">
        <div>
          <strong>{{ row.client }} · {{ row.site }}</strong>
          <p class="muted">{{ wallTime(row.plannedAt, active.timeZone).replace('T', ' ') }} · {{ row.technician || '—' }}</p>
        </div>
        <strong class="progress">{{ t(row.state) }} →</strong>
      </NuxtLink>
    </template>
    <ListPager v-model="page" :more="!!data?.more" />
    <a v-if="active.role !== 'technician' && data?.rows.length" class="text-link" :href="csv">{{ t('csv') }}</a>
  </div>
</template>

<style scoped>
.filters label { flex: 1 1 200px; min-width: 0; margin: 0; }
</style>
