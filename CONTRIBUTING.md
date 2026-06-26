# Contributing to landing-cms-cloudflare

Grazie per l'interesse nel contribuire! 🎉

Questo documento spiega come contribuire al progetto.

## Prerequisiti

- Node.js 20+
- npm 10+
- wrangler CLI (`npm i -g wrangler` o usa `npx`)
- Account Cloudflare (free va bene) per testare D1/R2/Pages
- curl, jq (per gli script di provisioning)
- git, gh CLI

## Setup ambiente di sviluppo

```bash
git clone https://github.com/loSpaccaBit/landing-cms-cloudflare.git
cd landing-cms-cloudflare
cp .env.example .env
# Edit .env (per dev locale basta DEV_MODE=1 + CMS_READ_TOKEN)
npm install          # installa tutte le dipendenze (workspaces)
```

Consulta il [README](./README.md) per il flusso di sviluppo locale completo.

## Struttura del monorepo

```
cms-cloudflare-template/
├─ worker/          # Worker CMS (Hono + D1 + R2)
├─ editor/          # Vue 3 SPA editor
├─ astro-template/  # Template landing (Astro + Tailwind + shadcn/ui)
├─ scripts/         # Provisioning + seed + sync-dev-vars
├─ schema.sql        # Schema D1
├─ package.json     # npm workspaces root
└─ .env.example     # Template env (unico file .env per tutto)
```

## Come contribuire

### Bug report e Feature request

Apri una [issue](https://github.com/loSpaccaBit/landing-cms-cloudflare/issues/new/choose) usando il template appropriato. Includi:
- versione del progetto (git commit o tag)
- versione di Node/wrangler
- errori riproducibili (log, screenshot)
- caso d'uso per le feature request

### Pull Request

1. Fai fork del repo e crea un branch: `git checkout -b feature/nuovo-plugin`
2. Scrivi codice che rispetta le convenzioni del progetto (TypeScript strict, `<script setup>` per Vue, CSS scoped)
3. Testa localmente: `npm run dev` nei componenti coinvolti + `npm run seed` per D1
4. Aggiorna la documentazione se necessario (README, CHANGELOG)
5. Commit con messaggi descrittivi (vedi convenzioni sotto)
6. Apri una PR verso `main`, descrivi chiaramente cosa cambia e perché

### Convenzioni commit

Usiamo [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` nuova funzionalità (es. `feat(editor): aggiunto editor plugin testimonials`)
- `fix:` bug fix (es. `fix(worker): corretto parsing theme in /content`)
- `docs:` solo documentazione
- `refactor:` refactoring senza cambio comportamento
- `chore:` task di manutenzione, deps, config
- `test:` aggiunta/modifica test

Scope comuni: `worker`, `editor`, `astro`, `scripts`, `deps`, `docs`.

### Aggiungere un nuovo plugin

Vedi [README - Estendere con nuovi plugin](./README.md#estendere-con-nuovi-plugin). I passaggi:
1. `worker/src/plugins/<type>/schema.ts` — definizione campi
2. `editor/src/plugins/<type>/Editor.vue` — form Vue (`<script setup>`, props `modelValue` + emit `update:modelValue`)
3. `astro-template/src/components/<Name>.astro` — renderer (usa tailwind/shadcn)
4. `worker/src/plugins/registry.ts` — aggiungi entry
5. `editor/src/plugins/index.ts` — aggiungi loader
6. Redeploy Worker + Pages. Zero migrazione DB.

### Stile codice

- **TypeScript strict** ovunque
- **Vue 3**: Composition API + `<script setup lang="ts">`, niente Options API
- **Astro**: componenti `.astro` con frontmatter TS, preferisci `is:global` solo per CSS variables
- **Worker**: Hono routes, niente `any` se evitabile, usa i tipi in `types.ts`
- **CSS**: tailwind/shadcn nell'astro-template, CSS scoped nell'editor (niente framework esterni)
- Formattazione: 2 spazi, niente punto e virgola (tranne dove necessario per TS in .ts), virgolette doppie

### Test

Attualmente non c'è una suite di test automatizzata. Prima di una PR:
- Verifica che `wrangler dev` (worker), `npm run dev` (editor), `npm run dev` (astro) partano senza errori
- Esegui `npm run seed` e verifica che il sito "test" si carichi nell'editor
- Testa il flusso: modifica sezione → salva → cambia tema → upload media
- Verifica il build: `cd editor && npm run build` e `cd astro-template && npm run build`

## Code of Conduct

Partecipando a questo progetto accetti di rispettare il [Code of Conduct](./CODE_OF_CONDUCT.md).

## Domande?

Apri una [discussion](https://github.com/loSpaccaBit/landing-cms-cloudflare/discussions) per domande generali, o un'issue per bug specifici.
