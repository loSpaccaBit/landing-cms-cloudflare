# Security Policy

## Supported Versions

| Version | Supported          |
|---------|--------------------|
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

Se scopri una vulnerabilità di sicurezza, NON aprire una issue pubblica.

Invia una mail privata a: **security@example.com** (sostituisci con il tuo contatto)
oppure usa il [GitHub Security Advisory](https://github.com/loSpaccaBit/landing-cms-cloudflare/security/advisories/new)
di questo repository ("Report a vulnerability").

Risponderemo entro 72 ore. Ti chiediamo di:
- fornire una descrizione chiara del problema e dei passaggi per riprodurlo
- non divulgare pubblicamente il problema finché non viene rilasciata una fix

## Security Architecture

Questo progetto adotta un modello di sicurezza basato su Cloudflare Zero Trust Access:

### Authentication
- **Zero Trust Access** con email OTP gestisce l'autenticazione degli utenti del CMS.
- Il Worker verifica il JWT `Cf-Access-Jwt-Assertion` ad ogni richiesta `/api/*`.
- Verifica firma RSA-SHA256 via JWKS (cache 1h), controllo scadenza `exp`.
- **Nessuna auth custom, nessuna tabella users, nessun hash password** nel codice.

### Public Content Endpoint
- `GET /api/sites/:slug/content` è l'unico endpoint pubblico (usato dalla build Astro).
- Protetto da token statico `CMS_READ_TOKEN` (via query param `?token=` o header `X-CMS-Token`).
- Il token è rotabile: aggiornare secret Worker + env Pages + redeploy.

### Dev Mode
- `DEV_MODE=1` bypassa la verifica JWT SOLO in `wrangler dev` locale.
- In produzione `DEV_MODE` deve essere vuoto/assente. Verificare sempre prima del deploy.

### Storage
- D1: dati del CMS (multi-sito). Accesso solo dal Worker autenticato.
- R2: media. Upload solo dal Worker autenticato. Bucket pubblico in lettura (URL permanenti).

### Secrets
- I secrets del Worker (`CF_API_TOKEN`, `ACCOUNT_ID`, `CMS_READ_TOKEN`, `MEDIA_BASE_URL`) vanno impostati con `wrangler secret put`, NON in chiaro nel codice o in `wrangler.toml`.
- `.env`, `worker/.dev.vars` sono nel `.gitignore`.
- Non committare MAI credenziali reali.

### Deploy Hooks
- I Deploy Hook URL di Pages sono secret-like: permettono di triggerare build. Vanno trattati come sensibili.
