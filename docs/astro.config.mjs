import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightOpenAPI, { openAPISidebarGroups } from 'starlight-openapi';

export default defineConfig({
  site: 'https://docs.build-bruh.org',
  integrations: [
    starlight({
      title: 'Build Bruh Docs',
      logo: { src: './src/assets/build-bruh-logo.svg', alt: 'Build Bruh' },
      editLink: { baseUrl: 'https://github.com/esistegalaber/build-bruh-site/edit/main/docs/' },
      customCss: ['./src/styles/theme.css'],
      // Fails the build on a broken internal link or anchor.
      // The API reference renders the released contract that scripts/fetch-contract.mjs downloads (npm run build).
      plugins: [
        starlightLinksValidator(),
        starlightOpenAPI([{ base: 'api/reference', label: 'API reference', schema: './.contract/build-bruh-api.yaml' }]),
      ],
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
        {
          label: 'API reference',
          items: [{ label: 'Overview', slug: 'api' }, ...openAPISidebarGroups],
        },
      ],
    }),
  ],
});
