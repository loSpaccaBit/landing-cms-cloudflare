-- Schema D1 (multi-sito) per CMS Cloudflare
-- Copia identica di /schema.sql (root).
-- Applicato da: wrangler d1 execute cms --remote --file=./scripts/schema.sql

CREATE TABLE sites (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE,
  name TEXT,
  created_at TEXT
);

CREATE TABLE site_settings (
  site_id TEXT PRIMARY KEY REFERENCES sites(id),
  theme TEXT,
  meta_title TEXT,
  meta_description TEXT,
  updated_at TEXT
);

CREATE TABLE sections (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id),
  type TEXT,
  position INTEGER,
  config TEXT,
  updated_at TEXT
);

CREATE TABLE content_versions (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id),
  snapshot TEXT,
  created_at TEXT
);

CREATE TABLE site_deployments (
  site_id TEXT PRIMARY KEY REFERENCES sites(id),
  pages_project_name TEXT,
  production_domain TEXT,
  preview_deploy_hook_url TEXT,
  production_deploy_hook_url TEXT
);

CREATE TABLE media (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id),
  r2_key TEXT,
  public_url TEXT,
  alt TEXT,
  created_at TEXT
);

CREATE TABLE deploy_jobs (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id),
  environment TEXT,
  status TEXT,
  deployment_url TEXT,
  created_at TEXT,
  completed_at TEXT
);
