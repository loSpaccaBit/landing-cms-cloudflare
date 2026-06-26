import { Hono } from "hono";
import type { AppEnv } from "./types";
import { verifyAccessJwt } from "./auth";
import pluginsRoutes from "./routes/plugins";
import sitesRoutes from "./routes/sites";
import sectionsRoutes, { byId as sectionById } from "./routes/sections";
import mediaRoutes from "./routes/media";
import deployRoutes from "./routes/deploy";

const app = new Hono<AppEnv>();

function isPublicContentRequest(path: string): boolean {
  return /^\/api\/sites\/[^/]+\/content$/.test(path);
}

app.use("/api/*", async (c, next) => {
  if (c.env.DEV_MODE === "1" || c.env.DEV_MODE === "true") {
    return next();
  }
  if (isPublicContentRequest(c.req.path)) {
    return next();
  }
  const jwt = c.req.header("Cf-Access-Jwt-Assertion");
  const result = await verifyAccessJwt(c.env, jwt);
  if (!result.ok) {
    return c.json({ error: "unauthorized", reason: result.reason }, 401);
  }
  return next();
});

app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));
app.route("/api/plugins", pluginsRoutes);
app.route("/api/sites", sitesRoutes);
app.route("/api/sites/:slug/sections", sectionsRoutes);
app.route("/api/sections", sectionById);
app.route("/api/media", mediaRoutes);
app.route("/api/sites", deployRoutes);

// Serve media files from R2 when MEDIA_BASE_URL is empty (local dev without public R2 domain).
// In production MEDIA_BASE_URL is set and media are served directly by the public R2 bucket.
app.get("/media/*", async (c) => {
  if (c.env.MEDIA_BASE_URL && c.env.MEDIA_BASE_URL.trim() !== "") {
    return c.json({ error: "not_found" }, 404);
  }
  const r2Key = c.req.path.slice(1); // remove leading "/"
  if (!r2Key) {
    return c.json({ error: "not_found" }, 404);
  }
  const object = await c.env.MEDIA.get(r2Key);
  if (!object) {
    return c.json({ error: "not_found" }, 404);
  }
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return new Response(object.body, { headers });
});

app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
