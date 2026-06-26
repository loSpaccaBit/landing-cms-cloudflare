<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ modelValue: Record<string, any>; siteId: string }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, any>] }>();

const config = computed(() => props.modelValue || {});

function update(field: string, value: any) {
  emit("update:modelValue", { ...config.value, [field]: value });
}
</script>

<template>
  <div class="form-grid">
    <label class="field">
      <span>Titolo</span>
      <input type="text" :value="config.title || ''" @input="update('title', ($event.target as HTMLInputElement).value)" />
    </label>
    <label class="field">
      <span>Descrizione</span>
      <textarea :value="config.description || ''" @input="update('description', ($event.target as HTMLTextAreaElement).value)" rows="3"></textarea>
    </label>
    <label class="field">
      <span>Testo bottone</span>
      <input type="text" :value="config.button_text || ''" @input="update('button_text', ($event.target as HTMLInputElement).value)" />
    </label>
    <label class="field">
      <span>Link bottone</span>
      <input type="url" :value="config.button_url || ''" @input="update('button_url', ($event.target as HTMLInputElement).value)" placeholder="https://..." />
    </label>
    <label class="field">
      <span>Colore di sfondo</span>
      <input type="color" :value="config.background_color || '#2563eb'" @input="update('background_color', ($event.target as HTMLInputElement).value)" />
    </label>
  </div>
</template>

<style scoped>
.form-grid { display: grid; gap: 14px; }
</style>
