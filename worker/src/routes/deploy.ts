import { Hono } from "hono";
import type { AppEnv } from "../types";
import {
  getSiteBySlug,
  getSiteDeployments,
  buildSnapshot,
  saveContentVersion,
  type DeployJob
} from "../lib/db";
import {
  findRecentPendingJob,
  createDeployJob,
  listRecentJobs,
  getLatestJob
} from "../lib/debounce";
import {
  fetchLatestDeployment,
  triggerDeployHook,
  updateJobFromDeployment
} from "../lib/cloudflare-api";

const app = new Hono<AppEnv>();

app.post("/:slug/deploy", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }
  const environment = (body?.environment ?? "").toString();
  if (environment !== "preview" && environment !== "production") {
    return c.json({ error: "invalid_environment" }, 400);
  }
  const deployments = await getSiteDeployments(c.env.DB, site.id);
  if (!deployments) {
    return c.json({ error: "no_deployment_configured" }, 400);
  }
  const hookUrl =
    environment === "preview"
      ? deployments.preview_deploy_hook_url
      : deployments.production_deploy_hook_url;
  if (!hookUrl) {
    return c.json({ error: "deploy_hook_not_configured" }, 400);
  }

  const recent = await findRecentPendingJob(c.env.DB, site.id, environment);
  if (recent) {
    return c.json({
      job: recent,
      debounced: true,
      message: "recent_deploy_pending"
    });
  }

  const triggered = await triggerDeployHook(hookUrl);
  const job = await createDeployJob(c.env.DB, site.id, environment);

  if (environment === "production") {
    try {
      const snapshot = await buildSnapshot(c.env.DB, site.id);
      await saveContentVersion(c.env.DB, site.id, snapshot);
    } catch (e) {
      // non-blocking: snapshot failure shouldn't fail deploy
      console.error("snapshot_failed", e);
    }
  }

  if (!triggered) {
    await c.env.DB.prepare("UPDATE deploy_jobs SET status = ? WHERE id = ?")
      .bind("failed", job.id)
      .run();
    return c.json({ error: "deploy_hook_failed", job: { ...job, status: "failed" } }, 502);
  }

  return c.json({ job, debounced: false });
});

app.get("/:slug/deploy-status", async (c) => {
  const slug = c.req.param("slug");
  const site = await getSiteBySlug(c.env.DB, slug);
  if (!site) {
    return c.json({ error: "site_not_found" }, 404);
  }
  const deployments = await getSiteDeployments(c.env.DB, site.id);

  const jobs = await listRecentJobs(c.env.DB, site.id, 20);

  if (deployments?.pages_project_name && jobs.length > 0) {
    for (const job of jobs) {
      if (job.status === "pending" || !job.status) {
        try {
          const latest = await fetchLatestDeployment(
            c.env,
            deployments.pages_project_name,
            job.environment as "preview" | "production"
          );
          await updateJobFromDeployment(c.env, job as DeployJob, latest);
        } catch (e) {
          console.error("status_poll_failed", e);
        }
      }
    }
  }

  const refreshed = await listRecentJobs(c.env.DB, site.id, 20);
  const latestPreview = await getLatestJob(c.env.DB, site.id, "preview");
  const latestProduction = await getLatestJob(c.env.DB, site.id, "production");
  const latest = latestProduction ?? latestPreview;

  return c.json({
    jobs: refreshed,
    latest: latest
      ? {
          environment: latest.environment,
          status: latest.status,
          url: latest.deployment_url
        }
      : null
  });
});

export default app;
