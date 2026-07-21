import assert from "node:assert/strict";
import test from "node:test";
import { extractPayloads, forwardRequest } from "../src/proxy.js";

test("proxy encaminha initialize, listagem e chamada com bearer sem alterar JSON-RPC", async () => {
  const methods = ["initialize", "tools/list", "tools/call"];
  for (const [index, method] of methods.entries()) {
    const request = { jsonrpc: "2.0", id: index + 1, method, params: method === "tools/call" ? { name: "whoami", arguments: {} } : {} };
    let captured;
    const payloads = await forwardRequest(request, {
      getAccessToken: async () => "access-secret",
      fetchImpl: async (url, init) => {
        captured = { url, init };
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: request.id, result: { ok: true } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    });
    assert.equal(captured.url, "https://mcp.dominio.tech/mcp");
    assert.equal(captured.init.headers.Authorization, "Bearer access-secret");
    assert.deepEqual(JSON.parse(captured.init.body), request);
    assert.deepEqual(JSON.parse(payloads[0]), { jsonrpc: "2.0", id: request.id, result: { ok: true } });
  }
});

test("proxy converte SSE em mensagens JSON-RPC individuais", () => {
  const payloads = extractPayloads(
    "text/event-stream; charset=utf-8",
    "event: message\ndata: {\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{}}\n\ndata: [DONE]\n",
  );
  assert.deepEqual(payloads, ['{"jsonrpc":"2.0","id":1,"result":{}}']);
});

test("proxy transforma revogação imediata em erro de reconexão", async () => {
  await assert.rejects(
    () => forwardRequest(
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      {
        getAccessToken: async () => "revoked",
        fetchImpl: async () => new Response("Unauthorized", { status: 401 }),
      },
    ),
    /conexão revogada.*auth login/,
  );
});
