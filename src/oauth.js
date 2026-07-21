import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import { MCP_ORIGIN, MCP_URL } from "./constants.js";
import { openBrowser } from "./process.js";
import {
  deleteSecret,
  loadTokenRecord,
  saveTokenRecord,
  secureStoreAvailable,
} from "./keychain.js";

const random = () => randomBytes(32).toString("base64url");
const challenge = (verifier) => createHash("sha256").update(verifier).digest("base64url");

async function jsonRequest(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { /* mensagem abaixo */ }
  if (!response.ok) throw new Error(`${response.status} ${body.error_description || body.error || text || response.statusText}`);
  return body;
}

function startCallbackServer(expectedState) {
  let finish;
  const result = new Promise((resolve, reject) => { finish = { resolve, reject }; });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (url.pathname !== "/callback") {
      res.writeHead(404).end("Not found");
      return;
    }
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");
    if (state !== expectedState || !code || error) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end("Autorização inválida. Volte ao terminal.");
      finish.reject(new Error(error || "state/código inválido"));
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    }).end("<!doctype html><meta charset=utf-8><title>Domínio Tech conectado</title><style>body{font-family:system-ui;padding:48px;color:#16243f}b{color:#f07825}</style><h1>Domínio Tech conectado</h1><p>Você pode fechar esta janela e voltar ao terminal.</p>");
    finish.resolve(code);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({
        redirectUri: `http://127.0.0.1:${port}/callback`,
        waitForCode: async () => {
          const timeout = setTimeout(() => finish.reject(new Error("autorização expirou após 5 minutos")), 300_000);
          try { return await result; } finally { clearTimeout(timeout); server.close(); }
        },
        close: () => server.close(),
      });
    });
  });
}

export async function loginProxy() {
  if (!secureStoreAvailable()) {
    throw new Error("Cofre seguro indisponível. Por segurança, tokens não serão salvos em arquivo. Use `dominio connect <cliente>` para OAuth nativo.");
  }
  const state = random();
  const verifier = random();
  const callback = await startCallbackServer(state);
  try {
    const client = await jsonRequest(`${MCP_ORIGIN}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: "Domínio Tech CLI proxy",
        redirect_uris: [callback.redirectUri],
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      }),
    });
    const authorize = new URL(`${MCP_ORIGIN}/authorize`);
    authorize.search = new URLSearchParams({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: callback.redirectUri,
      state,
      code_challenge: challenge(verifier),
      code_challenge_method: "S256",
      resource: MCP_URL,
      scope: "erp:read erp:write",
    }).toString();
    console.log(`Abra para autorizar:\n${authorize}\n`);
    openBrowser(authorize.toString());
    const code = await callback.waitForCode();
    const tokens = await jsonRequest(`${MCP_ORIGIN}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: client.client_id,
        redirect_uri: callback.redirectUri,
        code_verifier: verifier,
        resource: MCP_URL,
      }),
    });
    const now = Date.now();
    saveTokenRecord({
      ...tokens,
      client_id: client.client_id,
      redirect_uri: callback.redirectUri,
      obtained_at: now,
      expires_at: now + Number(tokens.expires_in || 3600) * 1000,
    });
    return { scope: tokens.scope, expiresAt: new Date(now + Number(tokens.expires_in || 3600) * 1000) };
  } catch (error) {
    callback.close();
    throw error;
  }
}

export async function validAccessToken() {
  let record = loadTokenRecord();
  if (!record) throw new Error("Proxy não autenticado. Rode `dominio auth login`.");
  if (Number(record.expires_at || 0) > Date.now() + 60_000) return record.access_token;
  if (!record.refresh_token || !record.client_id) throw new Error("Token expirado sem renovação. Rode `dominio auth login`.");
  try {
    const tokens = await jsonRequest(`${MCP_ORIGIN}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: record.refresh_token,
        client_id: record.client_id,
        resource: MCP_URL,
      }),
    });
    const now = Date.now();
    record = {
      ...record,
      ...tokens,
      obtained_at: now,
      expires_at: now + Number(tokens.expires_in || 3600) * 1000,
    };
    saveTokenRecord(record);
    return record.access_token;
  } catch (error) {
    deleteSecret();
    throw new Error(`Não foi possível renovar o token: ${error.message}. Rode \`dominio auth login\`.`);
  }
}

export function proxyAuthStatus() {
  const record = loadTokenRecord();
  if (!record) return { authenticated: false };
  return {
    authenticated: true,
    scope: record.scope || "desconhecido",
    expiresAt: new Date(Number(record.expires_at || 0)),
    expired: Number(record.expires_at || 0) <= Date.now(),
  };
}

export async function logoutProxy() {
  const record = loadTokenRecord();
  if (record?.refresh_token) {
    await fetch(`${MCP_ORIGIN}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: record.refresh_token, token_type_hint: "refresh_token" }),
    }).catch(() => {});
  }
  deleteSecret();
}
