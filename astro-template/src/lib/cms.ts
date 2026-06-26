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
  theme: Theme;
  meta_title: string;
  meta_description: string;
}

export interface Section {
  id: string;
  type: string;
  position: number;
  config: any;
}

export interface SiteContent {
  site: { id: string; slug: string; name: string };
  settings: SiteSettings;
  sections: Section[];
}

export async function fetchSiteContent(): Promise<SiteContent> {
  const apiUrl = import.meta.env.CMS_API_URL;
  const token = import.meta.env.CMS_READ_TOKEN;
  const slug = import.meta.env.SITE_SLUG;

  if (!apiUrl || !token || !slug) {
    throw new Error(
      "Missing CMS env vars. Required: CMS_API_URL, CMS_READ_TOKEN, SITE_SLUG"
    );
  }

  const res = await fetch(
    `${apiUrl}/api/sites/${slug}/content?token=${encodeURIComponent(token)}`
  );

  if (!res.ok) {
    throw new Error(`CMS fetch failed: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as SiteContent;
}
