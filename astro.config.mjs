import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Global entity facts (siteUrl, brand) are read from src/data/site.json at runtime
// by the page layer; `site` here is kept in sync manually for Astro internals.
export default defineConfig({
  // MUST equal src/data/site.json#siteUrl (the SEO gate compares canonical URLs against it).
  site: 'https://oliter-energy.github.io',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  // Default locale 'en' is served at the root. Additional locales (de, es) are
  // reserved for future sub-directory expansions (e.g. /de/...) without
  // changing existing English URLs.
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'de', 'es'],
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
