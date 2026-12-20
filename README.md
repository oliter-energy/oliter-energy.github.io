# OLITER Energy — Energy Storage Website

English marketing and product website for **Jiangsu Oliter Energy Technology Co., Ltd.**, built as a fully static site with Astro, TypeScript and Tailwind CSS.

It presents LiFePO4 batteries and energy storage systems across residential, commercial & utility, battery cell and power battery categories, together with product datasheets, application solutions, compliance notes and buying guides.

## Tech stack

- Astro (static output)
- TypeScript
- Tailwind CSS
- Content collections stored as JSON and Markdown

## Getting started

```bash
npm install
npm run dev          # local development server
npm run build        # production build + SEO/content checks
npm run preview      # preview the production build
npm run verify:seo   # run SEO checks against an existing build
```

`npm run build` must finish with `RESULT: PASSED` before any change is considered ready.

## Project layout

```text
public/          static assets (images, PDFs, favicon)
src/
  data/          site settings and shared page copy
  content/       products, solutions, compliance records, guides
  components/    UI components
  layouts/       page layouts
  pages/         routes
  styles/        global styles
scripts/         build, asset and verification utilities
```

## Editing content

Most day-to-day changes are made in data files, not in templates:

| What to change | Where |
|---|---|
| Brand, contact details, navigation, footer, theme | `src/data/site.json` |
| Shared and page-level copy | `src/data/pages.json`, `src/data/about.json`, `src/data/faq.json` |
| Categories | `src/data/categories.json` |
| Products | `src/content/products/*.json` |
| Solutions, compliance, guides | `src/content/{solutions,compliance,guides}/*.md` |
| Images and PDFs | `public/images/`, `public/docs/` |

After editing content, run `npm run build` and confirm `RESULT: PASSED`.

## Contact

For product or cooperation enquiries, please use the contact form on the website.
