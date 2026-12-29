<script setup lang="ts">
import { phases } from '#shared/visit'
import { Camera } from '@lucide/vue'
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
        <strong>{{ t(phase) }}</strong>
        <img v-if="item.photos[phase]" :src="url('photos/' + item.photos[phase])" :alt="item.name + ' ' + t(phase)">
        <label v-if="editable" class="picker">
          <Camera aria-hidden="true" />{{ t(item.photos[phase] ? 'replace' : 'add') }}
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
.pair > div { align-content: start; }
.picker { display: flex; position: relative; align-items: center; justify-content: center; gap: 8px; color: var(--brand); background: var(--soft); min-height: 48px; font-weight: 600; border: 1px dashed var(--brand); border-radius: 8px; }
.picker:focus-within { outline: 3px solid var(--focus); outline-offset: 2px; }
.picker input { position: absolute; inset: 0; opacity: 0; height: 100%; cursor: pointer; }
.picker:has(:disabled) { background: var(--disabled); }
img { border-radius: 8px; width: 100%; height: auto; aspect-ratio: 1.8; object-fit: contain; background: var(--canvas); }
.picker input::file-selector-button { cursor: pointer; }
</style>
