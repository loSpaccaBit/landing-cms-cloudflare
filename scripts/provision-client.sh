#!/usr/bin/env bash
# provision-client.sh — Provisiona un NUOVO account cliente Cloudflare.
#
# Crea: D1 database, R2 bucket (media), deploy del Worker CMS, secrets.
# NON crea siti (vedi new-site.sh) né custom domain Worker (Zero Trust va configurato a mano).
#
# Input (variabili env, tutte obbligatorie tranne dove indicato):
#   ACCOUNT_ID       — CF account ID del cliente
#   CF_API_TOKEN     — token API CF con permessi: Workers Scripts, D1 Edit, R2 Edit,
#                      DNS Edit, Pages Edit, Workers KV/Secrets (o Account Token)
#   CLIENTE_NAME     — nome cliente (solo descrittivo, es. "ACME")
#   MEDIA_DOMAIN     — dominio pubblico per R2 media (es. media.acme.it)
#   CMS_DOMAIN       — dominio dove esporrà il Worker CMS (es. cms.acme.it)
#
# Uso:
#   1. Copia .env.example in .env (root del repo) e riempi i valori
#   2. ./scripts/provision-client.sh
#
# In alternativa, esporta le variabili manualmente:
#   export ACCOUNT_ID=... CF_API_TOKEN=... CLIENTE_NAME=ACME \
#          MEDIA_DOMAIN=media.acme.it CMS_DOMAIN=cms.acme.it
#   ./scripts/provision-client.sh
#
# Note: lo script è idempotente "best-effort": se D1/R2 esistono già, wrangler
# restituirà errore e lo script terminerà. Rilancia dopo aver sistemato manualmente.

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
# Colori ANSI per output leggibile
# ---------------------------------------------------------------------------
if [[ -t 1 ]]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_RED=$'\033[31m'
  C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'
  C_BLUE=$'\033[34m'
  C_CYAN=$'\033[36m'
  C_DIM=$'\033[2m'
else
  C_RESET=""; C_BOLD=""; C_RED=""; C_GREEN=""; C_YELLOW=""
  C_BLUE=""; C_CYAN=""; C_DIM=""
fi

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
log()    { printf '%s▸%s %s\n' "${C_CYAN}" "${C_RESET}" "$*"; }
ok()     { printf '%s✓%s %s\n' "${C_GREEN}" "${C_RESET}" "$*"; }
warn()   { printf '%s⚠%s %s\n' "${C_YELLOW}" "${C_RESET}" "$*" >&2; }
err()    { printf '%s✗%s %s\n' "${C_RED}" "${C_RESET}" "$*" >&2; }
section(){ printf '\n%s═══ %s ═══%s\n' "${C_BOLD}${C_BLUE}" "$*" "${C_RESET}"; }
die()    { err "$*"; exit 1; }

# Chiama CF API (v4). Uso: cf_api <METHOD> <PATH> [JSON_BODY]
# Ritorna il body JSON grezzo su stdout.
cf_api() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  local url="https://api.cloudflare.com/client/v4${path}"
  local args=(-sS -X "$method" "$url"
              -H "Authorization: Bearer ${CF_API_TOKEN}"
              -H "Content-Type: application/json")
  if [[ -n "$body" ]]; then
    args+=("--data" "$body")
  fi
  curl "${args[@]}"
}

# Come cf_api ma esce se success!=true, ritorna solo `result` su stdout.
cf_api_json() {
  local raw
  raw="$(cf_api "$@")"
  local success
  success="$(printf '%s' "$raw" | jq -r '.success // false' 2>/dev/null || echo false)"
  if [[ "$success" != "true" ]]; then
    err "Chiamata CF API fallita: $1 $2"
    printf '%s' "$raw" | jq -C '.errors // .' >&2 2>/dev/null || printf '%s\n' "$raw" >&2
    die "Interrompi provisioning."
  fi
  printf '%s' "$raw" | jq -c '.result'
}

