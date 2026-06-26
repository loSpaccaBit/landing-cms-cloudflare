# CMS Editor (Vue 3 SPA)

Editor single-page per il CMS su Cloudflare. Vue 3 + Vite + TypeScript strict.
Buildata come static assets e servita dal Worker CMS via Workers Static Assets.

## Stack
- Vue 3 (`<script setup lang="ts">`, Composition API)
- Vite (build → `../worker/public/`)
- TypeScript strict
- Nessuna libreria UI esterna: CSS scoped / globale minimal, palette neutra + accento blu

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:5173, proxy /api → http://localhost:8787
```

Avvia prima il Worker in locale (`wrangler dev` su `:8787`) così le chiamate `/api/*` vengono proxate.

## Build

```bash
npm run build    # vue-tsc typecheck + vite build → ../worker/public
npm run typecheck
```

L'output finisce in `../worker/public/` (configurato in `vite.config.ts` con `emptyOutDir: true`).
Dopo il build, `wrangler deploy` nel `worker/` serve l'editor + le API dallo stesso origin.

## Struttura

```
editor/
├─ index.html
├─ vite.config.ts          # build.outDir = ../worker/public, proxy /api → :8787
├─ package.json
├─ tsconfig.json           # strict
└─ src/
   ├─ main.ts
   ├─ App.vue               # layout: sidebar (SiteList + tabs) + main area + DeployBar
   ├─ api.ts                # client HTTP al Worker (fetch wrapper + ApiError)
   ├─ types.ts              # tipi condivisi (Plugin, Site, Theme, Section, Media, DeployJob, ...)
   ├─ env.d.ts
   ├─ components/
   │  ├─ SiteList.vue       # lista siti + nuovo sito (modal SiteForm)
   │  ├─ SiteForm.vue
   │  ├─ SectionList.vue    # sezioni ordinate, riordino frecce ↑/↓, aggiungi/elimina
   │  ├─ SectionEditor.vue   # carica form plugin dinamico via registry
   │  ├─ ThemeEditor.vue     # colori/font/logo/favicon + meta SEO (auto-save 1.5s)
   │  ├─ MediaPicker.vue     # lista + upload R2, usato in ThemeEditor e form plugin
   │  ├─ MediaBrowser.vue    # vista Media tab
   │  └─ DeployBar.vue       # Preview/Publish + polling stato + rollback versioni
   └─ plugins/
      ├─ index.ts            # registry type → componente (defineAsyncComponent)
      ├─ hero/Editor.vue
      ├─ features/Editor.vue
      ├─ gallery/Editor.vue
      ├─ text/Editor.vue
      ├─ cta/Editor.vue
      └─ footer/Editor.vue
```

## API usate (stesso origin, `/api/*`)

| Metodo | Endpoint | Uso |
|---|---|---|
| GET | `/api/plugins` | elenco plugin disponibili |
| GET | `/api/sites` | lista siti |
| POST | `/api/sites` | crea sito |
| GET | `/api/sites/:slug` | sito + settings |
| PUT | `/api/sites/:slug/settings` | aggiorna tema/meta |
| GET | `/api/sites/:slug/sections` | sezioni ordinate |
| POST | `/api/sites/:slug/sections` | crea sezione |
| PUT | `/api/sections/:id` | aggiorna config |
| DELETE | `/api/sections/:id` | elimina |
| PUT | `/api/sites/:slug/sections/reorder` | riordino (`{ids:[]}`) |
| GET | `/api/media?site_id=` | lista media |
| POST | `/api/media` | upload multipart |
| POST | `/api/sites/:slug/deploy` | `{environment}` trigger deploy |
| GET | `/api/sites/:slug/deploy-status` | polling stato |
| GET | `/api/sites/:slug/versions` | versioni pubblicabili |
| POST | `/api/sites/:slug/rollback` | `{version_id}` |

## Integrazione Worker

- L'editor è servita come Workers Static Assets dal Worker CMS. Tutte le chiamate API vanno allo stesso origin `/api/*`.
- In dev, `vite.config.ts` proxia `/api` a `http://localhost:8787` (wrangler dev).
- Il Worker deve esporre gli endpoint elencati sopra e garantire autenticazione Zero Trust.
- Endpoint **assunti ma da implementare nel Worker** (non nel piano originale, marcati nel codice):
  - `GET /api/sites/:slug/versions` — lista `content_versions` per il rollback
  - `POST /api/sites/:slug/rollback` — ripristina snapshot + re-trigger publish
  - Se non esistono, il `DeployBar` gestisce graceful l'errore (catch → lista vuota).

## Plugin system (estensione)

Per aggiungere un blocco (es. `testimonials`):
1. crea `src/plugins/testimonials/Editor.vue` con props `modelValue` (config) + emit `update:modelValue`
2. registra in `src/plugins/index.ts`: `testimonials: defineAsyncComponent(() => import("./testimonials/Editor.vue"))`
3. lato Worker: aggiungi entry nel registry plugin + schema
4. L'editor carica il form dinamicamente in base a `section.type`.

## Note

- `MediaBrowser.vue`: eliminazione media non supportata in questa versione (nessun endpoint DELETE nel piano); mostra un messaggio.
- `SiteForm.vue`: edit di un sito esistente non chiama PUT (non nel piano); emette solo i dati localmente. Se servirà, aggiungere `PUT /api/sites/:slug`.
- Auto-save del tema con debounce 1.5s; le sezioni salvano esplicitamente con pulsante "Salva".
- DeployBar polla ogni 3s finché lo status è `pending`.
