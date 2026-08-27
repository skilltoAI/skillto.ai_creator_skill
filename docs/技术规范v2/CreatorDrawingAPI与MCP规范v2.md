# Creator Drawing API 与 MCP 规范 v2

> 本规范定义 `/drawing` 工作流向创作者开放时的安全语义投影，重点规定字段白名单、画布布局、节点/卡片引用和生成调用的 API 与 MCP 合同。Creator API/MCP 不接收或返回完整 React Flow 数据，也不允许创作者绕过 V2 FMS/BMS/CMS/Adapter 链路。

## 1. 开放边界

Creator API 使用 `Authorization: Bearer skap_...`，所有资源按当前 Key 绑定的 `creator_user_id` 隔离。生成运行时和安全 Drawing Facade 均通过独立 Creator 入口开放：

`/api/skillto-v2/creator-agent/generation/*` 已支持模型列表、报价、图片/视频/音频异步任务、文本 SSE/同步响应、任务查询和取消。项目、画布、快照、节点、资源卡片和边通过 `/api/skillto-v2/creator-agent/drawing/*` 接入；`/aigc-service/*` 仍是 Web `/drawing` 内部接口（`AigcServiceAuth`），未向 Creator Key 暴露。两套入口共享服务层，但 Creator 只接收安全 DTO。

### 1.1 可以开放与必须禁止

| 数据/动作 | Creator 可读写 | 服务端强制控制 |
|---|---|---|
| 项目名、项目描述、画布名、节点/卡片业务 UUID | 名称/描述可写；UUID 仅服务端签发（创建节点 UUID 可省略） | 所有权、格式、幂等、版本冲突 |
| 节点/卡片 `position.x/y` | 可写，用于排版和协作恢复 | 必须为有限数；坐标、节点数量和 payload 有上下限；服务端归一化并拒绝越界值 |
| 节点/卡片宽高 | 不开放读写 | 服务端按节点类型补全；当前人工页面没有缩放编辑能力 |
| 节点/卡片 `tags[]` | 可写，可增删改多标签 | 标签白名单/长度/数量/去重、跨实体所有权、版本冲突 |
| 节点类型、prompt、模型参数、引用顺序 | 仅限 FMS 能力和 Key scope 允许的字段 | schema 校验、模型白名单、引用类型/数量/顺序、内容安全 |
| 上传图片/视频/音频及文本卡片内容 | 可写入本人资产/草稿；文本支持 inline Markdown/plain text 和 `.txt/.md` 文件 | MIME、大小、时长、病毒/内容检查、租户目录、公开 URL 转换 |
| edge（连线） | 可创建、删除、查询本人画布边 | source/target 所属同一画布、句柄兼容性、环路/重复边、引用同步 |
| 生成任务、报价、取消 | 通过 generation API/MCP 调用 | Key scope、FMS UUID 白名单、原子预扣、结算、退款、限流、审计 |
| `creator_user_id`、tenant/project owner、实际费用/积分、Provider/Channel/CMS/Adapter、内部整数 ID、原始上游请求 | 禁止客户端提供或修改 | 从认证上下文和服务端账本推导；响应中脱敏或完全不返回 |

位置是创作者工作流数据，可以开放；宽高不是当前人工页面的可编辑数据，不开放给 Creator。服务端必须在写入前检查 `isFinite`、最大绝对坐标、节点总数和 payload 大小，并按节点类型补全内部尺寸。服务端生成的稳定 UUID（`project_uuid`、`canvas_uuid`、`node_uuid`、`asset_uuid`、`edge_uuid`）是唯一 API 键，禁止使用数据库自增 `id`。

## 2. 当前 `/drawing` 内部接口与数据格式

下表是现有 Web 画布的事实基线。它们使用 `AigcServiceAuth` 或浏览器项目会话，不能直接作为 Creator API：

