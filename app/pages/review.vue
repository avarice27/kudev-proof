<script setup lang="ts">
import { phases } from '#shared/visit'
import { ArrowLeft, ArrowRight, Download } from '@lucide/vue'
import { reportDate, type GuestReview } from '#shared/reports'

const { t, setLocale, locale } = useI18n()
const review = ref<GuestReview>()
const snapshot = computed(() => review.value?.snapshot)
const busy = ref(true)
const error = ref('')
const form = reactive({ name: '', role: '', note: '', consent: false, decision: 'acknowledged' })
const receipt = ref<HTMLElement>()
const responding = ref(false)
const sectionTitle = ref<HTMLElement>()
async function showResponse(value: boolean) {
  responding.value = value
  await nextTick()
  sectionTitle.value?.focus({ preventScroll: true })
  window.scrollTo({ top: 0 })
}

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
    responding.value = false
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
  <div class="guest stack mx-auto max-w-3xl break-words">
    <template v-if="snapshot && review">
      <button v-if="responding" class="text-link gap-2" :disabled="busy" @click="showResponse(false)">
        <ArrowLeft aria-hidden="true" />{{ t('backReport') }}
      </button>
      <p class="eyebrow">{{ snapshot.company }} / {{ snapshot.number }} / v{{ snapshot.revision }}</p>
      <h1 ref="sectionTitle" tabindex="-1">{{ responding ? t('decision') : snapshot.settings.title }}</h1>
      <section v-if="review.receipt" ref="receipt" tabindex="-1">
        <DecisionReceipt :receipt="review.receipt" :zone="snapshot.zone" />
        <p class="muted mt-2">{{ t('receiptSaved') }}</p>
      </section>
      <header v-if="!responding" class="stack">
        <strong>{{ snapshot.client }} · {{ snapshot.site }}</strong>
        <p>{{ snapshot.address }}</p>
        <p>{{ snapshot.technician }} · {{ reportDate(snapshot.completion, locale, snapshot.zone) }}</p>
        <a class="secondary inline justify-center" :href="'/api/guest/pdf?download=yes&id=' + review.id"><Download aria-hidden="true" />{{ t('download') }}</a>
      </header>
      <article v-for="unit in responding ? [] : snapshot.units" :key="unit.capture.id" class="stack">
        <h2>{{ unit.name }} · {{ unit.room }}</h2>
        <div class="grid grid-cols-2 gap-3">
          <figure v-for="phase in phases" :key="phase">
            <img :src="'/api/guest/photo?reportId=' + review.id + '&id=' + unit.photos[phase]" :alt="unit.name + ' ' + t(phase)" loading="lazy" class="w-full rounded-lg">
            <figcaption>{{ t(phase) }}</figcaption>
          </figure>
        </div>
        <CaptureResults :capture="unit.capture" :checks="snapshot.template.checks" />
      </article>
      <div v-if="!review.receipt && !responding" class="respond">
        <button class="primary" @click="showResponse(true)"><ArrowRight aria-hidden="true" />{{ t('respond') }}</button>
      </div>
      <form v-if="responding && !review.receipt" class="stack" @submit.prevent="submit">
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

<style scoped>
.guest { padding-top: 12px; gap: 16px; }
h1 { margin-bottom: 0; font-size: clamp(27px, 4vw, 36px); }
article { padding-block: 24px; border-top: 1px solid var(--line); }
figure img { background: var(--canvas); aspect-ratio: 1.8; object-fit: contain; }
.respond { position: sticky; bottom: 0; background: white; padding: 12px 0 max(12px, env(safe-area-inset-bottom)); }
.primary { width: 100%; min-height: 50px; }
form { max-width: 520px; }
.toggle { align-items: flex-start; }
.toggle input { flex-shrink: 0; }
</style>
