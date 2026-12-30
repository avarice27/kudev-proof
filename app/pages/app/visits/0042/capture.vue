<script setup lang="ts">
import { ArrowLeft, CircleAlert, CircleCheck, CircleDashed, FileText } from '@lucide/vue'
import { checks, complete, errorsFor, hasIssue, results, unitResult } from '#shared/visit'

const { t, locale } = useI18n()
const { units, current, finished } = useVisit()
const unit = computed(() => units.value[current.value]!)
const attempted = ref(false)
const errors = computed<Record<string, string>>(() => attempted.value ? errorsFor(unit.value) : {})

async function preview() {
  const index = units.value.findIndex(item => !complete(item))
  if (index === -1) return navigateTo('/app/reports/0042')
  attempted.value = true
  current.value = index
  await nextTick()
  document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
</script>

<template>
  <div>
    <NuxtLink to="/app/visits" class="inline back"><ArrowLeft />{{ t('visits') }}</NuxtLink>
    <div class="heading">
      <div>
        <h1>{{ t('visit') }}</h1>
        <p>Maple Office Demo · {{ t('floor') }}</p>
      </div>
      <strong class="progress" role="status">{{ t('count', { done: finished, total: units.length }, units.length) }}</strong>
    </div>
    <div class="unit-list" role="group" :aria-label="t('unit')">
      <button
        v-for="(item, index) in units" :key="item.id" :aria-pressed="current === index"
        @click="current = index"
      >
        <strong>{{ item.id }}</strong>
        <span v-if="!complete(item)" class="inline"><CircleDashed />{{ t('empty') }}</span>
        <span v-else-if="hasIssue(item)" class="inline issue"><CircleAlert />{{ t('issue') }}</span>
        <span v-else class="inline progress"><CircleCheck />{{ t(unitResult(item)!) }}</span>
      </button>
    </div>
    <form novalidate @submit.prevent="preview">
      <div :key="unit.id" class="capture">
        <section class="panel">
          <h2>{{ unit.id }} · {{ t(unit.room) }}</h2>
          <p v-if="Object.keys(errors).length" role="alert" class="issue">{{ t('missing') }}</p>
          <fieldset v-for="key in checks" :key="key" class="check">
            <legend>{{ t(key) }}</legend>
            <div class="segments">
              <label v-for="result in results" :key="result" :class="result">
                <input
                  v-model="unit.answers[key].result" type="radio" :name="key" :value="result"
                  required :aria-invalid="!!errors['answers-' + key + '-result']"
                  :aria-describedby="errors['answers-' + key + '-result'] ? key + '-error' : undefined"
                >
                <span>{{ t(result) }}</span>
              </label>
            </div>
            <p v-if="errors['answers-' + key + '-result']" :id="key + '-error'" class="issue">{{ t('chooseResult') }}</p>
            <label v-if="unit.answers[key].result && unit.answers[key].result !== 'ok'" class="field">
              {{ t('reason') }} · {{ t(key) }} ({{ t('required') }})
              <input
                v-model="unit.answers[key].reason" maxlength="120" required
                :aria-invalid="!!errors['answers-' + key + '-reason']"
                :aria-describedby="errors['answers-' + key + '-reason'] ? key + '-reason' : undefined"
              >
              <span v-if="errors['answers-' + key + '-reason']" :id="key + '-reason'" class="issue">{{ t('needReason') }}</span>
            </label>
          </fieldset>
          <label v-if="hasIssue(unit)" class="field">
            {{ t('action') }} ({{ t('required') }})
            <textarea
              v-model="unit.followUp" maxlength="160" required rows="2"
              :aria-invalid="!!errors.followUp" :aria-describedby="errors.followUp ? 'action-error' : undefined"
            />
            <span v-if="errors.followUp" id="action-error" class="issue">{{ t('needAction') }}</span>
          </label>
        </section>
        <section class="panel">
          <h2>{{ t('photos') }}</h2>
          <PhotoPair :unit="unit.id" :language="locale" />
        </section>
      </div>
      <div class="actions">
        <UButton class="primary" type="submit"><FileText />{{ t('preview') }}</UButton>
      </div>
    </form>
  </div>
</template>
