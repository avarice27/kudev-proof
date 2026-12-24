<script setup lang="ts">
const { t } = useI18n()
const { active } = useAccount()
const email = ref('')
const role = ref('technician')
const { save, busy, error, success } = useWorkspaceForm('team')

async function invite() {
  await save({ email: email.value, role: role.value })
  if (success.value) email.value = ''
}
</script>

<template>
  <div>
    <h1>{{ t('team') }}</h1>
    <form v-if="active?.role === 'owner'" class="panel stack narrow" @submit.prevent="invite">
      <h2>{{ active.name }}</h2>
      <label class="field">
        {{ t('email') }}
        <input v-model.trim="email" type="email" required maxlength="254" autocomplete="off">
      </label>
      <label class="field">
        {{ t('role') }}
        <select v-model="role">
          <option value="technician">{{ t('technician') }}</option>
          <option value="manager">{{ t('manager') }}</option>
        </select>
      </label>
      <p v-if="error" role="alert" class="issue">{{ t(error) }}</p>
      <p v-if="success" role="status">{{ t('sent') }}</p>
      <UButton class="primary" type="submit" :disabled="busy">{{ t(busy ? 'busy' : 'invite') }}</UButton>
    </form>
  </div>
</template>