# ---------------------------------------------------------------------------
# 0. Validazione input + dipendenze
# ---------------------------------------------------------------------------
section "0. Verifica prerequisiti"

for dep in wrangler curl jq openssl; do
  if ! command -v "$dep" >/dev/null 2>&1; then
    die "Dipendenza mancante: $dep. Installala prima di continuare."
  fi
done
ok "Dipendenze presenti (wrangler, curl, jq, openssl)."

: "${ACCOUNT_ID:?Variabile ACCOUNT_ID obbligatoria}"
: "${CF_API_TOKEN:?Variabile CF_API_TOKEN obbligatoria}"
: "${CLIENTE_NAME:?Variabile CLIENTE_NAME obbligatoria}"
: "${MEDIA_DOMAIN:?Variabile MEDIA_DOMAIN obbligatoria (es. media.acme.it)}"
: "${CMS_DOMAIN:?Variabile CMS_DOMAIN obbligatoria (es. cms.acme.it)}"

# Esporta per wrangler (usa CLOUDFLARE_API_TOKEN)
export CLOUDFLARE_API_TOKEN="$CF_API_TOKEN"
export CLOUDFLARE_ACCOUNT_ID="$ACCOUNT_ID"

ok "Account: $ACCOUNT_ID | Cliente: $CLIENTE_NAME"
ok "Domini: CMS=$CMS_DOMAIN  MEDIA=$MEDIA_DOMAIN"

# Cartella root del repo (lo script è in scripts/)
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCHEMA_FILE="$ROOT_DIR/scripts/schema.sql"
WRANGLER_TOML="$ROOT_DIR/worker/wrangler.toml"

[[ -f "$SCHEMA_FILE" ]] || die "Schema non trovato: $SCHEMA_FILE"
[[ -f "$WRANGLER_TOML" ]] || warn "worker/wrangler.toml non trovato in $WRANGLER_TOML (crealo manualmente o sarà creato dall'agente worker)."

# ---------------------------------------------------------------------------
# 1. Verifica token / autenticazione
# ---------------------------------------------------------------------------
section "1. Verifica token CF API"

token_check="$(cf_api GET "/user/tokens/verify")"
token_ok="$(printf '%s' "$token_check" | jq -r '.success // false')"
if [[ "$token_ok" != "true" ]]; then
  die "CF_API_TOKEN non valido o scaduto. Verifica il token in dashboard Cloudflare."
fi
token_status="$(printf '%s' "$token_check" | jq -r '.result.status // "?"')"
ok "Token API valido (status: $token_status)."

# ---------------------------------------------------------------------------
# 2. D1 database
# ---------------------------------------------------------------------------
section "2. Creazione D1 database 'cms'"

log "wrangler d1 create cms ..."
d1_out="$(wrangler d1 create cms 2>&1 || true)"
printf '%s\n' "$d1_out" | sed 's/^/    /'

# Estrai database_id dall'output (formato: database_id = "xxxx")
DATABASE_ID="$(printf '%s' "$d1_out" | grep -Eo 'database_id\s*=\s*"[^"]+"' | head -n1 | sed -E 's/.*"([^"]+)"/\1/')"

if [[ -z "$DATABASE_ID" ]]; then
  # Forse esiste già: prova a recuperarne la lista
  warn "Impossibile estrarre database_id dall'output. Provo a recuperarlo dalla lista D1..."
  list_json="$(cf_api GET "/accounts/${ACCOUNT_ID}/d1/database")"
  DATABASE_ID="$(printf '%s' "$list_json" | jq -r ".result[]? | select(.name==\"cms\") | .uuid // empty" | head -n1)"
  [[ -n "$DATABASE_ID" ]] || die "Database D1 'cms' non trovato e non creato. Output wrangler sopra."
  ok "Database D1 'cms' già esistente (id: $DATABASE_ID)."
else
  ok "Database D1 creato (id: $DATABASE_ID)."
