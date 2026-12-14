# Build Bruh site

The sources of two static sites: the landing page of [build-bruh.org](https://build-bruh.org) and the documentation of [docs.build-bruh.org](https://docs.build-bruh.org). Both are served from Google Cloud Storage buckets (set up in build-bruh-infra).

| Workspace | What | Built with |
|---|---|---|
| `landing/` | the landing page and its `404.html` | Astro, Tailwind CSS 4, daisyUI 5 |
| `docs/` | the documentation (a start page so far) | Astro, Starlight |

## Requirements

- **Node 26**: `.nvmrc` pins it, so `nvm use` picks it.
- To deploy: the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) (`gcloud`), signed in with an account that may write to the buckets.

## Build and test

```bash
npm ci
npm run build   # both sites: landing/dist and docs/dist
npm test        # tests on the built output and on deploy.sh; build first
```

## Run locally

```bash
npm run dev --workspace=landing   # http://localhost:4321
npm run dev --workspace=docs      # http://localhost:4321 (4322 if the landing page runs too)
```

## Deploy

```bash
./deploy.sh landing   # build-bruh.org
./deploy.sh docs      # docs.build-bruh.org
./deploy.sh all
```

`deploy.sh` builds the chosen site, syncs its `dist` into its bucket (`build-bruh-site-landing`, `build-bruh-site-docs`) and deletes files the build no longer has. It then sets `Cache-Control`: `public, max-age=300` on the HTML files, `public, max-age=31536000, immutable` on `_astro/**`. Any other argument prints the usage and changes nothing. Deploys are by hand, under your own `gcloud` sign-in.

## CI

`.github/workflows/check.yml` runs on pushes to `main` and on PRs: build, tests and dependency scan of both sites, Semgrep and gitleaks, and the workflow lint. It uses the shared stages of build-bruh-workflows, pinned by commit SHA; Dependabot bumps the pin.
