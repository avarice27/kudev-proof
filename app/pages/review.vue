<script setup lang="ts">
import { phases } from '#shared/visit'
import type { GuestReview } from '#shared/reports'

const { t, setLocale, locale } = useI18n()
const review = ref<GuestReview>()
const snapshot = computed(() => review.value?.snapshot)
const busy = ref(true)
const error = ref('')
const form = reactive({ name: '', role: '', note: '', consent: false, decision: 'acknowledged' })
const receipt = ref<HTMLElement>()

// Only persist the display language so an expired or revoked link can explain the error.
const guestLanguage = useCookie<'en' | 'id'>('kp-review-language', { path: '/review', sameSite: 'strict', maxAge: 1800 })
watch(locale, value => { guestLanguage.value = value })

onMounted(async () => {
  const token = location.hash.slice(1)
  history.replaceState(history.state, '', '/review')
  try {
    if (guestLanguage.value === 'en' || guestLanguage.value === 'id') await setLocale(guestLanguage.value)
    if (token) await $fetch('/api/guest/exchange', { method: 'POST', body: { token } })
    const data = await $fetch<GuestReview>('/api/guest', { retry: 0 })
    await setLocale(data.snapshot.settings.locale)
    review.value = data
  } catch (cause) {
    error.value = operationError(cause)
  } finally {
    busy.value = false
  }
})

async function submit() {
  if (busy.value || !review.value) return
  busy.value = true
  error.value = ''
  try {
    review.value = await $fetch<GuestReview>('/api/guest/decision', {
      method: 'POST', body: { ...form, reportId: review.value.id },
    })
    await nextTick()
    receipt.value?.focus()
  } catch (cause) {
    error.value = operationError(cause)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack mx-auto max-w-3xl break-words">
    <template v-if="snapshot && review">
      <header class="panel stack">
        <p class="muted">{{ snapshot.company }} · {{ snapshot.number }} · v{{ snapshot.revision }}</p>
        <h1>{{ snapshot.settings.title }}</h1>
        <strong>{{ snapshot.client }} · {{ snapshot.site }}</strong>
        <p>{{ snapshot.address }}</p>
        <p>{{ snapshot.technician }} · {{ new Date(snapshot.completion).toLocaleString(locale, { timeZone: snapshot.zone }) }} · {{ snapshot.zone }}</p>
        <a class="secondary" :href="'/api/guest/pdf?download=yes&id=' + review.id">{{ t('download') }}</a>
      </header>
      <article v-for="unit in snapshot.units" :key="unit.capture.id" class="panel stack">
        <h2>{{ unit.name }} · {{ unit.room }}</h2>
        <div class="grid grid-cols-2 gap-3">
          <figure v-for="phase in phases" :key="phase">
            <img :src="'/api/guest/photo?reportId=' + review.id + '&id=' + unit.photos[phase]" :alt="unit.name + ' ' + t(phase)" loading="lazy" class="w-full rounded-lg">
            <figcaption>{{ t(phase) }}</figcaption>
          </figure>
        </div>
        <p v-for="key in snapshot.template.checks" :key="key" :class="{ issue: unit.capture.answers[key]?.result === 'issue' }">
          {{ t(key) }} · {{ t(unit.capture.answers[key]!.result!) }} {{ unit.capture.answers[key]?.reason }}
        </p>
        <strong v-if="unit.capture.followUp">{{ t('action') }} · {{ unit.capture.followUp }}</strong>
        <p>{{ unit.capture.notes }}</p>
      </article>
      <section v-if="review.receipt" ref="receipt" tabindex="-1">
        <DecisionReceipt :receipt="review.receipt" />
      </section>
      <form v-else class="panel stack" @submit.prevent="submit">
        <h2>{{ t('decision') }}</h2>
        <label class="field">{{ t('name') }}<input v-model.trim="form.name" required maxlength="80" autocomplete="name"></label>
        <label class="field">{{ t('role') }}<input v-model.trim="form.role" maxlength="80"></label>
        <label class="field">{{ t('decision') }}
          <select v-model="form.decision">
            <option value="acknowledged">{{ t('acknowledge') }}</option>
            <option value="correction_requested">{{ t('correct') }}</option>
          </select>
        </label>
        <label class="field">{{ t('notes') }} {{ form.decision === 'correction_requested' ? '(' + t('required') + ')' : '' }}
          <textarea v-model.trim="form.note" :required="form.decision === 'correction_requested'" maxlength="300" />
        </label>
        <label class="inline toggle"><input v-model="form.consent" type="checkbox" required>{{ t('consent') }}</label>
        <button class="primary" :disabled="busy">{{ t('confirmDecision') }}</button>
      </form>
    </template>
    <p v-if="busy" role="status">{{ t('busy') }}</p>
    <p v-if="error" class="issue" role="alert">{{ t(error === 'denied' ? 'badLink' : error) }}</p>
    <button v-if="error === 'conflict'" class="secondary" @click="reloadNuxtApp({ force: true })">{{ t('reload') }}</button>
  </div>
</template>
