<script setup lang="ts">
const { active } = useAccount()
const { read } = useOperations()
const { t, locale } = useI18n()
interface Usage {
  tier: string
  published: number
  reportLimit: number
  technicians: number
  seats: number
  bytes: number
  reserved: number
  byteLimit: number
  validUntil: string
}
const { data, error } = await useAsyncData('usage-' + active.value!.id, () => read<Usage>('usage'))
</script>

<template>
  <section class="panel stack narrow">
    <h2>{{ t('pilot') }}</h2>
    <p v-if="error" role="alert">{{ t('failed') }}</p>
    <template v-else-if="data">
      <strong>{{ data.tier }} · {{ t('validUntil') }} {{ new Date(data.validUntil).toLocaleString(locale) }}</strong>
      <p>{{ t('reports') }} · {{ data.published }} / {{ data.reportLimit }}</p>
      <p>{{ t('technician') }} · {{ data.technicians }} / {{ data.seats }}</p>
      <p>{{ t('storage') }} · {{ ((data.bytes + data.reserved) / 1048576).toFixed(1) }} / {{ data.byteLimit / 1048576 }} MiB</p>
    </template>
    <p v-else>{{ t('quota') }}</p>
  </section>
</template>
