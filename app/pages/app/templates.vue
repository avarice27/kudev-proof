<script setup lang="ts">
import { checks } from '#shared/visit'
import type { Template } from '#shared/operations'

const { t } = useI18n()
const { read, write } = useOperations()
const { active } = useAccount()
const { data, error } = await useAsyncData('latest-template-' + active.value!.id, () => read<{ config: Template } | null>('template'))
const form = ref<Template>(data.value?.config ?? {
  title: t('service'), checks: [...checks], requireNotes: false, version: 0,
})
const busy = ref(false)
const message = ref('')
async function save() {
  busy.value = true
  message.value = ''
  try {
    const result = await write<{ config: Template }>('template', form.value)
    form.value = result.config
    message.value = 'stored'
  } catch (error) {
    message.value = operationError(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack narrow">
    <h1>{{ t('templates') }}</h1>
    <p v-if="error" role="alert">{{ t(operationError(error)) }}</p>
    <form v-else class="panel stack" @submit.prevent="save">
      <h2>{{ t('service') }} <span v-if="form.version">· v{{ form.version }}</span></h2>
      <fieldset class="stack" :disabled="busy" @input="message = ''">
        <label class="field">{{ t('title') }}<input v-model.trim="form.title" required maxlength="100"></label>
        <strong>{{ t('checklist') }}</strong>
        <label v-for="key in checks" :key="key" class="inline toggle">
          <input v-model="form.checks" type="checkbox" :value="key">{{ t(key) }}
        </label>
        <label class="inline toggle"><input v-model="form.requireNotes" type="checkbox">{{ t('mandatoryNotes') }}</label>
        <button class="primary" :disabled="!form.title || !form.checks.length">{{ t('newVersion') }}</button>
      </fieldset>
      <p v-if="message" role="status">{{ t(message) }}</p>
    </form>
  </div>
</template>
