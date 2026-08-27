[![SkillTo.ai](docs/assets/skillto-logo.jpg)](https://www.skillto.ai)

# SkillTo.ai Creator Skill

Public agent skill tooling for SkillTo.ai creator workflows.

Official website: [https://www.skillto.ai](https://www.skillto.ai)

中文文档: [README.zh-CN.md](README.zh-CN.md)

## Contents

- `SKILL.md` - the project-level `skilltoai-creator` router Skill.
- `skilltoai-creator-drawing/` - safe Creator `/drawing` project and graph operations.
- `skilltoai-creator-generation/` - Creator image, video, audio, and text generation runtime.
- `skilltoai-creator-media-upload/` - canonical media resolution and Creator Agent media upload.
- `skilltoai-creator-douyin/` - local Douyin capture normalization and analytics sync.
- `skilltoai-creator-cinematic-short/` - two-pass cinematic shot and identity-replacement workflow.
- `skilltoai-creator-image-node-plugin/` - an agent skill for creating, adapting, validating, previewing, packaging, and uploading SkillTo.ai image node plugins.
- `skilltoai-creator-tutorial-product-authoring/` - an agent skill for authoring SkillTo.ai tutorial products through the Creator Agent API.
- `skill-apps/skill-lighting-reasoning/` - a sample Skill app built with this tooling.

The project has 1 main router Skill and 7 child Skills. Install the repository root for the complete project workflow; install a child directory only for a standalone workflow. See [the project standard](docs/project-standard.md) and [the unified skill standard](docs/skill-standard.md).

Validate the project structure before committing:

```bash
node scripts/validate-project.mjs
```

## Requirements

- Node.js 18 or newer.
- A SkillTo.ai creator API key for production upload.

## Install For Agent Use

The project is a plain local Skill package with a root router and self-contained child Skills, references, scripts, and templates. It does not require access to the SkillTo.ai main source repository.

For the complete project, install the repository root as `skilltoai-creator`. The child `skilltoai-creator-image-node-plugin/` directory can also be installed independently when only plugin work is needed.

For the complete project, copy or symlink the repository root into the local skills directory used by your agent runtime:

```text
skilltoai-creator/
```

For a GitHub checkout, run the bundled installer so the target receives the production base URL in `.env`:

```bash
node scripts/install-skill.mjs
```

The installer writes `SKILLTO_PRODUCTION_BASE_URL=https://www.skillto.ai` and leaves `SKILLTO_WSL2_TEST_BASE_URL` empty. When test/debugging is requested, ask the user for the WSL2 base URL and run `node scripts/configure-wsl2-test.mjs` before calling any test API.

The project entry file is:

```text
skilltoai-creator/SKILL.md
```

For Codex, Claude Code, OpenClaw, or another agent runtime, use the equivalent local skill directory supported by that tool, or point the tool at this folder as a local skill capability.

The quickest install path is a single command that writes this project into all three user-level skill roots:

```powershell
node scripts/install-skill.mjs --runtime all
```

### Codex

Install into Codex with:

```powershell
node scripts/install-skill.mjs --runtime codex
```

Use the project router when working across creator workflows:

```text
Use skilltoai-creator to create a SkillTo.ai image node plugin that rewrites lighting and atmosphere while preserving the original prompt intent.
```

### Claude Code

Copy or link the repository root into the local skills or agents directory configured for Claude Code, or install it with:

```powershell
node scripts/install-skill.mjs --runtime claude
```

You can also keep this repository in the creator project and ask Claude Code to read the project entry file:

```text
Read SKILL.md, route to the relevant child Skill, then build a SkillTo.ai image node plugin in ./work/my-plugin.
```

After generation, run the validation and packaging scripts from this repository:

```bash
node skilltoai-creator-image-node-plugin/scripts/validate-plugin.mjs ./work/my-plugin
node skilltoai-creator-image-node-plugin/scripts/pack-plugin.mjs ./work/my-plugin
```

### OpenClaw

Copy or link the repository root into the local skills or agents directory configured for OpenClaw, or install it with:

```powershell
node scripts/install-skill.mjs --runtime openclaw
```

The instruction entry is:

```text
SKILL.md
```

Use it with a direct prompt such as:

```text
Use SKILL.md as the project contract, route to the image-node child Skill, and create a production-ready SkillTo.ai image node plugin. Validate it before packaging.
```

## Creator API Key

Production upload requires a SkillTo.ai creator API key.

1. Sign in at [https://www.skillto.ai](https://www.skillto.ai).
2. Open [Creator API Keys](https://www.skillto.ai/account/creator/api-keys).
3. Create a new API key.
4. Grant the key these scopes:
   - `skill_app:read`
   - `skill_app:write`
5. Copy the key once. It should start with `skap_`.
6. Store it in an environment variable before upload:

```bash
export SKILLTO_CREATOR_API_KEY="skap_xxx"
```

PowerShell:

```powershell
$env:SKILLTO_CREATOR_API_KEY = "skap_xxx"
```

Never commit creator API keys to git, plugin files, screenshots, logs, or issue comments.

## What Creators Can Do

With only this repository and Node.js, a creator can:

- generate a new image node plugin from a static template
- implement `panel/index.html` and `reasoning/index.html`
- use the mock host to preview plugin UI and reasoning behavior
- validate sandbox, CSP, manifest, output schema, and secret rules
- package a plugin zip
- upload the zip to SkillTo.ai production with a creator `skap_` API key
- optionally create or update a Skill product record and submit it for review

## Stable Skill Product Key

Every generated plugin gets a stable `skill_product_key` stored locally in:

```text
<plugin-root>/.skillto/skill-app.json
```

Keep this key for every modification and production release of the same Skill product. Generate a new key only for a brand-new Skill product.

`.skillto/` is local state and is excluded from plugin zip packages.

## Quick Start

```bash
cd skilltoai-creator-image-node-plugin
node scripts/create-plugin.mjs role-face-generator --output ./work
node scripts/validate-plugin.mjs ./work/role-face-generator
node scripts/pack-plugin.mjs ./work/role-face-generator
node scripts/preview-plugin.mjs ./work/role-face-generator --smoke
```

Check the production endpoint before uploading:

```bash
node scripts/skillto-plugin.mjs preflight --env prod
```

Upload to production:

```bash
SKILLTO_CREATOR_API_KEY=skap_xxx \
node scripts/skillto-plugin.mjs upload ./work/role-face-generator/dist/role-face-generator.zip \
  --env prod \
  --release-note "production release"
```

Create or update the optional product record:

```bash
SKILLTO_CREATOR_API_KEY=skap_xxx \
node scripts/skillto-plugin.mjs upload ./work/role-face-generator/dist/role-face-generator.zip \
  --env prod \
  --create-product \
  --product-title "Role Face Generator" \
  --product-subtitle "Generate character turnarounds and expression sheets from story, persona, and reference images"
```

Submit for review only when explicitly confirmed:

```bash
SKILLTO_CREATOR_API_KEY=skap_xxx \
node scripts/skillto-plugin.mjs upload ./work/role-face-generator/dist/role-face-generator.zip \
  --env prod \
  --create-product \
  --submit-review \
  --confirm-review-fee \
  --procurement-agreement-accepted \
  --procurement-contract-accepted
```

## Security Notes

- Keep creator API keys in environment variables only.
- Do not place secrets in plugin source files, manifests, templates, or packaged zip files.
- `work/`, `dist/`, `.skillto/`, and `.skillto-preview/` are local/generated paths and are excluded from git.
