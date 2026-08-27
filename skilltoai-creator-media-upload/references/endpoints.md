# SkillTo media ingress endpoints

Read this reference when deciding how a local media file becomes a usable
SkillTo reference. These are documented routes in the SkillTo.ai repository;
they are not interchangeable.

## 1. Host/Adapter resolution for generation inputs

The Creator Agent generation contract accepts canonical media URL strings in
`connected_inputs.image_inputs`, `video_inputs`, and `audio_inputs`. The V2
Adapter Host exposes `ctx.media.resolve` for provider-side pre-upload/public
resolution. A deployed backend may use:

- `AIGC_STATIC_RESOURCE_BASE_URL` to turn public `/upload` or `/gen` paths into
  absolute URLs; or
- `ASSETS_UPLOAD_API` with `ASSETS_UPLOAD_BASE_URL` to upload a local/temporary
  file and obtain a public URL.

`ASSETS_UPLOAD_TOKEN` is an internal shared token. Never expose it or assume it
is the same as `SKILLTO_CREATOR_API_KEY`. If this Host/Adapter bridge is not
available to the caller, local paths cannot be submitted directly.

## 2. Creator Agent tutorial-product binary upload

```http
POST /api/skillto-v2/creator-agent/tutorial-products/{tutorial_product_key}/media/uploads
Authorization: Bearer skap_...
Content-Type: multipart/form-data

file=@reference.png
kind=article_image
alt=...
```

This route requires a Creator Agent `skap_` key with
`tutorial_product:media_write`. It is for tutorial-product media and returns a
persisted media/resource reference. Do not reuse a human web-session route such
as `/aigc-service/resource/upload` with a Creator Agent key.

## 3. Non-applicable upload routes

`POST /api/skillto-v2/creator-agent/skill-apps/packages` uploads a ZIP package
for a Skill app/plugin. It is not a reference-image/video/audio upload for a
generation task, so route such requests to `skilltoai-creator-image-node-plugin` instead.

## Sources in the repository

- `docs/技术规范v2/模型Schema与渠道上架规范v2.md` — `ctx.media.resolve`
- `docs/技术规范v2/部署与运行技术规范v2.md` — asset upload environment
  variables and public URL rules
- `docs/技术规范v2/图文教案CreatorAgentAPI规范v2.md` — tutorial-product
  binary upload contract