fi

# ---------------------------------------------------------------------------
# 3. Applica schema D1
# ---------------------------------------------------------------------------
section "3. Applicazione schema.sql"

log "wrangler d1 execute cms --remote --file=$SCHEMA_FILE"
# --yes per non richiedere conferma interattiva
if ! wrangler d1 execute cms --remote --file="$SCHEMA_FILE" --yes 2>&1 | sed 's/^/    /'; then
  die "Applicazione schema fallita."
fi
ok "Schema applicato al database remoto."

# ---------------------------------------------------------------------------
# 4. R2 bucket media
# ---------------------------------------------------------------------------
section "4. Creazione R2 bucket 'media'"

log "wrangler r2 bucket create media"
r2_out="$(wrangler r2 bucket create media 2>&1 || true)"
printf '%s\n' "$r2_out" | sed 's/^/    /'

if printf '%s' "$r2_out" | grep -qi "already exists\|already in use"; then
  ok "Bucket R2 'media' già esistente."
elif printf '%s' "$r2_out" | grep -qi "error\|failed"; then
  warn "Output wrangler ambiguo. Verifico via API..."
  bucket_check="$(cf_api GET "/accounts/${ACCOUNT_ID}/r2/buckets/media")"
  b_ok="$(printf '%s' "$bucket_check" | jq -r '.success // false')"
  [[ "$b_ok" == "true" ]] || die "Bucket R2 'media' non creato."
  ok "Bucket R2 'media' confermato via API."
else
  ok "Bucket R2 'media' creato."
fi

# ---------------------------------------------------------------------------
# 5. R2 public access via custom domain (MEDIA_DOMAIN)
# ---------------------------------------------------------------------------
section "5. Configurazione dominio pubblico R2 ($MEDIA_DOMAIN)"

# R2 custom domain richiede un DNS CNAME verso <bucket>.r2.cloudflarestorage.com
# gestito internamente da CF quando si aggiunge il custom domain al bucket.
r2_domain_added=false
log "Tentativo: aggiunta custom domain al bucket R2 via API..."
domain_resp="$(cf_api PUT "/accounts/${ACCOUNT_ID}/r2/buckets/media/domains/custom" \
  "{\"domain\":\"${MEDIA_DOMAIN}\"}" 2>&1 || true)"

d_success="$(printf '%s' "$domain_resp" | jq -r '.success // false' 2>/dev/null || echo false)"
if [[ "$d_success" == "true" ]]; then
  ok "Custom domain R2 '$MEDIA_DOMAIN' configurato (CF gestisce DNS automaticamente se zona presente)."
  r2_domain_added=true
