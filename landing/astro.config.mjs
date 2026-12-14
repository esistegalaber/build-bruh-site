import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://build-bruh.org',
  vite: { plugins: [tailwindcss()] },
});
