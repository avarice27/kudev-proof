<script setup lang="ts">
import type { VisitDetail } from '#shared/operations'
import { reportDate, type Published } from '#shared/reports'

const props = defineProps<{ job: VisitDetail, focusPublished: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const { t, locale } = useI18n()
const { active } = useAccount()
const { read, write, url } = useOperations()
const { data: reports, error, refresh } = await useAsyncData('history-' + props.job.id, () =>
  read<Published[]>('reports', { visitId: props.job.id }))
const settings = ref({
  visitId: props.job.id, lock: props.job.lock, title: props.job.config.title,
  locale: active.value!.locale, summary: true,
})
const busy = ref(false)
const failure = ref('')
const preview = ref('')
const approval = ref('')
const headings = ref<HTMLElement[]>([])
onMounted(() => {
  if (!props.focusPublished) return
  const heading = headings.value.find(element => element.dataset.active === 'true')
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'center' })
})
function reset() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  approval.value = ''
}
watch(settings, reset, { deep: true })
onBeforeUnmount(reset)
async function submit(publish: boolean) {
  if (busy.value) return
  busy.value = true
  failure.value = ''
  try {
    if (publish) {
      await write('publish', { settings: settings.value, approval: approval.value })
      reset()
      await refresh()
      emit('refresh')
    } else {
      reset()
      const result = await $fetch.raw<Blob>(url('preview'), { method: 'POST', body: settings.value, responseType: 'blob' })
      approval.value = result.headers.get('x-approval') || ''
      preview.value = URL.createObjectURL(result._data!)
    }
  } catch (cause) {
    const code = operationError(cause)
    failure.value = code === 'invalid' ? 'invalidPdf' : code
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="stack">
    <h2>{{ t('reports') }}</h2>
    <div v-if="job.state === 'submitted'" class="report-layout">
      <fieldset class="panel stack min-w-0" :disabled="busy">
        <label class="field">{{ t('title') }}<input v-model.trim="settings.title" maxlength="100"></label>
        <label class="field">{{ t('reportLanguage') }}
          <select v-model="settings.locale">
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </label>
        <label class="inline toggle"><input v-model="settings.summary" type="checkbox">{{ t('summary') }}</label>
        <button class="secondary" :disabled="!settings.title" @click="submit(false)">{{ t('preview') }}</button>
        <a v-if="preview" :href="preview" class="text-link" target="_blank" rel="noreferrer">{{ t('print') }}</a>
        <button class="primary" :disabled="!approval" @click="submit(true)">{{ t('publish') }}</button>
        <p v-if="busy" role="status">{{ t('busy') }}</p>
        <p v-if="failure" class="issue" role="alert">{{ t(failure) }}</p>
      </fieldset>
      <iframe v-if="preview" :src="preview" :title="t('preview')" class="w-full min-h-[640px]" />
    </div>
    <button v-if="error" class="secondary" @click="refresh()">{{ t('retry') }}</button>
    <article v-for="doc in reports" :key="doc.id" class="panel stack">
      <div class="heading">
        <h2 ref="headings" :data-active="doc.active" tabindex="-1">{{ doc.number }} · v{{ doc.revision }}</h2>
        <a class="secondary" :href="url('reports/' + doc.id)">{{ t('download') }}</a>
      </div>
      <p>{{ t(doc.active ? 'published' : 'superseded') }} · {{ reportDate(doc.publishedAt, locale, active!.timeZone) }}</p>
      <DecisionReceipt v-if="doc.receipt" :receipt="doc.receipt" :zone="active!.timeZone" />
      <small v-else class="muted break-all">SHA-256 · {{ doc.sha256 }}</small>
      <ShareReport v-if="doc.active" :doc="doc" @changed="refresh()" @revised="emit('refresh')" />
    </article>
  </section>
</template>

<style scoped>
@media (min-width: 1024px) {
  .report-layout { grid-template-columns: 280px minmax(0, 1fr); }
}
</style>
