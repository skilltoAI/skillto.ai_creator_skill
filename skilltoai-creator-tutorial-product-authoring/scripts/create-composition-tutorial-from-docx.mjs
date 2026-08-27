#!/usr/bin/env node

import { basename, extname, resolve } from "node:path";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { loadProjectEnv, resolveBaseURL } from "./env-utils.mjs";

const args = parseArgs(process.argv.slice(2));
const envFile = resolve(args["env-file"] || ".env");
const projectEnv = loadProjectEnv({ envFile, scriptURL: import.meta.url });
const apiKey = process.env.SKILLTO_CREATOR_API_KEY || projectEnv.SKILLTO_CREATOR_API_KEY;
let baseURL;
try {
  baseURL = resolveBaseURL({ explicitBaseURL: args["base-url"], env: projectEnv });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const assetDir = resolve(args["asset-dir"] || "work/tutorial-assets/composition-0824");

if (!apiKey || !apiKey.startsWith("skap_")) {
  console.error("Missing SKILLTO_CREATOR_API_KEY in the environment or project .env file.");
  process.exit(1);
}

const assetFiles = [
  ["image1.jpg", "案例一：复杂集市中的聚焦构图"],
  ["image2.jpg", "案例二：楼梯场景的对角线构图"],
  ["image3.jpg", "案例三：水上栈道的引路构图"],
  ["image4.jpg", "AI 学习群二维码"],
  ["image5.jpg", "聚焦构图视频同款画面"],
  ["image6.jpg", "对角线构图视频同款画面"],
  ["image7.jpg", "引路构图视频同款画面"],
  ["image8.jpg", "造神构图视频同款画面"],
  ["image9.jpg", "巨物构图视频同款画面"],
  ["image10.jpg", "压景构图视频同款画面"],
  ["image11.png", "视频同款操作画布"],
  ["image12.png", "Skill 调用效果"],
  ["image13.png", "1V1 诊断入口二维码"]
];

for (const [filename] of assetFiles) {
  if (!existsSync(resolve(assetDir, filename))) {
    console.error(`Missing source image: ${resolve(assetDir, filename)}`);
    process.exit(1);
  }
}

const product = {
  name: "6种构图，让普通画面立刻有电影感",
  intro: "从主体聚焦、视线引导到空间压迫，把抽象构图词翻译成可直接用于 AI 生图与生视频的画面指令。",
  locale: "zh-CN",
  audience: "AI 生图、生视频与短片创作者",
  price_currency: "CNY",
  list_price_cents: 1990,
  sale_price_cents: 1990,
  gift_points: 0,
  tags: ["composition", "cinematic", "prompt", "image-to-video", "tutorial"],
  target_models: ["GPT Image", "Midjourney", "Seedance", "Runway", "Pika"],
  cover_image_url: "/images/home/001.avif"
};

const created = await request("/api/skillto-v2/creator-agent/tutorial-products", {
  method: "POST",
  body: product
});

const media = {};
for (const [filename, alt] of assetFiles) {
  const uploaded = await uploadMedia(created.tutorial_product_key, resolve(assetDir, filename), alt);
  media[filename] = {
    url: uploaded.url || uploaded.public_url || uploaded.src,
    assetKey: uploaded.asset_key || uploaded.key || null
  };
  if (!media[filename].url) throw new Error(`Media upload returned no public URL for ${filename}.`);
}

const articles = buildArticles(media);
const byRole = new Map(created.articles.map((article) => [article.role, article]));
for (const [role, body] of Object.entries(articles)) {
  const article = byRole.get(role);
  if (!article) continue;
  const related = articleAssets(role, media);
  await request(`/api/skillto-v2/creator-agent/tutorial-products/${created.tutorial_product_key}/articles/${article.article_key}/content`, {
    method: "POST",
    body: {
      format: "docmost_json",
      document: markdownToDocmostDocument(body),
      assets: related,
      paywall_markers: {
        free_marker: "---以下内容免费---",
        paid_marker: "----以下内容付费----"
      }
    }
  });
}

const preview = await request(`/api/skillto-v2/creator-agent/tutorial-products/${created.tutorial_product_key}/preview`, {
  method: "POST",
  body: {}
});
const reviewPacket = await request(`/api/skillto-v2/creator-agent/tutorial-products/${created.tutorial_product_key}/review-packet`, {
  method: "POST",
  body: {}
});

console.log(JSON.stringify({
  name: preview.name,
  price: "CNY 19.90",
  preview_url: absoluteURL(preview.preview_url),
  product_preview_url: absoluteURL(preview.product_preview_url),
  creator_review_url: absoluteURL(preview.creator_review_url || "/account/creator/tutorials"),
  review_state: preview.review_state,
  checklist: preview.checklist,
  uploaded_images: assetFiles.length,
  review_packet_ready: Boolean(reviewPacket),
  review_submission_state: null
}, null, 2));

function buildArticles(media) {
  const img = (filename, alt) => `![${alt}](${media[filename].url})`;
  return {
    intro: `## 这套教程解决什么问题

AI 画面经常“元素都对了，但不知道看哪里”。这套教程把六种电影感构图拆成主体、线条、机位、尺度和前景五个可控变量，帮助创作者把审美判断改写成模型能执行的指令。

---以下内容免费---

## 三个案例先建立判断标准

### 聚焦构图：把主角圈出来

${img("image1.jpg", "案例一：复杂集市中的聚焦构图")}

图注：用门框、网框、树枝或光影在边缘形成自然框架，主体保持最高局部清晰度，环境信息完整但不形成第二视觉中心。

### 对角线构图：让稳定场景失去平衡

${img("image2.jpg", "案例二：楼梯场景的对角线构图")}

图注：让楼梯扶手、墙体、道路或光束形成一条主斜线，人物保持可读与可信重力。

### 引路构图：让线条把观众带到主体

${img("image3.jpg", "案例三：水上栈道的引路构图")}

图注：让栈道边缘、栏杆和水面反光向人物或关键道具汇聚，清理汇聚点附近的高亮干扰物。

## 你会获得什么

- 六种构图的选择逻辑：聚焦、对角线、引路、造神、巨物、压景。
- 一套可复制的基础提示词、变量表和排除项。
- 六组视频同款画面、操作画布与 Skill 调用效果。
- 按症状定位问题，并用最小修改恢复主体、透视和空间层次。

----以下内容付费----

## 完整交付标准

学完后，你应该能根据剧情目标选出主构图，用一句话描述主体位置与视线方向，并在生成结果中判断问题究竟来自线条、机位、尺度还是前景。`,

    prompt_manual: `## 基础提示词骨架

电影感构图，先确定观众第一眼关注【主体】，再选择【聚焦 / 对角线 / 引路 / 低机位造神 / 巨物尺度 / 前景压景】构图。主体位于【位置】，占画面【比例】；用【门框、道路、建筑线条、前景物】组织视线；机位为【平视 / 低机位 / 倾斜机位】，镜头为【广角 / 中焦 / 长焦】；建立清楚的近景、中景、远景；保持人物身份、服装、场景逻辑和真实透视。

## 变量替换表

| 变量 | 可替换内容 | 判断重点 |
| --- | --- | --- |
| 主体 | 人物、怪物、建筑、神像、车辆、道具 | 第一视觉中心 |
| 构图类型 | 聚焦、对角线、引路、造神、巨物、压景 | 叙事动作与情绪 |
| 框架元素 | 门洞、窗框、桥洞、树枝、前景遮挡 | 视线收束 |
| 引导线 | 道路、栏杆、楼梯、建筑边缘、光束 | 线条终点 |
| 机位 | 平视、腰部低机位、贴地低机位、轻微倾斜 | 权力关系与稳定感 |
| 尺度关系 | 主体占比、人物参照、近中远景距离 | 压迫感与空间感 |

---以下内容免费---

## 必须保留与排除

必须保留主体脸部、关键动作、叙事道具、人物身份、服装、地点和时间一致性。所有线条都要服务主体，近景只压画面边缘，不遮挡脸和动作，并保持真实镜头透视。

排除文字、字幕、箭头、人工描边、显眼圆圈、鱼眼畸变、过度倾斜、重复人物、错误肢体、漂浮建筑、不合理尺寸，以及同时堆叠全部构图手法。

----以下内容付费----

## 六种构图的视频同款画面

### 聚焦构图

${img("image5.jpg", "聚焦构图视频同款画面")}

### 对角线构图

${img("image6.jpg", "对角线构图视频同款画面")}

### 引路构图

${img("image7.jpg", "引路构图视频同款画面")}

### 造神构图

${img("image8.jpg", "造神构图视频同款画面")}

### 巨物构图

${img("image9.jpg", "巨物构图视频同款画面")}

### 压景构图

${img("image10.jpg", "压景构图视频同款画面")}

每张图只承担一个构图判断：先找主线，再确认主体是否位于线条终点或框架内部，最后检查是否出现第二个视觉中心。`,

    ready_skill: `## 这个 Skill 能帮你做什么

视频同款构图 Skill 会把剧情目标、主体、场景和构图类型转成结构化提示词，并继续给出主体位置、线条方向、机位高度、透视约束和排错建议。

## 面板输入

| 输入项 | 你要填写什么 | 影响结果 |
| --- | --- | --- |
| 剧情目标 | 追逐、登场、压迫、发现、失控 | 选择构图主情绪 |
| 主体 | 人物、建筑、怪物或关键道具 | 建立视觉中心 |
| 场景 | 集市、楼梯、栈道、城市、室内 | 提取可用线条 |
| 构图类型 | 六种构图之一 | 组织画面结构 |
| 输出模型 | 图像或视频模型 | 调整提示词密度与镜头约束 |

---以下内容免费---

## 视频同款操作画布

${img("image11.png", "视频同款操作画布")}

图注：先选剧情目标、主体、场景与构图类型，再生成可直接用于生图或生视频的结构化提示词。

----以下内容付费----

## 固定工作流

1. 明确叙事目标。
2. 选择一个主构图，最多增加一个辅助构图。
3. 放置主体并确认占比。
4. 组织线条、机位和近中远景。
5. 检查遮挡、透视、人物比例和第二视觉中心。
6. 按症状调用修复模板。

## Skill 调用效果

${img("image12.png", "Skill 调用效果")}

图注：Skill 将口播或需求整理为教程结构、可执行提示词、检查点和上传装配顺序。`,

    install: `## 下载前确认

| 项目 | 要求 |
| --- | --- |
| SkillTo.ai 账号 | 已登录并拥有对应购买权限 |
| 浏览器 | Chrome / Edge 最新版 |
| 模型权限 | 至少准备一个图像或视频生成模型 |
| 测试素材 | 一张主体参考图或一段剧情描述 |

---以下内容免费---

## 安装流程预览

购买后进入商品详情页下载 Skill 包，在 Skill 管理中导入，再用一个简单场景测试构图类型、主体位置和线条方向。

----以下内容付费----

## 下载、安装与验证

1. 打开商品详情页并下载 Skill 包。
2. 进入 SkillTo.ai 的 Skill 管理，导入并确认版本。
3. 打开操作画布，输入剧情目标、主体和场景。
4. 选择一种构图，生成第一版提示词。
5. 检查缩略图第一视觉中心、人物比例、透视和遮挡。
6. 如有问题，使用对应症状的修复模板重新生成。

## 持续更新与诊断入口

${img("image13.png", "1V1 诊断入口二维码")}

图注：用于提交构图选择、提示词诊断、生成结果复盘、遮挡与透视问题以及 Skill 使用问题。提交前准备原始需求、当前生成图或视频、已使用提示词、模型参数和希望解决的问题。`
  };
}

function articleAssets(role, media) {
  const names = role === "intro" ? ["image1.jpg", "image2.jpg", "image3.jpg"]
    : role === "prompt_manual" ? ["image5.jpg", "image6.jpg", "image7.jpg", "image8.jpg", "image9.jpg", "image10.jpg"]
      : role === "ready_skill" ? ["image11.png", "image12.png"]
        : ["image13.png"];
  return names.map((filename) => media[filename].assetKey ? {
    asset_key: media[filename].assetKey,
    placement: "inline",
    alt: media[filename].url
  } : null).filter(Boolean);
}

async function uploadMedia(productKey, filePath, alt) {
  const curlArgs = [
    "-sS", "-L", "--fail-with-body", "-X", "POST",
    `${baseURL}/api/skillto-v2/creator-agent/tutorial-products/${productKey}/media/uploads`,
    "-H", `Authorization: Bearer ${apiKey}`,
    "-H", "Accept: application/json",
    "-F", `file=@${filePath};type=${mediaTypeFor(filePath)}`,
    "-F", "kind=article_image",
    "-F", `alt=${alt}`
  ];
  const text = await runCurl(curlArgs);
  const payload = JSON.parse(text);
  if (!payload.success) throw new Error(payload.message || text);
  return payload.data;
}

function markdownToDocmostDocument(markdown) {
  const content = [];
  const lines = markdown.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push({ type: "listItem", content: [paragraphNode(lines[index].trim().replace(/^\d+\.\s+/, ""))] });
        index += 1;
      }
      index -= 1;
      content.push({ type: "orderedList", content: items });
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const items = [];
      while (index < lines.length && /^[*-]\s+/.test(lines[index].trim())) {
        items.push({ type: "listItem", content: [paragraphNode(lines[index].trim().slice(2))] });
        index += 1;
      }
      index -= 1;
      content.push({ type: "bulletList", content: items });
      continue;
    }
    const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imageMatch) {
      content.push({ type: "image", attrs: { src: imageMatch[2].trim(), alt: imageMatch[1].trim() } });
      continue;
    }
    if (line.startsWith("> ")) {
      content.push({ type: "blockquote", content: [paragraphNode(line.slice(2).trim())] });
      continue;
    }
    if (/^\|.*\|$/.test(line)) {
      const table = readMarkdownTable(lines, index);
      if (table.node) content.push(table.node);
      index = table.nextIndex - 1;
      continue;
    }
    if (line.startsWith("#### ")) content.push(headingNode(line.slice(5), 4));
    else if (line.startsWith("### ")) content.push(headingNode(line.slice(4), 3));
    else if (line.startsWith("## ")) content.push(headingNode(line.slice(3), 2));
    else if (line === "---" || line === "----") content.push({ type: "horizontalRule" });
    else content.push(paragraphNode(line));
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

