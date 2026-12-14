---
title: Commands
description: The bruh commands for build numbers, builds, build sets and deployments, with examples.
---

The examples assume `BRUH_URL` and `BRUH_TOKEN` are set, see [Install and configure](/bruh/install/). `bruh --help` and `bruh <command> --help` are the full reference.

## Build numbers

Every project and branch has its own counter. `--project` and `--branch` are required.

```sh
# Draw the next number (the first call for a project and branch prints 1)
N=$(bruh build-number next --project backend --branch "$BRANCH")

# Read the current number without changing it (0 if none has been handed out)
bruh build-number current --project backend --branch main

# Continue an existing numbering: the next call prints 42
bruh build-number set --project backend --branch main --number 41

# The API's full answer
bruh build-number next -o json --project backend --branch main
```

:::caution
`bruh build-number current` does not work yet for a branch whose name contains a `/` (for example `feature/login`): the API rejects the encoded slash in the path. `next` and `set` are not affected.
:::

## Builds

A pipeline registers a build under a number it has drawn, merges data into it as it passes checks and looks builds up. A build's data is a free JSON object (the git commit, the Docker image, test results). It is given one way per call:

- `--data key=value`, repeatable: string values. It splits at the first `=` (a value may contain `=`), and a dot in the key is a path: `--data git.sha=x --data git.committer=y` sends `{"git":{"sha":"x","committer":"y"}}`. A key given twice, a key that is both a value and an object (`a=x` with `a.b=y`) and an empty segment (`.a`, `a.`, `a..b`) exit `2`.
- `--data-json '{"tests":{"passed":120},"ok":true}'`: one JSON object, with its types and nesting. Typed values and keys with a literal dot go this way (or through `--data-file`).
- `--data-file <path>`, or `--data-file -` for standard input: a JSON object from a file.

More than one of the three, a JSON value that is not an object, invalid JSON, a pair without `=` or with an empty key exits `2`. The API refuses more than 64 KiB of data (exit code `1`).

```sh
# Register a build; it prints the new build's id (-o json: the whole build)
N=$(bruh build-number next --project backend --branch "$BRANCH")
ID=$(bruh build register --project backend --branch "$BRANCH" \
  --build-number "$N" --data git.sha="$COMMIT" --data docker-image=backend:"$N")

# Merge data into it, by id or by project, branch and build number (it prints the id)
bruh build merge-data --id "$ID" --data qa=passed
bruh build merge-data --project backend --branch main --build-number 17 \
  --data-json '{"tests":{"passed":120}}'

# The latest build of a branch whose data contains qa=passed: one line "project branch number id", tab-separated
bruh build search --project backend --branch main --data qa=passed --limit 1

# Builds 40 to 50, oldest first, every page; -o json prints one JSON array
bruh build search --project backend --from 40 --to 50 --order asc --all
```

- **`build register`** needs `--project`, `--branch` and `--build-number`. A build with the same project, branch and number is refused (exit code `1`).
- **`build merge-data`** needs exactly one way to choose the build: `--id`, or all of `--project`, `--branch` and `--build-number` (exit code `1` if there is no such build), and some data to merge. Keys sent overwrite, nested objects merge, other keys stay.
- **`build search`** has the filters `--project`, `--branch` and the data flags, which match builds whose data contains **all** of the filter, at any depth, with exact values (case-sensitive strings, types count). `--from` and `--to` are inclusive build numbers. Results are sorted by `--sort` (default `buildNumber`) and `--order asc|desc` (default `desc`). `--limit N` (default `10`) caps the number of builds and `--all` prints every match. No match prints nothing (`[]` with `-o json`) and exits `0`.
- **`--file <path>`**, or `--file -` for standard input, takes the JSON the API takes instead of the field flags, for `register` and `search`. A file together with field flags (data flags included) is a usage error (exit code `2`). `merge-data` has no `--file`: `--data-file` is its file.

## Build sets

