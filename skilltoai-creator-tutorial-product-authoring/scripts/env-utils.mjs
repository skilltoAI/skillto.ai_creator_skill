import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function loadProjectEnv({ envFile, scriptURL }) {
  const scriptDir = dirname(fileURLToPath(scriptURL));
  const candidates = [
    resolve(scriptDir, "..", "..", ".env"),
    resolve(scriptDir, "..", ".env")
  ];
  if (envFile) candidates.push(resolve(envFile));
  return candidates.reduce((merged, path) => ({ ...merged, ...readEnvFile(path) }), {});
}

export function resolveBaseURL({ explicitBaseURL, env }) {
  const explicit = explicitBaseURL;
  if (explicit) return normalizeBaseURL(explicit);
  const mode = String(process.env.SKILLTO_ENV || env.SKILLTO_ENV || "production").toLowerCase();
  if (["test", "local", "debug", "wsl2"].includes(mode)) {
    const value = process.env.SKILLTO_WSL2_TEST_BASE_URL || env.SKILLTO_WSL2_TEST_BASE_URL || "";
    if (!value || value.includes("test.example.invalid")) {
      throw new Error("Missing SKILLTO_WSL2_TEST_BASE_URL. Ask the user for the WSL2 test base_url and save it in the project .env first.");
    }
    return normalizeBaseURL(value);
  }
  return normalizeBaseURL(process.env.SKILLTO_PRODUCTION_BASE_URL || env.SKILLTO_PRODUCTION_BASE_URL || process.env.SKILLTO_BASE_URL || env.SKILLTO_BASE_URL || "https://www.skillto.ai");
}

function normalizeBaseURL(value) {
  const result = String(value).trim().replace(/\/+$/, "");
  let url;
  try {
    url = new URL(result);
  } catch {
    throw new Error("base_url must be an absolute http:// or https:// URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("base_url must use http:// or https://.");
  }
  return result;
}

function readEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  return Object.fromEntries(readFileSync(filePath, "utf8").split(/\r?\n/)
    .filter((line) => line && !line.trim().startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      return index > 0 ? [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^(['"])(.*)\1$/, "$2")] : ["", ""];
    })
    .filter(([key]) => key));
}
