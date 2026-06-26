import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.resolve(__dirname, "..");
const ENV_FILE = path.join(ROOT, ".env");
const WORKER_DIR = path.join(ROOT, "worker");
const OUT_FILE = path.join(WORKER_DIR, ".dev.vars");

const BINDINGS = [
  "CF_API_TOKEN",
  "ACCOUNT_ID",
  "CMS_READ_TOKEN",
  "MEDIA_BASE_URL",
  "DEV_MODE",
  "CF_ACCESS_TEAM",
];

const REQUIRED = new Set([
  "CF_API_TOKEN",
  "ACCOUNT_ID",
  "CMS_READ_TOKEN",
  "MEDIA_BASE_URL",
]);

function parseEnv(content) {
  const out = {};
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") continue;
    if (line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    let key, value;
    if (eq === -1) {
      key = line.trim();
      value = "";
    } else {
      key = line.slice(0, eq).trim();
      value = line.slice(eq + 1).trim();
    }
    if (key === "") continue;
    if (value !== "") {
      const first = value[0];
      const last = value[value.length - 1];
      if (
        (first === '"' && last === '"') ||
        (first === "'" && last === "'")
      ) {
        value = value.slice(1, -1);
      }
    }
    out[key] = value;
  }
  return out;
}

if (!fs.existsSync(ENV_FILE)) {
  console.error(`✗ File .env non trovato in ${ENV_FILE}`);
  console.error("  Crea il file: cp .env.example .env");
  console.error("  Poi riempi i valori e ripeti.");
  process.exit(1);
}

const env = parseEnv(fs.readFileSync(ENV_FILE, "utf8"));

if (!fs.existsSync(WORKER_DIR)) {
  fs.mkdirSync(WORKER_DIR, { recursive: true });
}

const included = [];
const missingRequired = [];
const missingOptional = [];

for (const key of BINDINGS) {
  if (Object.prototype.hasOwnProperty.call(env, key)) {
    included.push(key);
  } else if (REQUIRED.has(key)) {
    missingRequired.push(key);
  } else {
    missingOptional.push(key);
  }
}

const lines = [];
for (const key of included) {
  lines.push(`${key}=${env[key]}`);
}
fs.writeFileSync(OUT_FILE, lines.join("\n") + (lines.length > 0 ? "\n" : ""), "utf8");

console.log(`✓ worker/.dev.vars generato da .env (root)`);
console.log(`  Variabili incluse: ${included.join(", ")}`);
if (missingRequired.length > 0) {
  console.log(`  ⚠ Variabili obbligatorie mancanti: ${missingRequired.join(", ")}`);
}
if (missingOptional.length > 0) {
  console.log(`  ⚠ Variabili opzionali mancanti: ${missingOptional.join(", ")}`);
}
