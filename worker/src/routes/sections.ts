import { Hono } from "hono";
import type { AppEnv } from "../types";
import {
  getSiteBySlug,
  listSections,
  getSectionById
} from "../lib/db";
import { registry } from "../plugins/registry";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  const sections = await listSections(c.env.DB, site.id);
  const parsed = sections.map((s) => {
    let config: unknown = {};
    try {
      config = JSON.parse(s.config);
    } catch {
      config = {};
    }
    return { ...s, config };
  });
  return c.json({ sections: parsed });
});

app.post("/", async (c) => {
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
  const type = (body?.type ?? "").toString();
  const known = registry.find((p) => p.type === type);
  if (!known) {
    return c.json({ error: "unknown_plugin_type" }, 400);
  }
  const config = body.config ?? {};
  const configStr = typeof config === "string" ? config : JSON.stringify(config);
  const { results } = await c.env.DB.prepare(
    "SELECT COALESCE(MAX(position), -1) AS max_pos FROM sections WHERE site_id = ?"
  )
    .bind(site.id)
    .all<{ max_pos: number }>();
  const maxPos = results?.[0]?.max_pos ?? -1;
  const position = typeof body.position === "number" ? body.position : maxPos + 1;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "INSERT INTO sections (id, site_id, type, position, config, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(id, site.id, type, position, configStr, now)
    .run();
  const section = await getSectionById(c.env.DB, id);
  let parsedConfig: unknown = {};
  try {
    parsedConfig = section ? JSON.parse(section.config) : config;
  } catch {
    parsedConfig = {};
  }
  return c.json({ section: section ? { ...section, config: parsedConfig } : { id, site_id: site.id, type, position, config: parsedConfig, updated_at: now } }, 201);
});

app.put("/reorder", async (c) => {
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
  const ids: string[] = Array.isArray(body?.ids) ? body.ids : [];
  if (ids.length === 0) {
    return c.json({ error: "ids_required" }, 400);
  }
  const now = new Date().toISOString();
  const stmt = c.env.DB.prepare(
    "UPDATE sections SET position = ?, updated_at = ? WHERE id = ? AND site_id = ?"
  );
  for (let i = 0; i < ids.length; i++) {
    await stmt.bind(i, now, ids[i], site.id).run();
  }
  const sections = await listSections(c.env.DB, site.id);
  return c.json({ sections });
});

export const byId = new Hono<AppEnv>();

byId.put("/:id", async (c) => {
  const id = c.req.param("id");
  const section = await getSectionById(c.env.DB, id);
  if (!section) {
    return c.json({ error: "section_not_found" }, 404);
  }
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const now = new Date().toISOString();
  if (body.config !== undefined) {
    const configStr = typeof body.config === "string" ? body.config : JSON.stringify(body.config);
    await c.env.DB.prepare("UPDATE sections SET config = ?, updated_at = ? WHERE id = ?")
      .bind(configStr, now, id)
      .run();
  }
  if (typeof body.position === "number") {
    await c.env.DB.prepare("UPDATE sections SET position = ?, updated_at = ? WHERE id = ?")
      .bind(body.position, now, id)
      .run();
  }
  const updated = await getSectionById(c.env.DB, id);
  let parsedConfig: unknown = {};
  try {
    parsedConfig = updated ? JSON.parse(updated.config) : {};
  } catch {
    parsedConfig = {};
  }
  return c.json({ section: updated ? { ...updated, config: parsedConfig } : null });
});

byId.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const section = await getSectionById(c.env.DB, id);
  if (!section) {
    return c.json({ error: "section_not_found" }, 404);
  }
  await c.env.DB.prepare("DELETE FROM sections WHERE id = ?").bind(id).run();
  return c.json({ ok: true });
});

export default app;

export const sectionsBySite = app;
