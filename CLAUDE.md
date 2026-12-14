# CLAUDE.md

Two static sites in npm workspaces: `landing/` (Astro, Tailwind 4, daisyUI 5) for build-bruh.org and `docs/` (Astro + Starlight) for docs.build-bruh.org. Build, test, run and deploy: see `README.md`.

## Gotchas

- **Deploy by hand:** `./deploy.sh landing|docs|all` under your own `gcloud` sign-in; no CI deploy.
- **The bucket names** (`build-bruh-site-landing`, `build-bruh-site-docs`) are constants in `deploy.sh` and are also set in build-bruh-infra (`modules/site`): change both together. The `Cache-Control` rules (HTML 5 min, `_astro/**` 1 year) match the CDN setting there.
- **Tests read `dist/`:** run `npm run build` before `npm test`. `tests/deploy.test.sh` runs `deploy.sh` with fake `gcloud` and `npm`.
- **No "Edit this page" links:** the repo is private, so the docs keep `editLink` off.
- **Links between the sites are absolute** (`https://build-bruh.org`, `https://docs.build-bruh.org`, `https://app.build-bruh.org`).
- **The CI examples are files** (`docs/src/examples/*.yml`), imported raw into the CI pages, with one pinned `bruh` version that must be the same in all three and in `bruh/install.md` (README, "The docs guides"). They never set `BRUH_TOKEN` outside GitHub's `secrets`, and no file holds a token.
- **The API contract is downloaded, never committed:** `docs/scripts/fetch-contract.mjs` fetches it (checked against `SHA256SUMS`) into the git-ignored `docs/.contract/` on every docs build, so the build needs network. Its `CONTRACT_VERSION` is the only place the version lives (README, "The API reference"). The plugin sits at `/api/reference/` because at `/api/` it would hide our intro page.
- **No links to private `esistegalaber` repos** in the docs: `build-bruh-releases` only. No maintainer details (`go install`, `gh release download`).
- **Copy comes from public facts** (the glossary, the READMEs), never from the workspace `docs/`.
- **Suppress a false positive only in the tool's ignore file** (`.semgrepignore`, `.gitleaksignore`, `.trivyignore`), each entry with a comment that says why.
