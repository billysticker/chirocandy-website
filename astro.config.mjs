import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import tailwind from '@astrojs/tailwind';

export default defineConfig({
  site: 'https://chirocandy.com',
  output: 'static',
  adapter: vercel(),
  integrations: [
    tailwind({ applyBaseStyles: false }),
    sitemap({
      filter: (page) =>
        !page.includes('/sample-page') &&
        !page.includes('/thank-you') &&
        !page.includes('/demo') &&
        new URL(page).pathname !== '/grow/',
    }),
    mdx(),
  ],
  trailingSlash: 'always',
  compressHTML: true,
  vite: {
    build: {
      // Cache shared behavior across pages instead of repeating small scripts
      // in every HTML response. Keep Astro's default critical CSS handling.
      assetsInlineLimit: (filePath) => filePath.endsWith('.js') ? false : undefined,
    },
  },
});
