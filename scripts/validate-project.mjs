#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const expectedChildren = [
  "skilltoai-creator-drawing",
  "skilltoai-creator-generation",
  "skilltoai-creator-media-upload",
  "skilltoai-creator-douyin",
  "skilltoai-creator-cinematic-short",
  "skilltoai-creator-image-node-plugin",
  "skilltoai-creator-tutorial-product-authoring"
];
const skillFiles = [];

walk(repoRoot);
const normalized = skillFiles.map((file) => relative(repoRoot, file).replaceAll("\\", "/")).sort();
const expected = ["SKILL.md", ...expectedChildren.map((name) => `${name}/SKILL.md`)].sort();
assert(JSON.stringify(normalized) === JSON.stringify(expected), `Expected Skill files ${expected.join(", ")}; found ${normalized.join(", ")}`);

for (const skillFile of skillFiles) {
  const skillRoot = dirname(skillFile);
  const frontmatter = readFrontmatter(skillFile);
  assert(frontmatter.name && /^[a-z0-9-]{1,63}$/.test(frontmatter.name), `Invalid Skill name in ${relative(repoRoot, skillFile)}`);
  assert(frontmatter.description, `Missing Skill description in ${relative(repoRoot, skillFile)}`);
  assert(existsSync(join(skillRoot, "agents", "openai.yaml")), `Missing agents/openai.yaml for ${relative(repoRoot, skillRoot) || "."}`);
}

const rootText = readFileSync(join(repoRoot, "SKILL.md"), "utf8");
for (const child of expectedChildren) {
  assert(rootText.includes(`(${child}/SKILL.md)`), `Root SKILL.md does not reference ${child}/SKILL.md`);
  assert(existsSync(join(repoRoot, child, "config", "production.env.example")), `Missing ${child}/config/production.env.example`);
  assert(existsSync(join(repoRoot, child, "config", "test.env.example")), `Missing ${child}/config/test.env.example`);
}

console.log(`Validated SkillTo.ai creator project: ${normalized.length} Skill packages (1 main, ${expectedChildren.length} child).`);

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || ["work", ".regen-work", "node_modules", "dist"].includes(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(path);
    } else if (entry.name === "SKILL.md") {
      skillFiles.push(path);
    }
  }
}

function readFrontmatter(file) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  assert(lines[0]?.trim() === "---", `Missing YAML frontmatter in ${relative(repoRoot, file)}`);
  const end = lines.slice(1).findIndex((line) => line.trim() === "---");
  assert(end >= 0, `Unclosed YAML frontmatter in ${relative(repoRoot, file)}`);
  const fields = {};
  for (const line of lines.slice(1, end + 1)) {
    const match = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.+)$/);
    if (match) fields[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, "");
  }
  return fields;
}

function assert(condition, message) {
  if (!condition) {
    console.error(`Project validation failed: ${message}`);
    process.exit(1);
  }
}
