---
title: Exit codes
description: What the exit codes of bruh mean and which ones are worth a retry.
---

A pipeline decides what to do with a failed step from the exit code of `bruh`.

| Code | Meaning | Retry helps |
|---|---|---|
| `0` | success | |
| `1` | refused: the API answered 4xx, for example 401 for an unknown or revoked token (its message and description go to stderr), or sent an answer `bruh` can't parse | no |
| `2` | usage or configuration: bad flags, no or a bad instance URL, no token or an unreadable or empty `--token-file`, an unreadable `--ca-cert`, a TLS certificate that is rejected | no |
| `3` | unavailable: the connection failed, a timeout, a 5xx (for example a 502 while the API starts), or a conflict that persists (see below) | yes |

## The one retry `bruh` makes

When two writes change the same data at once (two pipelines merging data into one build, say), the API refuses the one that lost with a *conflict* and stores nothing. `bruh` sends that request once more after a short pause (100 to 300 ms), silently. If that succeeds, the command succeeds as usual. If the API answers a conflict again, the command exits `3` with the API's message.

Nothing else is retried: every other 4xx, every 5xx and every connection error comes back at once. A pipeline that wants to retry does so on exit code `3`. The retry of a conflict cannot be switched off or configured.

## In a pipeline

- Fail the job on `1` and `2`: the request or the configuration is wrong, and trying again changes nothing.
- Retry the step on `3`: the API was not reachable or was busy.
- Errors are one line on stderr; stdout carries only the result, so `N=$(bruh build-number next ...)` stays clean.
