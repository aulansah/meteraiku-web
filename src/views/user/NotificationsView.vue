<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, messageOf } from '@/api/client'
import type { NotificationItem } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import { formatDate } from '@/utils/format'

const items = ref<NotificationItem[]>([])
const unread = ref(0)
const loading = ref(true)
const error = ref('')

async function load() {
  try {
    const res = await api.list<NotificationItem, { unread_count: number }>('/notifications')
    items.value = res.data
    unread.value = res.meta.unread_count
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function readAll() {
  try {
    await api.patch('/notifications/read-all')
    await load()
  } catch (e) {
    error.value = messageOf(e)
  }
}
</script>

<template>
  <div>
    <PageHeader title="Notifikasi" :subtitle="unread > 0 ? `${unread} belum dibaca` : 'Semua notifikasi telah dibaca'">
      <button class="btn btn-secondary" :disabled="unread === 0" @click="readAll">Tandai semua telah dibaca</button>
    </PageHeader>
    <div v-if="error" class="alert alert-error">{{ error }}</div>
    <div class="card-flat">
      <div v-if="loading" class="center"><span class="spinner" /></div>
      <EmptyState v-else-if="items.length === 0" title="Belum ada notifikasi" />
      <ul v-else class="list">
        <li v-for="n in items" :key="n.id" class="item" :class="{ unread: !n.read_at }">
          <div class="stack-sm" style="gap: 2px">
            <b>{{ n.title }}</b>
            <p class="small">{{ n.body }}</p>
            <p class="muted small">{{ formatDate(n.created_at) }}</p>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.list { list-style: none; margin: 0; padding: 0; }
.item { padding: 14px 20px; border-bottom: 1px solid var(--border); }
.item:last-child { border-bottom: 0; }
.unread { background: var(--green-50); box-shadow: inset 3px 0 0 var(--green-800); }
</style>
