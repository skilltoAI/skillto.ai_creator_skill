# Creator API contract

The client uses `Authorization: Bearer ${SKILLTO_CREATOR_API_KEY}` and never
accepts a Session cookie for Open API calls.

| Operation | Method | Path | Scope |
|---|---|---|---|
| Create account | POST | `/api/skillto-v2/creator-agent/douyin/accounts` | `douyin.account:write` |
| List accounts | GET | `/api/skillto-v2/creator-agent/douyin/accounts` | `douyin.account:read` |
| Submit batch | POST | `/api/skillto-v2/creator-agent/douyin/accounts/{account_uuid}/sync/batches` | `douyin.analytics:write` |
| Read summary | GET | `/api/skillto-v2/creator-agent/douyin/accounts/{account_uuid}/summary` | `douyin.analytics:read` |
| Read videos | GET | `/api/skillto-v2/creator-agent/douyin/accounts/{account_uuid}/videos` | `douyin.analytics:read` |

Batch fields are `batch_uuid`, `client_device_uuid`, `schema_version`,
`base_cursor`, and `mutations[]`. Every mutation has `mutation_uuid`,
`entity_uuid`, `entity_type`, `operation`, `row_version`, `occurred_at`, and
`payload`. Do not send `tenant_id`, owner fields, database ids, cookies, or local
paths. The server returns accepted/already_processed/conflicts/rejected and a
cursor only after commit.

The stdio MCP mode exposes `creator_create_account`, `creator_sync_batch`, and
`creator_report`; these tools call the same API and do not bypass scopes.
