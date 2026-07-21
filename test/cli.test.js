import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "bin", "dominio.js");

function runCli(args) {
  return spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
}

test("ajuda documenta todos os grupos públicos", () => {
  const result = runCli(["--help"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /dominio connect/);
  assert.match(result.stdout, /dominio auth login\|logout\|status/);
  assert.match(result.stdout, /dominio doctor/);
  assert.match(result.stdout, /dominio skills install/);
  assert.match(result.stdout, /dominio mcp proxy/);
});

test("comando ausente falha com orientação e sem stack trace", () => {
  const result = runCli(["comando-inexistente"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /comando não reconhecido/);
  assert.doesNotMatch(result.stderr, /\n\s+at /);
});

test("cliente ausente ou desconhecido é rejeitado antes de alterar configurações", () => {
  for (const args of [["connect"], ["connect", "inexistente"]]) {
    const result = runCli(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cliente inválido/);
  }
});
