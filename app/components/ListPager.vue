<script setup lang="ts">
defineProps<{ more: boolean }>()
const page = defineModel<number>({ required: true })
const { t } = useI18n()
</script>

<template>
  <div v-if="more || page > 1" class="heading">
    <button type="button" class="secondary" :disabled="page <= 1" @click="page--">{{ t('previous') }}</button>
    <span>{{ t('page') }} {{ page }}</span>
    <button type="button" class="secondary" :disabled="!more" @click="page++">{{ t('next') }}</button>
  </div>
</template>
