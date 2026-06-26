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
      <input type="text" :value="config.title || ''" @input="update('title', ($event.target as HTMLInputElement).value)" placeholder="Titolo" />
    </label>
    <label class="field">
      <span>Corpo testo</span>
      <textarea :value="config.body || ''" @input="update('body', ($event.target as HTMLTextAreaElement).value)" rows="6" placeholder="Scrivi qui il contenuto..."></textarea>
    </label>
    <label class="field">
      <span>Allineamento</span>
      <select :value="config.alignment || 'left'" @change="update('alignment', ($event.target as HTMLSelectElement).value)">
        <option value="left">Sinistra</option>
        <option value="center">Centro</option>
        <option value="right">Destra</option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.form-grid { display: grid; gap: 14px; }
</style>
