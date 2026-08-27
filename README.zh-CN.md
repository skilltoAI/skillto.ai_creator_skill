[![SkillTo.ai](docs/assets/skillto-logo.png)](https://www.skillto.ai)

# SkillTo.ai Creator Skill

用于 SkillTo.ai 创作者工作流的公开 Agent Skill 工具集。

官方网站：[https://www.skillto.ai](https://www.skillto.ai)

English documentation: [README.md](README.md)

## 内容

- `SKILL.md` - 项目级 `skilltoai-creator` 主路由 Skill。
- `skilltoai-creator-drawing/` - 安全的 Creator `/drawing` 项目与图谱操作。
- `skilltoai-creator-generation/` - Creator 图像、视频、音频和文本生成运行时。
- `skilltoai-creator-media-upload/` - 媒体解析及 Creator Agent 媒体上传。
- `skilltoai-creator-douyin/` - 抖音采集规范化与分析同步。
- `skilltoai-creator-cinematic-short/` - 两阶段电影短片镜头与身份替换工作流。
- `skilltoai-creator-image-node-plugin/` - 用于创建、改造、验证、预览、打包和上传 SkillTo.ai 图像节点插件的 Agent Skill。
- `skilltoai-creator-tutorial-product-authoring/` - 通过 Creator Agent API 编写和维护 SkillTo.ai 教案商品的 Agent Skill。
- `skill-apps/skill-lighting-reasoning/` - 使用本工具集构建的示例 Skill app。

本项目有 1 个主路由 Skill 和 7 个子 Skill。完整工作流应安装仓库根目录；只做某一类工作时，也可以独立安装子目录。完整项目规范见 [项目规范](docs/project-standard.md) 和 [Skill 统一规范](docs/skill-standard.md)。

提交前验证项目结构：

```bash
node scripts/validate-project.mjs
```

## 环境要求

- Node.js 18 或更高版本。
- 用于生产上传的 SkillTo.ai 创作者 API Key。

## 安装到 Agent

该项目是一个普通的本地 Skill 包，根目录提供主路由，子目录提供自洽的参考文档、脚本和模板，不依赖 SkillTo.ai 主仓库源码。

完整安装时，应把仓库根目录安装为 `skilltoai-creator`；如果只需要图像节点插件工作流，也可以单独安装 `skilltoai-creator-image-node-plugin/`。

完整安装时，把仓库根目录复制或软链接到你的 Agent 运行时支持的本地 skills 目录：

```text
skilltoai-creator/
```

从 GitHub 下载项目后，运行内置安装脚本，安装时会在目标目录的 `.env` 中直接写入官网生产 base_url：

```bash
node scripts/install-skill.mjs
```

安装脚本会写入 `SKILLTO_PRODUCTION_BASE_URL=https://www.skillto.ai`，并将 `SKILLTO_WSL2_TEST_BASE_URL` 留空。用户要求测试/调试时，Skill 必须先向用户索取 WSL2 base_url，再运行 `node scripts/configure-wsl2-test.mjs` 写入 `.env`，之后才能调用测试 API。

项目入口文件是：

```text
skilltoai-creator/SKILL.md
```

Codex、Claude Code、OpenClaw 或其他 Agent 运行时可以使用各自支持的本地 skill 目录，也可以直接指向这个目录作为本地能力。

最快的安装方式是一条命令，把本项目写入这三套用户级 skill 根目录：

```powershell
node scripts/install-skill.mjs --runtime all
```

### Codex

安装到 Codex：

```powershell
node scripts/install-skill.mjs --runtime codex
```

使用时，让 Codex 加载项目主 Skill：

```text
使用 skilltoai-creator 创建一个 SkillTo.ai 图像节点插件，改写光影和氛围，同时保留原始提示词意图。
```

### Claude Code

把仓库根目录复制或链接到 Claude Code 配置的本地 skills 或 agents 目录，或者直接安装：

```powershell
node scripts/install-skill.mjs --runtime claude
```

也可以把本仓库放在创作者项目中，并让 Claude Code 读取项目入口文件：

```text
读取 SKILL.md，按路由加载对应子 Skill，然后在 ./work/my-plugin 中构建一个 SkillTo.ai 图像节点插件。
```

生成后，使用本仓库脚本验证和打包：

```bash
node skilltoai-creator-image-node-plugin/scripts/validate-plugin.mjs ./work/my-plugin
node skilltoai-creator-image-node-plugin/scripts/pack-plugin.mjs ./work/my-plugin
```

### OpenClaw

把仓库根目录复制或链接到 OpenClaw 配置的本地 skills 或 agents 目录，或者直接安装：

```powershell
node scripts/install-skill.mjs --runtime openclaw
```

项目入口文件是：

```text
SKILL.md
```

使用时可以直接提示：

```text
以 SKILL.md 作为项目约束，路由到图像节点子 Skill，创建一个可用于生产发布的 SkillTo.ai 图像节点插件，并在打包前完成验证。
```

## 创作者 API Key

生产上传需要 SkillTo.ai 创作者 API Key。

1. 登录 [https://www.skillto.ai](https://www.skillto.ai)。
2. 打开 [Creator API Keys](https://www.skillto.ai/account/creator/api-keys)。
3. 创建新的 API Key。
4. 为 API Key 授予以下权限：
   - `skill_app:read`
   - `skill_app:write`
5. 复制 API Key。它应该以 `skap_` 开头。
6. 上传前把它保存到环境变量：

```bash
export SKILLTO_CREATOR_API_KEY="skap_xxx"
```

PowerShell：

```powershell
$env:SKILLTO_CREATOR_API_KEY = "skap_xxx"
```

不要把创作者 API Key 提交到 git、插件文件、截图、日志或 issue 评论中。

## 创作者可以做什么

只需要本仓库和 Node.js，创作者就可以：

- 从静态模板生成新的图像节点插件
- 实现 `panel/index.html` 和 `reasoning/index.html`
- 使用 mock host 预览插件 UI 和 reasoning 行为
- 验证沙箱、CSP、manifest、输出 schema 和敏感信息规则
- 打包插件 zip
- 使用创作者 `skap_` API Key 上传到 SkillTo.ai 生产环境
- 可选地创建或更新 Skill 产品记录，并提交审核

## 稳定的 Skill Product Key

每个生成的插件都会得到一个稳定的 `skill_product_key`，本地存储在：

```text
<plugin-root>/.skillto/skill-app.json
```

同一个 Skill 产品的每次修改和生产发布都应该复用这个 key。只有创建全新的 Skill 产品时才生成新的 key。

`.skillto/` 是本地状态目录，不会被打进插件 zip。

## 快速开始

```bash
cd skilltoai-creator-image-node-plugin
node scripts/create-plugin.mjs role-face-generator --output ./work
node scripts/validate-plugin.mjs ./work/role-face-generator
node scripts/pack-plugin.mjs ./work/role-face-generator
node scripts/preview-plugin.mjs ./work/role-face-generator --smoke
```

上传前检查生产端点：

```bash
node scripts/skillto-plugin.mjs preflight --env prod
```

上传到生产环境：

```bash
SKILLTO_CREATOR_API_KEY=skap_xxx \
node scripts/skillto-plugin.mjs upload ./work/role-face-generator/dist/role-face-generator.zip \
  --env prod \
  --release-note "production release"
```

创建或更新可选的产品记录：

```bash
SKILLTO_CREATOR_API_KEY=skap_xxx \
node scripts/skillto-plugin.mjs upload ./work/role-face-generator/dist/role-face-generator.zip \
  --env prod \
  --create-product \
  --product-title "角色人脸生成器" \
  --product-subtitle "根据剧情、人设和参考图生成角色三视图与表情表"
```

只有明确确认后才提交审核：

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

## 安全说明

- 创作者 API Key 只放在环境变量中。
- 不要把密钥写入插件源码、manifest、模板或打包后的 zip。
- `work/`、`dist/`、`.skillto/`、`.skillto-preview/` 都是本地或生成目录，已从 git 中排除。
