import { commandExists, run, outputOf } from "./process.js";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE } from "./constants.js";

const psPrelude = "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Runtime.WindowsRuntime; [void][Windows.Security.Credentials.PasswordVault,Windows.Security.Credentials,ContentType=WindowsRuntime];";

export function secureStoreAvailable() {
  if (process.platform === "win32") return commandExists("powershell.exe");
  if (process.platform === "darwin") return commandExists("security");
  return commandExists("secret-tool");
}

export function writeSecret(secret) {
  if (!secureStoreAvailable()) throw new Error("Nenhum cofre seguro do sistema foi encontrado. Use a conexão MCP nativa; o CLI não gravará tokens em arquivo.");
  let result;
  if (process.platform === "win32") {
    const encoded = Buffer.from(secret, "utf8").toString("base64");
    const script = `${psPrelude}$s=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'));$v=New-Object Windows.Security.Credentials.PasswordVault;$p=New-Object Windows.Security.Credentials.PasswordCredential('${KEYCHAIN_SERVICE}','${KEYCHAIN_ACCOUNT}',$s);try{$old=$v.Retrieve('${KEYCHAIN_SERVICE}','${KEYCHAIN_ACCOUNT}');$v.Remove($old)}catch{};$v.Add($p);`;
    result = run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
  } else if (process.platform === "darwin") {
    result = run("security", ["add-generic-password", "-U", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w", secret]);
  } else {
    result = run("secret-tool", ["store", "--label=Domínio Tech CLI", "service", KEYCHAIN_SERVICE, "account", KEYCHAIN_ACCOUNT], { input: secret });
  }
  if (result.status !== 0) throw new Error(`O cofre recusou a gravação: ${outputOf(result) || "erro desconhecido"}`);
}

export function readSecret() {
  if (!secureStoreAvailable()) return null;
  let result;
  if (process.platform === "win32") {
    const script = `${psPrelude}$v=New-Object Windows.Security.Credentials.PasswordVault;try{$p=$v.Retrieve('${KEYCHAIN_SERVICE}','${KEYCHAIN_ACCOUNT}');$p.RetrievePassword();[Console]::Out.Write($p.Password)}catch{exit 2}`;
    result = run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
  } else if (process.platform === "darwin") {
    result = run("security", ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w"]);
  } else {
    result = run("secret-tool", ["lookup", "service", KEYCHAIN_SERVICE, "account", KEYCHAIN_ACCOUNT]);
  }
  if (result.status !== 0 || !String(result.stdout || "").trim()) return null;
  return String(result.stdout).trim();
}

export function deleteSecret() {
  if (!secureStoreAvailable()) return;
  if (process.platform === "win32") {
    const script = `${psPrelude}$v=New-Object Windows.Security.Credentials.PasswordVault;try{$p=$v.Retrieve('${KEYCHAIN_SERVICE}','${KEYCHAIN_ACCOUNT}');$v.Remove($p)}catch{}`;
    run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
  } else if (process.platform === "darwin") {
    run("security", ["delete-generic-password", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT]);
  } else {
    run("secret-tool", ["clear", "service", KEYCHAIN_SERVICE, "account", KEYCHAIN_ACCOUNT]);
  }
}

export function loadTokenRecord() {
  const raw = readSecret();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("O registro do cofre está corrompido. Rode `dominio auth logout` e conecte novamente.");
  }
}

export function saveTokenRecord(record) {
  writeSecret(JSON.stringify(record));
}
