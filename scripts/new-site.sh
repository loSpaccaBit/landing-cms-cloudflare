#!/usr/bin/env bash
# new-site.sh — Crea un NUOVO sito in un account cliente già provisionato.
#
# Crea: Pages project, Deploy Hook (preview + production), env vars Pages,
#       custom domain produzione, righe D1 (sites, site_settings, site_deployments),
#       build iniziale Astro e deploy.
#
# Input (argomenti posizionali o flag):
#   SITE_SLUG          — slug sito (es. acme-home). Usato come nome Pages project.
#   SITE_NAME          — nome descrittivo (es. "ACME Home")
#   PRODUCTION_DOMAIN  — dominio produzione (es. acme.com)
#
# Variabili env obbligatorie:
#   ACCOUNT_ID, CF_API_TOKEN
#   CMS_API_URL         — URL pubblico del Worker CMS (es. https://cms.acme.it)
#   CMS_READ_TOKEN      — token statico lettura (stesso impostato come Worker secret)
#   MEDIA_BASE_URL      — (opzionale) https://media.acme.it
#
# Uso:
#   ./scripts/new-site.sh acme-home "ACME Home" acme.com
#   # oppure con flag:
#   ./scripts/new-site.sh --slug acme-home --name "ACME Home" --domain acme.com

set -euo pipefail

# ---------------------------------------------------------------------------
# Carica .env dalla root del repo (se esiste)
# ---------------------------------------------------------------------------
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
  echo "✓ Caricato $ENV_FILE" >&2
else
  echo "⚠ File .env non trovato in $ENV_FILE" >&2
  echo "  Crea il file: cp .env.example .env  (poi riempi i valori)" >&2
  echo "  Oppure esporta le variabili manualmente prima di lanciare lo script." >&2
fi

# ---------------------------------------------------------------------------
# Colori ANSI
# ---------------------------------------------------------------------------
if [[ -t 1 ]]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'; C_RED=$'\033[31m'; C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'; C_BLUE=$'\033[34m'; C_CYAN=$'\033[36m'; C_DIM=$'\033[2m'
else
  C_RESET=""; C_BOLD=""; C_RED=""; C_GREEN=""; C_YELLOW=""
  C_BLUE=""; C_CYAN=""; C_DIM=""
fi

log()    { printf '%s▸%s %s\n' "${C_CYAN}" "${C_RESET}" "$*"; }
ok()     { printf '%s✓%s %s\n' "${C_GREEN}" "${C_RESET}" "$*"; }
warn()   { printf '%s⚠%s %s\n' "${C_YELLOW}" "${C_RESET}" "$*" >&2; }
err()    { printf '%s✗%s %s\n' "${C_RED}" "${C_RESET}" "$*" >&2; }
section(){ printf '\n%s═══ %s ═══%s\n' "${C_BOLD}${C_BLUE}" "$*" "${C_RESET}"; }
die()    { err "$*"; exit 1; }

# ---------------------------------------------------------------------------
# CF API helper
# ---------------------------------------------------------------------------
cf_api() {
  local method="$1"; local path="$2"; local body="${3:-}"
  local url="https://api.cloudflare.com/client/v4${path}"
  local args=(-sS -X "$method" "$url"
              -H "Authorization: Bearer ${CF_API_TOKEN}"
              -H "Content-Type: application/json")
  [[ -n "$body" ]] && args+=("--data" "$body")
  curl "${args[@]}"
}

# Esegue cf_api, esce se success!=true, ritorna `result` (JSON) su stdout.
cf_api_json() {
  local raw; raw="$(cf_api "$@")"
  local s; s="$(printf '%s' "$raw" | jq -r '.success // false' 2>/dev/null || echo false)"
  if [[ "$s" != "true" ]]; then
    err "CF API fallita: $1 $2"
    printf '%s' "$raw" | jq -C '.errors // .' >&2 2>/dev/null || printf '%s\n' "$raw" >&2
    die "Interrompi."
  fi
  printf '%s' "$raw" | jq -c '.result'
}

# ---------------------------------------------------------------------------
# Parse argomenti
# ---------------------------------------------------------------------------
SITE_SLUG=""
SITE_NAME=""
PRODUCTION_DOMAIN=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --slug)   SITE_SLUG="$2"; shift 2;;
    --name)   SITE_NAME="$2"; shift 2;;
    --domain) PRODUCTION_DOMAIN="$2"; shift 2;;
    -h|--help)
      sed -n '2,20p' "$0"; exit 0;;
    *)
      if [[ -z "$SITE_SLUG" ]]; then        SITE_SLUG="$1"
      elif [[ -z "$SITE_NAME" ]]; then      SITE_NAME="$1"
      elif [[ -z "$PRODUCTION_DOMAIN" ]]; then PRODUCTION_DOMAIN="$1"
      else die "Argomento non riconosciuto: $1"
      fi
      shift;;
  esac