`bruh build-set resolve` prints the builds a build set resolves to, `bruh build-set verify` the builds ad-hoc templates would select, without saving them. Both print one line per build, sorted by project, with tab-separated fields: project, branch, build number, build id. So a script reads them line by line. `-o json` prints a JSON array of builds (the same shape as `bruh build search`) instead.

```sh
# The builds of a build set; an unknown name exits 1 with the API's message
bruh build-set resolve --name staging

# Read it line by line
bruh build-set resolve --name staging | while IFS=$'\t' read -r project branch number id; do
  echo "deploy $project $branch #$number (build id $id)"
done

# What would these templates select? One --template per project
bruh build-set verify \
  --template project=backend,branch=main,data.qa=passed \
  --template project=ui,branch=main,build-number=3
```

- **Templates:** a `--template` is `project=<p>,branch=<b>[,build-number=<n>][,data.<key>=<value>...]`, split at the commas, then each field at its first `=`, so a data value may contain `=`. `project` and `branch` are required; `build-number` pins a build, otherwise the latest build of the branch whose data contains all the `data.` fields is selected. An unknown key, a missing field, a repeated data key, a data key that is both a value and an object or one with an empty segment exits `2`. The data values are strings, and a dot in a data key nests (`data.git.sha=x` selects `{"git":{"sha":"x"}}`).
- **No commas in values:** `--template` cannot carry a comma in a value. For that, `--file <path>` (`--file -` reads stdin) takes a JSON list of templates instead; giving both exits `2`. The file is `[{"project": "backend", "branch": "main", "data": {"note": "a,b", "tests": {"passed": 120}}}]`.
- **Missing projects:** a template that matches no build is left out of the result, so a pipeline could deploy an incomplete set. `bruh` names each such project on stderr, `bruh: warning: no build matches the template for project <project>`, and still exits `0`. With `--require-all` each one is an error line instead: the exit code is `1` and nothing is printed on stdout.
- **One template per project:** two templates for the same project exit `2`, because the result has one build per project.

## Deployments

After deploying, a pipeline records which builds went to which server; after its tests it merges data into the deployed builds. The builds are given by their ids (`bruh build search` and `bruh build-set resolve` print them).

```sh
# Record a deployment and keep its id. The builds come from --build-id (repeatable), --builds-from (a JSON array of
# builds, or an object with "builds"; - reads stdin) or both, without duplicates. --data (or --data-json, --data-file)
# is the data of the deployment itself.
D=$(bruh deployment record --server prod-01 --build-id 12 --build-id 13 --data triggered-by=release)

# Deploy a build set: resolve it, record what it resolved to
bruh build-set resolve --name staging -o json \
  | bruh deployment record --server staging-01 --builds-from -

# Redeploy what runs on staging to prod
bruh deployment current --server staging-01 -o json \
  | bruh deployment record --server prod-01 --builds-from -

# What a server runs now: one line per build, sorted by project: project, branch, build number, build id (tab-separated).
# A server without a deployment makes it exit 1.
bruh deployment current --server staging-01

# After the tests: merge data into every build of the deployment, chosen by --id or by --server (its current deployment)
bruh deployment merge-data --server staging-01 --data qa=passed
bruh deployment merge-data --id "$D" --data qa=passed --data suite=smoke
```

- `record` and `merge-data` print the deployment's id; with `-o json` the deployment. `current -o json` prints the whole deployment (`id`, `deployedAt`, `builds`, `data`).
- **An unknown build id is skipped:** the API still records the deployment. `record` names each skipped id on stderr (`bruh: warning: build 13 not found, not recorded`) and exits `0`; with `--require-all` it prints `bruh: build 13 not found, not recorded` for each and exits `1`, with nothing on stdout. Either way the deployment is recorded.
- The data flags work as for builds: `--data` (repeatable, a key once, dots nest), `--data-json`, `--data-file`, one way per call. `merge-data` merges into the data of every build of the deployment.
- `record --file` takes the whole deployment as JSON (`serverName`, `builds`, `data`) instead of the flags; it cannot be combined with them. `--file -` reads stdin. `merge-data` has no `--file`.

See [Exit codes](/bruh/exit-codes/) for what a failed command returns.
