import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, statSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EventEmitter } from "node:events";
import { findBrowserBinary, findHtmlEntry, captureWebPreview } from "../src/web-preview.mjs";
import { runAgent } from "../src/agents.mjs";
import { Engine } from "../src/engine.mjs";

function mkTmp(t, prefix = "octo-wp-") {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("findHtmlEntry resolves priority and blocks path traversal", (t) => {
  const root = mkTmp(t);
  assert.equal(findHtmlEntry(root), null);

  mkdirSync(join(root, "dist"));
  writeFileSync(join(root, "dist", "index.html"), "<h1>dist</h1>");
  assert.equal(findHtmlEntry(root), "dist/index.html");

  writeFileSync(join(root, "about.html"), "<h1>about</h1>");
  assert.equal(findHtmlEntry(root), "about.html");

  writeFileSync(join(root, "index.html"), "<h1>root</h1>");
  assert.equal(findHtmlEntry(root), "index.html");
  assert.equal(findHtmlEntry(root, "dist/index.html"), "dist/index.html");

  const outside = mkTmp(t, "octo-wp-out-");
  writeFileSync(join(outside, "secret.html"), "<h1>secret</h1>");
  assert.equal(findHtmlEntry(root, "../" + outside.split("/").at(-1) + "/secret.html"), null);
  assert.equal(findHtmlEntry(root, join(outside, "secret.html")), null);
});

test("runAgent attaches -i image flags on fresh codex exec and omits on resume", async (t) => {
  const cwd = mkTmp(t);
  const img = join(cwd, "shot.png");
  writeFileSync(img, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  const calls = [];
  const fakeLaunch = (cmd, args) => {
    calls.push({ cmd, args });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.stderr.setEncoding = () => {};
    child.stdin = { end: () => {}, on: () => {} };
    child.pid = 0;
    queueMicrotask(() => {
      child.stdout.emit("data", JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "ok" } }) + "\n");
      child.stdout.emit("data", JSON.stringify({ type: "turn.completed" }) + "\n");
      child.emit("close", 0);
    });
    return child;
  };

  await runAgent({
    id: "codex",
    cwd,
    prompt: "inspect screenshot",
    signal: new AbortController().signal,
    images: [img, join(cwd, "missing.png")],
    launch: fakeLaunch,
    executable: process.execPath,
  });
  const freshArgs = calls[0].args;
  const idx = freshArgs.indexOf("-i");
  assert.ok(idx > 0, "expected -i flag on fresh codex exec");
  assert.equal(freshArgs[idx + 1], img);

  await runAgent({
    id: "codex",
    cwd,
    session: "sess-12345",
    prompt: "resume",
    signal: new AbortController().signal,
    images: [img],
    launch: fakeLaunch,
    executable: process.execPath,
  });
  assert.equal(calls[1].args.includes("-i"), false, "expected no -i flag on codex resume");
});

test("superStep captures HTML preview and injects screenshots into Core", async (t) => {
  const dataDir = mkTmp(t);
  const workDir = mkTmp(t);
  writeFileSync(join(workDir, "index.html"), "<!doctype html><title>Demo</title><h1>Hello</h1>");
  const fakeShot = join(workDir, "fake-desktop.png");
  writeFileSync(fakeShot, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  let previewCalls = 0;
  let coreReceivedImages = null;
  let coreReceivedPreview = null;

  const e = new Engine(dataDir, {
    wait: 1,
    captureWebPreview: async ({ dir, entry, outputDir }) => {
      previewCalls++;
      return {
        ok: true,
        entry,
        outputDir,
        time: Date.now(),
        screenshots: [{ name: "desktop-top", viewport: "desktop", width: 1440, height: 900, fullPage: false, path: fakeShot }],
        viewports: { desktop: { horizontalOverflow: false, consoleErrors: [], brokenImages: [] } },
      };
    },
  });

  e.runAgent = async (req) => {
    if (req.prompt.includes("唯一项目负责人")) {
      coreReceivedImages = req.images;
      const payload = JSON.parse(req.prompt.slice(req.prompt.lastIndexOf("\n") + 1));
      coreReceivedPreview = payload.webPreview;
      return {
        text: JSON.stringify({
          decision: "wait",
          reason: "已看到真实渲染截图",
          doneSummary: "完成首屏核验",
          planSummary: "等待确认下一步美化方向",
        }),
      };
    }
    throw Error("unexpected role call");
  };

  const roles = {
    core: { agent: "codex", model: "" },
    dispatcher: { agent: "codex", model: "" },
    chat: null,
    helpers: [{ agent: "codex", model: "" }],
    retries: 2,
    preference: "质量",
  };
  const p = e.create({ goal: "优化页面视觉", folder: workDir, roles, draft: true }, { agent: "codex", model: "Codex", base: "agent:codex", source: "agent" });
  writeFileSync(join(p.workspace.folder, "index.html"), "<!doctype html><title>Demo</title><h1>Hello</h1>");
  e.act(p.id, { action: "start", rev: p.rev }, { agent: "codex", model: "Codex", base: "agent:codex", source: "agent" });
  for (let i = 0; i < 60 && p.state === "running"; i++) {
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.equal(previewCalls >= 1, true);
  assert.ok(coreReceivedPreview?.ok, "Core snapshot should include webPreview");
  assert.deepEqual(coreReceivedImages, [fakeShot]);
});

test("captureWebPreview renders desktop & mobile screenshots and captures diagnostics in real browser", async (t) => {
  const browser = findBrowserBinary();
  if (!browser) return t.skip("No local Chrome/Edge binary installed");

  const dir = mkTmp(t);
  const out = join(dir, ".preview");
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Octo Preview Test</title>
    <style>body{margin:0;height:1400px;background:#faf9f5} .wide{width:700px;height:60px;background:#c96442}</style></head>
    <body><h1>Preview OK</h1><div class="wide"></div><img src="./missing.png">
    <script>console.error("simulated-preview-error");</script></body></html>`,
  );

  const report = await captureWebPreview({ dir, outputDir: out, timeoutMs: 25000 });
  assert.equal(report.ok, true, report.error);
  assert.equal(report.entry, "index.html");
  assert.equal(report.screenshots.length, 4);
  for (const s of report.screenshots) {
    assert.ok(existsSync(s.path), `missing ${s.path}`);
    assert.ok(statSync(s.path).size > 1024, `tiny screenshot ${s.path}`);
  }
  assert.equal(report.viewports.desktop.horizontalOverflow, false);
  assert.equal(report.viewports.mobile.horizontalOverflow, true);
  assert.ok(report.viewports.desktop.brokenImages.includes("./missing.png"));
  assert.ok(report.viewports.desktop.consoleErrors.some((e) => e.includes("simulated-preview-error")));
  assert.ok(existsSync(join(out, "preview-report.json")));
});
