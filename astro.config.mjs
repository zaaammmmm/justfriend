import 'dotenv/config';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  // Toolbar dev menjalankan audit a11y/perf (aria-query, axobject) yang membanjiri main thread
  // dan merusak hasil Lighthouse saat `astro dev`.
  devToolbar: { enabled: false },
  site: process.env.PUBLIC_SITE_URL || 'https://example.invalid',
  build: { assets: '_assets', inlineStylesheets: 'always' },
});
