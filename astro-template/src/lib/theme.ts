import type { Theme } from "./cms";

/** Strisce i # e normalizza un HEX (#rgb, #rrggbb, con o senza #). */
function normalizeHex(hex: string): string {
  let h = (hex || "").trim().replace(/^#/, "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  return h.toLowerCase();
}

function parseHex(hex: string): { r: number; g: number; b: number } {
  const h = normalizeHex(hex);
  if (!/^[0-9a-f]{6}$/.test(h)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

/** Valore HEX "#RRGGBB" → stringa HSL spacchettata shadcn "h s% l%" (senza hsl()). */
export function hexToHsl(hex: string): string {
  const { r, g, b } = parseHex(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  return `${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%`;
}

/** Canale sRGB → linearizzato per luminanza WCAG. */
function channelLinear(c: number): number {
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Luminanza relativa (0-1) per calcolo contrasto WCAG. */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const rl = channelLinear(r / 255);
  const gl = channelLinear(g / 255);
  const bl = channelLinear(b / 255);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/** Ritorna il foreground adatto (chiaro/scuro) da usare su un background hex.
 *  "0 0% 100%" (bianco) se il bg è scuro, "240 10% 3.9%" (quasi nero) se chiaro. */
export function foregroundFor(hex: string): string {
  return relativeLuminance(hex) < 0.4 ? "0 0% 100%" : "240 10% 3.9%";
}

/** Genera un colore derivato: stessa tonalità del fg ma con lightness target.
 *  Mantiene h e s del hex, imposta l al valore fornito. */
function withLightness(hex: string, lightness: number): string {
  const { r, g, b } = parseHex(hex);
  const { h, s } = rgbToHsl(r, g, b);
  return `${h.toFixed(1)} ${s.toFixed(1)}% ${lightness}%`;
}

const FALLBACK: Theme = {
  primary_color: "#222222",
  secondary_color: "#f4f4f5",
  text_color: "#0a0a0a",
  bg_color: "#ffffff",
  font_family: "",
  logo_url: "",
  favicon_url: "",
};

/** Converte il Theme del CMS (4 HEX + font) nei ~16 token CSS di shadcn. */
export function buildShadcnVars(theme?: Theme | null): Record<string, string> {
  const t = theme ?? FALLBACK;
  const primary = t.primary_color || FALLBACK.primary_color;
  const secondary = t.secondary_color || FALLBACK.secondary_color;
  const text = t.text_color || FALLBACK.text_color;
  const bg = t.bg_color || FALLBACK.bg_color;
  const font = t.font_family || "ui-sans-serif, system-ui, sans-serif";

  return {
    "--background": hexToHsl(bg),
    "--foreground": hexToHsl(text),
    "--card": hexToHsl(bg),
    "--card-foreground": hexToHsl(text),
    "--popover": hexToHsl(bg),
    "--popover-foreground": hexToHsl(text),
    "--primary": hexToHsl(primary),
    "--primary-foreground": foregroundFor(primary),
    "--secondary": hexToHsl(secondary),
    "--secondary-foreground": foregroundFor(secondary),
    "--muted": hexToHsl(secondary),
    "--muted-foreground": withLightness(text, 45),
    "--accent": hexToHsl(secondary),
    "--accent-foreground": hexToHsl(text),
    "--destructive": "0 84.2% 60.2%",
    "--destructive-foreground": "0 0% 98%",
    "--border": withLightness(text, 90),
    "--input": withLightness(text, 90),
    "--ring": hexToHsl(primary),
    "--radius": "0.5rem",
    "--font-sans": font,
  };
}

/** Converte il Record di vars in una stringa CSS `:root { --key: value; ... }`. */
export function themeVarsToCss(vars: Record<string, string>): string {
  const body = Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");
  return `:root {\n${body}\n}`;
}
