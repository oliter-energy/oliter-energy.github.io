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
  // Default locale 'en' is served at the root. Active translations are generated as
  // sub-directories by src/pages/[lang]/... (es -> /es/, zh-CN -> /zh/).
  // Reserved for later batches: de (/de/), ru (/ru/), ar (/ar/, RTL).
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es', 'zh-CN', 'de', 'ru', 'ar'],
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