done

# ---------------------------------------------------------------------------
# 1. Validazione
# ---------------------------------------------------------------------------
section "1. Verifica prerequisiti"

for dep in wrangler curl jq openssl; do
  command -v "$dep" >/dev/null 2>&1 || die "Dipendenza mancante: $dep"
done
ok "Dipendenze presenti."

: "${ACCOUNT_ID:?Variabile ACCOUNT_ID obbligatoria}"
: "${CF_API_TOKEN:?Variabile CF_API_TOKEN obbligatoria}"
: "${CMS_API_URL:?Variabile CMS_API_URL obbligatoria (es. https://cms.acme.it)}"
: "${CMS_READ_TOKEN:?Variabile CMS_READ_TOKEN obbligatoria}"
: "${SITE_SLUG:?Uso: $0 <slug> \"Nome Sito\" <production-domain>}"
: "${SITE_NAME:?Uso: $0 <slug> \"Nome Sito\" <production-domain>}"
: "${PRODUCTION_DOMAIN:?Uso: $0 <slug> \"Nome Sito\" <production-domain>}"

export CLOUDFLARE_API_TOKEN="$CF_API_TOKEN"
export CLOUDFLARE_ACCOUNT_ID="$ACCOUNT_ID"

# Validazione formato slug (lowercase, alfanumerico/trattino)
if [[ ! "$SITE_SLUG" =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ ]]; then
  die "SITE_SLUG non valido (3-63 char, lowercase, alfanumerico + trattino): $SITE_SLUG"
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ASTRO_DIR="$ROOT_DIR/astro-template"

[[ -d "$ASTRO_DIR" ]] || die "Directory astro-template/ non trovata in $ASTRO_DIR."

ok "Slug: $SITE_SLUG | Nome: $SITE_NAME | Domain: $PRODUCTION_DOMAIN"
ok "CMS_API_URL: $CMS_API_URL"

# ---------------------------------------------------------------------------
# 2. Pages project
# ---------------------------------------------------------------------------
section "2. Creazione Pages project '$SITE_SLUG'"

log "wrangler pages project create $SITE_SLUG --production-branch=main"
pages_out="$(wrangler pages project create "$SITE_SLUG" --production-branch=main 2>&1 || true)"
printf '%s' "$pages_out" | sed 's/^/    /'

# Verifica esistenza via API
pages_check="$(cf_api GET "/accounts/${ACCOUNT_ID}/pages/projects/${SITE_SLUG}")"
if [[ "$(printf '%s' "$pages_check" | jq -r '.success // false')" != "true" ]]; then
  die "Pages project '$SITE_SLUG' non creato / non trovato."
fi
ok "Pages project '$SITE_SLUG' confermato."

# ---------------------------------------------------------------------------
# 3. Deploy Hooks (preview + production)
# ---------------------------------------------------------------------------
section "3. Creazione Deploy Hooks"

create_hook() {
  local name="$1"; local branch="$2"
  local body
  body="$(jq -nc --arg n "$name" --arg b "$branch" '{name:$n, branch:$b}')"
  log "Creazione deploy hook '$name' (branch $branch)..."
  local res
  res="$(cf_api_json POST "/accounts/${ACCOUNT_ID}/pages/projects/${SITE_SLUG}/deploy_hooks" "$body")"
  local url; url="$(printf '%s' "$res" | jq -r '.url // empty')"
  [[ -n "$url" ]] || die "Deploy hook $name: nessun URL ritornato."
  ok "Hook $name → $url"
  printf '%s' "$url"
}

