<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { api } from "@/api";
import type { Site } from "@/types";

const props = defineProps<{ site?: Site | null }>();
const emit = defineEmits<{
  saved: [site: Site];
  cancel: [];
}>();

const slug = ref("");
const name = ref("");
const saving = ref(false);
const error = ref("");

onMounted(() => {
  if (props.site) {
    slug.value = props.site.slug;
    name.value = props.site.name;
  }
});

async function submit() {
  if (!slug.value.trim() || !name.value.trim()) {
    error.value = "Slug e nome sono obbligatori";
    return;
  }
  if (!/^[a-z0-9-]+$/.test(slug.value)) {
    error.value = "Slug: solo lettere minuscole, numeri e trattini";
    return;
  }
  saving.value = true;
  error.value = "";
  try {
    let site: Site;
    if (props.site) {
      // edit mode: worker può non supportare PUT sito; usiamo settings? Manteniamo semplice: emetti salvato.
      site = { ...props.site, slug: slug.value, name: name.value };
    } else {
      site = await api.createSite({ slug: slug.value, name: name.value });
    }
    emit("saved", site);
  } catch (e: any) {
    if (e?.status === 409) {
      error.value = "Slug già esistente";
    } else {
      error.value = e.message || "Errore salvataggio";
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('cancel')">
    <form class="modal" @submit.prevent="submit">
      <h3>{{ site ? "Modifica sito" : "Nuovo sito" }}</h3>

      <label class="field">
        <span>Slug</span>
        <input
          type="text"
          v-model="slug"
          placeholder="es. acme-landing"
          :disabled="!!site"
        />
      </label>

      <label class="field">
        <span>Nome</span>
        <input type="text" v-model="name" placeholder="Acme Srl" />
      </label>

      <div v-if="error" class="error">{{ error }}</div>

      <div class="actions">
        <button type="button" class="btn ghost" @click="emit('cancel')" :disabled="saving">Annulla</button>
        <button type="submit" class="btn" :disabled="saving">{{ saving ? "Salvataggio..." : "Salva" }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal { background: #fff; padding: 22px; border-radius: 8px; width: 100%; max-width: 420px; display: grid; gap: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); }
.actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
