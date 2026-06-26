import type {
  Plugin,
  Site,
  SiteWithSettings,
  SiteSettings,
  Theme,
  Section,
  Media,
  DeployJob,
  ContentVersion,
  DeployEnvironment,
} from "./types";

const BASE = "";

export class ApiError extends Error {
  status: number;
  body: any;
  constructor(message: string, status: number, body?: any) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(
  method: string,
  path: string,
  opts: { body?: any; form?: FormData; headers?: Record<string, string> } = {}
): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  let body: BodyInit | undefined;

  if (opts.form) {
    body = opts.form;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  const text = await res.text();

  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const msg =
      (data && (data.error || data.message)) ||
      `Errore ${res.status} (${res.statusText})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

// Theme arriva dal Worker come stringa JSON (colonna site_settings.theme).
// Lo normalizziamo in oggetto Theme per l'editor.
function parseTheme(raw: unknown): Theme {
  if (raw && typeof raw === "object") return { ...DEFAULT_THEME, ...(raw as Theme) };
  if (typeof raw === "string" && raw.trim() !== "") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return { ...DEFAULT_THEME, ...parsed };
    } catch {
      /* fallthrough */
    }
  }
  return { ...DEFAULT_THEME };
}

const DEFAULT_THEME: Theme = {
  primary_color: "#2563eb",
  secondary_color: "#64748b",
  text_color: "#0f172a",
  bg_color: "#ffffff",
  font_family: "Inter",
  logo_url: "",
  favicon_url: "",
};

// Normalizza le settings dal Worker (theme stringa -> oggetto).
function normalizeSettings(raw: any): SiteSettings {
  return {
    site_id: raw?.site_id ?? "",
    theme: parseTheme(raw?.theme),
    meta_title: raw?.meta_title ?? "",
    meta_description: raw?.meta_description ?? "",
    updated_at: raw?.updated_at ?? "",
  };
}

export const api = {
  getPlugins: async (): Promise<Plugin[]> => {
    const r = await request<{ plugins: Plugin[] }>("GET", "/api/plugins");
    return r.plugins ?? [];
  },

  listSites: async (): Promise<Site[]> => {
    const r = await request<{ sites: Site[] }>("GET", "/api/sites");
    return r.sites ?? [];
  },
  createSite: async (data: { slug: string; name: string }): Promise<Site> => {
    const r = await request<{ site: Site }>("POST", "/api/sites", { body: data });
    return r.site;
  },
  getSite: async (slug: string): Promise<SiteWithSettings> => {
    const r = await request<{ site: Site; settings: any }>(
      "GET",
      `/api/sites/${encodeURIComponent(slug)}`
    );
    return { ...r.site, settings: normalizeSettings(r.settings) };
  },
  updateSettings: async (slug: string, settings: Partial<SiteSettings>): Promise<SiteSettings> => {
    const r = await request<{ settings: any }>(
      "PUT",
      `/api/sites/${encodeURIComponent(slug)}/settings`,
      { body: settings }
    );
    return normalizeSettings(r.settings);
  },

  listSections: async (slug: string): Promise<Section[]> => {
    const r = await request<{ sections: Section[] }>(
      "GET",
      `/api/sites/${encodeURIComponent(slug)}/sections`
    );
    return r.sections ?? [];
  },
  createSection: async (
    slug: string,
    data: { type: string; position?: number }
  ): Promise<Section> => {
    const r = await request<{ section: Section }>(
      "POST",
      `/api/sites/${encodeURIComponent(slug)}/sections`,
      { body: data }
    );
    return r.section;
  },
  updateSection: async (id: string, config: any): Promise<Section> => {
    const r = await request<{ section: Section }>(
      "PUT",
      `/api/sections/${encodeURIComponent(id)}`,
      { body: { config } }
    );
    return r.section;
  },
  deleteSection: (id: string) =>
    request<void>("DELETE", `/api/sections/${encodeURIComponent(id)}`),
  reorderSections: (slug: string, ids: string[]) =>
    request<void>("PUT", `/api/sites/${encodeURIComponent(slug)}/sections/reorder`, {
      body: { ids },
    }),

  listMedia: async (siteId: string): Promise<Media[]> => {
    const r = await request<{ media: Media[] }>(
      "GET",
      `/api/media?site_id=${encodeURIComponent(siteId)}`
    );
    return r.media ?? [];
  },
  uploadMedia: async (siteId: string, file: File, alt?: string): Promise<Media> => {
    const form = new FormData();
    form.append("site_id", siteId);
    form.append("file", file);
    if (alt) form.append("alt", alt);
    const r = await request<{ media: Media; id: string; public_url: string }>("POST", "/api/media", {
      form,
    });
    return r.media;
  },

  deploy: async (slug: string, environment: DeployEnvironment): Promise<DeployJob> => {
    const r = await request<{ job: DeployJob; debounced: boolean; message?: string }>(
      "POST",
      `/api/sites/${encodeURIComponent(slug)}/deploy`,
      { body: { environment } }
    );
    return r.job;
  },
  deployStatus: async (slug: string): Promise<DeployJob | null> => {
    const r = await request<{ jobs: DeployJob[]; latest: { environment: string; status: string; url: string | null } | null }>(
      "GET",
      `/api/sites/${encodeURIComponent(slug)}/deploy-status`
    );
    // jobs è ordinato DESC per created_at: il primo è il più recente e già aggiornato.
    if (r.jobs && r.jobs.length > 0) return r.jobs[0];
    // Nessun job: se latest esiste (improbabile senza jobs), costruisci un oggetto minimo.
    if (r.latest) {
      return {
        id: "",
        site_id: "",
        environment: r.latest.environment,
        status: r.latest.status,
        deployment_url: r.latest.url,
        created_at: "",
        completed_at: null,
      };
    }
    return null;
  },
  listVersions: async (slug: string): Promise<ContentVersion[]> => {
    const r = await request<{ versions: ContentVersion[] }>(
      "GET",
      `/api/sites/${encodeURIComponent(slug)}/versions`
    );
    return r.versions ?? [];
  },
  // Rollback non avvia un deploy né ritorna un job; restituisce void.
  // Il chiamante deve fare refresh() dello stato dopo il rollback.
  rollback: (slug: string, versionId: string) =>
    request<{ ok: boolean; message?: string }>(
      "POST",
      `/api/sites/${encodeURIComponent(slug)}/rollback`,
      { body: { version_id: versionId } }
    ),
};
