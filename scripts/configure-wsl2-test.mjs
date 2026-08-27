#!/usr/bin/env node

import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = parseArgs(process.argv.slice(2));
const envPath = resolve(args["env-file"] || join(projectRoot, ".env"));
let baseURL = args["base-url"] || "";

if (!baseURL) {
  const rl = readline.createInterface({ input, output });
  baseURL = await rl.question("请输入 WSL2 测试环境的 base_url：");
  rl.close();
}

baseURL = normalize(baseURL);
if (!baseURL) {
  console.error("WSL2 test base_url is required; nothing was written.");
  process.exit(1);
}

const current = existsSync(envPath) ? await readFile(envPath, "utf8") : "";
await writeFile(envPath, upsert(current, "SKILLTO_WSL2_TEST_BASE_URL", baseURL), "utf8");
console.log(`Saved SKILLTO_WSL2_TEST_BASE_URL to ${envPath}`);

function normalize(value) {
  const result = String(value || "").trim().replace(/\/+$/, "");
  if (!result) return "";
  let url;
  try {
    url = new URL(result);
  } catch {
    console.error("base_url must be an absolute http:// or https:// URL.");
    process.exit(1);
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    console.error("base_url must use http:// or https://.");
    process.exit(1);
  }
  return result;
}

function upsert(text, key, value) {
  const lines = text ? text.split(/\r?\n/) : [];
  let found = false;
  const output = lines.map((line) => {
    if (!line.match(new RegExp(`^\\s*${key}\\s*=`))) return line;
    found = true;
    return `${key}=${value}`;
  });
  if (!found) output.push(`${key}=${value}`);
  return `${output.filter((line, index, all) => !(index === all.length - 1 && line === "")).join("\n")}\n`;
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--base-url") result["base-url"] = argv[++index];
    else if (item === "--env-file") result["env-file"] = argv[++index];
    else if (item === "--help" || item === "-h") {
      console.log("Usage: node scripts/configure-wsl2-test.mjs [--base-url URL] [--env-file path]");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${item}`);
      process.exit(1);
    }
  }
  return result;
}
