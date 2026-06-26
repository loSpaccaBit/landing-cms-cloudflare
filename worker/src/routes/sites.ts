import { Hono } from "hono";
import type { AppEnv } from "../types";
import {
  getSiteBySlug,
  getSiteSettings,
  createSite,
  defaultTheme,
  listSections,
  saveContentVersion,
  listContentVersions,
  getContentVersion,
  restoreSnapshot
} from "../lib/db";

const app = new Hono<AppEnv>();

function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,62}$/.test(slug);
}

app.get("/", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM sites ORDER BY created_at DESC").all();
  return c.json({ sites: results ?? [] });
});

app.post("/", async (c) => {
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const slug = (body?.slug ?? "").toString().trim().toLowerCase();
  const name = (body?.name ?? "").toString().trim();
  if (!isValidSlug(slug)) {
    return c.json({ error: "invalid_slug" }, 400);
  }
  if (!name) {
    return c.json({ error: "name_required" }, 400);
  }
  const existing = await getSiteBySlug(c.env.DB, slug);
  if (existing) {
    return c.json({ error: "slug_already_exists" }, 409);
  }
  try {
    const site = await createSite(c.env.DB, slug, name);
    return c.json({ site }, 201);
  } catch (e: any) {
    return c.json({ error: e?.message ?? "create_failed" }, 500);
  }
});

app.get("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  const settings = await getSiteSettings(c.env.DB, site.id);
  return c.json({ site, settings });
});

app.put("/:slug/settings", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const current = await getSiteSettings(c.env.DB, site.id);
  let theme = current?.theme ?? JSON.stringify(defaultTheme());
  if (body.theme !== undefined) {
    theme = typeof body.theme === "string" ? body.theme : JSON.stringify(body.theme);
  }
  const metaTitle = body.meta_title !== undefined ? (body.meta_title ?? null) : current?.meta_title ?? null;
  const metaDescription =
    body.meta_description !== undefined ? (body.meta_description ?? null) : current?.meta_description ?? null;
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE site_settings SET theme = ?, meta_title = ?, meta_description = ?, updated_at = ? WHERE site_id = ?"
  )
    .bind(theme, metaTitle, metaDescription, now, site.id)
    .run();
  const settings = await getSiteSettings(c.env.DB, site.id);
  return c.json({ settings });
});

app.get("/:slug/content", async (c) => {
  const slug = c.req.param("slug");
  const token = c.req.query("token") ?? c.req.header("X-CMS-Token");
  if (!token || token !== c.env.CMS_READ_TOKEN) {
    return c.json({ error: "unauthorized" }, 401);
  }
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  const settings = await getSiteSettings(c.env.DB, site.id);
  const sections = await listSections(c.env.DB, site.id);
  const parsedSections = sections.map((s) => {
    let config: unknown = null;
    try {
      config = JSON.parse(s.config);
    } catch {
      config = {};
    }
    return { id: s.id, type: s.type, position: s.position, config };
  });
  let parsedTheme: unknown = null;
  try {
    parsedTheme = settings?.theme ? JSON.parse(settings.theme) : defaultTheme();
  } catch {
    parsedTheme = defaultTheme();
  }
  return c.json({
    site,
    settings: {
      theme: parsedTheme,
      meta_title: settings?.meta_title ?? null,
      meta_description: settings?.meta_description ?? null
    },
    sections: parsedSections
  });
});

app.get("/:slug/versions", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  const versions = await listContentVersions(c.env.DB, site.id);
  return c.json({ versions });
});

app.post("/:slug/rollback", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const versionId = body?.version_id;
  if (!versionId) {
    return c.json({ error: "version_id_required" }, 400);
  }
  const version = await getContentVersion(c.env.DB, versionId);
  if (!version || version.site_id !== site.id) {
    return c.json({ error: "version_not_found" }, 404);
  }
  let snapshot: any;
  try {
    snapshot = JSON.parse(version.snapshot);
  } catch {
    return c.json({ error: "corrupt_snapshot" }, 500);
  }
  try {
    await restoreSnapshot(c.env.DB, site.id, snapshot);
    return c.json({ ok: true, message: "restored_no_redeploy" });
  } catch (e: any) {
    return c.json({ error: e?.message ?? "restore_failed" }, 500);
  }
});

export default app;
