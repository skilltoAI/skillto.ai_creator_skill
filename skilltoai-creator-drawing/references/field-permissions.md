# Creator Drawing field permissions

| Field | Write | Read | Server behavior |
|---|---:|---:|---|
| `project_uuid`, `canvas_uuid`, `node_uuid`, `edge_uuid` | no (node UUID may be omitted on create) | yes | Generate and scope by Creator owner |
| resource-card `asset_uuid` | reference-only on card create; cannot mint or replace an asset | yes | Must resolve to an already uploaded, caller-owned asset |
| project/canvas/node/card `name` | yes | yes | Length and content validation |
| `description` (project) | yes | yes | Length validation |
| `position.x`, `position.y` | yes | yes | Finite/range/revision validation |
| node/card width/height | no | no | Select by node kind; never trust client dimensions |
| `tags[]` | yes | yes | Deduplicate, normalize, enforce count/length |
| `params.prompt` | yes | yes | Moderation and reference parsing |
| `params.frontend_model_id` | yes | yes | FMS UUID and Creator-key scope check |
| UI-visible FMS settings | yes | yes | Validate against server FMS schema |
| Provider/Channel/CMS/Adapter/API keys | no | no | Internal only |
| asset file/text content | yes | yes (safe metadata/URL) | MIME, size, virus/content checks; URL generated |
| asset URL, hash, dimensions, duration | no | yes | Probe and generate on server |
| edge source/target UUID and handles | yes | yes | Same-canvas ownership/type/cycle checks |
| edge style/path/CSS | no | no | Render implementation only |
| task status and safe output | no | yes | Runtime-generated; billing fields hidden |

Forbidden examples:

```json
{"layout":{"width":420,"height":360},"contentWidth":420,"selected":true,
 "node_type":"custom","provider":"internal","owner_id":1}
```

These must return `field_not_writable` or `unknown_or_forbidden_field`; they must never be silently persisted.
