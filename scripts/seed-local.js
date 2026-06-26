import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORKER_DIR = path.join(ROOT, "worker");

function sqlStr(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}
function nowIso() {
  return new Date().toISOString();
}
function uuid() {
  return crypto.randomUUID();
}

const siteId = uuid();
const ts = nowIso();

const theme = {
  primary_color: "#2563eb",
  secondary_color: "#64748b",
  text_color: "#0f172a",
  bg_color: "#ffffff",
  font_family: "Inter",
  logo_url: "",
  favicon_url: "",
};

const sections = [
  {
    id: uuid(),
    type: "hero",
    position: 0,
    config: {
      title: "Benvenuti nel nostro sito di test",
      subtitle:
        "Questa è una landing page gestita dal CMS Cloudflare. Modifica questo testo dall'editor.",
      image_url: "",
      cta_text: "Scopri di più",
      cta_url: "#features",
    },
  },
  {
    id: uuid(),
    type: "features",
    position: 1,
    config: {
      title: "Le nostre caratteristiche",
      items: [
        {
          title: "Veloce",
          description: "Prestazioni ottimizzate su Cloudflare edge.",
          image_url: "",
        },
        {
          title: "Sicuro",
          description: "Autenticazione Zero Trust integrata.",
          image_url: "",
        },
        {
          title: "Scalabile",
          description: "Multi-sito su un unico account free tier.",
          image_url: "",
        },
      ],
    },
  },
  {
    id: uuid(),
    type: "gallery",
    position: 2,
    config: {
      title: "Galleria",
      images: [
        { url: "https://picsum.photos/seed/cms1/600/400", alt: "Immagine 1" },
        { url: "https://picsum.photos/seed/cms2/600/400", alt: "Immagine 2" },
        { url: "https://picsum.photos/seed/cms3/600/400", alt: "Immagine 3" },
        { url: "https://picsum.photos/seed/cms4/600/400", alt: "Immagine 4" },
      ],
    },
  },
  {
    id: uuid(),
    type: "text",
    position: 3,
    config: {
      title: "Chi siamo",
      body: "<p>Siamo un team dedicato a creare esperienze digitali eccezionali. Questo testo è un esempio modificabile dall'editor CMS.</p><p>Prova a modificare questa sezione cliccando su <strong>Modifica</strong> nell'editor.</p>",
      alignment: "left",
    },
  },
  {
    id: uuid(),
    type: "cta",
    position: 4,
    config: {
      title: "Pronti a iniziare?",
      description:
        "Contattaci oggi stesso per scoprire come possiamo aiutarti.",
      button_text: "Contattaci",
      button_url: "#footer",
      background_color: "#2563eb",
    },
  },
  {
    id: uuid(),
    type: "footer",
    position: 5,
    config: {
      copyright_text: "© 2026 Sito di Test. Tutti i diritti riservati.",
      links: [
        { label: "Privacy", url: "#" },
        { label: "Termini", url: "#" },
      ],
      social_links: [
        { platform: "twitter", url: "https://twitter.com/" },
        { platform: "github", url: "https://github.com/" },
      ],
    },
  },
];

const statements = [
  "DELETE FROM deploy_jobs;",
  "DELETE FROM content_versions;",
  "DELETE FROM media;",
  "DELETE FROM site_deployments;",
  "DELETE FROM site_settings;",
  "DELETE FROM sections;",
  "DELETE FROM sites;",
  `INSERT INTO sites (id, slug, name, created_at) VALUES (${sqlStr(siteId)}, ${sqlStr("test")}, ${sqlStr("Sito di Test")}, ${sqlStr(ts)});`,
  `INSERT INTO site_settings (site_id, theme, meta_title, meta_description, updated_at) VALUES (${sqlStr(siteId)}, ${sqlStr(JSON.stringify(theme))}, ${sqlStr("Sito di Test — CMS Cloudflare")}, ${sqlStr("Landing page di test generata dal CMS su Cloudflare.")}, ${sqlStr(ts)});`,
  ...sections.map(
    (s) =>
      `INSERT INTO sections (id, site_id, type, position, config, updated_at) VALUES (${sqlStr(s.id)}, ${sqlStr(siteId)}, ${sqlStr(s.type)}, ${s.position}, ${sqlStr(JSON.stringify(s.config))}, ${sqlStr(ts)});`,
  ),
  `INSERT INTO site_deployments (site_id, pages_project_name, production_domain, preview_deploy_hook_url, production_deploy_hook_url) VALUES (${sqlStr(siteId)}, ${sqlStr("test-site")}, ${sqlStr("test.example.com")}, ${sqlStr("https://example.com/hook/preview")}, ${sqlStr("https://example.com/hook/production")});`,
];

const sql = statements.join("\n");

let tmpFile;
try {
  tmpFile = path.join(os.tmpdir(), `seed-local-${uuid()}.sql`);
  fs.writeFileSync(tmpFile, sql, "utf8");

  console.log("🌱 Seed locale D1 (sito \"test\")");

  execFileSync(
    "npx",
    ["wrangler", "d1", "execute", "cms", "--local", "--file", tmpFile],
    { cwd: WORKER_DIR, stdio: "pipe" },
  );

  console.log("✓ Schema pulito");
  console.log("✓ Sito inserito: test (Sito di Test)");
  console.log(
    `✓ 6 sezioni inserite (hero, features, gallery, text, cta, footer)`,
  );
  console.log("✓ Settings + deploy fittizi inseriti");
  console.log("✓ Seed completato. Avvia: cd worker && npm run dev");
} catch (err) {
  if (err.stdout) console.error(err.stdout.toString());
  if (err.stderr) console.error(err.stderr.toString());
  console.error("✗ Seed fallito. Verifica wrangler e worker/wrangler.toml.");
  process.exit(1);
} finally {
  if (tmpFile) {
    try {
      fs.unlinkSync(tmpFile);
    } catch {}
  }
}
