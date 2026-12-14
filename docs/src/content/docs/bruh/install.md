---
title: Install and configure bruh
description: Download bruh, check it against SHA256SUMS and point it at your Build Bruh instance with BRUH_URL and BRUH_TOKEN.
---

`bruh` is the command-line client of Build Bruh, for CI pipelines and your own terminal. It is one binary for Linux, macOS and Windows, each for amd64 and arm64. It needs no runtime and no sign-in to download.

## Install

Chosen versions are published as [releases of build-bruh-releases](https://github.com/esistegalaber/build-bruh-releases/releases), tagged `bruh-vX.Y.Z`. Each has `bruh-<os>-<arch>` (`bruh-linux-amd64`, `bruh-darwin-arm64`, …, `bruh-windows-amd64.exe` on Windows) and a `SHA256SUMS` file.

Pin the version in your pipelines, so they do not change under you. On Linux:

```sh
base=https://github.com/esistegalaber/build-bruh-releases/releases/download/bruh-v0.9.0
curl -fsSLO "$base/bruh-linux-amd64"
curl -fsSLO "$base/SHA256SUMS"
sha256sum --ignore-missing -c SHA256SUMS
chmod +x bruh-linux-amd64
mkdir -p "$HOME/.local/bin"
mv bruh-linux-amd64 "$HOME/.local/bin/bruh"
bruh --version
```

On macOS, use `shasum -a 256 --ignore-missing -c SHA256SUMS` for the check and the file of your machine (`bruh-darwin-arm64` on Apple silicon, `bruh-darwin-amd64` on Intel). Make sure `$HOME/.local/bin` is on your `PATH`.

## Configure

Every command needs the instance it talks to and the token of a Team. A flag beats its environment variable.

```sh
export BRUH_URL=https://api.build-bruh.org
export BRUH_TOKEN=<your Team token>
```

| What | Flag | Environment variable | Default |
|---|---|---|---|
| Root URL of the instance | `--url` | `BRUH_URL` | none, required |
| The Team's token | `--token-file` (a file with the token) | `BRUH_TOKEN` (the token itself) | none, required |
| Output: `text` or `json` | `-o`, `--output` | | `text` |
| An extra CA certificate (a PEM file) to trust, for example your company's | `--ca-cert` | `BRUH_CA_CERT` | none |
| How long to wait for the API | `--timeout` | | `30s` |

- **Text output** is the result alone on stdout, so `N=$(bruh build-number next ...)` sets `N` to the number. `-o json` prints the API's answer. Errors are one line on stderr in both cases.
- **Proxies** come from the usual variables (`HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`).
- `bruh --version` needs no token.

## The token

Every call carries the token of a Team, and the data a command reads or writes belongs to that Team.

- **Get a token** on the Tokens page of the app, signed in as a member of the Team. The secret is shown once, when the token is created. See [Getting started](/getting-started/).
- **Pass it** in `BRUH_TOKEN`, or in a file with `--token-file <path>` (the file's content is the token, whitespace around it is trimmed; the file beats the variable). There is no `--token` flag, because a secret on the command line leaks into `ps`, the shell history and CI logs.
- **Keep it** in your CI's secret variables, for example `${{ secrets.BRUH_TOKEN }}` in GitHub Actions. `bruh` never prints it, not even in an error.
- **Without a token** a command exits `2` before it calls the API: `bruh: no token: set BRUH_TOKEN or pass --token-file`. A token the API does not know or has revoked exits `1` with the API's message. See [Exit codes](/bruh/exit-codes/).

Next: [use `bruh` in your pipeline](/ci/github-actions/).
