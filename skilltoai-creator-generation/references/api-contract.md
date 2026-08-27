# Creator generation API contract

Base path: `/api/skillto-v2/creator-agent/generation`.

Every request uses `Authorization: Bearer skap_...`. Creation requests should also send a unique `Idempotency-Key`. The API validates the current Key, creator ownership, media module scope, and FMS UUID policy before calling the existing V2 runtime.

| Intent | HTTP API | MCP tool | Charges points? |
|---|---|---|---|
| List authorized models | `GET /frontend-models?type=image|video|audio|text` | `generation_list_models` | No |
| Calculate estimate | `POST /quotes` | `generation_quote` | No |
| Create image/video/audio task | `POST /tasks` | `image_generate`, `video_generate`, `audio_generate` | Existing BMS reservation |
| Read/cancel task | `GET /tasks/:task_id`, `POST /tasks/:task_id/cancel` | `generation_get_task`, `generation_cancel_task` | Cancellation follows existing refund rules |
| Text SSE/synchronous response | `POST /responses`, `POST /responses/sync` | `text_generate` uses sync | Existing BMS reservation; events/results include the same `task_id` |
| Read text response/events | `GET /responses/:response_id` | Use HTTP API | Compatibility event replay; use `GET /tasks/:task_id` as the canonical status/result lookup |

## Canonical request

Use the FMS UUID from model listing in `frontend_model_id`. Exact required `capability`, input media limits, generation options, and delivery protocol come from that FMS; do not invent fields or copy provider parameters.

```json
{
  "request_id": "caller-generated-request-id",
  "frontend_model_id": "frontend-model-schema-uuid",
  "capability": "fms-declared-capability",
  "prompt_text": "requested result",
  "connected_inputs": {
    "text_inputs": [],
    "image_inputs": [],
    "video_inputs": [],
    "audio_inputs": []
  },
  "generation_options": {}
}
```

For media inputs, use the canonical media objects accepted by the selected FMS. URLs must be valid resources that the normal `/drawing` runtime accepts. Do not attach provider credentials, channel details, raw CMS fields, or billing values.

The creator API and MCP intentionally expose no balance or preflight endpoint. `POST /tasks` and text response submission perform the authoritative server-side atomic balance check and reservation. Handle `insufficient_points` from that submission; successful completion settles the actual cost, while failed or cancelled work follows the existing refund path.

## Prompt references from `/drawing`

When a generation request originates from a drawing graph, preserve the same reference contract as the UI. An edge is directed `source_node_uuid -> target_node_uuid`; only connected, same-owner source nodes can become references of the target generator. Use `{{image_1}}`/`{{image_2}}` for `imageListOrder`, and persist mixed references as `{{mixed_1}}`/`{{mixed_2}}` in `mixedListOrder`. The server converts mixed tokens to typed `{{image_n}}`, `{{video_n}}`, `{{text_n}}`, or `{{audio_n}}` tokens before calling the FMS. Connected inputs are always submitted in `connected_inputs`, even when the prompt has no token. Deleting or reordering an edge/material rewrites duplicate and subsequent indices server-side; clients and MCP must not use database IDs or invent `{{node_uuid}}` tokens.

Example mixed prompt:

```json
{
  "prompt_text": "Reveal {{image_1}} with motion from {{video_1}}; use {{text_1}} and {{audio_1}}.",
  "connected_inputs": {
    "text_inputs": [{"asset_uuid":"asset_text_01J","text":"产品旁白"}],
    "image_inputs": [{"asset_uuid":"asset_image_01J","url":"https://assets.skillto.ai/u/.../image.png"}],
    "video_inputs": [{"asset_uuid":"asset_video_01J","url":"https://assets.skillto.ai/u/.../video.mp4"}],
    "audio_inputs": [{"asset_uuid":"asset_audio_01J","url":"https://assets.skillto.ai/u/.../music.mp3"}]
  }
}
```

The complete drawing CRUD, safe field whitelist, position-only layout contract, card/edge routes, and `drawing_*` MCP tools are specified in [Creator Drawing API 与 MCP 规范 v2](../../docs/技术规范v2/CreatorDrawingAPI与MCP规范v2.md). Creator Drawing requests must not contain width/height, raw React Flow/runtime fields, CSS, Provider/Channel/CMS/Adapter fields, or billing fields; node dimensions are server-selected by kind. The local bridge forwards the same safe JSON contract and must not implement a database or billing bypass.

Every V2 invocation creates one server-generated `task_id` (`bms_...`) in `model_runtime_tasks`. Media task creation returns it immediately; text SSE events and synchronous responses include it. Clients should use `GET /tasks/:task_id` for the uniform polling/status contract. `response_id` only remains for text event replay compatibility.
