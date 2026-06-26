import type { Bindings } from "./types";

interface JwtHeader {
  kid?: string;
  alg?: string;
  typ?: string;
}

interface JwtPayload {
  iss?: string;
  aud?: string;
  exp?: number;
  iat?: number;
  email?: string;
  sub?: string;
  [k: string]: unknown;
}

interface Jwk {
  kid?: string;
  kty?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  x?: string;
  y?: string;
  crv?: string;
  k?: string;
}

interface JwksResponse {
  keys?: Jwk[];
}

const JWKS_CACHE = new Map<string, { keys: Jwk[]; expiresAt: number }>();
const JWKS_TTL_MS = 60 * 60 * 1000;

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? padded : padded + "=".repeat(4 - (padded.length % 4));
  const binary = atob(pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function decodeJwt(token: string): { header: JwtHeader; payload: JwtPayload; signingInput: string; signature: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const header = JSON.parse(base64UrlDecode(parts[0])) as JwtHeader;
    const payload = JSON.parse(base64UrlDecode(parts[1])) as JwtPayload;
    return { header, payload, signingInput: `${parts[0]}.${parts[1]}`, signature: parts[2] };
  } catch {
    return null;
  }
}

function deriveJwksUrl(payload: JwtPayload, env: Bindings): string | null {
  if (env.CF_ACCESS_TEAM) {
    return `https://${env.CF_ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`;
  }
  if (payload.iss) {
    const iss = payload.iss.replace(/\/$/, "");
    if (iss.includes("cloudflareaccess.com")) {
      return `${iss}/cdn-cgi/access/certs`;
    }
  }
  return null;
}

async function fetchJwks(jwksUrl: string): Promise<Jwk[]> {
  const cached = JWKS_CACHE.get(jwksUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.keys;
  }
  const res = await fetch(jwksUrl);
  if (!res.ok) {
    throw new Error(`JWKS fetch failed: ${res.status}`);
  }
  const data = (await res.json()) as JwksResponse;
  const keys = data.keys ?? [];
  JWKS_CACHE.set(jwksUrl, { keys, expiresAt: Date.now() + JWKS_TTL_MS });
  return keys;
}

async function importRsaKey(jwk: Jwk): Promise<CryptoKey | null> {
  if (!jwk.n || !jwk.e) {
    return null;
  }
  try {
    return await crypto.subtle.importKey(
      "jwk",
      jwk as JsonWebKey,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
  } catch {
    return null;
  }
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? padded : padded + "=".repeat(4 - (padded.length % 4));
  const binary = atob(pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface AuthResult {
  ok: boolean;
  email?: string;
  sub?: string;
  reason?: string;
}

export async function verifyAccessJwt(env: Bindings, token: string | undefined | null): Promise<AuthResult> {
  if (!token || typeof token !== "string" || token.trim() === "") {
    return { ok: false, reason: "missing_token" };
  }
  const decoded = decodeJwt(token);
  if (!decoded) {
    return { ok: false, reason: "malformed_token" };
  }
  const { header, payload, signingInput, signature } = decoded;

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && payload.exp < now) {
    return { ok: false, reason: "token_expired" };
  }

  const jwksUrl = deriveJwksUrl(payload, env);
  if (!jwksUrl) {
    return { ok: false, reason: "cannot_derive_jwks_url" };
  }

  let keys: Jwk[];
  try {
    keys = await fetchJwks(jwksUrl);
  } catch (e) {
    return { ok: false, reason: "jwks_fetch_failed" };
  }

  const matchingKey = header.kid
    ? keys.find((k) => k.kid === header.kid)
    : keys.find((k) => k.kty === "RSA") ?? keys[0];

  if (!matchingKey) {
    return { ok: false, reason: "no_matching_key" };
  }

  const key = await importRsaKey(matchingKey);
  if (!key) {
    return { ok: false, reason: "key_import_failed" };
  }

  const sigBytes = base64UrlToBytes(signature);
  const dataBytes = new TextEncoder().encode(signingInput);
  let valid = false;
  try {
    valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sigBytes, dataBytes);
  } catch {
    valid = false;
  }
  if (!valid) {
    return { ok: false, reason: "invalid_signature" };
  }

  return { ok: true, email: payload.email, sub: payload.sub };
}
