<script setup lang="ts">
import { ref, onMounted } from "vue";
import { api } from "@/api";
import type { Site } from "@/types";
import SiteForm from "./SiteForm.vue";

const props = defineProps<{ current: string | null }>();
const emit = defineEmits<{ select: [slug: string] }>();

const sites = ref<Site[]>([]);
const loading = ref(false);
const error = ref("");
const showForm = ref(false);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    sites.value = await api.listSites();
  } catch (e: any) {
    error.value = e.message || "Errore caricamento siti";
  } finally {
    loading.value = false;
  }
}

function onSaved(site: Site) {
  if (!sites.value.some((s) => s.id === site.id)) {
    sites.value = [...sites.value, site].sort((a, b) => a.name.localeCompare(b.name));
  } else {
    sites.value = sites.value.map((s) => (s.id === site.id ? site : s));
  }
  showForm.value = false;
  emit("select", site.slug);
}

onMounted(load);
defineExpose({ reload: load });
</script>

<template>
  <div class="site-list">
    <div class="head">
      <span>Siti</span>
      <button class="btn small" @click="showForm = true" title="Nuovo sito">+</button>
    </div>

    <div v-if="loading" class="status">Caricamento...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="!sites.length" class="empty">Nessun sito. Crea il primo.</div>

    <ul v-else class="list">
      <li
        v-for="s in sites"
        :key="s.id"
        :class="{ active: s.slug === current }"
        @click="emit('select', s.slug)"
      >
        <span class="name">{{ s.name }}</span>
        <span class="slug">/{{ s.slug }}</span>
      </li>
    </ul>

    <SiteForm v-if="showForm" @saved="onSaved" @cancel="showForm = false" />
  </div>
</template>

<style scoped>
.site-list { display: grid; gap: 10px; }
.head { display: flex; justify-content: space-between; align-items: center; font-weight: 600; }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.list li { padding: 8px 10px; border-radius: 5px; cursor: pointer; display: flex; flex-direction: column; }
.list li:hover { background: var(--panel); }
.list li.active { background: var(--accent); color: #fff; }
.list li.active .slug { color: rgba(255,255,255,0.7); }
.name { font-size: 13px; }
.slug { font-size: 11px; color: var(--muted); }
.empty, .status { padding: 12px; text-align: center; color: var(--muted); background: var(--panel); border-radius: 6px; font-size: 12px; }
</style>
