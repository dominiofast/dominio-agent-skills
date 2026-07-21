import { CLIENTS, MCP_ORIGIN, MCP_URL, PRODUCT_URL, REPOSITORY_URL } from "./constants.js";
import { configPaths, installSkills, mergeCodexTomlText, mergeFile, mergeMcpJsonText } from "./config.js";
import { commandExists, openBrowser, outputOf, run } from "./process.js";
import { secureStoreAvailable } from "./keychain.js";
import { proxyAuthStatus } from "./oauth.js";

const ok = (message) => console.log(`✓ ${message}`);
const info = (message) => console.log(`• ${message}`);

function runNative(command, args, label) {
  if (!commandExists(command)) return { ok: false, missing: true, message: `${label} não está instalado ou não está no PATH.` };
  const result = run(command, args, { interactive: true });
  return result.status === 0
    ? { ok: true, message: `${label} configurado pelo comando nativo.` }
    : { ok: false, message: `${label} recusou a configuração (código ${result.status ?? "?"}).` };
}

async function connectClaude() {
  if (!commandExists("claude")) return { ok: false, missing: true, message: "Claude Code não encontrado." };
  const current = run("claude", ["mcp", "get", "dominio-tech"]);
  if (current.status === 0) return { ok: true, message: "Claude Code já possui dominio-tech; configuração preservada." };
  return runNative("claude", ["mcp", "add", "--transport", "http", "--scope", "user", "dominio-tech", MCP_URL], "Claude Code");
}

async function connectCodex() {
  if (commandExists("codex")) {
    const current = run("codex", ["mcp", "get", "dominio-tech"]);
    if (current.status === 0) return { ok: true, message: "Codex já possui dominio-tech; configuração preservada." };
    const added = run("codex", ["mcp", "add", "dominio-tech", "--url", MCP_URL]);
    if (added.status === 0) return { ok: true, message: "Codex configurado pelo comando nativo." };
  }
  const result = await mergeFile(configPaths.codex(), mergeCodexTomlText);
  return {
    ok: true,
    message: result.changed ? `Codex configurado em ${result.file}.` : "Codex já estava configurado.",
    backup: result.backup,
  };
}

async function connectCursor() {
  const result = await mergeFile(configPaths.cursor(), (text) => mergeMcpJsonText(text, { url: MCP_URL }));
  return {
    ok: true,
    message: result.changed ? `Cursor configurado em ${result.file}. Reinicie o Cursor e autentique.` : "Cursor já estava configurado.",
    backup: result.backup,
  };
}

async function connectOpenClaw() {
  const config = JSON.stringify({
    url: MCP_URL,
    transport: "streamable-http",
    auth: "oauth",
    oauth: { scope: "erp:read erp:write" },
  });
  const configured = runNative("openclaw", ["mcp", "set", "dominio-tech", config], "OpenClaw");
  if (!configured.ok) return configured;
  const login = runNative("openclaw", ["mcp", "login", "dominio-tech"], "OpenClaw");
  return login.ok ? { ok: true, message: "OpenClaw configurado e login iniciado." } : login;
}

async function connectHermes() {
  if (!commandExists("hermes")) return { ok: false, missing: true, message: "Hermes não encontrado." };
  const listed = run("hermes", ["mcp", "list"]);
  if (!outputOf(listed).toLowerCase().includes("dominio-tech")) {
    const added = runNative("hermes", ["mcp", "add", "dominio-tech", "--url", MCP_URL, "--auth", "oauth"], "Hermes");
    if (!added.ok) return added;
  }
  const login = runNative("hermes", ["mcp", "login", "dominio-tech"], "Hermes");
  return login.ok ? { ok: true, message: "Hermes configurado e login iniciado." } : login;
}

async function connectChatGpt() {
  openBrowser(PRODUCT_URL);
  return {
    ok: true,
    message: "Guia do plugin para ChatGPT aberto. A instalação hospedada depende das permissões do workspace.",
  };
}

