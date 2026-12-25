<script setup lang="ts">
import { toInstant, type CatalogRow, type Template } from '#shared/operations'

const { active } = useAccount()
const { read, write } = useOperations()
const { t } = useI18n()
const client = ref<CatalogRow>()
const site = ref<CatalogRow>()
const units = ref<string[]>([])
const scheduled = ref('')
const busy = ref(false)
const failure = ref('')
const { data, error } = await useAsyncData('job-template-' + active.value!.id, () => read<{ id: string, config: Template } | null>('template'))

function selectUnit(row: CatalogRow) {
  if (units.value.includes(row.id)) units.value = units.value.filter(id => id !== row.id)
  else if (units.value.length < 20) units.value.push(row.id)
}

async function create() {
  busy.value = true
  try {
    const result = await write<{ id: string }>('jobs', {
      siteId: site.value!.id, unitIds: units.value, templateId: data.value!.id,
      plannedAt: toInstant(scheduled.value, active.value!.timeZone),
    })
    await navigateTo('/app/jobs/' + result.id)
  } catch (error) {
    failure.value = operationError(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="active" class="stack">
    <h1>{{ t('newVisit') }}</h1>
    <p v-if="error" role="alert">{{ t(operationError(error)) }}</p>
    <NuxtLink v-else-if="!data" class="text-link" to="/app/templates">{{ t('add') }} · {{ t('templates') }}</NuxtLink>
    <template v-else>
      <p>{{ data.config.title }} · v{{ data.config.version }}</p>
      <div class="row-actions">
        <button v-if="client" class="secondary" @click="client = site = undefined; units = []">← {{ client.name }}</button>
        <button v-if="site" class="secondary" @click="site = undefined; units = []">← {{ site.name }}</button>
      </div>
      <DirectoryList v-if="!client" picker kind="client" @choose="client = $event" />
      <DirectoryList v-else-if="!site" picker kind="site" :parent="client.id" @choose="site = $event" />
      <template v-else>
        <p role="status">{{ t('limit') }} · {{ units.length }}</p>
        <DirectoryList picker kind="unit" :parent="site.id" :selected="units" @choose="selectUnit" />
        <form class="stack narrow" @submit.prevent="create">
          <label class="field">{{ t('planned') }} · {{ active.timeZone }}<input v-model="scheduled" required type="datetime-local"></label>
          <p v-if="failure" class="issue" role="alert">{{ t(failure) }}</p>
          <button class="primary" :disabled="busy || !units.length">{{ t('createDraft') }}</button>
        </form>
      </template>
    </template>
  </div>
</template>
