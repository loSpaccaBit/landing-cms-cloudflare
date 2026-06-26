<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { api } from "@/api";
import type { Media } from "@/types";

const props = defineProps<{ siteId: string; modelValue?: string }>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const items = ref<Media[]>([]);
const loading = ref(false);
const uploading = ref(false);
const error = ref("");
const showPicker = ref(false);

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
    emit("update:modelValue", media.public_url);
    showPicker.value = false;
  } catch (e: any) {
    error.value = e.message || "Errore upload";
  } finally {
    uploading.value = false;
    input.value = "";
  }
}

function pick(url: string) {
  emit("update:modelValue", url);
  showPicker.value = false;
}

watch(() => props.siteId, load);
onMounted(load);
</script>

<template>
  <div class="media-picker">
    <div class="current">
      <input
        type="text"
        :value="modelValue || ''"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        placeholder="URL immagine"
        class="url-input"
      />
      <button type="button" class="btn small" @click="showPicker = !showPicker">
        Scegli
      </button>
    </div>

    <div v-if="modelValue" class="preview">
      <img :src="modelValue" alt="anteprima" v-if="modelValue" />
    </div>

    <div v-if="showPicker" class="picker-panel">
      <div class="picker-head">
        <strong>Media</strong>
        <label class="btn small upload">
          <span v-if="uploading">Caricamento...</span>
          <span v-else>+ Carica</span>
          <input type="file" accept="image/*" @change="onUpload" :disabled="uploading" hidden />
        </label>
      </div>

      <div v-if="loading" class="status">Caricamento...</div>
      <div v-else-if="error" class="error">{{ error }}</div>
      <div v-else-if="!items.length" class="empty">Nessun media. Carica un file.</div>

      <div v-else class="grid">
        <button
          v-for="m in items"
          :key="m.id"
          type="button"
          class="thumb"
          :class="{ active: m.public_url === modelValue }"
          @click="pick(m.public_url)"
        >
          <img :src="m.public_url" :alt="m.alt" loading="lazy" />
          <span class="thumb-alt">{{ m.alt || m.r2_key }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.media-picker { display: grid; gap: 8px; }
.current { display: flex; gap: 8px; }
.url-input { flex: 1; }
.preview img { max-height: 80px; border-radius: 4px; border: 1px solid var(--border); }
.picker-panel { border: 1px solid var(--border); border-radius: 6px; padding: 12px; background: var(--panel); display: grid; gap: 10px; }
.picker-head { display: flex; justify-content: space-between; align-items: center; }
.upload { cursor: pointer; display: inline-flex; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 8px; max-height: 260px; overflow-y: auto; }
.thumb { display: grid; gap: 4px; padding: 4px; border: 2px solid transparent; background: #fff; border-radius: 4px; cursor: pointer; text-align: left; }
.thumb.active { border-color: var(--accent); }
.thumb img { width: 100%; height: 70px; object-fit: cover; border-radius: 3px; }
.thumb-alt { font-size: 10px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.empty, .status { padding: 16px; text-align: center; color: var(--muted); }
</style>