function headingNode(text, level) { return { type: "heading", attrs: { level }, content: textContent(text) }; }
function paragraphNode(text) { return { type: "paragraph", content: textContent(text) }; }
function textContent(text) { return text ? [{ type: "text", text }] : []; }

function readMarkdownTable(lines, startIndex) {
  const rows = [];
  let index = startIndex;
  while (index < lines.length && /^\|.*\|$/.test(lines[index].trim())) {
    const row = lines[index].trim();
    if (!/^\|\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(row)) rows.push(row.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()));
    index += 1;
  }
  if (!rows.length) return { node: null, nextIndex: index };
  return {
    node: { type: "table", content: rows.map((cells, rowIndex) => ({ type: "tableRow", content: cells.map((cell) => ({ type: rowIndex === 0 ? "tableHeader" : "tableCell", content: [paragraphNode(cell)] })) })) },
    nextIndex: index
  };
}

function request(path, { method = "GET", body } = {}) {
  const curlArgs = ["-sS", "-L", "--fail-with-body", "-X", method, `${baseURL}${path}`, "-H", `Authorization: Bearer ${apiKey}`, "-H", "Accept: application/json", "-H", "Content-Type: application/json", "-H", "User-Agent: SkillTo.ai Creator Agent"];
  if (body !== undefined) curlArgs.push("--data-binary", JSON.stringify(body));
  return runCurl(curlArgs).then((text) => {
    const payload = JSON.parse(text);
    if (!payload.success) throw new Error(payload.message || text);
    return payload.data;
  });
}

function runCurl(curlArgs) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn("curl", curlArgs, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk) => (stderr += chunk.toString()));
    child.on("error", rejectPromise);
    child.on("close", (code) => code === 0 ? resolvePromise(stdout) : rejectPromise(new Error(stderr || stdout || `curl exited with ${code}`)));
  });
}

function loadDotenv(filePath) {
  if (!existsSync(filePath)) return {};
  return Object.fromEntries(readFileSync(filePath, "utf8").split(/\r?\n/).filter((line) => line && !line.trim().startsWith("#")).map((line) => {
    const index = line.indexOf("=");
    return index > 0 ? [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^(["'])(.*)\1$/, "$2")] : ["", ""];
  }).filter(([key]) => key));
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (!argv[index].startsWith("--")) continue;
    const key = argv[index].slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) parsed[key] = true;
    else { parsed[key] = next; index += 1; }
  }
  return parsed;
}

function mediaTypeFor(filePath) {
  const ext = extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/png";
}

function absoluteURL(path) {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : `${baseURL}${path}`;
}
