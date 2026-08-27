---
name: skilltoai-creator
description: Route requests for building, validating, packaging, publishing, or documenting SkillTo.ai creator Skills. Use the child Skill that matches the requested deliverable.
---

# SkillTo.ai Creator Skills

This repository is the project-level entrypoint for SkillTo.ai creator Skills. Classify the request first, then read exactly the child Skill contract that owns the work:

- Drawing project, canvas, node, card, edge, snapshot, or layout work: read [`skilltoai-creator-drawing/SKILL.md`](skilltoai-creator-drawing/SKILL.md).
- Image, video, audio, or text model listing, quoting, submitting, monitoring, or cancelling: read [`skilltoai-creator-generation/SKILL.md`](skilltoai-creator-generation/SKILL.md).
- Local/reference image, video, audio, or tutorial-product media ingress: read [`skilltoai-creator-media-upload/SKILL.md`](skilltoai-creator-media-upload/SKILL.md).
- Local Douyin Creator Center capture normalization, media manifests, analytics sync, or reports: read [`skilltoai-creator-douyin/SKILL.md`](skilltoai-creator-douyin/SKILL.md).
- Cinematic short-film shot anchors, MJ8.2 composition, ImageGen identity replacement, or video pads: read [`skilltoai-creator-cinematic-short/SKILL.md`](skilltoai-creator-cinematic-short/SKILL.md).
- Image/video generation node plugin work: read [`skilltoai-creator-image-node-plugin/SKILL.md`](skilltoai-creator-image-node-plugin/SKILL.md).
- Tutorial product authoring through the Creator Agent API: read [`skilltoai-creator-tutorial-product-authoring/SKILL.md`](skilltoai-creator-tutorial-product-authoring/SKILL.md).

The child Skill is authoritative for its workflow, references, scripts, security rules, and completion criteria. Do not duplicate child instructions in this router or load unrelated child references.

Generation and media ingress are separate responsibilities: generation consumes canonical media references, while media upload/resolve obtains them. Drawing is the graph/source workflow and must not be replaced by raw provider or `/aigc-service` calls.

## Environment setup and routing

- On installation, run `node scripts/install-skill.mjs --runtime all` to publish the project into the Codex, Claude Code, and OpenClaw user-level skill roots. It creates each installed project's root `.env` and writes the official `SKILLTO_PRODUCTION_BASE_URL=https://www.skillto.ai`; it never writes an API key.
- The same `.env` reserves `SKILLTO_WSL2_TEST_BASE_URL` for the WSL2 test backend. If a test/debug request finds it empty, stop and ask the user for the base URL, then save it with `node scripts/configure-wsl2-test.mjs` (full install) or in the standalone Skill `.env` before making any test API call.
- Each child Skill must read the installed project root `.env` (or its own `.env` when installed standalone), select the production or WSL2 test base URL, and compose API URLs as `${base_url}/api/...` with exactly one slash. Never hardcode a host or mix production and test bases.

## Project Boundaries

- `skill-apps/` contains publishable example Skill apps, not child Agent Skills.
- `work/`, `.regen-work/`, `.skillto/`, `.skillto-preview/`, and `dist/` are generated or local state and are never project source.
- Do not expose creator API keys or put test/production environment files into a Skill package or GitHub.
- Keep `SKILLTO_CREATOR_API_KEY` in the process or operating-system environment; never put keys in Skill source, config templates, logs, payload examples, or generated media.
- Follow [`docs/project-standard.md`](docs/project-standard.md) for the repository layout, installation, environment, validation, and release rules.

## Routing Completion

A request is complete only when the selected child Skill's validation and done criteria pass. If a request spans both domains, handle each child workflow separately and keep their artifacts and environment configurations isolated.
