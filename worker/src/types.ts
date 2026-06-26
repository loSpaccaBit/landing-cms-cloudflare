export interface Bindings {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  CF_API_TOKEN: string;
  ACCOUNT_ID: string;
  CMS_READ_TOKEN: string;
  MEDIA_BASE_URL: string;
  DEV_MODE?: string;
  CF_ACCESS_TEAM?: string;
}

export type AppEnv = { Bindings: Bindings };

export function nowISO(): string {
  return new Date().toISOString();
}

export function jsonError(c: any, message: string, status = 400): Response {
  return c.json({ error: message }, status);
}
