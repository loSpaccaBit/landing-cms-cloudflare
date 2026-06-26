<script setup lang="ts">
import { computed } from "vue";
import MediaPicker from "@/components/MediaPicker.vue";

interface GalleryImage { url: string; alt: string; }

const props = defineProps<{ modelValue: Record<string, any>; siteId: string }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, any>] }>();

const config = computed(() => props.modelValue || {});
const images = computed<GalleryImage[]>(() => config.value.images || []);

function setImages(next: GalleryImage[]) {
  emit("update:modelValue", { ...config.value, images: next });
}
function updateImage(i: number, patch: Partial<GalleryImage>) {
  const next = [...images.value];
  next[i] = { ...next[i], ...patch };
  setImages(next);
}
function addImage() {
  setImages([...images.value, { url: "", alt: "" }]);
}
function removeImage(i: number) {
  setImages(images.value.filter((_, idx) => idx !== i));
}
</script>

<template>
  <div class="form-grid">
    <label class="field">
      <span>Titolo sezione</span>
      <input
        type="text"
        :value="config.title || ''"
        @input="$emit('update:modelValue', { ...config, title: ($event.target as HTMLInputElement).value })"
        placeholder="Galleria"
      />
    </label>

    <div class="items">
      <div class="items-header">
        <span>Immagini</span>
        <button type="button" class="btn small" @click="addImage">+ Aggiungi</button>
      </div>
      <div v-if="!images.length" class="empty">Nessuna immagine.</div>
      <div v-for="(img, i) in images" :key="i" class="item">
        <div class="item-head">
          <span>Immagine #{{ i + 1 }}</span>
          <button type="button" class="btn tiny danger" @click="removeImage(i)">Elimina</button>
        </div>
        <div class="field">
          <span>File</span>
          <MediaPicker :site_id="siteId" :model-value="img.url" @update:model-value="updateImage(i, { url: $event })" />
        </div>
        <label class="field">
          <span>Testo alternativo</span>
          <input type="text" :value="img.alt" @input="updateImage(i, { alt: ($event.target as HTMLInputElement).value })" placeholder="Descrizione immagine" />
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.form-grid { display: grid; gap: 14px; }
.items-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.empty { padding: 18px; text-align: center; color: var(--muted); background: var(--panel); border-radius: 6px; }
.item { border: 1px solid var(--border); border-radius: 6px; padding: 14px; display: grid; gap: 10px; margin-bottom: 10px; background: var(--panel-alt); }
.item-head { display: flex; justify-content: space-between; align-items: center; }
</style>
