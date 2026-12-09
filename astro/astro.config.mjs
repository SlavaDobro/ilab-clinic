import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';

// Pages are emitted as /slug.html to keep the old WordPress URLs (/urologiya.html etc.).
export default defineConfig({
  site: 'https://ilab-clinic.ru',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  build: { format: 'file' },
  integrations: [svelte()],
  devToolbar: { enabled: false },
});
