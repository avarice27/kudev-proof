<script setup lang="ts">
import { missingFields, timeError, toInstant, wallTime, type Change, type VisitDetail, type VisitState } from '#shared/operations'
import { phases, results } from '#shared/visit'

const props = defineProps<{ initial: VisitDetail, zone: string, technician: boolean, focusAfterRefresh: boolean }>()
defineEmits<{ refresh: [] }>()
const { t } = useI18n()
const { write } = useOperations()
const job = ref(structuredClone(toRaw(props.initial)))
const current = ref(0)
const statusHeading = ref<HTMLElement>()
onMounted(() => {
  if (props.focusAfterRefresh && job.value.state === 'changes_requested') {
    statusHeading.value?.focus({ preventScroll: true })
    statusHeading.value?.scrollIntoView({ block: 'center' })
  }
})
const item = computed(() => job.value.units[current.value]!)
const capture = computed(() => item.value.capture)
const assignment = ref(job.value.assignedTo || '')
const reason = ref('')
const times = ref({
  arrival: job.value.arrival ? wallTime(job.value.arrival, props.zone) : '',
  completion: job.value.completion ? wallTime(job.value.completion, props.zone) : '',
})
const editable = computed(() => props.technician && ['assigned', 'in_progress', 'changes_requested'].includes(job.value.state))
const errors = computed(() => job.value.units.map(unit => [
  ...missingFields(unit.capture, job.value.config), ...phases.filter(phase => !unit.photos[phase]),
]))
function photoSaved(phase: 'before' | 'after', id: string, lock: number) {
  item.value.photos[phase] = id
  job.value.lock = lock
  job.value.state = 'in_progress'
}
const finished = computed(() => errors.value.filter(fields => !fields.length).length)
const issue = computed(() => Object.values(capture.value.answers).some(answer => answer?.result === 'issue'))
const validating = ref(false)
const busy = ref(false)
const dirty = ref(false)
const failure = ref('')
const lastAction = ref<Change['action']>()
const timeFields = ['arrival', 'completion'] as const
const draft = computed(() => ({
  units: job.value.units.map(unit => unit.capture),
  arrival: times.value.arrival ? toInstant(times.value.arrival, props.zone) : null,
  completion: times.value.completion ? toInstant(times.value.completion, props.zone) : null,
}))

