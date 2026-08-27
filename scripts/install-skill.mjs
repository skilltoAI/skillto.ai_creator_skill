#!/usr/bin/env node

import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = parseArgs(process.argv.slice(2));
const targetRoots = getTargetRoots(args);
for (const targetRoot of targetRoots) {
  await installTarget(targetRoot);
}

console.log(`Installed skilltoai-creator into ${targetRoots.length} location(s).`);

function upsertEnv(text, values) {
  const lines = text ? text.split(/\r?\n/) : [];
  const seen = new Set();
  const output = lines.map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=.*$/);
    if (!match || !(match[1] in values)) return line;
    seen.add(match[1]);
    return `${match[1]}=${values[match[1]]}`;
  });
  for (const [key, value] of Object.entries(values)) {
    if (!seen.has(key)) output.push(`${key}=${value}`);
  }
  return `${output.filter((line, index, all) => !(index === all.length - 1 && line === "")).join("\n")}\n`;
}

async function installTarget(targetRoot) {
  const resolvedTarget = resolve(targetRoot);
  const relToProject = relative(projectRoot, resolvedTarget);

  if (resolvedTarget === projectRoot || (relToProject !== "" && !relToProject.startsWith("..") && !isAbsolute(relToProject))) {
    console.error("Refusing to install over the source checkout. Choose a different target.");
    process.exit(1);
  }

  const envPath = join(resolvedTarget, ".env");
  await mkdir(resolvedTarget, { recursive: true });
  await cp(projectRoot, resolvedTarget, {
    recursive: true,
    force: true,
    filter(source) {
      const rel = relative(projectRoot, source).replaceAll("\\", "/");
      if (!rel) return true;
      if (rel === ".git" || rel.startsWith(".git/")) return false;
      if (rel === ".env" || rel.endsWith("/.env") || rel.startsWith("work/") || rel.startsWith(".regen-work/")) return false;
      if (rel.startsWith(".playwright-cli/") || rel.startsWith("node_modules/")) return false;
      if (rel === "dist" || rel.startsWith("dist/") || rel.endsWith("/dist") || rel.includes("/dist/")) return false;
      if (rel === ".skillto" || rel.startsWith(".skillto/") || rel.endsWith("/.skillto") || rel.includes("/.skillto/") || rel === ".skillto-preview" || rel.startsWith(".skillto-preview/") || rel.endsWith("/.skillto-preview") || rel.includes("/.skillto-preview/")) return false;
      if (rel === "config/test.env" || rel === "config/production.env" || rel.endsWith("/config/test.env") || rel.endsWith("/config/production.env")) return false;
      return true;
    }
  });

  const existing = existsSync(envPath) ? await readFile(envPath, "utf8") : "";
  const existingTestURL = readEnvValue(existing, "SKILLTO_WSL2_TEST_BASE_URL") ?? "";
  const updated = upsertEnv(existing, {
    SKILLTO_ENV: "production",
    SKILLTO_PRODUCTION_BASE_URL: "https://www.skillto.ai",
    SKILLTO_WSL2_TEST_BASE_URL: existingTestURL,
    SKILLTO_BASE_URL: "https://www.skillto.ai",
    SKILLTO_CREATOR_API_BASE_URL: "https://www.skillto.ai"
  });
  await writeFile(envPath, updated, "utf8");

  console.log(`Installed skilltoai-creator at ${resolvedTarget}`);
  console.log(`Production base URL configured in ${envPath}`);
  console.log("WSL2 test base URL is empty until a user supplies it via scripts/configure-wsl2-test.mjs.");
}

function getTargetRoots(args) {
  if (args.target) return [args.target];

  const runtime = args.runtime || "codex";
  if (runtime === "all") {
    return [
      runtimeSkillRoot("CODEX_HOME", ".codex"),
      runtimeSkillRoot("CLAUDE_HOME", ".claude"),
      runtimeSkillRoot("OPENCLAW_HOME", ".openclaw")
    ].map((root) => join(root, "skills", "skilltoai-creator"));
  }

  if (!["codex", "claude", "openclaw"].includes(runtime)) {
    console.error(`Unknown runtime: ${runtime}`);
    process.exit(1);
  }

  return [join(runtimeSkillRoot(runtimeToHomeEnv(runtime), runtimeToFallback(runtime)), "skills", "skilltoai-creator")];
}

function runtimeToHomeEnv(runtime) {
  return runtime === "codex" ? "CODEX_HOME" : runtime === "claude" ? "CLAUDE_HOME" : "OPENCLAW_HOME";
}

function runtimeToFallback(runtime) {
  return runtime === "codex" ? ".codex" : runtime === "claude" ? ".claude" : ".openclaw";
}

function runtimeSkillRoot(homeEnv, fallback) {
  return process.env[homeEnv] || join(homedir(), fallback);
}

function readEnvValue(text, key) {
  const line = text.split(/\r?\n/).find((item) => item.match(new RegExp(`^\\s*${key}\\s*=`)));
  return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^(['"])(.*)\1$/, "$2") : null;
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--target") result.target = argv[++index];
    else if (item === "--runtime") result.runtime = argv[++index];
    else if (item === "--all") result.runtime = "all";
    else if (item === "--help" || item === "-h") {
      console.log("Usage: node scripts/install-skill.mjs [--target path | --runtime codex|claude|openclaw|all]");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${item}`);
      process.exit(1);
    }
  }
  return result;
}
