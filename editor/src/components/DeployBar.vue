<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from "vue";
import { api } from "@/api";
import type { SiteWithSettings, DeployJob, ContentVersion, DeployEnvironment } from "@/types";

const props = defineProps<{ site: SiteWithSettings | null }>();

const job = ref<DeployJob | null>(null);
const versions = ref<ContentVersion[]>([]);
const loading = ref(false);
const error = ref("");
const acting = ref<DeployEnvironment | null>(null);
const rollingBack = ref<string | null>(null);
const rollbackVersionId = ref<string>("");

let pollTimer: any = null;

async function refresh() {
  if (!props.site) return;
  loading.value = true;
  error.value = "";
  try {
    const [j, v] = await Promise.all([
      api.deployStatus(props.site.slug).catch(() => null),
      api.listVersions(props.site.slug).catch(() => []),
    ]);
    job.value = j;
    versions.value = v;
  } catch (e: any) {
    error.value = e.message || "Errore stato deploy";
  } finally {
    loading.value = false;
  }
}

async function trigger(env: DeployEnvironment) {
  if (!props.site) return;
  acting.value = env;
  error.value = "";
  try {
    const j = await api.deploy(props.site.slug, env);
    job.value = j;
    startPolling();
  } catch (e: any) {
    error.value = e.message || "Errore avvio deploy";
  } finally {
    acting.value = null;
  }
}

async function rollback() {
  if (!props.site || !rollbackVersionId.value) return;
  if (!confirm("Ripristinare questa versione? Il contenuto verrà ripristinato; ricordati di pubblicare per metterlo online.")) return;
  rollingBack.value = rollbackVersionId.value;
  error.value = "";
  try {
    await api.rollback(props.site.slug, rollbackVersionId.value);
    rollbackVersionId.value = "";
    // Il rollback non avvia un deploy: aggiorna lo stato e le versioni.
    await refresh();
  } catch (e: any) {
    error.value = e.message || "Errore rollback";
  } finally {
    rollingBack.value = null;
  }
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(async () => {
    if (!props.site) return;
    try {
      const j = await api.deployStatus(props.site.slug);
      job.value = j;
      if (!j || j.status !== "pending") {
        const v = await api.listVersions(props.site.slug).catch(() => []);
        versions.value = v;
        stopPolling();
      }
    } catch {
      // ignore poll errors
    }
  }, 3000);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

watch(() => props.site?.slug, (slug) => {
  if (slug) {
    refresh();
    if (job.value?.status === "pending") startPolling();
  } else {
    job.value = null;
    versions.value = [];
    stopPolling();
  }
});

onMounted(() => {
  if (props.site) {
    refresh().then(() => {
      if (job.value?.status === "pending") startPolling();
    });
  }
});
onUnmounted(stopPolling);

function fmtDate(s: string | null) {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return s;
  }
}
</script>

<template>
  <div class="deploy-bar">
    <div v-if="!site" class="empty">Seleziona un sito.</div>

    <template v-else>
      <div class="status-row">
        <div class="status-block">
          <span class="label">Stato deploy</span>
          <span class="status" :class="job?.status || 'idle'">
            {{ loading ? "caricamento..." : (job?.status || "idle") }}
          </span>
          <span v-if="job" class="meta">{{ job.environment }} · {{ fmtDate(job.created_at) }}</span>
        </div>

        <div class="actions">
          <button class="btn" @click="trigger('preview')" :disabled="acting === 'preview'">
            {{ acting === "preview" ? "Avvio..." : "Preview" }}
          </button>
          <button class="btn primary" @click="trigger('production')" :disabled="acting === 'production'">
            {{ acting === "production" ? "Avvio..." : "Pubblica" }}
          </button>
        </div>
      </div>

      <div class="urls">
        <div v-if="job?.deployment_url" class="url-block">
          <span class="label">URL deploy</span>
          <a :href="job.deployment_url" target="_blank" rel="noopener">{{ job.deployment_url }}</a>
        </div>
      </div>

      <div v-if="error" class="error">{{ error }}</div>

      <div class="versions">
        <div class="versions-head">
          <span>Versioni pubblicabili</span>
        </div>
        <div v-if="!versions.length" class="empty small">Nessuna versione. Pubblica per crearne una.</div>
        <ul v-else>
          <li v-for="v in versions" :key="v.id">
            <span class="v-id">{{ v.id.slice(0, 8) }}</span>
            <span class="v-date">{{ fmtDate(v.created_at) }}</span>
          </li>
        </ul>

        <div v-if="versions.length" class="rollback-row">
          <select v-model="rollbackVersionId">
            <option value="">Seleziona versione...</option>
            <option v-for="v in versions" :key="v.id" :value="v.id">
              {{ v.id.slice(0, 8) }} · {{ fmtDate(v.created_at) }}
            </option>
          </select>
          <button
            class="btn small"
            @click="rollback"
            :disabled="!rollbackVersionId || rollingBack !== null"
          >
            {{ rollingBack ? "Ripristino..." : "Ripristina versione" }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.deploy-bar { display: grid; gap: 12px; padding: 14px; border: 1px solid var(--border); border-radius: 8px; background: #fff; }
.status-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.status-block { display: flex; flex-direction: column; gap: 2px; }
.label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.03em; }
.status { font-weight: 700; font-size: 14px; }
.status.pending { color: #d97706; }
.status.success { color: #16a34a; }
.status.failed { color: #dc2626; }
.status.idle { color: var(--muted); }
.meta { font-size: 11px; color: var(--muted); }
.actions { display: flex; gap: 8px; }
.url-block { display: flex; flex-direction: column; gap: 2px; }
.url-block a { color: var(--accent); word-break: break-all; font-size: 13px; }
.versions { border-top: 1px solid var(--border); padding-top: 12px; display: grid; gap: 8px; }
.versions-head { font-weight: 600; font-size: 13px; }
.versions ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-height: 140px; overflow-y: auto; }
.versions li { display: flex; justify-content: space-between; gap: 10px; padding: 6px 8px; background: var(--panel); border-radius: 4px; font-size: 12px; }
.v-id { font-family: monospace; }
.v-date { color: var(--muted); }
.rollback-row { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
.rollback-row select { flex: 1; }
.empty.small { padding: 10px; font-size: 12px; }
</style>
