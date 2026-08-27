---
name: skilltoai-creator-generation
description: "Use when a creator needs to list models, quote, submit, monitor, or cancel SkillTo.ai image, video, audio, or text generation through a skap_ creator key or the local MCP bridge."
---

# SkillTo Creator Generation

Use the creator generation API as a protected projection of `/drawing` V2 runtime. It is not a provider API and must not be reimplemented or bypassed.

## Environment and API base URL

Read the installed project root `.env` (or this Skill's `.env` when installed standalone). Use `SKILLTO_PRODUCTION_BASE_URL` for production and `SKILLTO_WSL2_TEST_BASE_URL` for test/debug. If the WSL2 value is empty, actively ask the user for the base URL and save it with the project `scripts/configure-wsl2-test.mjs` (or in the standalone Skill `.env`) before any test call. Set `SKILLTO_CREATOR_API_BASE_URL` in the process to the selected value and compose every endpoint as `${base_url}/api/skillto-v2/creator-agent/...` with one slash.

## Before a billable generation

1. Require a creator `skap_` key from `SKILLTO_CREATOR_API_KEY`; never place it in a source file, URL, log, or response.
2. If the request includes local/reference media, first read [skilltoai-creator-media-upload](../skilltoai-creator-media-upload/SKILL.md) and obtain valid canonical media URLs. This skill does not upload files; it consumes the hand-off from that skill.
3. Call `generation_list_models` or `GET /frontend-models` first and use only an FMS UUID returned for the enabled media module.
4. Quote is optional display information only. Do not query or decide on a client-visible balance: task submission performs the authoritative server-side atomic balance check and reservation.
5. Before submitting a task or text response that can reserve points, confirm that the caller has authorized that paid action. Pass an `Idempotency-Key` for every creation/retry.

## Routing and boundaries

- If the request is to create or edit the `/drawing` graph itself, first read [skilltoai-creator-drawing](../skilltoai-creator-drawing/SKILL.md). This Skill handles generation runtime operations and does not replace Drawing CRUD.

- Every V2 invocation is assigned a server-generated `task_id` (`bms_...`). Image, video, and audio clients poll/read or cancel it through `/tasks/:task_id`; text SSE events and synchronous text results also carry this same task ID, and `/tasks/:task_id` remains the canonical status/result lookup.
- Text uses `/responses` for SSE or `/responses/sync` for a completed response. Do not send text FMS to `/tasks`.
- A `generation:*` scope and the Key's FMS UUID allowlist both apply. Treat 401/403 or an omitted model as an authorization failure; do not substitute another model.
- Do not call a Channel, CMS, Adapter, Provider endpoint, point table, or billing endpoint directly. Actual reservation, settlement, and failure/cancel refund are owned by the existing V2 runtime.
- The local MCP bridge only forwards these APIs. It does not grant additional permissions, upload local files, or have a standalone charge tool. Use the media-ingress skill/Host resolver for local inputs.

## Local MCP

Run from this repository when a stdio MCP process is needed:

```bash
set -a; source .env; set +a
SKILLTO_CREATOR_API_KEY="skap_..." \
SKILLTO_CREATOR_API_BASE_URL="${SKILLTO_PRODUCTION_BASE_URL}" \
go run ./cmd/skillto_creator_mcp
```

For WSL2 test debugging, first obtain and save `SKILLTO_WSL2_TEST_BASE_URL`, then run with `SKILLTO_CREATOR_API_BASE_URL="$SKILLTO_WSL2_TEST_BASE_URL"` and `SKILLTO_ENV=test`. Do not fall back to `localhost`, a guessed IP, or the production base. The bridge exposes model listing, quote, image/video/audio task creation, synchronous text generation, task read, and cancellation.

Read [references/api-contract.md](references/api-contract.md) for endpoint mapping, request shape, and response lifecycle details.
