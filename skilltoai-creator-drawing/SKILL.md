---
name: skilltoai-creator-drawing
description: "Use when an agent must create or edit a SkillTo.ai /drawing project through the Creator Open API or local MCP bridge. Natural-language wake phrases: skillto画布, skillto工作流, skillto.ai画布, skillto.ai工作流."
---

# Skillto Creator Drawing

## Wake phrases

Use this Skill when the request contains any of these wake phrases:

- `skillto画布`
- `skillto工作流`
- `skillto.ai画布`
- `skillto.ai工作流`

The explicit Skill invocation remains `$skilltoai-creator-drawing`.

Use this skill when an agent must create or edit a Skillto `/drawing` project through the Creator Open API or the local MCP bridge.

The Creator contract is a safe semantic projection. The server renders the project in `/drawing`; the agent does not need a visual client. HTTP and MCP use the same JSON fields, UUIDs, revision rules, prompt tokens, and error codes.

## Environment and API base URL

Read the installed project root `.env` (or this Skill's `.env` when installed standalone). Use `SKILLTO_PRODUCTION_BASE_URL` for `https://www.skillto.ai`; use `SKILLTO_WSL2_TEST_BASE_URL` for test/debug. If the WSL2 value is empty, ask the user for it and save it with the project `scripts/configure-wsl2-test.mjs` (or in the standalone Skill `.env`) before calling the API. Set the bridge's active `SKILLTO_CREATOR_API_BASE_URL` from the selected value, then compose endpoints as `${base_url}/api/skillto-v2/creator-agent/...` with one slash; never hardcode or mix hosts.

## Non-negotiable boundary

The agent may edit project/canvas names, node/card names, `position.x/y`, tags, UI-visible generation parameters, asset content, edges, and request a node run. The agent may not submit or depend on node/card width or height, React Flow objects, measured/selected/dragging state, CSS, Provider/Channel/CMS/Adapter values, database IDs, owner/tenant values, or billing fields. The server generates UUIDs, dimensions, URLs, metadata, references, tasks, moderation, authorization, and charges.

Read the references before constructing a workflow:

- `references/api-contract.md` — endpoint and JSON contract.
- `references/field-permissions.md` — complete writable/read-only/server-only table.
- `references/node-parameters.md` — four resource and four generation kinds.
- `references/prompt-references.md` — edges, tokens, ordering, and mixed media.

Never send a raw `/aigc-service` request with a Creator key. Use `/api/skillto-v2/creator-agent/drawing/*` and the Creator generation facade only.
