# SkillTo.ai Creator Skills 项目规范

## 1. 项目定位

本仓库是 SkillTo.ai 创作者 Skill 的 GitHub 项目。仓库根目录是项目级主 Skill，负责识别任务并路由到子 Skill；子 Skill 负责具体工作流。

主 Skill：

- `skilltoai-creator`，入口为根目录 [`SKILL.md`](../SKILL.md)。

当前子 Skill：

1. `skilltoai-creator-drawing`：通过 Creator Open API 或本地 MCP 创建和编辑 `/drawing` 项目。
2. `skilltoai-creator-generation`：调用 Creator generation API 进行图像、视频、音频和文本生成。
3. `skilltoai-creator-media-upload`：解析或上传本地及参考媒体，生成安全的 Creator media 引用。
4. `skilltoai-creator-douyin`：采集、规范化并同步抖音 Creator Center 数据和分析报告。
5. `skilltoai-creator-cinematic-short`：执行电影短片镜头设计及两阶段身份替换工作流。
6. `skilltoai-creator-image-node-plugin`：创建、验证、预览、打包和发布 SkillTo.ai 图像节点插件。
7. `skilltoai-creator-tutorial-product-authoring`：通过 Creator Agent API 编写和维护教程商品。

因此，按项目拓扑计算是“1 个主 Skill + 7 个被主 Skill reference 的子 Skill”；按仓库中 `SKILL.md` 文件总数计算是 8 个 Skill 包。

`skill-apps/skill-lighting-reasoning` 是示例应用，不是子 Skill；`work/`、`.regen-work/`、`.skillto/`、`.skillto-preview/` 和 `dist/` 是生成物或本地状态。

## 2. 标准目录布局

```text
repository/
├── SKILL.md                         # 主 Skill 路由器
├── agents/openai.yaml               # 主 Skill UI 元数据
├── docs/project-standard.md         # 项目级规范
├── docs/skill-standard.md           # Skill 通用契约
├── skilltoai-creator-drawing/        # 子 Skill
├── skilltoai-creator-generation/     # 子 Skill
├── skilltoai-creator-media-upload/   # 子 Skill
├── skilltoai-creator-douyin/      # 子 Skill
├── skilltoai-creator-cinematic-short/     # 子 Skill
├── skilltoai-creator-image-node-plugin/      # 子 Skill
│   ├── SKILL.md
│   ├── agents/openai.yaml
│   ├── references/
│   ├── scripts/
│   ├── assets/
│   └── config/
├── skilltoai-creator-tutorial-product-authoring/ # 子 Skill
│   ├── SKILL.md
│   ├── agents/openai.yaml
│   ├── references/
│   ├── scripts/
│   └── config/
└── skill-apps/                      # 示例/可发布 Skill app，不参与路由
```

每个 Skill 目录必须有 `SKILL.md`，其首部 YAML frontmatter 必须包含合法的 `name` 和 `description`。`agents/openai.yaml` 必须包含 `interface.display_name`、`interface.short_description`、`interface.default_prompt` 和 `policy.allow_implicit_invocation`。

`SKILL.md` 只放路由、边界、核心流程和完成标准；API 合约、UI 规则、安全清单等详细资料放在 `references/`，可执行的重复流程放在 `scripts/`。

## 3. Reference 规则

主 Skill 只 reference 子 Skill 的入口文件，不复制子 Skill 的业务规则：

```text
SKILL.md
├── skilltoai-creator-drawing/SKILL.md
├── skilltoai-creator-generation/SKILL.md
├── skilltoai-creator-media-upload/SKILL.md
├── skilltoai-creator-douyin/SKILL.md
├── skilltoai-creator-cinematic-short/SKILL.md
├── skilltoai-creator-image-node-plugin/SKILL.md
└── skilltoai-creator-tutorial-product-authoring/SKILL.md
```

子 Skill 再按任务需要加载自己的 references。引用路径必须真实存在；新增、改名或删除 reference 时，必须同步更新调用方的 `SKILL.md`。

## 4. 统一安装规范

### 完整项目安装（推荐）

将仓库根目录安装到 Codex、Claude Code、OpenClaw 的用户级 skill 目录：

```powershell
node scripts/install-skill.mjs --runtime all
```

使用时调用主 Skill：

```text
使用 skilltoai-creator 完成一个 SkillTo.ai 图像节点插件的创建、验证和发布。
```

主 Skill 会路由到正确的子 Skill。Claude Code、OpenClaw 等运行时都应使用等价的本地 Skill 目录机制；手动安装时，默认目录分别是 `~/.codex/skills`、`~/.claude/skills` 和 `~/.openclaw/skills`。

