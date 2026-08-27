---
name: skilltoai-creator-douyin
description: "Use when a local Douyin Creator Center capture must be collected, normalized (including video, curves, trends, transcripts, and media metadata), and synchronized to SkillTo Creator Open API or its MCP bridge."
---

# SkillTo AI Creator Douyin

This is a client-side, local-first ingestion skill. It performs browser/capture
collection, deterministic preprocessing, media hashing/metadata extraction, and
incremental sync. The SkillTo server remains the system of record for reports;
this skill never implements server-side crawling.

## Environment and API base URL

Read the installed project root `.env` (or this Skill's `.env` when installed standalone). Use `SKILLTO_PRODUCTION_BASE_URL` for production and `SKILLTO_WSL2_TEST_BASE_URL` for WSL2 test/debug. If the test value is empty, actively ask the user for the WSL2 base URL and save it with the project `scripts/configure-wsl2-test.mjs` (or in the standalone Skill `.env`); do not use a localhost fallback. Set `SKILLTO_CREATOR_API_BASE_URL` to the selected value, and compose each API path as `${base_url}/api/skillto-v2/creator-agent/...` with one slash.

## Configuration

Set `SKILLTO_CREATOR_API_KEY` only in the process environment. Set
`SKILLTO_CREATOR_API_BASE_URL` to the selected base URL from the environment section above. Never put a key, Douyin cookie, Authorization header,
raw response, or local path into a mutation payload or log.

## Workflow

1. Use the capture tools from the source project while the user is logged in;
   keep cookies local and outside the repository.
2. Run `scripts/creator_client.py normalize` against the capture directory, or
   `import-source` against a source project containing `short_video_data.sqlite3`.
   The SQLite path imports the complete normalized store (videos, snapshots,
   curves, trends, transcripts) with stable UUIDs and converts percentages to
   `0..1`.
3. Run `scripts/creator_client.py media-manifest` for MP4/SRT/media files. It
   computes SHA-256 and probes dimensions/duration when `ffprobe` is available;
   it never uploads a Windows path.
4. Create or update the account through the Creator API, then submit the batch
   with `sync`. Repeating a batch is safe because batch and mutation UUIDs are
   stable.
5. Use `report` to read the account summary and videos. For automation, use
   `mcp` to expose the same operations as stdio JSON-RPC tools.

Read [references/source-mapping.md](references/source-mapping.md) when mapping a
new capture shape or adding an entity. Read [references/api-contract.md](references/api-contract.md)
before changing an endpoint or payload.

## Safety boundaries

- Ask for explicit authorization before crawling a logged-in account or sending
  data to production.
- Do not download media from the server, save Douyin credentials, or call
  undocumented provider endpoints.
- A failed upload/sync must remain retryable; do not mark local data synced until
  the server acknowledges the batch.
