<script setup lang="ts">
import type { CatalogQuery, CatalogRow, Page } from '#shared/operations'

const props = defineProps<{
  kind: CatalogQuery['kind']
  parent?: string
  picker?: boolean
  selected?: string[]
}>()
defineEmits<{ choose: [row: CatalogRow] }>()
const { read, write } = useOperations()
const { active } = useAccount()
const heading = ref<HTMLElement>()
onMounted(() => {
  if (props.kind !== 'client') heading.value?.focus()
})
const { t } = useI18n()
const page = ref(1)
const search = ref('')
const archived = ref(false)
const editing = ref<CatalogRow>()
const saving = ref(false)
const failure = ref('')
const confirmed = ref('')
const details = { client: 'contact', site: 'address', unit: 'location' }
const query = computed(() => ({
  kind: props.kind, parent: props.parent, search: search.value, page: page.value,
  archived: archived.value ? 'yes' : 'no',
}))
const { data, status, error, refresh } = await useAsyncData(
  'directory-' + active.value!.id + '-' + props.kind + '-' + (props.parent || 'root'),
  () => read<Page<CatalogRow>>('directory', query.value),
  { watch: [query], deep: false },
)
watch([search, archived], () => {
  page.value = 1
  confirmed.value = ''
})

async function save(row: CatalogRow) {
  saving.value = true
  failure.value = ''
  try {
    await write('directory', { ...row, id: row.id || undefined, kind: props.kind, parent: props.parent })
    editing.value = undefined
    confirmed.value = ''
    if (data.value?.rows.length === 1 && row.archived !== archived.value && page.value > 1) page.value--
    else await refresh()
  } catch (error) {
    failure.value = operationError(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="stack">
    <div class="heading">
      <h2 ref="heading" tabindex="-1">{{ t(kind) }}</h2>
      <button
        v-if="!picker && !archived && !editing" type="button" class="primary"
        @click="editing = { id: '', name: '', detail: '', archived: false }"
      >{{ t('add') }}</button>
    </div>
    <p v-if="failure" role="alert" class="issue">{{ t(failure) }}</p>
    <form v-if="editing" class="stack panel" @submit.prevent="save(editing)">
      <label class="field">{{ t(kind === 'unit' ? 'unitCode' : 'recordName') }}
        <input v-model.trim="editing.name" required maxlength="100">
      </label>
      <label class="field">{{ t(details[kind]) }}
        <input v-model.trim="editing.detail" maxlength="160">
      </label>
      <div class="row-actions">
        <button class="primary" :disabled="saving || !editing.name">{{ t(saving ? 'busy' : 'saveRecord') }}</button>
        <button type="button" class="secondary" :disabled="saving" @click="editing = undefined">{{ t('cancel') }}</button>
      </div>
    </form>
    <template v-else>
      <div class="heading">
        <label class="field">{{ t('search') }}<input v-model.trim="search" type="search" maxlength="100"></label>
        <label v-if="!picker" class="inline toggle"><input v-model="archived" type="checkbox">{{ t('archived') }}</label>
      </div>
      <p v-if="status === 'pending'" role="status">{{ t('busy') }}</p>
      <button v-else-if="error" type="button" class="secondary" @click="refresh()">{{ t(operationError(error)) }} {{ t('retry') }}</button>
      <p v-else-if="!data?.rows.length" role="status">{{ t('none') }}</p>
      <template v-else>
        <article v-for="row in data.rows" :key="row.id" class="panel heading">
          <div><strong>{{ row.name }}</strong><p class="muted">{{ row.detail }}</p></div>
          <div class="row-actions">
            <button
              v-if="!archived && (picker || kind !== 'unit')" type="button" class="secondary"
              :aria-pressed="selected ? selected.includes(row.id) : undefined"
              @click="$emit('choose', row)"
            >{{ t(selected?.includes(row.id) ? 'selected' : picker ? 'choose' : kind === 'client' ? 'sites' : 'unitList') }}</button>
            <template v-if="!picker">
              <button v-if="!archived" type="button" class="secondary" @click="editing = { ...row }">{{ t('editRecord') }}</button>
              <button
                v-if="confirmed !== row.id" type="button" class="text-link"
                @click="confirmed = row.id"
              >{{ t(archived ? 'restore' : 'archive') }}</button>
              <template v-else>
                <button type="button" class="secondary" :disabled="saving" @click="save({ ...row, archived: !row.archived })">{{ t('confirm') }}</button>
                <button type="button" class="text-link" @click="confirmed = ''">{{ t('cancel') }}</button>
              </template>
            </template>
          </div>
        </article>
      </template>
      <ListPager v-model="page" :more="!!data?.more" />
    </template>
  </div>
</template>
