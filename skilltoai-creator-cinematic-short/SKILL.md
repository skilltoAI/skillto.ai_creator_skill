---
name: skilltoai-creator-cinematic-short
description: "Design cinematic short-film shots with an MJ8.2 composition pass followed by an approved ImageGen identity-replacement pass. Use for live-action storyboards, scene anchors, and image-to-video keyframes where shot design must be separated from character consistency."
---

# SkillTo AI Cinematic Short

Create film-ready still anchors for narrative short videos. This skill deliberately separates composition creation from final character identity.

## Environment and API base URL

This Skill normally orchestrates prompts and ImageGen without calling Creator APIs. If a hand-off or API call is needed, read the installed project root `.env` (or this Skill's `.env` when installed standalone): use `SKILLTO_PRODUCTION_BASE_URL` for production or `SKILLTO_WSL2_TEST_BASE_URL` for WSL2 test/debug. If the test value is empty, ask the user for it and save it with the project `scripts/configure-wsl2-test.mjs` (or in the standalone Skill `.env`) first. Compose API endpoints as `${base_url}/api/...` with one slash and never mix environment hosts.

## Required two-pass workflow

1. Establish the shot brief: story beat, subject action, setting, shot size, lens/camera height, screen position, duration intent, emotion, and practical/motivated lighting.
2. Write the **MJ8.2 scene-anchor prompt in English**. Include a concise, written character-feature block and then the full shot prompt. Do not promise identity consistency from MJ8.2; it is only for composition, lighting, environment, costume silhouette, and cinematic mood.
3. Generate the MJ8.2 anchor and show it to the human for review. Do not start identity replacement or video generation until the human explicitly approves the anchor or asks for an iteration.
4. After approval, use the built-in `$imagegen` skill to edit the approved anchor. Supply the approved MJ anchor as the edit target and any approved character reference as an identity reference. Replace the pictured person only.
5. Preserve the anchor's composition, camera position, crop, body pose, environment, props, lens behavior, depth of field, lighting direction, lighting ratios, coloured spill, highlight placement, face-light/shadow pattern, skin texture, and atmosphere. Do not relight or re-stage the image while replacing identity.
6. Inspect the replacement result before it becomes a video pad. If it has drifted in framing, light, or pose, make one targeted edit iteration rather than changing several controls at once.

## Prompt and reference discipline

- Label every supplied image by role: `composition and light target` or `identity reference`. Never let the identity reference dictate the MJ8.2 camera, action, or lighting.
- The MJ8.2 prompt must contain the character feature block, but it should not be described as a reliable identity lock.
- The ImageGen edit prompt must begin with the invariants: **replace only the person; preserve everything else**. State the exact facial-lighting and skin-texture invariants again in the constraints.
- If a user says not to use a character card in the MJ pass, use the written feature block only. A character card may still be supplied in the ImageGen replacement pass if the user wants identity fidelity.
- Ask for human approval after every MJ8.2 anchor. A polished but unapproved composition is not a final video pad.

## Deliverables

For each shot, provide:

- the English MJ8.2 prompt, with a distinct `Character features` block and `Full shot prompt` block;
- the approved MJ8.2 anchor image;
- the ImageGen edit prompt and its explicit invariants;
- the final identity-corrected video pad; and
- a concise note describing the retained lighting logic and any remaining risks.

Read [references/prompt-templates.md](references/prompt-templates.md) when writing or reviewing an MJ8.2 or ImageGen prompt.
