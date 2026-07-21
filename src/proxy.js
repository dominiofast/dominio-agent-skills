import readline from "node:readline";
import { MCP_URL } from "./constants.js";
import { validAccessToken } from "./oauth.js";

export function extractPayloads(contentType, text) {
  if (!contentType.includes("text/event-stream")) return [text];
  return text
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .filter((line) => line && line !== "[DONE]");
}

export async function forwardRequest(
  request,
  { getAccessToken = validAccessToken, fetchImpl = fetch } = {},
) {
  const token = await getAccessToken();
  const response = await fetchImpl(MCP_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (response.status === 401) throw new Error("conexão revogada ou token inválido; rode `dominio auth login`");
  if (!response.ok) throw new Error(`MCP remoto respondeu ${response.status}: ${text.slice(0, 200)}`);
  return extractPayloads(response.headers.get("content-type") || "", text);
}

export async function runProxy() {
  const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
  for await (const line of input) {
    if (!line.trim()) continue;
    let request;
    try {
      request = JSON.parse(line);
      for (const payload of await forwardRequest(request)) {
        process.stdout.write(`${payload}\n`);
      }
    } catch (error) {
      process.stdout.write(`${JSON.stringify({
        jsonrpc: "2.0",
        id: request?.id ?? null,
        error: { code: -32603, message: error instanceof Error ? error.message : String(error) },
      })}\n`);
    }
  }
}
