# Creator Drawing API contract

Base URL: `/api/skillto-v2/creator-agent/drawing`.

Every write uses `Authorization: Bearer skap_...`, an `Idempotency-Key`, and `If-Match` or the current `revision` where supplied. UUIDs are server-generated stable strings.

## Endpoints

```text
GET/POST/PATCH/DELETE /projects[/{project_uuid}]
GET/POST              /projects/{project_uuid}/canvases
PATCH/DELETE          /projects/{project_uuid}/canvases/{canvas_uuid}
GET                   /projects/{project_uuid}/canvases/{canvas_uuid}/snapshot
PUT                   /projects/{project_uuid}/canvases/{canvas_uuid}/snapshot
POST/PATCH/DELETE     /projects/{project_uuid}/canvases/{canvas_uuid}/nodes[/{node_uuid}]
PATCH                 /projects/{project_uuid}/canvases/{canvas_uuid}/nodes/{node_uuid}/tags
POST                  /projects/{project_uuid}/canvases/{canvas_uuid}/assets
PATCH/DELETE          /projects/{project_uuid}/canvases/{canvas_uuid}/assets/{asset_uuid}/tags
DELETE                /projects/{project_uuid}/canvases/{canvas_uuid}/assets/{asset_uuid}
POST                  /projects/{project_uuid}/canvases/{canvas_uuid}/edges
DELETE                /edges/{edge_uuid}
POST                  /projects/{project_uuid}/canvases/{canvas_uuid}/nodes/{node_uuid}/run
```

## Safe node request

```json
{
  "kind": "image_generate",
  "name": "人物飞猪生成",
  "position": {"x": 620, "y": 180},
  "tags": ["generation", "main"],
  "params": {
    "frontend_model_id": "nano-banana-2-image-v1",
    "prompt": "让人物骑在会飞的可爱小猪上，使用 {{image_1}} 作为参考。",
    "count": 1,
    "settings": {"ratio": "1:1", "quality": "standard", "resolution": "1k"}
  }
}
```

`node_uuid` may be omitted on create. `kind` is immutable. `position` has only `x` and `y`; do not send `layout`, `width`, `height`, `z_index`, `positionX`, or `contentWidth`.

## Safe snapshot

```json
{
  "canvas": {
    "nodes": ["node_source", "node_generate"],
    "edges": [{
      "edge_uuid": "edge_01J...",
      "source_node_uuid": "node_source",
      "source_handle": "source",
      "target_node_uuid": "node_generate",
      "target_handle": "target"
    }]
  }
}
```

The server converts this to the internal canvas index. Raw React Flow `source`, `target`, `data`, runtime state, styles, and node objects are rejected.

Media card upload is multipart (`file`, optional `media_type`, `tags`, `position_x`, `position_y`). The response contains `asset_uuid`, `node_uuid`, `media_type`, safe metadata, tags, and the accepted position. Inline text uses `POST .../text-cards` with `name`, `position`, `tags`, and `content.format/text`.

## Errors

Use stable codes including `field_not_writable`, `unknown_or_forbidden_field`, `layout_out_of_range`, `creator_scope_denied`, `revision_conflict`, `invalid_prompt_reference`, `reference_node_not_connected`, `reference_type_not_allowed`, `reference_limit_exceeded`, and `insufficient_points`.
