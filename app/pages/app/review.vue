<script setup lang="ts">
import { CircleAlert, CircleCheck, Search } from '@lucide/vue'
import { wallTime, type Page, type VisitListItem } from '#shared/operations'

const { t } = useI18n()
const { active } = useAccount()
const { read } = useOperations()
const page = ref(1)
const search = ref('')
const selected = ref('')
const detail = ref<HTMLElement>()
watch(search, () => { page.value = 1 })
watch([search, page], () => { selected.value = '' })
const { data, status, error, refresh } = await useAsyncData('review-' + active.value!.id, () =>
  read<Page<VisitListItem>>('jobs', { state: 'submitted', search: search.value, page: page.value }),
{ watch: [search, page] })
const current = computed(() => selected.value || data.value?.rows[0]?.id)
async function choose(id: string) {
  selected.value = id
  await nextTick()
  detail.value?.focus({ preventScroll: true })
  detail.value?.scrollIntoView({ block: 'start' })
}
function updated() {
  // Keep the receipt or correction visible when this visit leaves the queue.
  selected.value = current.value || ''
  refresh()
}
</script>

<template>
  <div v-if="active" class="inbox">
    <section class="queue">
      <h1>{{ t('needsReview') }}</h1>
      <label class="field">
        <Search aria-hidden="true" />
        <input v-model.trim="search" type="search" :aria-label="t('searchQueue')" :placeholder="t('searchQueue')" maxlength="100">
      </label>
      <p v-if="status === 'pending'" role="status">{{ t('busy') }}</p>
      <button v-else-if="error" class="secondary" @click="refresh()">{{ t('retry') }}</button>
      <div v-else-if="!data?.rows.length" class="stack">
        <p role="status" class="muted">{{ t(search ? 'none' : 'emptyInbox') }}</p>
        <NuxtLink v-if="!search" class="text-link" to="/app/jobs">{{ t('viewAll') }}</NuxtLink>
      </div>
      <button v-for="row in data?.rows" :key="row.id" class="entry" :aria-pressed="row.id === current" @click="choose(row.id)">
        <span class="heading">
          <strong>{{ row.client }}</strong>
          <time>{{ wallTime(row.plannedAt, active.timeZone).replace('T', ' ') }}</time>
        </span>
        <span class="muted">{{ row.site }} · {{ row.total }} {{ t('units', row.total) }}</span>
        <span v-if="row.issues" class="inline issue"><CircleAlert aria-hidden="true" />{{ t('issuesFound', { n: row.issues }) }}</span>
        <span v-else class="inline progress"><CircleCheck aria-hidden="true" />{{ t('passedChecks') }}</span>
      </button>
      <ListPager v-model="page" :more="!!data?.more" />
    </section>
    <section v-if="current" ref="detail" class="detail" tabindex="-1">
      <Suspense :key="current">
        <JobDetail :id="current" @changed="updated" />
        <template #fallback><p role="status">{{ t('busy') }}</p></template>
      </Suspense>
    </section>
    <section v-else-if="status === 'success' && !search" class="empty stack">
      <CircleCheck aria-hidden="true" />
      <h2>{{ t('emptyInbox') }}</h2>
      <NuxtLink class="primary" to="/app/jobs/new">{{ t('newVisit') }}</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.inbox { background: white; overflow-wrap: anywhere; }
.queue { padding: 20px 16px; background: #F8FAFA; }
.queue h1 { font-size: 28px; }
.queue .field { position: relative; margin-bottom: 20px; }
.field svg { position: absolute; top: 12px; left: 12px; color: var(--muted); }
.field input { padding-left: 40px; background: white; }
.entry { display: grid; width: 100%; padding: 16px 12px; gap: 6px; text-align: left; border-bottom: 1px solid var(--line); }
.entry strong { font-size: 17px; }
.entry time { font: 500 12px "IBM Plex Mono", monospace; color: var(--muted); }
.entry .inline { font-size: 13px; font-weight: 600; }
.entry svg { width: 16px; height: 16px; }
.entry:hover, .entry[aria-pressed=true] { background: var(--soft); }
.entry[aria-pressed=true] { box-shadow: inset 4px 0 var(--brand); }
.detail { padding: 24px 16px; min-width: 0; }
.empty { margin: auto; justify-items: center; padding: 32px; text-align: center; gap: 24px; }
.empty svg { width: 48px; height: 48px; color: var(--brand); }
@media (max-width: 1023px) {
  .queue { max-height: 45dvh; overflow-y: auto; }
}
@media (min-width: 1024px) {
  .inbox { display: grid; grid-template-columns: minmax(288px, 32%) minmax(0, 1fr); min-height: 100dvh; margin: -32px; }
  .queue .stack p { display: none; }
  .queue { position: sticky; top: 0; align-self: start; height: 100dvh; overflow-y: auto; padding: 32px 16px; border-right: 1px solid var(--line); }
  .detail { padding: 32px; }
}
</style>
