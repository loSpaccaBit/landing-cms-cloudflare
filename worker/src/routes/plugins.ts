import { Hono } from "hono";
import type { AppEnv } from "../types";
import { registry } from "../plugins/registry";

const app = new Hono<AppEnv>();

app.get("/", (c) => {
  return c.json({ plugins: registry });
});

export default app;