PREVIEW_HOOK_URL="$(create_hook "preview" "preview")"
PRODUCTION_HOOK_URL="$(create_hook "production" "main")"

# ---------------------------------------------------------------------------
# 4. Pages env vars (preview + production)
# ---------------------------------------------------------------------------
section "4. Pages env vars (CMS_API_URL, CMS_READ_TOKEN, SITE_SLUG)"

set_pages_env() {
  local env="$1"   # "preview" | "production"
  local body
  body="$(jq -nc \
    --arg env "$env" \
    --arg api "$CMS_API_URL" \
    --arg tok "$CMS_READ_TOKEN" \
    --arg slug "$SITE_SLUG" \
    '{deployment_configs: {($env): {env_vars: {
       CMS_API_URL: {value: $api, type: "plain_text"},
       CMS_READ_TOKEN: {value: $tok, type: "secret_text"},
       SITE_SLUG: {value: $slug, type: "plain_text"}
    }}}}')"
  log "PATCH deployment_configs ($env)..."
  cf_api_json PATCH "/accounts/${ACCOUNT_ID}/pages/projects/${SITE_SLUG}" "$body" >/dev/null
  ok "Env vars impostate per ambiente $env."
}

set_pages_env "preview"
set_pages_env "production"

# ---------------------------------------------------------------------------
# 5. Custom domain produzione
# ---------------------------------------------------------------------------
section "5. Custom domain produzione ($PRODUCTION_DOMAIN)"

domain_resp="$(cf_api POST "/accounts/${ACCOUNT_ID}/pages/projects/${SITE_SLUG}/domains" \
  "{\"name\":\"${PRODUCTION_DOMAIN}\"}" 2>&1 || true)"

d_success="$(printf '%s' "$domain_resp" | jq -r '.success // false' 2>/dev/null || echo false)"
d_code="$(printf '%s' "$domain_resp" | jq -r '.errors[0].code // empty' 2>/dev/null || echo '')"

if [[ "$d_success" == "true" ]]; then
  ok "Custom domain '$PRODUCTION_DOMAIN' aggiunto al Pages project."
elif [[ "$d_code" == "8000007" ]]; then
  # codice tipico per "già esistente"
  ok "Custom domain '$PRODUCTION_DOMAIN' già presente."
else
  warn "Aggiunta custom domain via API non riuscita (code=$d_code):"
  printf '%s\n' "$domain_resp" | sed 's/^/    /' >&2
  cat >&2 <<EOF

    ${C_YELLOW}Azione manuale:${C_RESET}
    Dashboard → Workers & Pages → $SITE_SLUG → Custom domains → Set up a custom domain → $PRODUCTION_DOMAIN
    (richiede zona DNS "${PRODUCTION_DOMAIN#*..}" sullo stesso account CF).
EOF
fi

# ---------------------------------------------------------------------------
# 6. Insert D1 (sites, site_settings, site_deployments)
# ---------------------------------------------------------------------------
section "6. Inserimento righe D1"

SITE_ID="$(openssl rand -hex 16)"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

# Theme JSON di default
DEFAULT_THEME='{"primary_color":"#2563eb","secondary_color":"#64748b","text_color":"#0f172a","bg_color":"#ffffff","font_family":"Inter","logo_url":"","favicon_url":""}'

# Genera un file SQL temporaneo con escaping corretto via jq
SQL_TMP="$(mktemp --suffix=.sql 2>/dev/null || mktemp)"
trap 'rm -f "$SQL_TMP"' EXIT

# Costruuisce statement SQL con valori letterali escapati (singolo raddoppiato).
sql_str() { printf "'%s'" "${1//\'/\'\'}"; }

