import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { mergeCodexTomlText, mergeFile, mergeMcpJsonText } from "../src/config.js";

test("merge Cursor preserva outros servidores e é idempotente", () => {
  const input = JSON.stringify({ mcpServers: { outro: { command: "npx" } }, tema: "dark" });
  const once = mergeMcpJsonText(input);
  const twice = mergeMcpJsonText(once);
  const parsed = JSON.parse(twice);
  assert.deepEqual(parsed.mcpServers.outro, { command: "npx" });
  assert.equal(parsed.mcpServers["dominio-tech"].url, "https://mcp.dominio.tech/mcp");
  assert.equal(parsed.tema, "dark");
  assert.equal(twice, once);
});

test("merge Codex preserva conteúdo e não duplica bloco", () => {
  const input = "model = \"gpt-5\"\n\n[mcp_servers.outro]\nurl = \"https://example.com/mcp\"\n";
  const once = mergeCodexTomlText(input);
  const twice = mergeCodexTomlText(once);
  assert.match(twice, /model = "gpt-5"/);
  assert.match(twice, /\[mcp_servers\.outro\]/);
  assert.equal((twice.match(/\[mcp_servers\.dominio-tech\]/g) || []).length, 1);
  assert.equal(twice, once);
});

test("merge Codex substitui seção legada sem afetar a próxima", () => {
  const input = "[mcp_servers.dominio-tech]\nurl = \"https://old.example\"\n\n[mcp_servers.outro]\nurl = \"https://example.com\"\n";
  const output = mergeCodexTomlText(input);
  assert.doesNotMatch(output, /old\.example/);
  assert.match(output, /\[mcp_servers\.outro\]/);
  assert.match(output, /default_tools_approval_mode = "writes"/);
});

test("merge em arquivo cria backup restaurável e a segunda execução é idempotente", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dominio-cli-test-"));
  const file = path.join(directory, "mcp.json");
  const original = `${JSON.stringify({ mcpServers: { outro: { command: "npx" } } }, null, 2)}\n`;
  try {
    await writeFile(file, original, "utf8");
    const first = await mergeFile(file, (text) => mergeMcpJsonText(text));
    assert.equal(first.changed, true);
    assert.ok(first.backup);
    assert.equal(await readFile(first.backup, "utf8"), original);

    const second = await mergeFile(file, (text) => mergeMcpJsonText(text));
    assert.equal(second.changed, false);
    assert.equal(second.backup, null);

    await writeFile(file, await readFile(first.backup, "utf8"), "utf8");
    assert.equal(await readFile(file, "utf8"), original);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("JSON inválido é recusado em vez de sobrescrito", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dominio-cli-test-"));
  const file = path.join(directory, "mcp.json");
  try {
    await writeFile(file, "{ invalido", "utf8");
    await assert.rejects(() => mergeFile(file, (text) => mergeMcpJsonText(text)), SyntaxError);
    assert.equal(await readFile(file, "utf8"), "{ invalido");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
