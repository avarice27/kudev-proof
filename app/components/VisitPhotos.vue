<script setup lang="ts">
import { phases } from '#shared/visit'
import { maxPhoto } from '#shared/reports'
import type { VisitDetail } from '#shared/operations'

const props = defineProps<{ job: VisitDetail, item: VisitDetail['units'][number], editable: boolean, busy: boolean, validating: boolean }>()
const emit = defineEmits<{ busy: [value: boolean], saved: [phase: 'before' | 'after', id: string, lock: number] }>()
const { write, url } = useOperations()
const { t } = useI18n()
type Phase = typeof phases[number]
const pending = shallowRef<{ phase: Phase, file: File }>()
const error = ref('')
const stage = ref('')

async function upload(phase: Phase, file?: File) {
  if (!file || props.busy) return
  error.value = ''
  pending.value = { phase, file }
  if (file.size > maxPhoto || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    error.value = 'badPhoto'
    return
  }
  emit('busy', true)
  try {
    stage.value = 'uploading'
    const ticket = await write<{ id: string, put?: string }>('photos', {
      visitId: props.job.id, unitId: props.item.capture.id, lock: props.job.lock, phase, mime: file.type, bytes: file.size,
    })
    if (ticket.put) {
      const response = await fetch(ticket.put, { method: 'PUT', body: file, credentials: 'omit', referrerPolicy: 'no-referrer' })
      if (!response.ok) throw new Error()
    }
    stage.value = 'processing'
    const result = await $fetch<{ id: string, lock: number }>(url('photos/' + ticket.id), {
      method: 'PUT', body: ticket.put ? new Blob([]) : file, headers: { 'content-type': 'application/octet-stream' }, retry: 0,
    })
    emit('saved', phase, result.id, result.lock)
    pending.value = undefined
  } catch (cause) {
    error.value = operationError(cause)
    if (error.value === 'invalid') error.value = 'badPhoto'
  } finally {
    stage.value = ''
    emit('busy', false)
  }
}
</script>

<template>
  <div class="stack">
    <div class="pair">
      <div v-for="phase in phases" :key="phase" class="stack">
        <strong>{{ item.name }} · {{ t(phase) }}</strong>
        <img v-if="item.photos[phase]" :src="url('photos/' + item.photos[phase])" :alt="item.name + ' ' + t(phase)">
        <label v-if="editable" class="stack">
          {{ t(item.photos[phase] ? 'replace' : 'add') }}
          <input
            :id="'field-' + phase" class="w-full min-w-0" type="file" accept="image/jpeg,image/png,image/webp"
            :aria-label="item.name + ' ' + t(phase)" :aria-invalid="validating && !item.photos[phase]" :disabled="busy"
            @change="upload(phase, ($event.target as HTMLInputElement).files?.[0])"
          >
        </label>
        <span v-if="!item.photos[phase]" :class="validating ? 'issue' : 'muted'">{{ t('photoRequired') }}</span>
      </div>
    </div>
    <p v-if="stage" role="status">{{ t(stage) }}</p>
    <div v-if="error && pending" role="alert" class="issue">
      {{ t(pending.phase) }} · {{ t(error) }}
      <button v-if="['failed', 'slow'].includes(error)" type="button" class="secondary" @click="upload(pending.phase, pending.file)">{{ t('retry') }}</button>
    </div>
  </div>
</template>

<style scoped>
.pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 480px) {
  .pair { grid-template-columns: minmax(0, 1fr); }
}
img { border-radius: 8px; width: 100%; height: 140px; object-fit: contain; background: var(--canvas); }
input::file-selector-button { color: var(--brand); font-weight: 600; padding: 8px; min-height: 44px; cursor: pointer; }
</style>
