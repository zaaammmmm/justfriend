import 'dotenv/config';
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  output: 'server',
  adapter: vercel(),
  // Toolbar dev menjalankan audit a11y/perf (aria-query, axobject) yang membanjiri main thread
  // dan merusak hasil Lighthouse saat `astro dev`.
  devToolbar: { enabled: false },
  site: process.env.PUBLIC_SITE_URL || 'https://example.invalid',
  build: { assets: '_assets', inlineStylesheets: 'always' },
});
