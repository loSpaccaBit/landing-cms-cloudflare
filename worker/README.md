# CMS Worker (Hono + Cloudflare)

Worker CMS per landing page Astro, deployabile su Cloudflare Workers (free tier).
Storage: D1 (contenuti) + R2 (media). Auth: Cloudflare Zero Trust Access.

## Sviluppo

```bash
cd worker
npm install

# Crea DB D1 locale e applica schema
npm run db:init

# Avvia in locale
npm run dev
```

In `wrangler dev` locale, imposta `DEV_MODE=1` in `wrangler.toml` (sezione `[vars]`)
per bypassare la verifica JWT Zero Trust e testare le API senza un token valido.

> ATTENZIONE: `DEV_MODE=1` disabilita completamente l'autenticazione. Non usarlo mai in produzione.

## Build editor Vue

L'editor Vue (cartella `../editor/`) builda il proprio output in `worker/public/`:

```bash
cd ../editor
npm install
npm run build   # genera worker/public/index.html + assets
```

Una volta buildato, il Worker serve l'SPA come static assets (fallback SPA routing).

## Deploy

```bash
# 1. Crea il DB D1 (una tantum per account cliente)
wrangler d1 create cms
# copia il database_id restituito in wrangler.toml -> [[d1_databases]]

# 2. Applica schema remoto
npm run db:init:remote

# 3. Crea bucket R2
wrangler r2 bucket create media

# 4. Imposta secrets
wrangler secret put CF_API_TOKEN
wrangler secret put ACCOUNT_ID
wrangler secret put CMS_READ_TOKEN
wrangler secret put MEDIA_BASE_URL

# 5. Deploy Worker
npm run deploy
```

## Environment / Secrets

| Variabile        | Tipo    | Descrizione                                                                 |
|------------------|---------|-----------------------------------------------------------------------------|
| `DB`             | binding | D1 database `cms`                                                           |
| `MEDIA`          | binding | R2 bucket `media`                                                           |
| `ASSETS`         | binding | Static assets da `./public` (editor Vue buildato)                           |
| `CF_API_TOKEN`   | secret  | Token API Cloudflare per polling deploy status Pages                        |
| `ACCOUNT_ID`     | secret  | Account ID Cloudflare                                                       |
| `CMS_READ_TOKEN` | secret  | Token statico per `GET /api/sites/:slug/content` (build Astro)              |
| `MEDIA_BASE_URL` | secret  | Base URL pubblico R2 (es. `https://media.cliente.it`)                      |
| `CF_ACCESS_TEAM` | var     | Team name Zero Trust per derivare endpoint JWKS (opzionale, fallback su iss)|
| `DEV_MODE`       | var     | `1` bypass auth solo in dev locale                                          |

## Auth

Le route `/api/*` richiedono header `Cf-Access-Jwt-Assertion` valido (Zero Trust Access).
La verifica avviene in `src/auth.ts`: fetch JWKS da `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`
(con cache in-memory TTL 1h), verifica firma RSA + scadenza `exp`.

Eccezione: `GET /api/sites/:slug/content` è pubblico, protetto da `CMS_READ_TOKEN`
via query `?token=` o header `X-CMS-Token`.

## API

Tutte sotto `/api/*` (auth Zero Trust) salvo dove indicato.

- `GET    /api/plugins`
- `GET    /api/sites`
- `POST   /api/sites`  body `{slug, name}`
- `GET    /api/sites/:slug`
- `PUT    /api/sites/:slug/settings`  body `{theme?, meta_title?, meta_description?}`
- `GET    /api/sites/:slug/sections`
- `POST   /api/sites/:slug/sections`  body `{type, position?, config}`
- `PUT    /api/sites/:slug/sections/reorder`  body `{ids: string[]}`
- `PUT    /api/sections/:id`  body `{config?, position?}`
- `DELETE /api/sections/:id`
- `GET    /api/sites/:slug/content?token=`  (pubblico)
- `POST   /api/media`  multipart `{file, site_id, alt}`
- `GET    /api/media?site_id=`
- `POST   /api/sites/:slug/deploy`  body `{environment: "preview"|"production"}`
- `GET    /api/sites/:slug/deploy-status`
- `GET    /api/sites/:slug/versions`
- `POST   /api/sites/:slug/rollback`  body `{version_id}`

## Flusso publish

1. `POST /api/sites/:slug/deploy {environment}` → debounce 60s (D1 `deploy_jobs`).
2. Se nessun job recente, trigger Deploy Hook + crea `deploy_jobs` (status=pending).
3. Publish (production) salva snapshot in `content_versions`.
4. `GET /api/sites/:slug/deploy-status` → polling CF API Pages deployments, aggiorna job.
5. Rollback ripristina snapshot ma NON re-triggera publish (cliente clicca Publish).

## Note

- ID generati con `crypto.randomUUID()`.
- Timestamp ISO UTC.
- Errori: `{error: "message"}` con status 400/401/404/409/500/502.
- Schema D1 identico a `schema.sql` (vedi piano).
