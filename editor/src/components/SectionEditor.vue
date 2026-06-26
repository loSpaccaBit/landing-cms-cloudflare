<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { api } from "@/api";
import type { Section, Plugin } from "@/types";
import { getPluginEditor } from "@/plugins";

const props = defineProps<{
  section: Section;
  plugin: Plugin | undefined;
  siteId: string;
}>();
const emit = defineEmits<{ saved: [section: Section]; close: [] }>();

const editorComponent = computed(() => getPluginEditor(props.section.type));

const localConfig = ref<any>(JSON.parse(JSON.stringify(props.section.config || {})));
const saving = ref(false);
const error = ref("");
const dirty = ref(false);

watch(
  () => props.section.id,
  () => {
    localConfig.value = JSON.parse(JSON.stringify(props.section.config || {}));
    error.value = "";
    dirty.value = false;
  }
);

function onUpdate(v: any) {
  localConfig.value = v;
  dirty.value = true;
}

async function save() {
  saving.value = true;
  error.value = "";
  try {
    const updated = await api.updateSection(props.section.id, localConfig.value);
    dirty.value = false;
    emit("saved", updated);
  } catch (e: any) {
    error.value = e.message || "Errore salvataggio";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="section-editor">
    <div class="header">
      <div>
        <button class="btn small ghost" @click="emit('close')">← Torna</button>
        <h2>{{ plugin?.name || section.type }}</h2>
      </div>
      <div class="header-actions">
        <span v-if="dirty" class="dirty">Non salvato</span>
        <button class="btn" @click="save" :disabled="saving">
          {{ saving ? "Salvataggio..." : "Salva" }}
        </button>
      </div>
    </div>

    <div v-if="error" class="error">{{ error }}</div>

    <div v-if="editorComponent" class="form-wrap">
      <component
        :is="editorComponent"
        :model-value="localConfig"
        :site-id="siteId"
        @update:model-value="onUpdate"
      />
    </div>
    <div v-else class="error">
      Nessun editor disponibile per il tipo "{{ section.type }}".
    </div>
  </div>
</template>

<style scoped>
.section-editor { display: grid; gap: 16px; }
.header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.header > div { display: flex; align-items: center; gap: 12px; }
.header h2 { margin: 0; font-size: 18px; }
.header-actions { display: flex; align-items: center; gap: 10px; }
.dirty { font-size: 12px; color: #d97706; }
.form-wrap { background: #fff; border: 1px solid var(--border); border-radius: 8px; padding: 18px; }
</style>
