<script setup lang="ts">
import { ArrowLeft, Printer } from '@lucide/vue'
import { checks, hasIssue, results, unitResult, visitDate } from '#shared/visit'

const { t } = useI18n()
const { units, settings, finished } = useVisit()
const totals = computed(() => results.map(result => ({
  result, count: units.value.filter(unit => unitResult(unit) === result).length,
})).filter(item => item.count))
const ready = computed(() => finished.value === units.value.length)
const label = (key: string) => t(key, {}, { locale: settings.value.language })

function printReport() {
  if (ready.value) window.print()
}
</script>

<template>
  <div class="report">
    <NuxtLink class="inline back" to="/app/visits/0042/capture">
      <ArrowLeft />{{ t('edit') }}
    </NuxtLink>
    <h1>{{ t('preview') }}</h1>
    <p v-if="!ready" class="panel issue" role="alert">{{ t('review') }}</p>
    <div v-else class="report-layout">
      <aside class="panel stack">
        <h2>{{ t('settings') }}</h2>
        <label class="field">
          {{ t('reportLanguage') }}
          <select v-model="settings.language">
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </label>
        <label class="field">
          {{ t('title') }}
          <select v-model="settings.title">
            <option>Laporan Pekerjaan</option>
            <option>Service Report</option>
            <option>BAST</option>
          </select>
        </label>
        <label class="inline toggle">
          <input v-model="settings.summary" type="checkbox">{{ t('summary') }}
        </label>
        <p class="muted">{{ t('printHint') }}</p>
        <UButton class="primary" @click="printReport"><Printer />{{ t('print') }}</UButton>
      </aside>
      <article class="paper" :lang="settings.language">
        <header class="heading">
          <strong>Nusa Service Demo</strong>
          <span>DEMO-0042 · R01</span>
        </header>
        <h2>{{ settings.title }}</h2>
        <div class="heading">
          <div>
            <strong>Maple Office Demo · {{ label('floor') }}</strong>
            <p>{{ label('service') }}</p>
          </div>
          <div>
            <p>{{ label('date') }}</p>
            <strong>{{ visitDate(settings.language) }} WIB</strong>
          </div>
        </div>
        <p v-if="settings.summary" class="totals">
          {{ units.length }} {{ label('units') }}
          <span v-for="item in totals" :key="item.result"> · {{ label(item.result) }} {{ item.count }}</span>
        </p>
        <h3>{{ label('checklist') }}</h3>
        <table>
          <thead>
            <tr>
              <th scope="col">{{ label('unit') }}</th>
              <th v-for="key in checks" :key="key" scope="col">{{ label(key) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="unit in units" :key="unit.id">
              <th scope="row">{{ unit.id }} · {{ label(unit.room) }}</th>
              <td
                v-for="key in checks" :key="key"
                :class="{ issue: unit.answers[key].result === 'issue' }"
              >
                <span>{{ label(key) }}</span>{{ label(unit.answers[key].result!) }}
              </td>
            </tr>
          </tbody>
        </table>
        <section v-for="unit in units" :key="unit.id" class="observations">
          <template v-for="key in checks" :key="key">
            <p v-if="unit.answers[key].result !== 'ok'">
              <strong>{{ unit.id }} · {{ label(key) }} · {{ label(unit.answers[key].result!) }}</strong>
              — {{ unit.answers[key].reason }}
            </p>
          </template>
          <p v-if="hasIssue(unit)"><strong>{{ label('action') }}</strong> — {{ unit.followUp }}</p>
        </section>
        <h3>{{ label('photos') }}</h3>
        <div class="evidence">
          <PhotoPair v-for="unit in units" :key="unit.id" :unit="unit.id" :language="settings.language" />
        </div>
        <footer>{{ label('demo') }} · KudevProof</footer>
      </article>
    </div>
  </div>
</template>
