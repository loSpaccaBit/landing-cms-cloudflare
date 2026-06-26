import { defineConfig } from 'astro/config';
import tailwind from "@astrojs/tailwind";

// Le variabili d'ambiente vengono lette dal file .env alla root del monorepo
// (cms-cloudflare-template/.env) invece che da astro-template/.env
export default defineConfig({
  output: 'static',
  vite: {
    envDir: '../',
  },
  integrations: [tailwind({ applyBaseStyles: false })],
});
