# Astro Template — Landing Page CMS Cloudflare

Template Astro statico per landing page gestite da CMS su Cloudflare. A build-time fetcha il contenuto dal Worker CMS e renderizza sezioni + tema via CSS variables.

## Stack

- Astro (output statico, niente SSR, niente adapter)
- TypeScript
- Tailwind CSS + shadcn/ui (theming dinamico derivato dal CMS)
- lucide-astro (icone)
- Deploy su Cloudflare Pages

## Variabili d'ambiente richieste

Imposta queste variabili prima di buildare (dev locale o Pages env/secret):

| Variabile        | Descrizione                                                  |
| ---------------- | ------------------------------------------------------------ |
| `CMS_API_URL`    | URL base del Worker CMS, es. `https://cms.cliente.it`        |
| `CMS_READ_TOKEN` | Token statico per leggere `/api/sites/:slug/content`          |
| `SITE_SLUG`      | Slug del sito da renderizzare                                |

Per dev locale crea un file `.env`:

```
CMS_API_URL=http://localhost:8787
CMS_READ_TOKEN=secret-token
SITE_SLUG=acme
```

## Comandi

```bash
npm install

# Sviluppo locale (con env caricate)
npm run dev

# Build produzione -> ./dist
npm run build

# Anteprima del build
npm run preview
```

## Flusso build

1. Astro legge `CMS_API_URL`, `CMS_READ_TOKEN`, `SITE_SLUG` da `import.meta.env` (a build time da `process.env`).
2. `src/lib/cms.ts` fetcha `GET /api/sites/:slug/content?token=<CMS_READ_TOKEN>`.
3. `src/pages/index.astro` ordina le sezioni per `position` e renderizza i componenti plugin.
4. `src/layouts/Layout.astro` legge il tema dal CMS e lo converte in token CSS.

## Theming dinamico (4 colori → shadcn)

Il cliente edita solo **4 colori HEX** + **font** nell'editor (modello `Theme` invariato in `src/lib/cms.ts`):
`primary_color`, `secondary_color`, `text_color`, `bg_color`, `font_family` (più `logo_url`, `favicon_url`).

A build-time Astro converte questi 5 valori nei ~21 token CSS di shadcn e li inietta come CSS variables globali in `:root` (via `src/lib/theme.ts` → `buildShadcnVars` + `themeVarsToCss`). I componenti usano classi tailwind/shadcn standard (`bg-primary`, `text-foreground`, `<Button>`, `<Card>`, ...) e i colori diventano dinamici automaticamente.

### Matrice di derivazione

| CSS var | derivazione |
| --- | --- |
| `--background` / `--card` / `--popover` | `hexToHsl(bg_color)` |
| `--foreground` / `--card-foreground` / `--popover-foreground` | `hexToHsl(text_color)` |
| `--primary` / `--ring` | `hexToHsl(primary_color)` |
| `--primary-foreground` | `foregroundFor(primary_color)` (bianco/nero per contrasto WCAG) |
| `--secondary` / `--muted` / `--accent` | `hexToHsl(secondary_color)` |
| `--secondary-foreground` | `foregroundFor(secondary_color)` |
| `--accent-foreground` | `hexToHsl(text_color)` |
| `--muted-foreground` | `withLightness(text_color, 45)` (grigio tono testo) |
| `--border` / `--input` | `withLightness(text_color, 90)` (bordo tenue) |
| `--destructive` / `--destructive-foreground` | fissi (`0 84.2% 60.2%` / `0 0% 98%`) |
| `--radius` | `0.5rem` (fisso) |
| `--font-sans` | `font_family` (fallback system) |

Algoritmi in `src/lib/theme.ts`: `hexToHsl` (RGB→HSL spacchettato), `relativeLuminance` (WCAG sRGB linearizzato), `foregroundFor` (soglia luminanza 0.4), `withLightness` (mantiene h/s, imposta l).

Se il CMS non fornisce tema o valori vuoti, si applicano i fallback in `src/styles/global.css`.

## Componenti shadcn (src/components/ui/)

- `button.astro` — `<Button variant size href>` (CVA: default, secondary, destructive, outline, ghost, link)
- `card.astro` — `<Card>` base con slot
- `badge.astro` — `<Badge variant>` (default, secondary, outline)

### Aggiungere un nuovo componente shadcn

1. Crea `src/components/ui/<nome>.astro` usando `cn()` da `@/lib/utils` e le classi tailwind con i colori token (`bg-primary`, `text-muted-foreground`, ...).
2. Se servono varianti, usa `class-variance-authority` (CVA) come in `button.astro`.
3. I colori sono automaticamente dinamici: nessun valore hex hardcodato nei componenti.

### Aggiungere una nuova sezione (plugin)

1. Crea `src/components/Tipo.astro` con prop `config: any`.
2. Registralo in `sectionMap` in `src/pages/index.astro`.
3. Usa i componenti `ui/*` e le classi tailwind standard.

## Plugin / sezioni supportate

Ogni sezione ha `type` + `config` JSON. Componenti in `src/components/`:

- `hero` — titolo, sottotitolo, immagine di sfondo, CTA
- `features` — griglia di card (titolo, descrizione, immagine)
- `gallery` — griglia immagini con hover scale
- `text` — blocco testo con alignment (left/center/right), `set:html` per body
- `cta` — banda full-width con colore di sfondo, bottone
- `footer` — copyright, link, social icons (twitter/x, facebook, instagram, linkedin, github)

Per aggiungere un nuovo plugin: crea `src/components/Tipo.astro`, registralo in `sectionMap` in `index.astro`.

## Deploy su Cloudflare Pages

Build locale + direct upload:

```bash
npm run build
wrangler pages deploy ./dist --project-name <slug>
```

Configura le env/secret nel Pages project (ambiente production e preview):

```bash
wrangler pages secret put CMS_API_URL    --project-name <slug>
wrangler pages secret put CMS_READ_TOKEN --project-name <slug>
wrangler pages secret put SITE_SLUG      --project-name <slug>
```

In alternativa, configura un Deploy Hook dal Worker CMS per triggerare il rebuild.

## Note

- Il template è output statico: nessun runtime lato server.
- Il contenuto è "congelato" al momento del build. Per aggiornare il sito live, ri-buildare e ri-deployare (preview o publish dal CMS).
- Font supportati via Google Fonts: Inter, Roboto, Open Sans. `system-ui` non carica font esterni.
- Il body del blocco `text` usa `set:html`: il contenuto è trusted perché proviene dal CMS autenticato.