安装 GitHub 检出版本时，优先运行 `node scripts/install-skill.mjs --runtime all`；也可用 `--runtime codex|claude|openclaw` 或 `--target` 指定目标目录。安装脚本会把项目复制到选定的技能目录，并在安装目录的 `.env` 中直接写入 `SKILLTO_PRODUCTION_BASE_URL=https://www.skillto.ai`；不会复制密钥、真实环境文件或本地状态。

### 子 Skill 独立安装

只做某一类工作时，可以只安装对应子目录；此时该子目录的 `SKILL.md` 就是独立入口，但不会获得主 Skill 的跨领域路由能力。

### 安装验收

安装完成后必须确认：

- 入口文件是目标目录下的 `SKILL.md`。
- `agents/openai.yaml` 和被引用的 `references/` 均存在。
- Node.js 18+ 可运行相关脚本。
- 不复制 `.env`、`config/*.env`、`.skillto/`、`work/` 或 `dist/` 到发布包。

## 5. 双环境配置

项目根 `.env` 是跨子 Skill 的环境入口；每个需要访问 SkillTo.ai API 的子 Skill 仍保留自己的 `config/` 模板：

```text
config/
├── production.env.example  # 可提交的生产模板
├── test.env.example        # 可提交的字段模板，不放真实内网地址/密钥
├── production.env          # 本地实际生产配置，不提交
└── test.env                # 本地或服务器测试配置，不提交
```

真实配置由根 `.gitignore` 排除，尤其是 `.env`、`config/test.env` 和 `config/production.env`，不得上传 GitHub。统一字段为：

- `SKILLTO_PRODUCTION_BASE_URL`：官网生产 API 根地址，由安装脚本写入 `https://www.skillto.ai`。
- `SKILLTO_WSL2_TEST_BASE_URL`：WSL2 测试 API 根地址，初始为空，必须由用户在请求测试调试时提供。
- `SKILLTO_BASE_URL` / `SKILLTO_CREATOR_API_BASE_URL`：兼容旧脚本和 MCP bridge 的当前目标别名；运行时必须由所选环境的 canonical base URL 设置。
- `SKILLTO_CREATOR_API_KEY`：`skap_` 开头的密钥，优先放操作系统环境变量。

子 Skill 查找已安装项目根 `.env`（独立安装时查找该 Skill 目录下 `.env`），再按任务选择生产或 WSL2 测试 base URL；所有 API URL 都以 `${base_url}/api/...` 组合并去除重复斜杠，不得硬编码主机名或混用环境。

如果用户要求测试/调试而 `SKILLTO_WSL2_TEST_BASE_URL` 为空，Skill 必须先向用户索取 WSL2 base URL，再运行 `node scripts/configure-wsl2-test.mjs` 写入 `.env`；禁止使用占位符、猜测的 IP 或生产 URL。图像节点子 Skill 的 CLI 使用 `--env prod` 或 `--env test`（`local` 是兼容别名），教程子 Skill 使用 `--base-url`、`--env-file` 或环境变量，但测试 URL 仍必须来自已确认的 WSL2 变量。

环境配置只影响本地脚本调用，不得写入插件静态文件、Skill zip、文章内容、截图或日志。

## 6. 质量门槛

每次合并或发布前检查：

1. 运行 `node scripts/validate-project.mjs`，确认所有 Skill 的 frontmatter、命名、`agents/openai.yaml`、主 Skill reference 和环境模板合法。
2. 主 Skill 的 7 个子 Skill reference 可解析。
3. 子 Skill 引用的 references 全部存在。
4. 图像节点插件通过 `validate-plugin.mjs`、打包检查和 `preview-plugin.mjs --smoke`。
5. 教程脚本的 dry-run、Docmost JSON 结构和媒体路径规则通过检查。
6. `git check-ignore <skill>/config/test.env` 返回成功，且 `git ls-files` 不包含任何真实环境文件或密钥。
7. 生产上传只使用 `SKILLTO_PRODUCTION_BASE_URL`（默认 `https://www.skillto.ai`）和明确授权的 Creator API key；测试上传不得误指向生产，且必须先配置 `SKILLTO_WSL2_TEST_BASE_URL`。

## 7. 版本与发布

- Skill 文档和脚本变更应保持向后兼容；破坏性变化必须更新版本说明和对应 reference。
- 示例 Skill app 的 manifest 版本独立于 Agent Skill 文档版本。
- 同一个插件产品必须复用稳定的 `skill_product_key`；只有新产品才生成新 key。
- 发布前只打包目标 Skill/plugin 的源文件，不打包仓库级文档、测试配置、工作目录和本地状态。
