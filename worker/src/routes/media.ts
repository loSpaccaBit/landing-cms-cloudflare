import { Hono } from "hono";
import type { AppEnv } from "../types";
import { uploadR2, listMedia } from "../lib/r2";
import { getSiteBySlug } from "../lib/db";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const siteId = c.req.query("site_id");
  if (!siteId) {
    return c.json({ error: "site_id_required" }, 400);
  }
  const media = await listMedia(c.env, siteId);
  return c.json({ media });
});

app.post("/", async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "multipart_required" }, 400);
  }
  const file = form.get("file");
  const siteId = (form.get("site_id") ?? "").toString();
  const alt = (form.get("alt") ?? "").toString() || null;
  if (!siteId) {
    return c.json({ error: "site_id_required" }, 400);
  }
  if (!(file instanceof File)) {
    return c.json({ error: "file_required" }, 400);
  }
  try {
    const media = await uploadR2(c.env, siteId, file, alt);
    return c.json({ id: media.id, public_url: media.public_url, media }, 201);
  } catch (e: any) {
    return c.json({ error: e?.message ?? "upload_failed" }, 500);
  }
});

export default app;
