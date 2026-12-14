---
title: AI assistants
description: Connect an MCP client such as Claude Code to Build Bruh with a Team token, and use the setup_pipeline prompt.
---

The Build Bruh MCP server lets an AI assistant look things up in your Team's data: projects, builds, build sets, servers and deployments. It speaks [MCP](https://modelcontextprotocol.io) over Streamable HTTP at `https://mcp.build-bruh.org/mcp` and sees the data of the Team whose token the client sends.

## Connect a client

1. Create a Team token on the Tokens page of [the app](https://app.build-bruh.org). The secret is shown once, see [Getting started](/getting-started/).
2. Point your MCP client at the URL and send the token as `Authorization: Bearer <token>`.

In Claude Code:

```sh
claude mcp add --transport http build-bruh https://mcp.build-bruh.org/mcp --header "Authorization: Bearer $BRUH_TOKEN"
```

For another client, the settings are the same three things: the transport (Streamable HTTP), the URL `https://mcp.build-bruh.org/mcp` and the header `Authorization: Bearer <token>`.

- **No token, or one in the wrong format:** the server answers `401`. There is no OAuth sign-in, so a client has nothing to discover: give it the header.
- **A token Build Bruh does not know or has revoked:** the tool returns an error with the message of the API.
- **Other errors:** a refused request becomes a tool error with the API's message; when Build Bruh cannot be reached the tool says `Build Bruh API unavailable`.
- The token is forwarded as it came and is never logged.

## Tools

Every tool is read-only and returns the data as JSON text.

| Tool | What it returns |
|---|---|
| `list_projects` | All projects of the Team with their branches, inactive ones included |
| `list_project_branches` | The active projects and their branch names |
| `search_builds` | The Team's builds, newest first, one page at a time; filter by project, branch, build number range (exclusive bounds) and data |
| `get_build` | One build by its id, with its full data |
| `current_build_number` | The latest build number handed out for a project and branch (0 if none yet); changes nothing |
| `list_build_sets` | All build sets of the Team with their templates (the rules, not the builds they select) |
| `list_build_set_names` | Just the names of the Team's build sets |
| `get_build_set` | One build set's templates by name |
| `resolve_build_set` | The builds a named build set selects right now, one per project |
| `preview_build_templates` | The builds ad-hoc templates would select now, for a set that does not exist; saves nothing |
| `list_servers` | The Team's servers: name, nickname, description |
| `current_deployment` | What is deployed on a server now: its latest deployment, with the deployed builds and its data |
| `search_deployments` | The Team's deployments, newest first, one page at a time; filter by server and by the deployment's data |
| `get_stats` | Counts of the Team's projects, branches and builds |

## The `setup_pipeline` prompt

The server also offers a prompt, `setup_pipeline`, that guides the assistant through setting up a CI pipeline with [`bruh`](/bruh/install/): installing it, `BRUH_URL` and `BRUH_TOKEN` (as a CI secret), registering builds, merging data, recording deployments and exit codes. The assistant looks up your Team's real project, server and build set names with the tools above and asks which CI system you use. Its arguments, `project` and `ci`, are optional.

In Claude Code, pick it as `/mcp__build-bruh__setup_pipeline` (the server name comes from `claude mcp add`).