| 当前接口 | 当前用途/数据 | Creator 开放结论 |
|---|---|---|
| `POST /aigc-service/projects` | 创建项目/画布；`canvasData` 是 JSON 字符串，包含 `{nodes:[node_id...], edges:[...]}` | 复用 service，改由 Creator Facade 产生安全 snapshot |
| `POST /aigc-service/projects/node-ids` | 服务端批量签发节点 UUID（前端不得用随机/时间戳 ID） | 保留服务端签发语义，不暴露内部批量实现 |
| `POST /aigc-service/projects/nodes` | 保存完整节点：`nodeId/nodeType/dataType/action/name/positionX/positionY/contentWidth/contentHeight/data(JSON)` | Creator 仅投影为 `node_uuid/kind/name/position/tags/params`，剔除 React Flow 与 `_workflow*` 字段；人工接口不变 |
| `POST /aigc-service/resource/upload` | multipart `file`，可选 `expected_type=image|video|audio`；返回 URL、类型、大小、宽高/时长、hash、assetId | Creator 采用租户资产 Facade；禁止把整数 `assetId` 当 API 键 |
| `GET /aigc-service/resource/list` | 当前用户资源列表 | 仅返回 Creator 本人安全资产字段 |
| 自动保存 edges | React Flow `onConnect` 生成 edge，并随 `canvasData.edges` 保存 | 没有独立 edge API；Creator 阶段新增 edge CRUD 并服务端同步引用 |

当前节点顶层布局为 React Flow `{position:{x,y}}`，持久化业务布局为 `positionX/positionY/contentWidth/contentHeight`；`width/height` 等运行时测量值不作为稳定字段。典型内部节点（示意）：

```json
{
  "nodeId": "node_01J...",
  "nodeType": "custom",
  "dataType": "image",
  "action": "image_generate",
  "positionX": 640,
  "positionY": 180,
  "contentWidth": 360,
  "contentHeight": 420,
  "tags": ["封面", "人物"],
  "data": {"params": {"prompt": "cinematic portrait {{image_1}}"}}
}
```

资源卡片目前由前端在上传成功后创建资源节点，没有独立“卡片 CRUD”；正式 Creator 合同把资源上传、文本 inline/`.txt/.md` 上传和节点卡片写入拆成可审计的 Facade。当前资源上传没有正式文本文件类型和统一删除接口，不能在 Creator 文档中宣称旧接口已具备这些能力。

## 3. 目标 Creator Drawing API

统一前缀：`/api/skillto-v2/creator-agent/drawing`。所有写请求要求 `Idempotency-Key`；带 `If-Match` 或 `revision` 的更新采用乐观锁。

```text
GET    /projects
POST   /projects
GET    /projects/:project_uuid
PATCH  /projects/:project_uuid
DELETE /projects/:project_uuid

GET    /projects/:project_uuid/canvases
POST   /projects/:project_uuid/canvases
GET    /canvases/:canvas_uuid
PATCH  /canvases/:canvas_uuid
DELETE /canvases/:canvas_uuid
GET    /canvases/:canvas_uuid/snapshot
PUT    /canvases/:canvas_uuid/snapshot

POST   /projects/:project_uuid/canvases/:canvas_uuid/nodes
PATCH  /projects/:project_uuid/canvases/:canvas_uuid/nodes/:node_uuid
DELETE /projects/:project_uuid/canvases/:canvas_uuid/nodes/:node_uuid
POST   /projects/:project_uuid/canvases/:canvas_uuid/assets      # 图片/视频/音频文件上传
POST   /projects/:project_uuid/canvases/:canvas_uuid/text-cards  # 文本 inline 卡片
GET    /assets/:asset_uuid
PATCH  /projects/:project_uuid/canvases/:canvas_uuid/nodes/:node_uuid/tags
PATCH  /projects/:project_uuid/canvases/:canvas_uuid/assets/:asset_uuid/tags
DELETE /projects/:project_uuid/canvases/:canvas_uuid/assets/:asset_uuid
POST   /projects/:project_uuid/canvases/:canvas_uuid/edges
DELETE /edges/:edge_uuid
```

