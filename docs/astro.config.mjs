import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// No editLink: the site repository is private, so an "Edit this page" link would lead nowhere.
export default defineConfig({
  site: 'https://docs.build-bruh.org',
  integrations: [
    starlight({
      title: 'Build Bruh Docs',
      logo: { src: './src/assets/build-bruh-logo.svg', alt: 'Build Bruh' },
      customCss: ['./src/styles/theme.css'],
    }),
  ],
});
