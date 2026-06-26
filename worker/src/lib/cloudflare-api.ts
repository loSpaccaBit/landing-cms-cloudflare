import type { Bindings } from "../types";
import type { DeployJob } from "./db";

interface CFDeploymentStage {
  name?: string;
  status?: string;
}

interface CFDeployment {
  id: string;
  environment?: string;
  url?: string;
  latest_stage?: CFDeploymentStage;
  created_on?: string;
}

interface CFDeploymentsResponse {
  result?: CFDeployment[];
  success?: boolean;
  errors?: unknown[];
}

export async function fetchLatestDeployment(
  env: Bindings,
  projectName: string,
  environment: "preview" | "production"
): Promise<CFDeployment | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/pages/projects/${encodeURIComponent(
    projectName
  )}/deployments?environment=${environment}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.CF_API_TOKEN}`,
      "Content-Type": "application/json"
    }
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as CFDeploymentsResponse;
  if (!data.success || !data.result || data.result.length === 0) {
    return null;
  }
  const successful = data.result.find((d) => d.latest_stage?.status === "success");
  return successful ?? data.result[0];
}

export async function triggerDeployHook(hookUrl: string): Promise<boolean> {
  try {
    const res = await fetch(hookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateJobFromDeployment(
  env: Bindings,
  job: DeployJob,
  deployment: CFDeployment | null
): Promise<void> {
  if (!deployment) {
    return;
  }
  const status =
    deployment.latest_stage?.status === "success"
      ? "success"
      : deployment.latest_stage?.status === "failure"
      ? "failed"
      : "pending";
  const url = deployment.url ?? null;
  const completedAt = status === "success" || status === "failed" ? new Date().toISOString() : null;
  await env.DB.prepare(
    "UPDATE deploy_jobs SET status = ?, deployment_url = ?, completed_at = ? WHERE id = ?"
  )
    .bind(status, url, completedAt, job.id)
    .run();
}
