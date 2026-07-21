import { cp, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MCP_URL } from "./constants.js";

const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");

export function mergeMcpJsonText(text, server = { url: MCP_URL }) {
  const parsed = text.trim() ? JSON.parse(text) : {};
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("configuração JSON deve ser um objeto");
  if (!parsed.mcpServers || Array.isArray(parsed.mcpServers) || typeof parsed.mcpServers !== "object") {
    parsed.mcpServers = {};
  }
  parsed.mcpServers["dominio-tech"] = server;
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

export function mergeCodexTomlText(text) {
  const block = [
    "# BEGIN dominio-tech managed",
    "[mcp_servers.dominio-tech]",
    `url = \"${MCP_URL}\"`,
    'auth = "oauth"',
    'default_tools_approval_mode = "writes"',
    "# END dominio-tech managed",
  ].join("\n");
  const managed = /# BEGIN dominio-tech managed[\s\S]*?# END dominio-tech managed\s*/m;
  if (managed.test(text)) return `${text.replace(managed, `${block}\n`).trimEnd()}\n`;

  // Configuração antiga sem marcadores: substitui somente a nossa seção até a próxima tabela.
  const legacy = /(^|\n)\[mcp_servers\.dominio-tech\][\s\S]*?(?=\n\[[^\]]+\]|$)/;
  const clean = legacy.test(text) ? text.replace(legacy, "\n") : text;
  return `${clean.trimEnd()}${clean.trim() ? "\n\n" : ""}${block}\n`;
}

export async function mergeFile(file, transform) {
  await mkdir(path.dirname(file), { recursive: true });
  const before = existsSync(file) ? await readFile(file, "utf8") : "";
  const after = transform(before);
  if (after === before) return { changed: false, file, backup: null };
  let backup = null;
  if (existsSync(file)) {
    backup = `${file}.backup-${stamp()}`;
    await cp(file, backup, { force: false });
  }
  await writeFile(file, after, { encoding: "utf8", mode: 0o600 });
  return { changed: true, file, backup };
}

export const configPaths = {
  cursor: () => path.join(os.homedir(), ".cursor", "mcp.json"),
  codex: () => path.join(os.homedir(), ".codex", "config.toml"),
};

const skillsSource = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "skills");
const skillTargets = {
  claude: () => path.join(os.homedir(), ".claude", "skills"),
  codex: () => path.join(os.homedir(), ".codex", "skills"),
  cursor: () => path.join(os.homedir(), ".cursor", "skills"),
  openclaw: () => path.join(os.homedir(), ".openclaw", "skills"),
  hermes: () => path.join(os.homedir(), ".hermes", "skills"),
};

export async function installSkills(client) {
  if (client === "chatgpt") return [{ client, hosted: true }];
  const targets = client === "all" ? Object.keys(skillTargets) : [client];
  const results = [];
  for (const name of targets) {
    const targetRoot = skillTargets[name]?.();
    if (!targetRoot) throw new Error(`cliente de skills não suportado: ${name}`);
    await mkdir(targetRoot, { recursive: true });
    const entries = await (await import("node:fs/promises")).readdir(skillsSource, { withFileTypes: true });
    for (const entry of entries.filter((item) => item.isDirectory())) {
      const source = path.join(skillsSource, entry.name);
      const target = path.join(targetRoot, entry.name);
      let backup = null;
      if (existsSync(target)) {
        backup = `${target}.backup-${stamp()}`;
        await rename(target, backup);
      }
      try {
        await cp(source, target, { recursive: true, force: false });
      } catch (error) {
        if (backup && existsSync(backup) && !existsSync(target)) await rename(backup, target);
        throw error;
      }
      results.push({ client: name, skill: entry.name, target, backup });
    }
  }
  return results;
}

export async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}