watch([() => job.value.units.map(unit => unit.capture), times], () => { dirty.value = true }, { deep: true })
watchEffect(() => {
  if (failure.value === 'missing' && finished.value === job.value.units.length) failure.value = ''
  if (failure.value === 'timeMissing' && !timeError(draft.value)) failure.value = ''
})
function beforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value || busy.value) event.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onUnmounted(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave(() => !(dirty.value || busy.value) || window.confirm(t('leave')))

function invalid(key: string) {
  return validating.value && errors.value[current.value]!.includes(key)
}

async function persist(change: Change) {
  const updated = await write<{ lock: number, state: VisitState }>('jobs/' + job.value.id, change)
  job.value.lock = updated.lock
  job.value.state = updated.state
  dirty.value = false
}

async function apply(action: Change['action']) {
  if (busy.value) return
  if (action === 'cancel' && !window.confirm(t('cancelVisit') + '?')) return
  lastAction.value = action
  failure.value = ''
  if (action === 'submit') {
    validating.value = true
    const index = errors.value.findIndex(fields => fields.length)
    const time = timeError(draft.value)
    if (index >= 0 || time) {
      if (index >= 0) current.value = index
      failure.value = index >= 0 ? 'missing' : 'timeMissing'
      await nextTick()
      const key = index >= 0 ? errors.value[index]![0]! : time!
      const field = document.getElementById('field-' + key)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center', behavior: 'instant' })
      return
    }
  }
  busy.value = true
  const lock = job.value.lock
  try {
    if (action === 'assign') {
      await persist({ action, lock, technician: assignment.value })
      job.value.assignedTo = assignment.value
      job.value.technician = job.value.staff.find(member => member.id === assignment.value)!.name
    } else if (action === 'return') {
      await persist({ action, lock, reason: reason.value })
      job.value.reason = reason.value
    } else if (action === 'cancel') {
      await persist({ action, lock })
    } else {
      if (action === 'submit' && job.value.state !== 'in_progress') {
        await persist({ action: 'save', lock, draft: draft.value })
      }
      await persist({ action, lock: job.value.lock, draft: draft.value })
      validating.value = false
    }
    if (action !== 'save') {
      await nextTick()
      statusHeading.value?.focus()
      statusHeading.value?.scrollIntoView({ block: 'center' })
    }
  } catch (error) {
    failure.value = operationError(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <header class="stack">
      <div class="heading">
        <h1>{{ job.client }} · {{ job.site }}</h1>
        <strong ref="statusHeading" tabindex="-1" role="status" class="progress">{{ t(job.state) }}</strong>
      </div>
      <p>{{ job.address }} · {{ wallTime(job.plannedAt, zone).replace('T', ' ') }} · {{ zone }}</p>
      <p class="muted">{{ job.config.title }} · v{{ job.config.version }} · {{ job.technician || '—' }}</p>
      <p v-if="job.reason && ['changes_requested', 'in_progress'].includes(job.state)" class="notice">{{ t('changes_requested') }} · {{ job.reason }}</p>
    </header>
    <form v-if="!technician && ['draft', 'assigned'].includes(job.state)" class="row-actions" @submit.prevent="apply('assign')">
      <template v-if="job.staff.length">
        <label class="field">{{ t('technician') }}
          <select v-model="assignment" required :disabled="busy">
            <option value="">—</option>
            <option v-for="member in job.staff" :key="member.id" :value="member.id">{{ member.name }}</option>
          </select>
        </label>
        <button class="secondary" :disabled="busy || assignment === job.assignedTo">{{ t('assign') }}</button>
      </template>
      <p v-else>{{ t('noTech') }}</p>
    </form>
    <div class="capture">
      <section>
        <h2>{{ t('count', { done: finished, total: job.units.length }) }}</h2>
        <div class="unit-list">
          <button
            v-for="(unit, index) in job.units" :key="unit.capture.id" :aria-pressed="current === index"
            :disabled="busy" @click="current = index"
          >
            <strong>{{ unit.name }}</strong>
            <span>{{ t(errors[index]?.length ? 'empty' : 'done') }}</span>
          </button>
        </div>
        <fieldset :disabled="!editable || busy">
          <legend>{{ zone }}</legend>
          <label v-for="key in timeFields" :key="key" class="field">
            {{ t(key) }}
            <input :id="'field-' + key" v-model="times[key]" type="datetime-local" :aria-invalid="validating && timeError(draft) === key">
            <span v-if="validating && timeError(draft) === key" class="issue">{{ t('timeMissing') }}</span>
          </label>
        </fieldset>
      </section>
      <section :key="capture.id" class="panel">
        <h2>{{ item.name }} · {{ item.room }}</h2>
        <fieldset :disabled="!editable || busy">
          <fieldset v-for="key in job.config.checks" :key="key" class="check">
            <legend>{{ t(key) }}</legend>
            <div class="segments">
              <label v-for="result in results" :key="result">
                <input
                  :id="result === 'ok' ? 'field-' + key : undefined"
                  v-model="capture.answers[key]!.result" :name="key" type="radio" :value="result"
                  :aria-invalid="invalid(key)" @change="capture.answers[key]!.reason = ''"
                >
                <span>{{ t(result) }}</span>
              </label>
            </div>
            <p v-if="invalid(key)" class="issue">{{ t('chooseResult') }}</p>
            <label v-if="capture.answers[key]?.result && capture.answers[key]?.result !== 'ok'" class="field">
              {{ t('reason') }} · {{ t(key) }}
              <textarea :id="'field-' + key + '-reason'" v-model="capture.answers[key]!.reason" maxlength="120" :aria-invalid="invalid(key + '-reason')" />
              <span v-if="invalid(key + '-reason')" class="issue">{{ t('needReason') }}</span>
            </label>
          </fieldset>
          <label class="field">
            {{ t('action') }} {{ issue ? '· ' + t('required') : '' }}
            <textarea id="field-followUp" v-model="capture.followUp" maxlength="160" :aria-invalid="invalid('followUp')" />
            <span v-if="invalid('followUp')" class="issue">{{ t('needAction') }}</span>
          </label>
          <label class="field">
            {{ t('notes') }} {{ job.config.requireNotes ? '· ' + t('required') : '' }}
            <textarea id="field-notes" v-model="capture.notes" maxlength="300" :aria-invalid="invalid('notes')" />
          </label>
        </fieldset>
        <VisitPhotos
          :job="job" :item="item" :editable="editable" :busy="busy" :validating="validating"
          @busy="busy = $event" @saved="photoSaved"
        />
      </section>
    </div>
    <ReportPanel
      v-if="!technician && !['draft', 'assigned'].includes(job.state)" :job="job"
      :focus-published="focusAfterRefresh && job.state === 'published'" @refresh="$emit('refresh')"
    />
    <form v-if="!technician && job.state === 'submitted'" class="stack" @submit.prevent="apply('return')">
      <label class="field">{{ t('reason') }}<textarea v-model.trim="reason" required maxlength="300" /></label>
      <button class="primary" :disabled="busy || !reason">{{ t('sendBack') }}</button>
    </form>
    <div v-if="failure" role="alert" class="issue">
      {{ t(failure) }}
      <button v-if="failure === 'conflict'" class="secondary" @click="reloadNuxtApp({ force: true })">{{ t('reload') }}</button>
      <button v-else-if="lastAction && ['failed', 'slow'].includes(failure)" class="secondary" @click="apply(lastAction)">{{ t('retry') }}</button>
    </div>
    <div v-if="editable" class="actions">
      <span role="status">{{ t(busy ? 'busy' : dirty ? 'pending' : 'stored') }}</span>
      <button class="secondary" :disabled="busy" @click="apply('save')">{{ t('saveDraft') }}</button>
      <button class="primary" :disabled="busy" @click="apply('submit')">{{ t('submit') }}</button>
    </div>
    <button v-if="!technician && !['published', 'cancelled'].includes(job.state)" class="text-link" :disabled="busy" @click="apply('cancel')">{{ t('cancelVisit') }}</button>
  </div>
</template>
