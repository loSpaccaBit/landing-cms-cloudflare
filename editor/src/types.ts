export interface Plugin {
  type: string;
  name: string;
  schema: Record<string, any>;
}

export interface Site {
  id: string;
  slug: string;
  name: string;
  created_at: string;
}

export interface Theme {
  primary_color: string;
  secondary_color: string;
  text_color: string;
  bg_color: string;
  font_family: string;
  logo_url: string;
  favicon_url: string;
}

export interface SiteSettings {
  site_id: string;
  theme: Theme;
  meta_title: string;
  meta_description: string;
  updated_at: string;
}

export interface SiteWithSettings extends Site {
  settings: SiteSettings;
}

export interface Section {
  id: string;
  site_id: string;
  type: string;
  position: number;
  config: any;
  updated_at: string;
}

export interface Media {
  id: string;
  site_id: string;
  r2_key: string;
  public_url: string;
  alt: string;
  created_at: string;
}

export interface DeployJob {
  id: string;
  site_id: string;
  environment: string;
  status: string;
  deployment_url: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface ContentVersion {
  id: string;
  site_id: string;
  created_at: string;
  snapshot?: any;
}

export type DeployEnvironment = "preview" | "production";
