import { spawn, spawnSync } from "node:child_process";

export function run(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: "utf8",
    stdio: options.interactive ? "inherit" : "pipe",
    shell: false,
    ...options,
  });
}

export function commandExists(command) {
  const probe = process.platform === "win32"
    ? run("where.exe", [command])
    : run("sh", ["-lc", `command -v ${JSON.stringify(command)}`]);
  return probe.status === 0;
}

export function openBrowser(url) {
  let child;
  if (process.platform === "win32") {
    child = spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], { detached: true, stdio: "ignore" });
  } else if (process.platform === "darwin") {
    child = spawn("open", [url], { detached: true, stdio: "ignore" });
  } else {
    child = spawn("xdg-open", [url], { detached: true, stdio: "ignore" });
  }
  child.on("error", () => {});
  child.unref();
}

export function outputOf(result) {
  return `${result.stdout || ""}${result.stderr || ""}`.trim();
}
