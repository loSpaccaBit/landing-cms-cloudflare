<script setup lang="ts">
import { ref, onMounted } from "vue";
import { api } from "@/api";
import type { Media } from "@/types";

const props = defineProps<{ siteId: string }>();

const items = ref<Media[]>([]);
const loading = ref(false);
const uploading = ref(false);
const error = ref("");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    items.value = await api.listMedia(props.siteId);
  } catch (e: any) {
    error.value = e.message || "Errore caricamento media";
  } finally {
    loading.value = false;
  }
}

async function onUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  if (!input.files?.length) return;
  uploading.value = true;
  error.value = "";
  try {
    const file = input.files[0];
    const media = await api.uploadMedia(props.siteId, file);
    items.value = [media, ...items.value];
  } catch (e: any) {
    error.value = e.message || "Errore upload";
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

async function removeItem(m: Media) {
  if (!confirm(`Eliminare "${m.alt || m.r2_key}"?`)) return;
  // Nessun endpoint DELETE media specificato nel piano; lasciamo placeholder graceful.
  error.value = "Eliminazione media non supportata dal worker in questa versione.";
}

onMounted(load);
</script>

<template>
  <div class="media-browser">
    <div class="toolbar">
      <h2>Media</h2>
      <label class="btn primary">
        <span v-if="uploading">Caricamento...</span>
        <span v-else>+ Carica file</span>
        <input type="file" accept="image/*" @change="onUpload" :disabled="uploading" hidden />
      </label>
    </div>
    <p class="hint">Carica e gestisci i file multimediali del sito.</p>

    <div v-if="loading" class="status">Caricamento...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="!items.length" class="empty">Nessun media caricato.</div>

    <div v-else class="grid">
      <div v-for="m in items" :key="m.id" class="card">
        <img :src="m.public_url" :alt="m.alt" loading="lazy" />
        <div class="info">
          <span class="alt">{{ m.alt || m.r2_key }}</span>
          <button class="btn tiny" @click="removeItem(m)">Elimina</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.media-browser { display: grid; gap: 12px; }
.toolbar { display: flex; justify-content: space-between; align-items: center; }
.toolbar h2 { margin: 0; font-size: 18px; }
.toolbar .btn { cursor: pointer; }
.hint { color: var(--muted); margin: 0; font-size: 13px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; }
.card { border: 1px solid var(--border); border-radius: 6px; overflow: hidden; background: #fff; }
.card img { width: 100%; height: 110px; object-fit: cover; display: block; }
.info { padding: 8px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.alt { font-size: 11px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.empty, .status { padding: 18px; text-align: center; color: var(--muted); background: var(--panel); border-radius: 6px; }
</style>
