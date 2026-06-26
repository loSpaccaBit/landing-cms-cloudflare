<script setup lang="ts">
import { ref, watch, onMounted, computed } from "vue";
import { api } from "@/api";
import type { Section, Plugin } from "@/types";

const props = defineProps<{ slug: string; plugins: Plugin[] }>();
const emit = defineEmits<{ edit: [section: Section] }>();

const sections = ref<Section[]>([]);
const loading = ref(false);
const error = ref("");
const showAdd = ref(false);
const ordering = ref(false);

const pluginName = computed(() => {
  const map: Record<string, string> = {};
  for (const p of props.plugins) map[p.type] = p.name;
  return map;
});

async function load() {
  loading.value = true;
  error.value = "";
  try {
    sections.value = await api.listSections(props.slug);
  } catch (e: any) {
    error.value = e.message || "Errore caricamento sezioni";
  } finally {
    loading.value = false;
  }
}

function preview(section: Section): string {
  const c = section.config || {};
  const parts: string[] = [];
  if (c.title) parts.push(c.title);
  if (c.subtitle) parts.push(c.subtitle);
  if (c.button_text) parts.push(c.button_text);
  if (c.copyright_text) parts.push(c.copyright_text);
  if (Array.isArray(c.items)) parts.push(`${c.items.length} elementi`);
  if (Array.isArray(c.images)) parts.push(`${c.images.length} immagini`);
  if (Array.isArray(c.links)) parts.push(`${c.links.length} link`);
  if (Array.isArray(c.social_links)) parts.push(`${c.social_links.length} social`);
  return parts.slice(0, 3).join(" · ") || "—";
}

async function addSection(type: string) {
  error.value = "";
  try {
    const s = await api.createSection(props.slug, { type });
    sections.value = [...sections.value, s];
    showAdd.value = false;
    emit("edit", s);
  } catch (e: any) {
    error.value = e.message || "Errore creazione sezione";
  }
}

async function remove(section: Section) {
  if (!confirm(`Eliminare la sezione "${pluginName.value[section.type] || section.type}"?`)) return;
  try {
    await api.deleteSection(section.id);
    sections.value = sections.value.filter((s) => s.id !== section.id);
  } catch (e: any) {
    error.value = e.message || "Errore eliminazione";
  }
}

async function move(index: number, dir: -1 | 1) {
  const j = index + dir;
  if (j < 0 || j >= sections.value.length) return;
  const next = [...sections.value];
  [next[index], next[j]] = [next[j], next[index]];
  // aggiorna posizione localmente
  next.forEach((s, i) => (s.position = i));
  sections.value = next;

  ordering.value = true;
  try {
    await api.reorderSections(props.slug, next.map((s) => s.id));
  } catch (e: any) {
    error.value = e.message || "Errore riordino";
    await load();
  } finally {
    ordering.value = false;
  }
}

watch(() => props.slug, load);
onMounted(load);
defineExpose({ reload: load });
</script>

<template>
  <div class="section-list">
    <div class="toolbar">
      <h2>Sezioni</h2>
      <button class="btn" @click="showAdd = !showAdd">+ Aggiungi sezione</button>
    </div>

    <div v-if="showAdd" class="add-panel">
      <div class="add-head">Scegli un tipo di blocco:</div>
      <div class="plugin-grid">
        <button
          v-for="p in plugins"
          :key="p.type"
          class="plugin-card"
          @click="addSection(p.type)"
        >
          <span class="card-name">{{ p.name }}</span>
          <span class="card-type">{{ p.type }}</span>
        </button>
      </div>
    </div>

    <div v-if="loading" class="status">Caricamento...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="!sections.length" class="empty">
      Nessuna sezione. Clicca "Aggiungi sezione" per iniziare.
    </div>

    <ul v-else class="list">
      <li v-for="(s, i) in sections" :key="s.id" :class="{ ordering }">
        <div class="meta">
          <span class="type">{{ pluginName[s.type] || s.type }}</span>
          <span class="preview">{{ preview(s) }}</span>
        </div>
        <div class="actions">
          <button class="btn tiny" @click="move(i, -1)" :disabled="i === 0">↑</button>
          <button class="btn tiny" @click="move(i, 1)" :disabled="i === sections.length - 1">↓</button>
          <button class="btn small" @click="emit('edit', s)">Modifica</button>
          <button class="btn small danger" @click="remove(s)">Elimina</button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.section-list { display: grid; gap: 14px; }
.toolbar { display: flex; justify-content: space-between; align-items: center; }
.toolbar h2 { margin: 0; font-size: 18px; }
.add-panel { border: 1px solid var(--border); border-radius: 8px; padding: 14px; background: var(--panel); }
.add-head { margin-bottom: 10px; font-weight: 600; }
.plugin-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.plugin-card { padding: 12px; border: 1px solid var(--border); border-radius: 6px; background: #fff; cursor: pointer; display: flex; flex-direction: column; gap: 2px; text-align: left; }
.plugin-card:hover { border-color: var(--accent); background: var(--panel-alt); }
.card-name { font-weight: 600; font-size: 13px; }
.card-type { font-size: 11px; color: var(--muted); }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.list li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 6px; background: #fff; }
.list li.ordering { opacity: 0.6; }
.meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.type { font-weight: 600; font-size: 13px; }
.preview { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.actions { display: flex; gap: 6px; flex-shrink: 0; }
.empty, .status { padding: 24px; text-align: center; color: var(--muted); background: var(--panel); border-radius: 6px; }
</style>
