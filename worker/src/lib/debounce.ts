import type { DeployJob } from "./db";

const DEBOUNCE_SECONDS = 60;

export async function findRecentPendingJob(
  db: D1Database,
  siteId: string,
  environment: string
): Promise<DeployJob | null> {
  const cutoff = new Date(Date.now() - DEBOUNCE_SECONDS * 1000).toISOString();
  const row = await db
    .prepare(
      "SELECT * FROM deploy_jobs WHERE site_id = ? AND environment = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1"
    )
    .bind(siteId, environment, cutoff)
    .first<DeployJob>();
  return row ?? null;
}

export async function createDeployJob(
  db: D1Database,
  siteId: string,
  environment: string
): Promise<DeployJob> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .prepare(
      "INSERT INTO deploy_jobs (id, site_id, environment, status, deployment_url, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(id, siteId, environment, "pending", null, now, null)
    .run();
  return {
    id,
    site_id: siteId,
    environment,
    status: "pending",
    deployment_url: null,
    created_at: now,
    completed_at: null
  };
}

export async function listRecentJobs(
  db: D1Database,
  siteId: string,
  limit = 10
): Promise<DeployJob[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM deploy_jobs WHERE site_id = ? ORDER BY created_at DESC LIMIT ?"
    )
    .bind(siteId, limit)
    .all<DeployJob>();
  return results ?? [];
}

export async function getLatestJob(
  db: D1Database,
  siteId: string,
  environment: string
): Promise<DeployJob | null> {
  const row = await db
    .prepare(
      "SELECT * FROM deploy_jobs WHERE site_id = ? AND environment = ? ORDER BY created_at DESC LIMIT 1"
    )
    .bind(siteId, environment)
    .first<DeployJob>();
  return row ?? null;
}
