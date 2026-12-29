import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { resolveLaunchSpec, agentSpawnEnv } from "../src/agents.mjs";
import { findWindowsBrowser, windowsDataDir, browserLaunchArgs, windowsNodeExecutable } from "../windows/launch.mjs";

test("Windows agent launch spec wraps .cmd/.bat safely and spawns .exe directly", () => {
  const cmdSpec = resolveLaunchSpec("C:\\Users\\demo\\AppData\\Roaming\\npm\\codex.cmd", ["exec", "--json"], "win32", { ComSpec: "C:\\Windows\\System32\\cmd.exe" });
  assert.equal(cmdSpec.command, "C:\\Windows\\System32\\cmd.exe");
  assert.deepEqual(cmdSpec.args.slice(0, 4), ["/d", "/s", "/c", "C:\\Users\\demo\\AppData\\Roaming\\npm\\codex.cmd"]);
  assert.equal(cmdSpec.windowsHide, true);

  const exeSpec = resolveLaunchSpec("C:\\Tools\\codex.exe", ["exec"], "win32", {});
  assert.equal(exeSpec.command, "C:\\Tools\\codex.exe");
  assert.deepEqual(exeSpec.args, ["exec"]);
  assert.equal(exeSpec.windowsHide, true);

  const env = agentSpawnEnv("win32", { LOCALAPPDATA: "C:\\Users\\demo\\AppData\\Local", PATH: "C:\\Windows", SECRET_KEY: "should-not-leak" });
  assert.equal(env.LOCALAPPDATA, "C:\\Users\\demo\\AppData\\Local");
  assert.equal(env.SECRET_KEY, undefined);
});

test("Windows launcher detects Edge/Chrome and isolates data directory", () => {
  const foundEdge = findWindowsBrowser(
    { "ProgramFiles(x86)": "C:\\Program Files (x86)", LOCALAPPDATA: "C:\\Users\\u\\AppData\\Local" },
    (p) => p.endsWith("msedge.exe"),
  );
  assert.match(foundEdge, /msedge\.exe$/);

  const foundChrome = findWindowsBrowser(
    { ProgramFiles: "C:\\Program Files" },
    (p) => p.endsWith("chrome.exe"),
  );
  assert.match(foundChrome, /chrome\.exe$/);

  assert.equal(windowsDataDir({ LOCALAPPDATA: "/tmp/localapp" }, "/tmp/home"), join("/tmp/localapp", "Octo", "Projects"));
  assert.equal(windowsNodeExecutable("C:\\Apps\\Octo", "C:\\fallback\\node.exe", (p) => p.endsWith(join("runtime", "node.exe"))), join("C:\\Apps\\Octo", "runtime", "node.exe"));
  assert.equal(windowsNodeExecutable("C:\\Apps\\Octo", "C:\\fallback\\node.exe", () => false), "C:\\fallback\\node.exe");
  const args = browserLaunchArgs("http://127.0.0.1:1234/#tok", "/tmp/profile");
  assert.ok(args.includes("--app=http://127.0.0.1:1234/#tok"));
  assert.ok(args.includes("--user-data-dir=/tmp/profile"));
});
