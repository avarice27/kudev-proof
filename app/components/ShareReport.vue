<script setup lang="ts">
import { reportDate, type Published } from '#shared/reports'

const props = defineProps<{ doc: Published }>()
const emit = defineEmits<{ changed: [], revised: [] }>()
const { write } = useOperations()
const { active } = useAccount()
const { t, locale } = useI18n()
const reason = ref(props.doc.receipt?.decision === 'correction_requested' ? props.doc.receipt.note : '')
const link = ref('')
const busy = ref(false)
const feedback = ref('')
const status = ref<HTMLElement>()
const copyButton = ref<HTMLButtonElement>()
async function manage(action: 'share' | 'revoke' | 'revise') {
  if (busy.value) return
  busy.value = true
  feedback.value = ''
  try {
    const result = await write<{ token?: string }>('links', { reportId: props.doc.id, action, reason: reason.value })
    link.value = result.token ? location.origin + '/review#' + result.token : ''
    emit('changed')
    if (action === 'revise') emit('revised')
    if (action === 'revoke') feedback.value = 'revoked'
  } catch (cause) {
    feedback.value = operationError(cause)
  } finally {
    busy.value = false
    await nextTick()
    const target = feedback.value ? status.value : copyButton.value
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'center' })
  }
}
async function copy(message: boolean) {
  const prefix = message ? t('message') + ' ' + props.doc.number + ' · ' : ''
  try {
    await navigator.clipboard.writeText(prefix + link.value)
    feedback.value = 'copied'
  } catch {
    feedback.value = 'copyFailed'
  }
}
</script>

<template>
  <fieldset :disabled="busy" class="stack">
    <p v-if="doc.expires">{{ t('expires') }} · {{ reportDate(doc.expires, locale, active!.timeZone) }}</p>
    <div class="row-actions">
      <button class="secondary" @click="manage('share')">{{ t(doc.expires ? 'replaceLink' : 'share') }}</button>
      <button v-if="doc.expires" class="text-link" @click="manage('revoke')">{{ t('revoke') }}</button>
    </div>
    <div v-if="link" class="row-actions">
      <button ref="copyButton" class="primary" @click="copy(false)">{{ t('copy') }}</button>
      <button class="secondary" @click="copy(true)">{{ t('whatsapp') }}</button>
    </div>
    <p v-if="feedback" ref="status" tabindex="-1" role="status">{{ t(feedback) }}</p>
    <details>
      <summary class="text-link cursor-pointer">{{ t('revise') }}</summary>
      <label class="field">{{ t('reason') }}<textarea v-model.trim="reason" maxlength="300" /></label>
      <button class="primary" :disabled="!reason" @click="manage('revise')">{{ t('reviseConfirm') }}</button>
    </details>
  </fieldset>
</template>
