<script setup lang="ts">
import { ref, reactive, watch, onMounted, computed } from "vue";
import { api } from "@/api";
import type { SiteWithSettings, Theme, SiteSettings } from "@/types";
import MediaPicker from "./MediaPicker.vue";

const props = defineProps<{ site: SiteWithSettings }>();
const emit = defineEmits<{ saved: [settings: SiteSettings] }>();

const FONTS = ["Inter", "Roboto", "Open Sans", "system-ui"];

const theme = reactive<Theme>({
  primary_color: "#2563eb",
  secondary_color: "#64748b",
  text_color: "#0f172a",
  bg_color: "#ffffff",
  font_family: "Inter",
  logo_url: "",
  favicon_url: "",
  ...props.site.settings?.theme,
});

const metaTitle = ref(props.site.settings?.meta_title || "");
const metaDescription = ref(props.site.settings?.meta_description || "");

const saving = ref(false);
const savedAt = ref<number | null>(null);
const error = ref("");
const dirty = ref(false);

function markDirty() { dirty.value = true; }

watch(theme, markDirty, { deep: true });
watch([metaTitle, metaDescription], markDirty);

async function save() {
  saving.value = true;
  error.value = "";
  try {
    const payload: Partial<SiteSettings> = {
      theme: { ...theme },
      meta_title: metaTitle.value,
      meta_description: metaDescription.value,
    };
    const updated = await api.updateSettings(props.site.slug, payload);
    // sincronizza reattivo
    Object.assign(theme, updated.theme);
    metaTitle.value = updated.meta_title;
    metaDescription.value = updated.meta_description;
    dirty.value = false;
    savedAt.value = Date.now();
    emit("saved", updated);
  } catch (e: any) {
    error.value = e.message || "Errore salvataggio";
  } finally {
    saving.value = false;
  }
}

// auto-save debounce 1.5s
let timer: any = null;
watch(dirty, (d) => {
  if (!d) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { save(); timer = null; }, 1500);
});

const savedLabel = computed(() => {
  if (!savedAt.value) return "";
  return "Salvato";
});
</script>

<template>
  <div class="theme-editor">
    <div class="toolbar">
      <h2>Tema & SEO</h2>
      <div class="actions">
        <span v-if="dirty" class="dirty">Modifiche non salvate...</span>
        <span v-else-if="savedAt" class="saved">{{ savedLabel }}</span>
        <button class="btn" @click="save" :disabled="saving">{{ saving ? "Salvataggio..." : "Salva" }}</button>
      </div>
    </div>

    <div v-if="error" class="error">{{ error }}</div>

    <div class="grid">
      <fieldset>
        <legend>Colori</legend>
        <div class="colors">
          <label class="field">
            <span>Primario</span>
            <input type="color" v-model="theme.primary_color" />
          </label>
          <label class="field">
            <span>Secondario</span>
            <input type="color" v-model="theme.secondary_color" />
          </label>
          <label class="field">
            <span>Testo</span>
            <input type="color" v-model="theme.text_color" />
          </label>
          <label class="field">
            <span>Sfondo</span>
            <input type="color" v-model="theme.bg_color" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Tipografia</legend>
        <label class="field">
          <span>Font famiglia</span>
          <select v-model="theme.font_family">
            <option v-for="f in FONTS" :key="f" :value="f">{{ f }}</option>
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>Brand</legend>
        <div class="field">
          <span>Logo</span>
          <MediaPicker :site-id="site.id" v-model="theme.logo_url" />
        </div>
        <div class="field">
          <span>Favicon</span>
          <MediaPicker :site-id="site.id" v-model="theme.favicon_url" />
        </div>
      </fieldset>

      <fieldset>
        <legend>SEO</legend>
        <label class="field">
          <span>Meta title</span>
          <input type="text" v-model="metaTitle" maxlength="70" />
        </label>
        <label class="field">
          <span>Meta description</span>
          <textarea v-model="metaDescription" rows="3" maxlength="160"></textarea>
        </label>
      </fieldset>
    </div>
  </div>
</template>

<style scoped>
.theme-editor { display: grid; gap: 16px; }
.toolbar { display: flex; justify-content: space-between; align-items: center; }
.toolbar h2 { margin: 0; font-size: 18px; }
.actions { display: flex; align-items: center; gap: 10px; }
.dirty { font-size: 12px; color: #d97706; }
.saved { font-size: 12px; color: #16a34a; }
.grid { display: grid; gap: 16px; }
fieldset { border: 1px solid var(--border); border-radius: 8px; padding: 16px; background: #fff; }
legend { font-weight: 600; padding: 0 8px; font-size: 13px; }
.colors { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 12px; }
</style>
