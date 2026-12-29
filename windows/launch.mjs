// Windows desktop launcher: starts the local Octo backend and opens a standalone Edge/Chrome App window.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export function findWindowsBrowser(env = process.env, exists = existsSync) {
  const roots = [
    env["ProgramFiles(x86)"],
    env.ProgramFiles,
    env.LOCALAPPDATA,
  ].filter(Boolean);
  const candidates = [];
  for (const r of roots) {
    candidates.push(join(r, "Microsoft", "Edge", "Application", "msedge.exe"));
    candidates.push(join(r, "Google", "Chrome", "Application", "chrome.exe"));
  }
  return candidates.find((p) => exists(p)) || null;
}

export function windowsDataDir(env = process.env, home = homedir()) {
  const local = env.LOCALAPPDATA || join(home, "AppData", "Local");
  return join(local, "Octo", "Projects");
}

export function browserLaunchArgs(url, profileDir) {
  return [
    `--app=${url}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1220,795",
    "--no-first-run",
    "--no-default-browser-check",
  ];
}

export function windowsNodeExecutable(root, execPath = process.execPath, exists = existsSync) {
  const bundled = join(root, "runtime", "node.exe");
  return exists(bundled) ? bundled : execPath;
}

async function main() {
  const major = Number(process.versions.node.split(".")[0]);
  const minor = Number(process.versions.node.split(".")[1]);
  if (major < 22 || (major === 22 && minor < 18)) {
    throw Error("Octo requires Node.js 22.18 or newer. Current: " + process.versions.node);
  }
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dataDir = windowsDataDir();
  const profileDir = join(dataDir, "..", "AppWindow");
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(profileDir, { recursive: true });

  const server = spawn(windowsNodeExecutable(root), [join(root, "src", "server.mjs")], {
    cwd: root,
    env: { ...process.env, OCTO_DESKTOP: "1", OCTO_HOME: dataDir },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  const url = await new Promise((resolve, reject) => {
    let out = "", err = "";
    const timer = setTimeout(() => reject(Error("Timed out starting Octo backend: " + err)), 15000);
    server.stdout.setEncoding("utf8");
    server.stdout.on("data", (chunk) => {
      out += chunk;
      const line = out.split(/\r?\n/).find((l) => l.startsWith("http://127.0.0.1:"));
      if (line) { clearTimeout(timer); resolve(line.trim()); }
    });
    server.stderr.setEncoding("utf8");
    server.stderr.on("data", (chunk) => { err += chunk; });
    server.once("exit", (code) => {
      clearTimeout(timer);
      reject(Error("Octo backend exited (" + code + "): " + err));
    });
  });

  const browser = findWindowsBrowser();
  const stopAll = () => {
    try { server.kill("SIGTERM"); } catch {}
    setTimeout(() => process.exit(0), 200).unref();
  };
  process.on("SIGINT", stopAll);
  process.on("SIGTERM", stopAll);

  if (browser) {
    const win = spawn(browser, browserLaunchArgs(url, profileDir), {
      detached: false,
      stdio: "ignore",
      windowsHide: false,
    });
    win.once("exit", stopAll);
    win.once("error", stopAll);
  } else {
    spawn("cmd.exe", ["/c", "start", "", url], { windowsHide: true, stdio: "ignore" });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