第一阶段建议以 `snapshot` 原子保存节点、卡片和边；独立 CRUD 只是同一 service 的细粒度投影。响应只返回 Creator 安全字段：业务 UUID、类型、布局、公开资源 URL、prompt、引用和任务摘要，不返回 `data` 中的 `_workflow*`、运行时 React Flow 字段、渠道字段或积分账本字段。

### 2.1 节点/卡片布局最小合同

```json
{
  "node_uuid": "node_01J...",
  "kind": "image_generate",
  "name": "人物飞猪生成",
  "position": {"x": 640, "y": 180},
  "tags": ["封面", "人物"],
  "params": {"frontend_model_id": "fms_01J...", "prompt": "cinematic portrait {{image_1}}"}
}
```

Creator 写请求只接受 `position.x/y`；不接受 `layout`、`width`、`height`、`z_index`。服务端保存时剔除 `selected`、`dragging`、`measured`、`resizing`、`_workflow*` 等前端运行态字段，并按节点类型补全内部尺寸。安全快照中的 `references` 由服务端根据 edge 计算，不是客户端扩大资源访问范围的入口。

## 4. 节点参数白名单

生成节点只接受服务端 FMS schema 标记为 `creator_visible` 的参数。所有模型通过 `frontend_model_id`（FMS UUID）选择；Provider 名称、`capability`、`modeType`、`model`、`advancedSettings`、`fineTuneModels` 以及 `imageList`/`videoList`/`textList`/`audioList` 等内部引用数组均禁止提交或返回。引用顺序由 edge 和服务端规范化。

| kind | Creator 可写参数 | 条件参数 | 服务端补全/禁止 |
|---|---|---|---|
| `image_generate` | `frontend_model_id`, `prompt`, `count`, `settings.ratio`, `settings.quality`, `settings.resolution` | `settings.seed`, `settings.negative_prompt`（仅人工页面有控件且 FMS 暴露） | `capability`, `model`, `modeType`, Provider 字段、引用数组 |
| `video_generate` | `frontend_model_id`, `prompt`, `count`, `settings.ratio`, `settings.resolution`, `settings.duration`, `settings.enable_sound` | FPS、首尾帧、镜头运动、特效（需人工控件和 FMS schema） | 同上 |
| `audio_generate` | `frontend_model_id`, `prompt`, `scene`, `count`, `settings.duration` | `settings.volume`, `voice.voice_id/speed/pitch`（需人工控件和 FMS schema） | 同上 |
| `text_generate` | `frontend_model_id`, `prompt`, `count`, `settings.temperature`, `settings.top_p`, `settings.top_k`, `settings.max_output_tokens`, `settings.presence_penalty`, `settings.frequency_penalty`, `settings.repetition_penalty`, `settings.enable_thinking` | 由 FMS schema 决定 | 同上 |

资源卡片 `image_resource`、`video_resource`、`audio_resource` 只接受 `name`、`position`、`tags` 和一个已经上传且属于当前 Creator 的 `asset_uuid` 引用；客户端不能自行生成或替换资产 UUID。`text_resource` 另接受 `content.format` 与 `content.text`。资源 URL、MIME、大小、宽高、时长、hash 和存储路径均由服务端探测或生成。未知字段返回 `unknown_or_forbidden_field`，宽高和 React Flow 字段返回 `field_not_writable`，不会静默落库。

## 5. Prompt 前置节点引用合同

### 3.1 关系模型

引用关系由画布 edge 决定：`edge.source_node_uuid -> edge.target_node_uuid`。当 target 是生成节点时，source 是它的前置素材节点；只有同画布、拥有权一致且连接句柄兼容的边才会成为有效引用。引用列表由服务端根据 edge 与节点素材列表重建，客户端提交的 `references` 仅作为顺序意图，不能扩大可见素材范围。

连接的所有文本、图片、视频、音频都必须进入 canonical `connected_inputs`，即使 prompt 没有 token；token 只是把素材显式写入提示词语义，不是过滤器。

### 3.2 Token、顺序与媒体类型

