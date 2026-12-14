---
title: Concepts
description: Builds, build sets, servers, deployments, Teams and tokens, the things Build Bruh keeps track of.
---

Build Bruh is a central record of what your CI has built and where it has been deployed. Pipelines draw build numbers from it, register builds, resolve build sets into the builds to ship and record deployments. It answers questions like "what is the latest build of `backend` on `main`?", "which builds make up staging?" and "what runs on server X now?".

## Builds

A **build** is one finished build of a project and branch, registered by a pipeline under a **build number**. Project, branch and build number are unique together, and Build Bruh gives each build an **id**, which deployments use to refer to it.

- **Project and branch:** a project is something that is built (for example `backend`), a branch is a branch of it (`main`, `feature/login`). The first build registered for them creates them.
- **Build number:** every project and branch has its own counter. A pipeline draws the next number (the first is `1`), reads the current one (`0` if none was handed out yet) or sets it to continue an existing numbering. Because the counter lives in Build Bruh, the numbering survives a re-created job or a change of CI system.
- **Data:** a free-form JSON object on a build, for example the git commit, the Docker image, test results or `qa: passed`. It holds at most 64 KiB. **Merging data** adds to it later, for example when the build has passed further tests: keys sent overwrite, nested objects merge and other keys stay.
- **Searching by data:** searches and build sets match a build whose data *contains* all of the filter, at any depth, with exact values (strings are case-sensitive).

## Build sets

A **build set** is a named list of rules that describes a set of builds, typically an environment: for example `staging` is "`backend` from `main` with `qa=passed`, `frontend` from `main`".

- **Rule:** each rule selects one build of one project: either a pinned build number, or the latest build of a branch whose data contains the rule's data. A build set has one rule per project.
- **Resolving** a build set turns the rules into the concrete builds that match them now, one per project: the exact set of artefacts to deploy. A rule that matches no build is left out of the result.
- **Previewing** resolves rules you have not saved, to check what they would select.

## Servers

A **server** is a deployment target, identified by its name (for example `staging-01`). The first deployment to a name creates the server. It can have a nickname and a description.

## Deployments

A **deployment** is a set of builds deployed to one server at one point in time. It has its own data, for example who triggered it. The latest deployment of a server is its **current deployment**: what runs on it now. The history of all deployments is searchable by server and by data.

## Teams

A **Team** is the group whose data it is. Every project, build, build set, server and deployment belongs to exactly one Team, and a request only sees the data of its own Team.

- A Team is a GitHub organisation, a top-level GitLab group or a Bitbucket workspace.
- Your own account is a Team of its own that only you can use.
- Every member can do everything: there are no roles.

## Tokens

A **token** is the credential of a Team. Pipelines, `bruh` and the MCP server send it as `Authorization: Bearer <token>`, and the data they read or write belongs to that Team.

- Any member of the Team creates, lists and revokes tokens on the Tokens page of the app.
- A token has a name (what it is for) and a prefix to tell tokens apart.
- The secret is shown **once**, when the token is created. Revoked tokens are refused.
- Keep it in your CI's secret variables and never print it.
