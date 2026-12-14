import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';

// No editLink: the site repository is private, so an "Edit this page" link would lead nowhere.
export default defineConfig({
  site: 'https://docs.build-bruh.org',
  integrations: [
    starlight({
      title: 'Build Bruh Docs',
      logo: { src: './src/assets/build-bruh-logo.svg', alt: 'Build Bruh' },
      customCss: ['./src/styles/theme.css'],
      // Fails the build on a broken internal link or anchor.
      plugins: [starlightLinksValidator()],
      sidebar: [
        { label: 'Getting started', slug: 'getting-started' },
        { label: 'Concepts', slug: 'concepts' },
        {
          label: 'bruh',
          items: [
            { label: 'Install and configure', slug: 'bruh/install' },
            { label: 'Commands', slug: 'bruh/commands' },
            { label: 'Exit codes', slug: 'bruh/exit-codes' },
          ],
        },
        {
          label: 'CI',
          items: [
            { label: 'GitHub Actions', slug: 'ci/github-actions' },
            { label: 'GitLab CI', slug: 'ci/gitlab-ci' },
            { label: 'Bitbucket Pipelines', slug: 'ci/bitbucket-pipelines' },
          ],
        },
        { label: 'AI assistants', slug: 'ai-assistants' },
      ],
    }),
  ],
});
