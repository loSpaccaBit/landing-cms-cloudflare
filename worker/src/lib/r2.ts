import type { Bindings } from "../types";
import type { MediaRow } from "./db";

export function buildPublicUrl(env: Bindings, r2Key: string): string {
  const base = (env.MEDIA_BASE_URL || "").replace(/\/$/, "");
  if (!base) {
    return `/${r2Key}`;
  }
  return `${base}/${r2Key}`;
}

export function makeR2Key(siteId: string, filename: string): string {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const date = new Date().toISOString().slice(0, 10);
  const rand = Math.random().toString(36).slice(2, 8);
  return `media/${siteId}/${date}-${rand}-${safe}`;
}

export async function uploadR2(
  env: Bindings,
  siteId: string,
  file: File,
  alt?: string | null
): Promise<MediaRow> {
  const r2Key = makeR2Key(siteId, file.name);
  await env.MEDIA.put(r2Key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" }
  });
  const publicUrl = buildPublicUrl(env, r2Key);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO media (id, site_id, r2_key, public_url, alt, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(id, siteId, r2Key, publicUrl, alt ?? null, now)
    .run();
  return { id, site_id: siteId, r2_key: r2Key, public_url: publicUrl, alt: alt ?? null, created_at: now };
}

export async function listMedia(env: Bindings, siteId: string): Promise<MediaRow[]> {
  const { results } = await env.DB.prepare(
    "SELECT * FROM media WHERE site_id = ? ORDER BY created_at DESC"
  )
    .bind(siteId)
    .all<MediaRow>();
  return results ?? [];
}