| 节点/提交场景 | 持久化 token | 索引来源 | 运行时规则 |
|---|---|---|---|
| 图片生成 | `{{image_1}}`、`{{image_2}}` | `params.imageListOrder`（从 1 开始） | 按图片引用顺序解析；删除/重排时服务端重写 token |
| 图片/视频/文本/音频混合引用 | `{{mixed_1}}`、`{{mixed_2}}` | `params.mixedListOrder`（从 1 开始） | 保存时保留 mixed token；提交时按实际类型转换为 `{{image_n}}`、`{{video_n}}`、`{{text_n}}`、`{{audio_n}}` |
| 文本前置节点 | 无需 token；也可显式使用 `{{text_n}}` | 连接顺序 | 文本内容按服务端规范拼接到最终 prompt（换行分隔），并同时保留 `text_inputs` |
| `@` 文本标记 | 仅前端编辑便利语法 | 不作为 API 稳定键 | 服务端收到后必须解析/规范化为上述 token 或拒绝未知标记 |

索引是目标生成节点内的局部顺序，不是全局节点 ID。`{{image_1}}` 永远指该 prompt 所属节点的第 1 个图片引用；不能写成 `{{node_01J...}}`，也不能把数据库整数 ID 放进 prompt。重复引用同一素材时，服务端保留重复 token 的语义；删除该素材 edge 时删除其全部 token，并将后续索引前移，未关联当前列表的 token 不得被误改。

### 3.3 完整示例：混合图片、视频、文本、音频

画布关系：

```text
image_ref ─┐
video_ref ─┼─> video_generate
text_ref  ─┤
audio_ref ──┘
```

节点保存（示意）：

```json
{
  "node_uuid": "node_video_01J",
  "kind": "video_generate",
  "params": {
    "prompt": "A 6-second product reveal. {{mixed_1}} enters first, then {{mixed_2}}; narration follows {{mixed_3}} and music follows {{mixed_4}}.",
    "mixedListOrder": ["asset_image_01J", "asset_video_01J", "asset_text_01J", "asset_audio_01J"]
  },
  "references": [
    {"source_node_uuid":"node_image_01J","asset_uuid":"asset_image_01J","media_type":"image","order":1,"token":"{{mixed_1}}"},
    {"source_node_uuid":"node_video_01J","asset_uuid":"asset_video_01J","media_type":"video","order":2,"token":"{{mixed_2}}"},
    {"source_node_uuid":"node_text_01J","asset_uuid":"asset_text_01J","media_type":"text","order":3,"token":"{{mixed_3}}"},
    {"source_node_uuid":"node_audio_01J","asset_uuid":"asset_audio_01J","media_type":"audio","order":4,"token":"{{mixed_4}}"}
  ]
}
```

服务端提交到生成 facade 的 canonical 请求（示意）：

```json
{
  "frontend_model_id": "fms_video_01J",
  "capability": "video.generate",
  "prompt_text": "A 6-second product reveal. {{image_1}} enters first, then {{video_1}}; narration follows {{text_1}} and music follows {{audio_1}}.",
  "connected_inputs": {
    "text_inputs": [{"asset_uuid":"asset_text_01J","text":"新品发布旁白……"}],
    "image_inputs": [{"asset_uuid":"asset_image_01J","url":"https://assets.skillto.ai/u/.../image.png"}],
    "video_inputs": [{"asset_uuid":"asset_video_01J","url":"https://assets.skillto.ai/u/.../video.mp4"}],
    "audio_inputs": [{"asset_uuid":"asset_audio_01J","url":"https://assets.skillto.ai/u/.../music.mp3"}]
  },
  "generation_options": {"duration_seconds": 6}
}
```

API 与 MCP 都只接受同一套 token 和引用关系。MCP 工具不得自行重排索引、拼接文本或决定费用；它调用 HTTP Facade，由服务端返回规范化 prompt、引用解析结果和 `task_id`。

### 3.4 校验和错误

