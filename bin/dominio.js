#!/usr/bin/env node
import { connect, doctor, installClientSkills, showProxyStatus } from "../src/commands.js";
import { loginProxy, logoutProxy } from "../src/oauth.js";
import { runProxy } from "../src/proxy.js";

const HELP = `Domínio Tech CLI

Uso:
  dominio connect <claude|chatgpt|codex|cursor|openclaw|hermes|all>
  dominio auth login|logout|status
  dominio doctor [--client <cliente>]
  dominio skills install [--client <cliente|all>]
  dominio mcp proxy

O OAuth nativo do cliente é o caminho recomendado. O modo proxy só persiste
tokens quando encontra um cofre seguro do sistema operacional.`;

function option(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

async function main() {
  const args = process.argv.slice(2);
  const [group, action] = args;
  if (!group || group === "help" || group === "--help" || group === "-h") {
    console.log(HELP);
    return;
  }
  if (group === "connect") return connect(action);
  if (group === "doctor") return doctor(option(args, "--client", null));
  if (group === "skills" && action === "install") return installClientSkills(option(args, "--client", "all"));
  if (group === "mcp" && action === "proxy") return runProxy();
  if (group === "auth" && action === "login") {
    const result = await loginProxy();
    console.log(`✓ Proxy autenticado com ${result.scope}; expira em ${result.expiresAt.toISOString()}`);
    return;
  }
  if (group === "auth" && action === "logout") {
    await logoutProxy();
    console.log("✓ Token do proxy revogado e removido do cofre.");
    return;
  }
  if (group === "auth" && action === "status") return showProxyStatus();
  throw new Error(`comando não reconhecido\n\n${HELP}`);
}

main().catch((error) => {
  console.error(`Erro: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
