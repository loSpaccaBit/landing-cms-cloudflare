<script setup lang="ts">
import { computed } from "vue";
import MediaPicker from "@/components/MediaPicker.vue";

interface FeatureItem {
  title: string;
  description: string;
  image_url: string;
}

const props = defineProps<{ modelValue: Record<string, any>; siteId: string }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, any>] }>();

const config = computed(() => props.modelValue || {});
const items = computed<FeatureItem[]>(() => config.value.items || []);

function setItems(next: FeatureItem[]) {
  emit("update:modelValue", { ...config.value, items: next });
}
function updateItem(i: number, patch: Partial<FeatureItem>) {
  const next = [...items.value];
  next[i] = { ...next[i], ...patch };
  setItems(next);
}
function addItem() {
  setItems([...items.value, { title: "", description: "", image_url: "" }]);
}
function removeItem(i: number) {
  setItems(items.value.filter((_, idx) => idx !== i));
}
function moveItem(i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= items.value.length) return;
  const next = [...items.value];
  [next[i], next[j]] = [next[j], next[i]];
  setItems(next);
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
        placeholder="I nostri servizi"
      />
    </label>

    <div class="items">
      <div class="items-header">
        <span>Elementi</span>
        <button type="button" class="btn small" @click="addItem">+ Aggiungi</button>
      </div>

      <div v-if="!items.length" class="empty">Nessun elemento. Clicca "Aggiungi".</div>

      <div v-for="(item, i) in items" :key="i" class="item">
        <div class="item-head">
          <span>Elemento #{{ i + 1 }}</span>
          <div class="item-actions">
            <button type="button" class="btn tiny" @click="moveItem(i, -1)" :disabled="i === 0">↑</button>
            <button type="button" class="btn tiny" @click="moveItem(i, 1)" :disabled="i === items.length - 1">↓</button>
            <button type="button" class="btn tiny danger" @click="removeItem(i)">Elimina</button>
          </div>
        </div>
        <label class="field">
          <span>Titolo</span>
          <input type="text" :value="item.title" @input="updateItem(i, { title: ($event.target as HTMLInputElement).value })" />
        </label>
        <label class="field">
          <span>Descrizione</span>
          <textarea :value="item.description" @input="updateItem(i, { description: ($event.target as HTMLTextAreaElement).value })" rows="2"></textarea>
        </label>
        <div class="field">
          <span>Icona/Immagine</span>
          <MediaPicker :site_id="siteId" :model-value="item.image_url" @update:model-value="updateItem(i, { image_url: $event })" />
        </div>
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
.item-actions { display: flex; gap: 6px; }
</style>
