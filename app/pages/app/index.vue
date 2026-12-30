<script setup lang="ts">
const { t } = useI18n()
const { active, selected, profile } = useAccount()
const access = { owner: 'ownerAccess', manager: 'managerAccess', technician: 'technicianAccess' }
</script>

<template>
  <div>
    <h1>{{ t('workspaceLabel') }}</h1>
    <section v-if="active" class="panel stack narrow">
      <label class="field">
        {{ t('workspaceLabel') }}
        <select v-model="selected">
          <option v-for="item in profile?.workspaces" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <h2>{{ profile?.name }} · {{ t(active.role) }}</h2>
      <p>{{ t(access[active.role]) }}</p>
      <div class="row-actions">
        <NuxtLink to="/app/jobs" class="primary">{{ t('jobs') }}</NuxtLink>
        <NuxtLink v-if="active.role !== 'technician'" to="/app/review" class="secondary">{{ t('inbox') }}</NuxtLink>
      </div>
      <NuxtLink v-if="active.role === 'owner'" to="/app/team" class="text-link">{{ t('team') }}</NuxtLink>
      <div v-if="active.role !== 'technician'" class="row-actions workspace-links">
        <NuxtLink to="/app/clients" class="text-link">{{ t('clients') }}</NuxtLink>
        <NuxtLink to="/app/templates" class="text-link">{{ t('templates') }}</NuxtLink>
      </div>
      <p class="muted">{{ active.timeZone }} · {{ active.locale === 'id' ? 'Bahasa Indonesia' : 'English' }}</p>
    </section>
    <p v-else role="alert">{{ t('noAccess') }}</p>
  </div>
</template>
