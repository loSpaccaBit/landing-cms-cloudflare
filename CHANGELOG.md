# Changelog

Tutte le modifiche notevoli a questo progetto saranno documentate in questo file.

Il formato è basato su [Keep a Changelog](https://keepachangelog.com/it/1.1.0/),
e questo progetto aderisce al [Semantic Versioning](https://semver.org/lang/it/spec/v2.0.0.html).

## [Unreleased]

### Added
-_placeholder per prossime release_

## [1.0.0] - 2026-06-26

### Added
- Worker CMS in Hono + TypeScript con autenticazione Zero Trust Access (verifica JWT `Cf-Access-Jwt-Assertion` via JWKS)
- Storage D1 (SQLite) multi-sito con 7 tabelle: sites, site_settings, sections, content_versions, site_deployments, media, deploy_jobs
- Storage R2 per media (bucket pubblico via custom domain in produzione; servito dal Worker in dev locale)
- 6 plugin built-in con schema: hero, features, gallery, text, cta, footer
- Editor Vue 3 SPA (`<script setup>` + TypeScript, Composition API) con form dinamici per ogni plugin
- ThemeEditor con colori (HEX), font (Inter/Roboto/Open Sans/system-ui), logo, favicon, meta SEO
- MediaPicker con upload R2 + lista media + selezione URL
- DeployBar con Preview/Publish, debounce 60s (D1-based), polling stato deploy via CF API, versioni pubblicabili per rollback
- Astro template con output statico, rendering sezioni in ordine, theming CSS variables
- Tailwind CSS + shadcn/ui nel template Astro con theming dinamico derivato (HEX → HSL + contrasto WCAG)
- Script di provisioning: `provision-client.sh` (nuovo account: D1 + R2 + Worker + secrets + istruzioni Zero Trust) e `new-site.sh` (nuovo sito: Pages project + Deploy Hooks + env + custom domain + build iniziale)
- Script seed locale (`scripts/seed-local.js`) per popolare un sito "test" con 6 sezioni di esempio
- Script `scripts/sync-dev-vars.js` che genera `worker/.dev.vars` dal `.env` root (hook `predev`)
- Unico file `.env` alla root del monorepo (Vite envDir + sync-dev-vars + source negli script bash)
- Route `GET /media/*` nel Worker per servire i media da R2 locale in dev (quando MEDIA_BASE_URL è vuoto)
- `.env.example` con tutti i valori documentati (provisioning, worker, editor, astro)

### Security
- Autenticazione via Cloudflare Zero Trust Access (email OTP). Nessuna auth custom, nessuna tabella users.
- Endpoint `/api/sites/:slug/content` pubblico ma protetto da token statico `CMS_READ_TOKEN` (rotabile)
- `DEV_MODE=1` bypass auth SOLO per `wrangler dev` locale (mai in produzione)

### Known Limitations
- Deploy preview/publish richiede account Cloudflare reale (Pages Deploy Hooks). In test locale gli hook sono fintizi.
- Build concorrenti Pages: 1 per account (limite free tier). Deploy sequenziali.
- 500 build/mese Pages: mitigate con debounce 60s + publish esplicito.
- Zero Trust free: 50 utenti per account.
