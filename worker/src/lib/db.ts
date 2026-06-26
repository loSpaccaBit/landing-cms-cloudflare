import type { Bindings } from "../types";

export interface Site {
  id: string;
  slug: string;
  name: string | null;
  created_at: string;
}

export interface SiteSettings {
  site_id: string;
  theme: string | null;
  meta_title: string | null;
  meta_description: string | null;
  updated_at: string | null;
}

export interface Section {
  id: string;
  site_id: string;
  type: string;
  position: number;
  config: string;
  updated_at: string;
}

export interface SiteDeployment {
  site_id: string;
  pages_project_name: string | null;
  production_domain: string | null;
  preview_deploy_hook_url: string | null;
  production_deploy_hook_url: string | null;
}

export interface MediaRow {
  id: string;
  site_id: string;
  r2_key: string;
  public_url: string;
  alt: string | null;
  created_at: string;
}

export interface DeployJob {
  id: string;
  site_id: string;
  environment: string;
  status: string | null;
  deployment_url: string | null;
  created_at: string;
  completed_at: string | null;
}

export async function getSiteBySlug(db: D1Database, slug: string): Promise<Site | null> {
  const row = await db.prepare("SELECT * FROM sites WHERE slug = ?").bind(slug).first<Site>();
  return row ?? null;
}

export async function getSiteSettings(db: D1Database, siteId: string): Promise<SiteSettings | null> {
  const row = await db
    .prepare("SELECT * FROM site_settings WHERE site_id = ?")
    .bind(siteId)
    .first<SiteSettings>();
  return row ?? null;
}

export async function getSiteDeployments(db: D1Database, siteId: string): Promise<SiteDeployment | null> {
  const row = await db
    .prepare("SELECT * FROM site_deployments WHERE site_id = ?")
    .bind(siteId)
    .first<SiteDeployment>();
  return row ?? null;
}

export async function listSections(db: D1Database, siteId: string): Promise<Section[]> {
  const { results } = await db
    .prepare("SELECT * FROM sections WHERE site_id = ? ORDER BY position ASC")
    .bind(siteId)
    .all<Section>();
  return results ?? [];
}

export async function getSectionById(db: D1Database, id: string): Promise<Section | null> {
  const row = await db.prepare("SELECT * FROM sections WHERE id = ?").bind(id).first<Section>();
  return row ?? null;
}

export async function createSite(db: D1Database, slug: string, name: string): Promise<Site> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .prepare("INSERT INTO sites (id, slug, name, created_at) VALUES (?, ?, ?, ?)")
    .bind(id, slug, name, now)
    .run();
  await db
    .prepare(
      "INSERT INTO site_settings (site_id, theme, meta_title, meta_description, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
    .bind(id, JSON.stringify(defaultTheme()), name, null, now)
    .run();
  return { id, slug, name, created_at: now };
}

export function defaultTheme(): Record<string, unknown> {
  return {
    primary_color: "#2563eb",
    secondary_color: "#1e40af",
    text_color: "#111827",
    bg_color: "#ffffff",
    font_family: "system-ui, sans-serif",
    logo_url: "",
    favicon_url: ""
  };
}

export async function buildSnapshot(
  db: D1Database,
  siteId: string
): Promise<{ settings: SiteSettings | null; sections: Section[] }> {
  const [settings, sections] = await Promise.all([
    getSiteSettings(db, siteId),
    listSections(db, siteId)
  ]);
  return { settings, sections };
}

export async function saveContentVersion(db: D1Database, siteId: string, snapshot: unknown): Promise<string> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .prepare("INSERT INTO content_versions (id, site_id, snapshot, created_at) VALUES (?, ?, ?, ?)")
    .bind(id, siteId, JSON.stringify(snapshot), now)
    .run();
  return id;
}

export async function getContentVersion(db: D1Database, versionId: string): Promise<{ id: string; site_id: string; snapshot: string; created_at: string } | null> {
  const row = await db
    .prepare("SELECT * FROM content_versions WHERE id = ?")
    .bind(versionId)
    .first<{ id: string; site_id: string; snapshot: string; created_at: string }>();
  return row ?? null;
}

export async function listContentVersions(db: D1Database, siteId: string): Promise<{ id: string; created_at: string }[]> {
  const { results } = await db
    .prepare("SELECT id, created_at FROM content_versions WHERE site_id = ? ORDER BY created_at DESC")
    .bind(siteId)
    .all<{ id: string; created_at: string }>();
  return results ?? [];
}

export async function restoreSnapshot(db: D1Database, siteId: string, snapshot: { settings?: any; sections?: any[] }): Promise<void> {
  const now = new Date().toISOString();
  if (snapshot.settings) {
    const s = snapshot.settings;
    const theme = typeof s.theme === "string" ? s.theme : JSON.stringify(s.theme ?? defaultTheme());
    await db
      .prepare(
        "UPDATE site_settings SET theme = ?, meta_title = ?, meta_description = ?, updated_at = ? WHERE site_id = ?"
      )
      .bind(theme, s.meta_title ?? null, s.meta_description ?? null, now, siteId)
      .run();
  }
  if (Array.isArray(snapshot.sections)) {
    await db.prepare("DELETE FROM sections WHERE site_id = ?").bind(siteId).run();
    for (const sec of snapshot.sections) {
      const id = crypto.randomUUID();
      const config = typeof sec.config === "string" ? sec.config : JSON.stringify(sec.config ?? {});
      await db
        .prepare(
          "INSERT INTO sections (id, site_id, type, position, config, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(id, siteId, sec.type, sec.position ?? 0, config, now)
        .run();
    }
  }
}