服务端至少返回以下稳定错误码：`invalid_prompt_reference`（未知/越界 token）、`reference_node_not_connected`、`reference_type_not_allowed`、`reference_limit_exceeded`、`layout_out_of_range`、`revision_conflict`、`creator_scope_denied`、`insufficient_points`。参数错误、鉴权失败和引用校验失败不扣费；生成提交通过校验后才在 BMS 事务中原子预扣。

## 5. MCP 映射

本机 MCP stdio bridge 读取 `SKILLTO_CREATOR_API_KEY` 与可选 `SKILLTO_CREATOR_API_BASE_URL`，只转发 Creator HTTP API，不连接数据库或 Provider。Generation 与 Drawing 工具均调用同一 HTTP Facade，不得实现旁路逻辑：

| MCP 工具 | HTTP 映射 | 说明 |
|---|---|---|
| `drawing_list_projects`、`drawing_get_project` | `GET /projects[/:project_uuid]` | 仅本人安全投影 |
| `drawing_create_project`、`drawing_update_project`、`drawing_delete_project` | 对应项目路由 | 服务端签发 UUID |
| `drawing_get_snapshot`、`drawing_save_snapshot` | `GET/PUT /canvases/:canvas_uuid/snapshot` | 节点、布局、边原子保存 |
| `drawing_upload_asset`、`drawing_create_text_card` | `POST /assets` 或 cards | 文本 inline 与 `.txt/.md` 文件二选一 |
| `drawing_update_node_tags`、`drawing_update_asset_tags` | `PATCH /nodes/:node_uuid/tags`、`PATCH /assets/:asset_uuid/tags` | 只改 tag，不改布局/引用/生成参数 |
| `drawing_create_edge`、`drawing_delete_edge` | 对应 edge 路由 | 创建/删除后由服务端同步引用 |
| `drawing_run_node` | 复用 `/creator-agent/generation/*` | 先校验引用，再由 V2 runtime 计费 |
| `drawing_get_task`、`drawing_cancel_task` | `GET/POST /generation/tasks/:task_id[(/cancel)]` | 只查询或取消当前 Creator 拥有的任务 |

MCP 资源 URI 可选使用 `skillto://drawing/projects/{project_uuid}`、`skillto://drawing/canvases/{canvas_uuid}/snapshot`；资源内容必须与 HTTP GET 完全一致，不得增加内部字段。

## 6. 鉴权、扣费与运行时控制

- Creator Key 的 scope（`drawing:read/write`、`asset:write`、`generation:image|video|audio|text`）和 FMS UUID 白名单由服务端判断；客户端不能自授 scope、替换 `creator_user_id` 或提交 Provider/Channel。
- 报价是展示信息，不是扣费授权。任务/响应提交时服务端执行余额判断、积分批次原子预扣、BMS 任务创建、成功结算及失败/取消退款；客户端无法改变 `estimated/reserved/actual/charged/refunded`。
- `task_id` 由服务端生成并写入 `model_runtime_tasks`；MCP 与 API 只能查询本人任务。不得开放余额预检、直接扣积分或账本写入接口。
- 生成请求必须经过现有 moderation、限流、审计和幂等链路。Provider 原始 body、Key、渠道名、内部错误和真实成本细节不返回给创作者。

## 7. 分阶段实施与验收

1. 先实现 DTO、scope、项目/画布 snapshot Facade 和布局/引用校验；复用现有 `/aigc-service` service，不改其 Web 鉴权语义。
2. 再实现资产/文本卡片和 edge 细粒度 CRUD，补充 revision/ETag、幂等和审计日志。
3. 最后接入 `drawing_run_node` 与 MCP bridge，确保与 generation API 使用同一 FMS/BMS 请求和计费路径。
4. 验收必须覆盖：越界布局被归一化或拒绝；跨用户 UUID 读写失败；删除/重排引用后 token 连续；mixed token 按类型转换；无 token 仍提交全部 connected inputs；重复 Idempotency-Key 不重复扣费；任务失败/取消退款；API 与 MCP 响应字段一致。