const connectors = {
  claude: connectClaude,
  chatgpt: connectChatGpt,
  codex: connectCodex,
  cursor: connectCursor,
  openclaw: connectOpenClaw,
  hermes: connectHermes,
};

export async function connect(client) {
  if (client !== "all" && !CLIENTS.includes(client)) throw new Error(`cliente inválido: ${client}`);
  const targets = client === "all" ? CLIENTS : [client];
  let failures = 0;
  for (const target of targets) {
    info(`Configurando ${target}...`);
    const result = await connectors[target]();
    if (result.ok) ok(result.message);
    else { failures += 1; console.error(`✗ ${result.message}`); }
    if (result.backup) info(`Backup preservado em ${result.backup}`);
  }
  if (failures) throw new Error(`${failures} cliente(s) não puderam ser configurados; os demais foram preservados.`);
}

export async function installClientSkills(client) {
  const results = await installSkills(client);
  for (const result of results) {
    if (result.hosted) info("ChatGPT recebe as skills pelo plugin hospedado; instale pelo catálogo ou modo desenvolvedor.");
    else ok(`${result.skill} instalada para ${result.client}${result.backup ? ` (backup: ${result.backup})` : ""}`);
  }
  info(`Fonte pública: ${REPOSITORY_URL}`);
}

async function check(name, fn) {
  try {
    const detail = await fn();
    ok(`${name}${detail ? ` — ${detail}` : ""}`);
    return true;
  } catch (error) {
    console.error(`✗ ${name} — ${error instanceof Error ? error.message : error}`);
    return false;
  }
}

export async function doctor(client) {
  let passed = true;
  passed = await check("Node.js 20+", async () => {
    const major = Number(process.versions.node.split(".")[0]);
    if (major < 20) throw new Error(`encontrado ${process.versions.node}`);
    return process.versions.node;
  }) && passed;
  passed = await check("Saúde do MCP", async () => {
    const response = await fetch(`${MCP_ORIGIN}/health`);
    const body = await response.json();
    if (!response.ok || !body.ok) throw new Error(`HTTP ${response.status}`);
    return `versão ${body.version}`;
  }) && passed;
  passed = await check("Metadados OAuth", async () => {
    const [auth, resource] = await Promise.all([
      fetch(`${MCP_ORIGIN}/.well-known/oauth-authorization-server`).then((response) => response.json()),
      fetch(`${MCP_ORIGIN}/.well-known/oauth-protected-resource`).then((response) => response.json()),
    ]);
    if (!auth.authorization_endpoint || resource.resource !== MCP_URL) throw new Error("discovery incompleto");
    return `${auth.scopes_supported?.length || 0} escopos`;
  }) && passed;
  passed = await check("Challenge 401", async () => {
    const response = await fetch(MCP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "dominio-doctor", version: "1.0.0" } } }),
    });
    if (response.status !== 401 || !response.headers.get("www-authenticate")?.includes("resource_metadata")) {
      throw new Error(`esperado 401 com resource_metadata, recebido ${response.status}`);
    }
    return "correto";
  }) && passed;
  passed = await check("Cofre do proxy", async () => {
    if (!secureStoreAvailable()) throw new Error("indisponível; use OAuth nativo");
    return "disponível";
  }) && passed;

  if (client) {
    if (!CLIENTS.includes(client)) throw new Error(`cliente inválido: ${client}`);
    passed = await check(`Cliente ${client}`, async () => {
      if (client === "chatgpt") return "instalação hospedada";
      const binary = client === "cursor" ? "cursor" : client;
      if (!commandExists(binary)) throw new Error("binário não encontrado no PATH");
      return "encontrado";
    }) && passed;
  }
  if (!passed) throw new Error("diagnóstico encontrou pendências");
}

export function showProxyStatus() {
  const status = proxyAuthStatus();
  if (!status.authenticated) {
    info("Proxy não autenticado. Conexões nativas não aparecem aqui.");
    return;
  }
  ok(`Proxy autenticado com ${status.scope}; expira em ${status.expiresAt.toISOString()}${status.expired ? " (expirado)" : ""}`);
}
