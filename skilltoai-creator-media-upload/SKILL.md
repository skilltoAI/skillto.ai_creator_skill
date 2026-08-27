---
name: skilltoai-creator-media-upload
description: "Use when local images, videos, or audio must be converted into valid SkillTo media references before a Creator Agent generation request, or when a Creator Agent tutorial product needs binary media uploaded with SKILLTO_CREATOR_API_KEY."
---

# Skillto Creator Media Upload

This is the media-ingress skill. It is intentionally separate from
[`skilltoai-creator-generation`](../skilltoai-creator-generation/SKILL.md): generation consumes canonical media references;
this skill obtains or resolves those references.

## Environment and API base URL

Read the installed project root `.env` (or this Skill's `.env` when installed standalone). Use `SKILLTO_PRODUCTION_BASE_URL` for production and `SKILLTO_WSL2_TEST_BASE_URL` for test/debug. If the WSL2 value is empty, ask the user for it and save it with the project `scripts/configure-wsl2-test.mjs` (or in the standalone Skill `.env`) before an upload. Compose Creator endpoints as `${base_url}/api/skillto-v2/creator-agent/...` with one slash; never use a local path, guessed host, or mixed environment.

## Required routing

1. Never put a Windows path (`C:\\...`), `file:///`, `blob:`, `data:`, localhost URL,
   or a secret in `connected_inputs.*`. The generation runtime needs a URL it can
   read from its server-side adapter.
2. For generation inputs, prefer the platform Host/Adapter media resolver
   (`ctx.media.resolve`) or the configured `ASSETS_UPLOAD_API`. Keep the returned
   public HTTPS URL and media metadata, then pass only that URL to the generation
   skill. If neither bridge is available, stop and report that media ingress is
   unavailable; do not guess an upload endpoint.
3. Use `SKILLTO_CREATOR_API_KEY` only for Creator Agent endpoints documented to
   accept a `skap_` key. Read [references/endpoints.md](references/endpoints.md)
   before choosing an endpoint.
4. Ask for/confirm the target product key and upload scope before a billable or
   externally mutating upload. Do not print the key, upload token, or raw headers.
5. Preserve the original file unless the user explicitly requests conversion.
   Validate existence, MIME type, size, and that the returned URL is non-empty
   before handing it to generation.

## Creator Agent tutorial-product media

When the caller has a `tp_...` tutorial product key and the key has
`tutorial_product:media_write`, upload multipart media through the formal
Creator Agent endpoint described in the reference. The response's media URL or
resource identifier is the hand-off to article/content generation. This route is
not a generic image/video-generation upload API.

## Boundary with generation

After upload/resolve, return a small hand-off object containing `kind`, `url`,
`mime_type`, dimensions or duration when available, and the source path for
review only. The generation skill remains responsible for model listing,
canonical request construction, task creation, polling, cancellation, billing,
and output history. Do not duplicate those operations here.
