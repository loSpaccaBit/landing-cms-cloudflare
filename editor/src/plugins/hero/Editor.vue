<script setup lang="ts">
import { computed } from "vue";
import MediaPicker from "@/components/MediaPicker.vue";

const props = defineProps<{ modelValue: Record<string, any>; siteId: string }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, any>] }>();

const config = computed({
  get: () => props.modelValue || {},
  set: (v) => emit("update:modelValue", v),
});

function update(field: string, value: any) {
  emit("update:modelValue", { ...config.value, [field]: value });
}
</script>

<template>
  <div class="form-grid">
    <label class="field">
      <span>Titolo</span>
      <input
        type="text"
        :value="config.title || ''"
        @input="update('title', ($event.target as HTMLInputElement).value)"
        placeholder="Titolo principale"
      />
    </label>

    <label class="field">
      <span>Sottotitolo</span>
      <input
        type="text"
        :value="config.subtitle || ''"
        @input="update('subtitle', ($event.target as HTMLInputElement).value)"
        placeholder="Sottotitolo"
      />
    </label>

    <div class="field">
      <span>Immagine di sfondo</span>
      <MediaPicker
        :site_id="siteId"
        :model-value="config.image_url || ''"
        @update:model-value="update('image_url', $event)"
      />
    </div>

    <label class="field">
      <span>Testo bottone</span>
      <input
        type="text"
        :value="config.cta_text || ''"
        @input="update('cta_text', ($event.target as HTMLInputElement).value)"
        placeholder="Scopri di più"
      />
    </label>

    <label class="field">
      <span>Link bottone</span>
      <input
        type="url"
        :value="config.cta_url || ''"
        @input="update('cta_url', ($event.target as HTMLInputElement).value)"
        placeholder="https://..."
      />
    </label>
  </div>
</template>

<style scoped>
.form-grid {
  display: grid;
  gap: 14px;
}
</style>
