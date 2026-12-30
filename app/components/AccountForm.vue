<script setup lang="ts">
import { minPasswordLength } from '#shared/access'

const { t } = useI18n()
const { profile, refresh } = useAccount()
const route = useRoute()
const ready = ref(false)
const token = ref('')
const email = ref('')
const name = ref('')
const password = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')

onMounted(() => {
  token.value = window.location.hash.slice(1)
  if (token.value) history.replaceState(history.state, '', location.pathname)
  ready.value = true
})

const action = computed(() => {
  if (route.path === '/invite') return profile.value ? 'accept' : 'register'
  if (route.path === '/verify') return 'verify'
  if (route.path === '/reset') return token.value ? 'reset' : 'recover'
  return 'login'
})

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const operation = action.value
  const payload = {
    login: { email: email.value, password: password.value },
    register: { name: name.value, password: password.value, token: token.value },
    verify: { token: token.value },
    recover: { email: email.value },
    reset: { token: token.value, newPassword: password.value },
    accept: { token: token.value },
  }
  try {
    await $fetch('/api/access/' + operation, { method: 'POST', body: payload[operation] })
    if (operation === 'login' || operation === 'accept') {
      await refresh()
      await navigateTo('/app', { replace: true })
    } else {
      message.value = { register: 'verifySent', verify: 'verified', recover: 'resetSent', reset: 'changed' }[operation]
    }
  } catch (exception) {
    const status = (exception as { statusCode?: number }).statusCode
    if (status === 429) error.value = 'slow'
    else if (status === 409) error.value = 'existing'
    else if (status === 403) error.value = 'wrongAccount'
    else if (status === 410 || status === 422) error.value = 'badLink'
    else if (status === 400) error.value = operation === 'login' ? 'badLogin' : 'badLink'
    else error.value = 'failed'
  } finally {
    password.value = ''
    busy.value = false
  }
}
</script>

<template>
  <section class="panel auth-box stack">
    <h1>{{ t(action) }}</h1>
    <p v-if="!ready" role="status">{{ t('busy') }}</p>
    <p v-else-if="message" role="status">{{ t(message) }}</p>
    <p v-else-if="['/verify', '/invite'].includes(route.path) && !token" role="alert">{{ t('badLink') }}</p>
    <form v-else class="stack" @submit.prevent="submit">
      <label v-if="action === 'register'" class="field">
        {{ t('name') }}
        <input v-model.trim="name" required maxlength="80" autocomplete="name">
      </label>
      <label v-if="action === 'login' || action === 'recover'" class="field">
        {{ t('email') }}
        <input v-model.trim="email" required type="email" maxlength="254" autocomplete="email">
      </label>
      <div v-if="['login', 'register', 'reset'].includes(action)" class="field">
        <label for="password">{{ action === 'login' ? t('password') : t('newPassword', { min: minPasswordLength }) }}</label>
        <div class="inline">
          <input
            id="password" v-model="password" :type="visible ? 'text' : 'password'"
            required :minlength="minPasswordLength" maxlength="128"
            :autocomplete="action === 'login' ? 'current-password' : 'new-password'"
          >
          <button type="button" class="text-link" :aria-pressed="visible" @click="visible = !visible">
            {{ t(visible ? 'hide' : 'show') }}
          </button>
        </div>
      </div>
      <p v-if="action === 'accept'">{{ t('signedAs') }} {{ profile?.name }}</p>
      <p v-if="error" role="alert" class="issue">{{ t(error) }}</p>
      <UButton type="submit" class="primary" :disabled="busy">{{ t(busy ? 'busy' : action) }}</UButton>
    </form>
    <NuxtLink v-if="action === 'login'" to="/reset" class="text-link">{{ t('forgot') }}</NuxtLink>
    <NuxtLink v-else to="/login" class="text-link">{{ t('login') }}</NuxtLink>
  </section>
</template>
