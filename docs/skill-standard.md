# Skill 统一规范

## 数量与识别

本仓库当前有 1 个主 Skill 和 7 个子 Skill。主 Skill 是仓库根目录的 `skilltoai-creator`；子 Skill 为：

- 根目录 `SKILL.md`：项目级主 Skill 路由器
- `skilltoai-creator-drawing/`
- `skilltoai-creator-generation/`
- `skilltoai-creator-media-upload/`
- `skilltoai-creator-douyin/`
- `skilltoai-creator-cinematic-short/`
- `skilltoai-creator-image-node-plugin/`
- `skilltoai-creator-tutorial-product-authoring/`

以目录中的 `SKILL.md` 作为 Skill 包计数依据，因此仓库总计 8 个 Skill 包。`skill-apps/` 是可发布的示例应用，`work/`、`.regen-work/` 和预览目录是生成物，不计入 Skill。

主 Skill 只 reference 子 Skill 的入口，不重复承载子 Skill 业务规则。完整项目拓扑和安装规范见 [project-standard.md](project-standard.md)。

## 目录契约

每个 Skill 必须包含：

- `SKILL.md`：UTF-8 Markdown，首部 YAML frontmatter 必须包含 `name` 和 `description`。
- `agents/openai.yaml`：至少包含 `interface.display_name`、`interface.short_description`、`interface.default_prompt`，以及 `policy.allow_implicit_invocation`。

可选目录为 `scripts/`、`references/` 和 `assets/`；只有实际工作流需要时才添加。`SKILL.md` 中引用的 reference 必须存在，脚本应能在 Node.js 18+ 下运行。

## 双环境配置

安装后的项目根 `.env` 保存跨 Skill 的环境入口；每个 Skill 仍可在自己的 `config/` 目录保留模板：

```text
config/
├── production.env.example  # 可提交：只放非敏感生产默认值
├── test.env.example        # 可提交：只放字段示例，不放真实内网信息或密钥
├── production.env          # 本地实际配置，不提交
└── test.env                # 本地/服务器测试配置，不提交
```

复制对应的 `.example` 文件后填写实际值。命令行显式传入的环境变量优先于文件值；API key 仍建议放在操作系统环境变量中，而不是 Skill 源码或插件包中。

约定的核心字段：

- `SKILLTO_PRODUCTION_BASE_URL`：官网生产 API 根地址，安装时写入 `https://www.skillto.ai`。
- `SKILLTO_WSL2_TEST_BASE_URL`：WSL2 测试 API 根地址，默认为空，测试前必须由用户提供并写入 `.env`。
- `SKILLTO_BASE_URL` / `SKILLTO_CREATOR_API_BASE_URL`：当前目标兼容别名，应从所选 canonical base URL 设置。
- `SKILLTO_CREATOR_API_KEY`：`skap_` 开头的 Creator Agent key，禁止提交到 Git。

安装脚本 `scripts/install-skill.mjs` 会在目标 Skill 根目录创建 `.env` 并写入官网 base URL；`scripts/configure-wsl2-test.mjs` 会在用户提供 URL 后写入 `SKILLTO_WSL2_TEST_BASE_URL`。测试环境文件（`config/test.env`）和生产实际配置（`config/production.env`）均由根 `.gitignore` 排除；提交前用 `git check-ignore <skill>/config/test.env` 验证。

插件 Skill 的上传目标使用 `--env test`（`local` 兼容别名）或 `--env prod`；也可用 `--env-file <path>` 指定配置文件。教程 Skill 的脚本可使用 `--env-file <path>` 或等价的环境变量注入。所有 Skill 都必须以 `${base_url}/api/...` 组合 API URL，且不得把环境配置打进最终 Skill/plugin zip。
