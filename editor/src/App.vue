<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { api } from "@/api";
import type { Plugin, SiteWithSettings, Section } from "@/types";
import SiteList from "@/components/SiteList.vue";
import SectionList from "@/components/SectionList.vue";
import SectionEditor from "@/components/SectionEditor.vue";
import ThemeEditor from "@/components/ThemeEditor.vue";
import DeployBar from "@/components/DeployBar.vue";
import MediaBrowser from "@/components/MediaBrowser.vue";

const plugins = ref<Plugin[]>([]);
const pluginsLoading = ref(false);
const pluginsError = ref("");

const currentSlug = ref<string | null>(null);
const currentSite = ref<SiteWithSettings | null>(null);
const view = ref<"sections" | "theme" | "media">("sections");
const editingSection = ref<Section | null>(null);
const sectionListKey = ref(0);

const currentPlugin = computed(() =>
  editingSection.value
    ? plugins.value.find((p) => p.type === editingSection.value!.type)
    : undefined
);

async function loadPlugins() {
  pluginsLoading.value = true;
  pluginsError.value = "";
  try {
    plugins.value = await api.getPlugins();
  } catch (e: any) {
    pluginsError.value = e.message || "Errore caricamento plugin";
  } finally {
    pluginsLoading.value = false;
  }
}

async function selectSite(slug: string | null) {
  if (!slug) {
    currentSlug.value = null;
    currentSite.value = null;
    editingSection.value = null;
    return;
  }
  currentSlug.value = slug;
  editingSection.value = null;
  view.value = "sections";
  try {
    currentSite.value = await api.getSite(slug);
  } catch (e: any) {
    pluginsError.value = e.message || "Errore caricamento sito";
    currentSite.value = null;
  }
}

function onSectionSaved(updated: Section) {
  editingSection.value = updated;
  sectionListKey.value++;
}

onMounted(loadPlugins);
</script>

<template>
  <div class="app">
    <aside class="sidebar">
      <div class="brand">
        <span class="logo">▣</span>
        <span class="title">CMS</span>
      </div>

      <SiteList :current="currentSlug" @select="selectSite" />

      <nav v-if="currentSite" class="tabs">
        <button :class="{ active: view === 'sections' }" @click="view = 'sections'; editingSection = null">Sezioni</button>
        <button :class="{ active: view === 'theme' }" @click="view = 'theme'">Tema</button>
        <button :class="{ active: view === 'media' }" @click="view = 'media'">Media</button>
      </nav>

      <div class="sidebar-spacer"></div>

      <DeployBar v-if="currentSite" :site="currentSite" />
    </aside>

    <main class="main-area">
      <div v-if="pluginsLoading" class="loading">Caricamento...</div>
      <div v-else-if="pluginsError && !currentSite" class="error">{{ pluginsError }}</div>

      <template v-else-if="!currentSite">
        <div class="empty-screen">
          <h1>CMS Editor</h1>
          <p>Seleziona un sito dalla sidebar o creane uno nuovo.</p>
        </div>
      </template>

      <template v-else>
        <div class="site-head">
          <h1>{{ currentSite.name }}</h1>
          <span class="slug">/{{ currentSite.slug }}</span>
        </div>

        <template v-if="view === 'sections'">
          <SectionEditor
            v-if="editingSection"
            :section="editingSection"
            :plugin="currentPlugin"
            :site-id="currentSite.id"
            @saved="onSectionSaved"
            @close="editingSection = null"
          />
          <SectionList
            v-else
            :key="sectionListKey"
            :slug="currentSite.slug"
            :plugins="plugins"
            @edit="editingSection = $event"
          />
        </template>

        <ThemeEditor v-else-if="view === 'theme'" :site="currentSite" @saved="currentSite.settings = $event" />

        <MediaBrowser v-else-if="view === 'media'" :site-id="currentSite.id" />
      </template>
    </main>
  </div>
</template>

<style>
:root {
  --bg: #f8fafc;
  --panel: #f1f5f9;
  --panel-alt: #f8fafc;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #64748b;
  --accent: #2563eb;
  --danger: #dc2626;
}

* { box-sizing: border-box; }
html, body, #app { height: 100%; margin: 0; }
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--text);
  background: var(--bg);
  font-size: 14px;
  line-height: 1.5;
}

.app { display: grid; grid-template-columns: 240px 1fr; height: 100vh; }

.sidebar {
  background: #fff;
  border-right: 1px solid var(--border);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}
.brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 16px; }
.brand .logo { color: var(--accent); }
.tabs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; }
.tabs button {
  padding: 8px; border: 1px solid var(--border); background: #fff; border-radius: 5px; cursor: pointer; font-size: 13px;
}
.tabs button.active { background: var(--accent); color: #fff; border-color: var(--accent); }
.sidebar-spacer { flex: 1; }

.main-area { padding: 24px; overflow-y: auto; max-width: 960px; width: 100%; }
.site-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 18px; }
.site-head h1 { margin: 0; font-size: 22px; }
.slug { color: var(--muted); font-size: 14px; }

.empty-screen { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; text-align: center; color: var(--muted); }
.empty-screen h1 { margin: 0 0 8px; color: var(--text); }
.loading, .error, .empty { padding: 16px; border-radius: 6px; }
.loading { color: var(--muted); }
.error { background: #fef2f2; color: var(--danger); border: 1px solid #fecaca; }

.btn {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 7px 14px; border: 1px solid var(--border); background: #fff; color: var(--text);
  border-radius: 5px; cursor: pointer; font-size: 13px; font-weight: 500; transition: all 0.15s;
}
.btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn.primary:hover:not(:disabled) { background: #1d4ed8; color: #fff; }
.btn.danger { color: var(--danger); }
.btn.danger:hover:not(:disabled) { border-color: var(--danger); color: var(--danger); background: #fef2f2; }
.btn.ghost { background: transparent; border-color: transparent; }
.btn.small { padding: 5px 10px; font-size: 12px; }
.btn.tiny { padding: 3px 8px; font-size: 11px; }

.field { display: grid; gap: 4px; }
.field > span { font-size: 12px; color: var(--muted); font-weight: 500; }
input[type="text"], input[type="url"], input[type="email"], select, textarea {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: 5px; font-size: 13px; font-family: inherit;
  background: #fff; color: var(--text); width: 100%;
}
input[type="text"]:focus, input[type="url"]:focus, select:focus, textarea:focus {
  outline: none; border-color: var(--accent); box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
}
textarea { resize: vertical; }
input[type="color"] { width: 100%; height: 36px; border: 1px solid var(--border); border-radius: 5px; padding: 2px; cursor: pointer; background: #fff; }
</style>