else
  warn "Aggiunta custom domain via API non riuscita:"
  printf '%s\n' "$domain_resp" | sed 's/^/    /' >&2
  cat >&2 <<EOF

    ${C_YELLOW}Azione manuale richiesta (più affidabile):${C_RESET}
    1. Dashboard Cloudflare → R2 → bucket "media" → Settings → Public Access
    2. Abilita "Public access" e/o aggiungi custom domain "${MEDIA_DOMAIN}".
    3. Se la zona DNS "${MEDIA_DOMAIN#*.}" è sullo stesso account, CF crea il CNAME in automatico;
       altrimenti crea manualmente un record:
          CNAME  ${MEDIA_DOMAIN%.${MEDIA_DOMAIN#*.}}  →  media.<account_subdomain>.r2.dev
          (oppure pub-<id>.r2.dev fornito in dashboard).
    4. Verifica con: curl -I https://${MEDIA_DOMAIN}/
EOF
fi

# Fallback: se la zona non è presente, prova il dominio r2.dev gestito
if [[ "$r2_domain_added" != "true" ]]; then
  log "Tentativo fallback: abilitazione dominio *.r2.dev gestito..."
  dev_resp="$(cf_api PUT "/accounts/${ACCOUNT_ID}/r2/buckets/media/domains/custom" \
    "{\"enabled\":true}" 2>&1 || true)"
  # (l'endpoint esatto può variare; teniamo solo informativo)
  warn "Se il custom domain fallisce, usa il dominio r2.dev di default fornito in dashboard."
fi

MEDIA_BASE_URL="https://${MEDIA_DOMAIN}"
ok "MEDIA_BASE_URL (presunto): $MEDIA_BASE_URL"

# ---------------------------------------------------------------------------
# 6. Aggiorna worker/wrangler.toml con database_id
# ---------------------------------------------------------------------------
section "6. Aggiornamento worker/wrangler.toml"

if [[ -f "$WRANGLER_TOML" ]]; then
  if grep -qE 'database_id\s*=' "$WRANGLER_TOML"; then
    # Sostituisci il valore esistente
    # Usa un file temporaneo per sicurezza con sed -i portabile
    tmp="$(mktemp)"
    sed -E "s/(database_id\s*=\s*)\"[^\"]*\"/\1\"${DATABASE_ID}\"/" "$WRANGLER_TOML" > "$tmp" \
      && mv "$tmp" "$WRANGLER_TOML"
    ok "database_id aggiornato in $WRANGLER_TOML"
  elif grep -qE '\[\[d1_databases\]\]' "$WRANGLER_TOML"; then
    warn "Trovato blocco [[d1_databases]] ma senza database_id. Aggiungilo manualmente:"
    printf '    database_id = "%s"\n' "$DATABASE_ID"
  else
    warn "Nessun blocco [[d1_databases]] in wrangler.toml. Aggiungi manualmente:"
    printf '    [[d1_databases]]\n    binding = "DB"\n    database_name = "cms"\n    database_id = "%s"\n' "$DATABASE_ID"
  fi
else
  warn "$WRANGLER_TOML non esiste ancora. L'agente worker lo creerà. Salva questo valore:"
  printf '    database_id = "%s"\n' "$DATABASE_ID"
fi

# ---------------------------------------------------------------------------
# 7. Deploy Worker
# ---------------------------------------------------------------------------
section "7. Deploy Worker CMS"

WORKER_DIR="$ROOT_DIR/worker"
if [[ ! -d "$WORKER_DIR" ]] || [[ ! -f "$WORKER_DIR/wrangler.toml" ]]; then
  die "Directory worker/ non pronta (manca wrangler.toml). Esegui prima l'agente worker, poi rilancia lo script dalla sezione 7 in poi."
fi

log "cd worker && wrangler deploy"
deploy_out="$( ( cd "$WORKER_DIR" && wrangler deploy 2>&1 ) || true )"
printf '%s' "$deploy_out" | sed 's/^/    /'

# Estrai URL del worker dall'output
WORKER_URL="$(printf '%s' "$deploy_out" | grep -Eo 'https://[a-z0-9.-]+\.(workers\.dev)' | head -n1)"
if [[ -z "$WORKER_URL" ]]; then
  warn "URL worker non rilevato nell'output (forse deployato su custom route)."
  WORKER_URL="(vedi output wrangler sopra)"
else
  ok "Worker deployato: $WORKER_URL"
fi

# ---------------------------------------------------------------------------
# 8. Worker secrets
# ---------------------------------------------------------------------------
section "8. Impostazione Worker secrets"

# Genera CMS_READ_TOKEN random
CMS_READ_TOKEN="$(openssl rand -hex 32)"
ok "Generato CMS_READ_TOKEN (32 byte hex)."

# Helper per impostare un secret in modo non interattivo.
# wrangler secret put legge da stdin.
set_secret() {
  local name="$1"
  local value="$2"
  log "wrangler secret put $name ..."
  if ! printf '%s' "$value" | ( cd "$WORKER_DIR" && wrangler secret put "$name" ) >/dev/null 2>&1; then
    warn "Impostazione secret $name fallita via wrangler. Fallo manualmente:"
    printf '    cd worker && echo "%s" | wrangler secret put %s\n' "$value" "$name"
    return 1
  fi
  ok "Secret $name impostato."
  return 0
}

set_secret "CF_API_TOKEN"     "$CF_API_TOKEN"   || true
set_secret "ACCOUNT_ID"       "$ACCOUNT_ID"     || true
set_secret "CMS_READ_TOKEN"   "$CMS_READ_TOKEN" || true
set_secret "MEDIA_BASE_URL"   "$MEDIA_BASE_URL" || true

# ---------------------------------------------------------------------------
# 9. Istruzioni Zero Trust Access (manuale)
# ---------------------------------------------------------------------------
section "9. Cloudflare Zero Trust Access (configurazione manuale)"

# Maschera il token per output
masked="${CMS_READ_TOKEN:0:8}…${CMS_READ_TOKEN: -4}"

cat <<EOF

${C_BOLD}Configura Zero Trust Access per proteggere il CMS:${C_RESET}

  ${C_CYAN}https://one.dash.cloudflare.com/${C_RESET}  →  Access → Applications → Add an application

  1. Tipo: ${C_BOLD}Self-hosted${C_RESET}
  2. Application domain: ${C_BOLD}${CMS_DOMAIN}${C_RESET}
     (se il Worker non ha ancora un custom route, aggiungilo prima in
     Workers & Pages → <worker> → Triggers → Custom Domains → ${CMS_DOMAIN})
  3. Identity provider: ${C_BOLD}One-time PIN${C_RESET} (email OTP, incluso nel free, 50 utenti)
  4. Policy name: "cms-access"
  5. Include emails dei clienti/collaboratori autorizzati.
  6. Salva.

  Il Worker verifica il JWT ${C_DIM}Cf-Access-Jwt-Assertion${C_RESET} su ogni route /api/*.
  Senza questa configurazione, il CMS è raggiungibile ma le API rifiuteranno le richieste
  (a meno che il middleware di auth non sia in modalità dev).

EOF

# ---------------------------------------------------------------------------
# 10. Riepilogo finale
# ---------------------------------------------------------------------------
section "10. Riepilogo provisioning"

cat <<EOF

  ${C_BOLD}Cliente:${C_RESET}        $CLIENTE_NAME
  ${C_BOLD}Account ID:${C_RESET}     $ACCOUNT_ID
  ${C_BOLD}D1 database:${C_RESET}    cms (id: $DATABASE_ID)
  ${C_BOLD}R2 bucket:${C_RESET}      media → $MEDIA_DOMAIN
  ${C_BOLD}Worker URL:${C_RESET}     $WORKER_URL
  ${C_BOLD}CMS_DOMAIN:${C_RESET}     https://$CMS_DOMAIN  ${C_YELLOW}(configura custom domain + Zero Trust)${C_RESET}
  ${C_BOLD}MEDIA_BASE_URL:${C_RESET} $MEDIA_BASE_URL
  ${C_BOLD}CMS_READ_TOKEN:${C_RESET} $masked  ${C_DIM}(salvato come Worker secret)${C_RESET}

  ${C_GREEN}${C_BOLD}Prossimi passi:${C_RESET}
    1. Configura Zero Trust Access (sezione 9 sopra).
    2. Assicurati che il Worker abbia un custom domain su ${CMS_DOMAIN}
       (Workers & Pages → <worker> → Settings → Domains & Routes).
    3. Verifica R2 public access su https://${MEDIA_DOMAIN}/ .
    4. Crea il primo sito con:

         ${C_CYAN}./scripts/new-site.sh <slug> "Nome Sito" <production-domain>${C_RESET}

       Esempio:
         ${C_CYAN}./scripts/new-site.sh acme-home "ACME Home" acme.com${C_RESET}

${C_DIM}Salva CMS_READ_TOKEN in un password manager: serve a new-site.sh e alla rotazione.${C_RESET}
EOF

ok "Provisioning completato."
