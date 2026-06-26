<script setup lang="ts">
import { computed } from "vue";

interface FooterLink { label: string; url: string; }
interface SocialLink { platform: string; url: string; }

const props = defineProps<{ modelValue: Record<string, any>; siteId: string }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, any>] }>();

const config = computed(() => props.modelValue || {});
const links = computed<FooterLink[]>(() => config.value.links || []);
const socials = computed<SocialLink[]>(() => config.value.social_links || []);

function update(field: string, value: any) {
  emit("update:modelValue", { ...config.value, [field]: value });
}
function setLinks(next: FooterLink[]) { update("links", next); }
function setSocials(next: SocialLink[]) { update("social_links", next); }

function addLink() { setLinks([...links.value, { label: "", url: "" }]); }
function removeLink(i: number) { setLinks(links.value.filter((_, idx) => idx !== i)); }
function updateLink(i: number, patch: Partial<FooterLink>) {
  const next = [...links.value];
  next[i] = { ...next[i], ...patch };
  setLinks(next);
}

function addSocial() { setSocials([...socials.value, { platform: "", url: "" }]); }
function removeSocial(i: number) { setSocials(socials.value.filter((_, idx) => idx !== i)); }
function updateSocial(i: number, patch: Partial<SocialLink>) {
  const next = [...socials.value];
  next[i] = { ...next[i], ...patch };
  setSocials(next);
}
</script>

<template>
  <div class="form-grid">
    <label class="field">
      <span>Testo copyright</span>
      <input type="text" :value="config.copyright_text || ''" @input="update('copyright_text', ($event.target as HTMLInputElement).value)" placeholder="© 2026 ..." />
    </label>

    <div class="items">
      <div class="items-header">
        <span>Link</span>
        <button type="button" class="btn small" @click="addLink">+ Aggiungi</button>
      </div>
      <div v-if="!links.length" class="empty">Nessun link.</div>
      <div v-for="(l, i) in links" :key="i" class="row">
        <input type="text" :value="l.label" @input="updateLink(i, { label: ($event.target as HTMLInputElement).value })" placeholder="Etichetta" />
        <input type="url" :value="l.url" @input="updateLink(i, { url: ($event.target as HTMLInputElement).value })" placeholder="https://..." />
        <button type="button" class="btn tiny danger" @click="removeLink(i)">Elimina</button>
      </div>
    </div>

    <div class="items">
      <div class="items-header">
        <span>Social</span>
        <button type="button" class="btn small" @click="addSocial">+ Aggiungi</button>
      </div>
      <div v-if="!socials.length" class="empty">Nessun social.</div>
      <div v-for="(s, i) in socials" :key="i" class="row">
        <input type="text" :value="s.platform" @input="updateSocial(i, { platform: ($event.target as HTMLInputElement).value })" placeholder="Piattaforma (es. Twitter)" />
        <input type="url" :value="s.url" @input="updateSocial(i, { url: ($event.target as HTMLInputElement).value })" placeholder="https://..." />
        <button type="button" class="btn tiny danger" @click="removeSocial(i)">Elimina</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.form-grid { display: grid; gap: 14px; }
.items-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.empty { padding: 14px; text-align: center; color: var(--muted); background: var(--panel); border-radius: 6px; }
.row { display: grid; grid-template-columns: 1fr 1.5fr auto; gap: 8px; margin-bottom: 8px; align-items: center; }
</style>