{
  printf 'INSERT INTO sites (id, slug, name, created_at) VALUES (%s, %s, %s, %s);\n' \
    "$(sql_str "$SITE_ID")" "$(sql_str "$SITE_SLUG")" "$(sql_str "$SITE_NAME")" "$(sql_str "$NOW")"
  printf 'INSERT INTO site_settings (site_id, theme, meta_title, meta_description, updated_at) VALUES (%s, %s, NULL, NULL, %s);\n' \
    "$(sql_str "$SITE_ID")" "$(sql_str "$DEFAULT_THEME")" "$(sql_str "$NOW")"
  printf 'INSERT INTO site_deployments (site_id, pages_project_name, production_domain, preview_deploy_hook_url, production_deploy_hook_url) VALUES (%s, %s, %s, %s, %s);\n' \
    "$(sql_str "$SITE_ID")" "$(sql_str "$SITE_SLUG")" "$(sql_str "$PRODUCTION_DOMAIN")" \
    "$(sql_str "$PREVIEW_HOOK_URL")" "$(sql_str "$PRODUCTION_HOOK_URL")"
} > "$SQL_TMP"

log "Esecuzione INSERT via wrangler d1 (file temporaneo)..."
if ! wrangler d1 execute cms --remote --file="$SQL_TMP" --yes 2>&1 | sed 's/^/    /'; then
  die "Inserimento D1 fallito. File SQL: $SQL_TMP (copialo per debug)."
fi
ok "Righe inserite: sites, site_settings, site_deployments (site_id=$SITE_ID)."

# ---------------------------------------------------------------------------
# 7. Build + deploy iniziale Astro
# ---------------------------------------------------------------------------
section "7. Build iniziale Astro + deploy Pages"

log "cd astro-template && npm install"
( cd "$ASTRO_DIR" && npm install ) 2>&1 | sed 's/^/    /' || die "npm install fallito in astro-template."

# Env di build: Astro legge CMS_API_URL/CMS_READ_TOKEN/SITE_SLUG
export CMS_API_URL
export CMS_READ_TOKEN
export SITE_SLUG

log "npm run build (Astro static output)"
( cd "$ASTRO_DIR" && npm run build ) 2>&1 | sed 's/^/    /' || die "Build Astro fallito."

ASTRO_DIST="$ASTRO_DIR/dist"
[[ -d "$ASTRO_DIST" ]] || die "Output dist non trovato: $ASTRO_DIST"

log "wrangler pages deploy ./dist --project-name=$SITE_SLUG --branch=main"
deploy_out="$( ( cd "$ASTRO_DIR" && wrangler pages deploy ./dist --project-name="$SITE_SLUG" --branch=main ) 2>&1 || true )"
printf '%s' "$deploy_out" | sed 's/^/    /'

PREVIEW_URL="$(printf '%s' "$deploy_out" | grep -Eo 'https://[a-z0-9.-]+\.pages\.dev' | head -n1)"
[[ -n "$PREVIEW_URL" ]] || PREVIEW_URL="(vedi output wrangler sopra)"

# ---------------------------------------------------------------------------
# 8. Riepilogo
# ---------------------------------------------------------------------------
section "8. Riepilogo nuovo sito"

cat <<EOF

  ${C_BOLD}Sito:${C_RESET}              $SITE_NAME ($SITE_SLUG)
  ${C_BOLD}site_id (D1):${C_RESET}      $SITE_ID
  ${C_BOLD}Pages project:${C_RESET}     $SITE_SLUG
  ${C_BOLD}URL preview:${C_RESET}       $PREVIEW_URL
  ${C_BOLD}Dominio produzione:${C_RESET} https://$PRODUCTION_DOMAIN
                             ${C_YELLOW}(DNS può impiegare minuti per propagarsi)${C_RESET}
  ${C_BOLD}Deploy Hook preview:${C_RESET}     $PREVIEW_HOOK_URL
  ${C_BOLD}Deploy Hook production:${C_RESET}  $PRODUCTION_HOOK_URL

  ${C_GREEN}${C_BOLD}Fatto.${C_RESET}
  - Le sezioni sono vuote: accedi al CMS su ${CMS_API_URL} (via Zero Trust)
    e aggiungi la prima sezione (hero, features, ...).
  - Dopo le modifiche: ${C_CYAN}Preview${C_RESET} (vedi bozza su *.pages.dev) → ${C_CYAN}Publish${C_RESET}
    (ricostruisce ambiente production e pubblica su $PRODUCTION_DOMAIN).

${C_DIM}Hook URL sono sensibili: non committarli in repo pubblici.${C_RESET}
EOF

ok "Sito creato."
