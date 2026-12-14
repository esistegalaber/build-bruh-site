---
title: Getting started
description: Sign in to Build Bruh, create a Team token and register your first build with bruh.
---

This guide takes you from nothing to a first build in Build Bruh. It needs a browser, a terminal and a few minutes.

## 1. Sign in

Open [app.build-bruh.org](https://app.build-bruh.org) and sign in with GitHub, GitLab or Bitbucket.

Build Bruh keeps the data of a **Team**. Every GitHub organisation, top-level GitLab group and Bitbucket workspace you belong to is a Team, and so is your own account. Pick the Team whose builds you want to record. Every member of a Team can see and change all of its data. See [Concepts](/concepts/#teams).

## 2. Create a Team token

Pipelines and `bruh` prove which Team they act for with a token.

1. Open the **Tokens** page.
2. Create a token and give it a name that says what it is for, for example `GitHub Actions`.
3. Copy the secret. **It is shown once**, when the token is created: Build Bruh keeps only a hash.

Keep the secret in your CI's secret variables, never in a file in your repository. See [Concepts](/concepts/#tokens).

## 3. Install bruh

`bruh` is the command-line client. [Install and configure it](/bruh/install/), then set the two variables it needs:

```sh
export BRUH_URL=https://api.build-bruh.org
export BRUH_TOKEN=<the secret you just copied>
```

## 4. Register a first build

Every project and branch has its own build number counter. Draw the next number, then register the build under it:

```sh
N=$(bruh build-number next --project my-app --branch main)
bruh build register --project my-app --branch main --build-number "$N" --data git.sha=0123456789abcdef
```

`bruh build register` prints the id of the new build. The project and the branch are created by their first build. Open the Builds page in the app: your build is there, with the commit as its data.

## Next steps

- [Use `bruh` in your pipeline](/ci/github-actions/): working examples for GitHub Actions, GitLab CI and Bitbucket Pipelines.
- [All commands](/bruh/commands/): build numbers, builds, build sets and deployments.
- [Connect an AI assistant](/ai-assistants/) to look things up in your Team's data.
