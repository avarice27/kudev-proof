<script setup lang="ts">
import { allows, timeZones } from '#shared/access'

const { t, setLocale } = useI18n()
const { active } = useAccount()
const language = ref(active.value?.locale ?? 'id')
const zone = ref(active.value?.timeZone ?? 'Asia/Jakarta')
const canEdit = computed(() => active.value && allows(active.value.role, 'settings'))
const { save, busy, error, success } = useWorkspaceForm('settings')
async function submit() {
  await save({ locale: language.value, timeZone: zone.value })
  if (success.value) await setLocale(language.value)
}
</script>

<template>
  <form v-if="active" class="panel stack narrow" @submit.prevent="submit">
    <h2>{{ active.name }}</h2>
    <label class="field">
      {{ t('defaultLanguage') }}
      <select v-model="language" :disabled="!canEdit || busy">
        <option value="id">Bahasa Indonesia</option>
        <option value="en">English</option>
      </select>
    </label>
    <label class="field">
      {{ t('zone') }}
      <select v-model="zone" :disabled="!canEdit || busy">
        <option v-for="item in timeZones" :key="item">{{ item }}</option>
      </select>
    </label>
    <p v-if="error" role="alert" class="issue">{{ t(error) }}</p>
    <p v-if="success" role="status">{{ t('saved') }}</p>
    <UButton v-if="canEdit" type="submit" class="primary" :disabled="busy">{{ t(busy ? 'busy' : 'save') }}</UButton>
  </form>
  <p v-else>{{ t('noAccess') }}</p>
</template>
