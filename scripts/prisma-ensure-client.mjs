import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function stripSurroundingQuotes(rawValue) {
  const trimmed = rawValue.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

function parseDotEnvDatabaseUrl(envFilePath) {
  if (!fs.existsSync(envFilePath)) {
    return "";
  }
  const content = fs.readFileSync(envFilePath, "utf8");
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    if (/^export\s+/i.test(line)) {
      line = line.replace(/^export\s+/i, "").trim();
    }
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    if (key !== "DATABASE_URL") {
      continue;
    }

    let val = line.slice(eqIdx + 1).trim();
    if (val.startsWith('"') || val.startsWith("'")) {
      const quoteChar = val[0];
      let endIdx = -1;
      for (let i = 1; i < val.length; i += 1) {
        if (val[i] === quoteChar && val[i - 1] !== "\\") {
          endIdx = i;
          break;
        }
      }
      val = endIdx !== -1 ? val.slice(1, endIdx) : stripSurroundingQuotes(val);
    } else {
      const hashIdx = val.indexOf("#");
      if (hashIdx !== -1) {
        val = val.slice(0, hashIdx);
      }
      val = val.trim();
    }
    return stripSurroundingQuotes(val);
  }

  return "";
}

const cwd = process.cwd();
const envDbUrl =
  typeof process.env.DATABASE_URL === "string"
    ? stripSurroundingQuotes(process.env.DATABASE_URL)
    : "";
const dotEnvDbUrl = envDbUrl
  ? ""
  : parseDotEnvDatabaseUrl(path.join(cwd, ".env"));
const resolvedDatabaseUrl = envDbUrl || dotEnvDbUrl;

const isSqlite = resolvedDatabaseUrl.toLowerCase().startsWith("file:");
const schemaRelativePath = isSqlite
  ? "prisma/schema.sqlite.prisma"
  : "prisma/schema.prisma";

const childEnv = {
  ...process.env,
  ...(resolvedDatabaseUrl ? { DATABASE_URL: resolvedDatabaseUrl } : {}),
};

const prismaCliJs = path.resolve(
  cwd,
  "node_modules",
  "prisma",
  "build",
  "index.js",
);

if (fs.existsSync(prismaCliJs)) {
  execFileSync(
    process.execPath,
    [prismaCliJs, "generate", `--schema=${schemaRelativePath}`],
    {
      stdio: "inherit",
      env: childEnv,
    },
  );
} else {
  execFileSync("npx", ["prisma", "generate", `--schema=${schemaRelativePath}`], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: childEnv,
  });
}