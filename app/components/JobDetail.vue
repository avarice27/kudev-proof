<script setup lang="ts">
import type { VisitDetail } from '#shared/operations'

const props = defineProps<{ id: string }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const { active } = useAccount()
const { read } = useOperations()
const path = 'jobs/' + props.id
const { data, error, refresh } = await useAsyncData(active.value!.id + path, () => read<VisitDetail>(path))
const focusAfterRefresh = ref(false)
async function refreshReport() {
  focusAfterRefresh.value = true
  await refresh()
  emit('changed')
}
</script>

<template>
  <div class="stack">
    <button v-if="error" class="secondary" @click="refresh()">{{ t(operationError(error)) }} {{ t('retry') }}</button>
    <VisitEditor
      v-else-if="data && active" :key="data.lock" :initial="data" :zone="active.timeZone"
      :technician="active.role === 'technician'" :focus-after-refresh="focusAfterRefresh"
      @refresh="refreshReport" @changed="emit('changed')"
    />
  </div>
</template>
