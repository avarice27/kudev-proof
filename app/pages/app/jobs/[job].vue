<script setup lang="ts">
import type { VisitDetail } from '#shared/operations'

definePageMeta({ key: route => route.path })
const { t } = useI18n()
const { active } = useAccount()
const { read } = useOperations()
const path = 'jobs/' + useRoute().params.job
const { data, error, refresh } = await useAsyncData(active.value!.id + path, () => read<VisitDetail>(path))
</script>

<template>
  <div class="stack">
    <NuxtLink class="back" to="/app/jobs">← {{ t('jobs') }}</NuxtLink>
    <button v-if="error" class="secondary" @click="refresh()">{{ t(operationError(error)) }} {{ t('retry') }}</button>
    <VisitEditor v-else-if="data && active" :key="data.lock" :initial="data" :zone="active.timeZone" :technician="active.role === 'technician'" @refresh="refresh()" />
  </div>
</template>
