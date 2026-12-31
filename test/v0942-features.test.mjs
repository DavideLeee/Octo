import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, mkdirSync, symlinkSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { downloadAndVerifyUpdate } from "../src/version.mjs";
import { captureSnapshot, restoreSnapshot } from "../src/snapshots.mjs";
import { listProviders, saveProvider, deleteProvider, providerCatalogEntries } from "../src/providers.mjs";
import { listPlaybooks, savePlaybook, deletePlaybook, getPlaybook } from "../src/playbooks.mjs";
import { listMcpServers, saveMcpServer, toggleMcpServer, deleteMcpServer } from "../src/mcp.mjs";
import { estimateCostUsd } from "../src/invocations.mjs";
import { parseEvent } from "../src/agents.mjs";
import { tokenSummaryText } from "../web/deliverable-view.js";
import { api } from "../src/server.mjs";
import { mobileWorker, mobileScript } from "../auth/mobile.mjs";

function makeTemp(prefix = "octo-v0942-") {
  return mkdtempSync(join(tmpdir(), prefix));
}

test("downloadAndVerifyUpdate verifies SHA256 and rejects tampered or bad URLs", async () => {
  const payload = Buffer.alloc(16000, 0x42);
  const sha = createHash("sha256").update(payload).digest("hex");
  const version = "9.9.9";
  const file = `Octo-${version}-macos-arm64.zip`;
  const base = `https://github.com/DavideLeee/Octo/releases/download/v${version}`;
  const releaseJson = {
    tag_name: `v${version}`,
    draft: false,
    prerelease: false,
    assets: [
      { name: file, browser_download_url: `${base}/${file}` },
      { name: `${file}.sha256`, browser_download_url: `${base}/${file}.sha256` },
    ],
  };

  const goodFetcher = async (url) => {
    if (url.includes("api.github.com")) return new Response(JSON.stringify(releaseJson), { status: 200 });
    if (url.endsWith(".sha256")) return new Response(`${sha}  ${file}\n`, { status: 200 });
    return new Response(payload, { status: 200 });
  };
  const ok = await downloadAndVerifyUpdate({
    fetcher: goodFetcher,
    platform: "darwin",
    local: { current: "0.9.41", latest: "0.9.41", status: "local-current", message: "" },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.version, version);
  assert.equal(ok.sha256, sha);
  assert.equal(existsSync(ok.filePath), true);
  rmSync(ok.filePath, { force: true });

  const badShaFetcher = async (url) => {
    if (url.includes("api.github.com")) return new Response(JSON.stringify(releaseJson), { status: 200 });
    if (url.endsWith(".sha256")) return new Response(`${"0".repeat(64)}  ${file}\n`, { status: 200 });
    return new Response(payload, { status: 200 });
  };
  await assert.rejects(
    () => downloadAndVerifyUpdate({
      fetcher: badShaFetcher,
      platform: "darwin",
      local: { current: "0.9.41", latest: "0.9.41", status: "local-current", message: "" },
    }),
    /SHA256/,
  );

  const evilRelease = structuredClone(releaseJson);
  evilRelease.assets[0].browser_download_url = `https://evil.example/${file}`;
  const evilFetcher = async (url) => {
    if (url.includes("api.github.com")) return new Response(JSON.stringify(evilRelease), { status: 200 });
    return new Response("nope", { status: 404 });
  };
  await assert.rejects(
    () => downloadAndVerifyUpdate({
      fetcher: evilFetcher,
      platform: "darwin",
      local: { current: "0.9.41", latest: "0.9.41", status: "local-current", message: "" },
    }),
    /安装包|更新包/,
  );
});

test("snapshots capture and restore file changes with safety backup", () => {
  const ws = makeTemp("octo-snap-");
  try {
    const f1 = join(ws, "report.md");
    const f2 = join(ws, "added.txt");
    writeFileSync(f1, "version one\n");
    const snap1 = captureSnapshot(ws, "初稿", [f1], { mode: "backup" });
    assert.ok(snap1?.id);
    assert.equal(snap1.fileCount, 1);

    writeFileSync(f1, "version two\n");
    const restored = restoreSnapshot(ws, snap1.id);
    assert.equal(restored.restoredCount >= 1, true);
    assert.equal(readFileSync(f1, "utf8"), "version one\n");
    assert.ok(restored.backup?.id);

    writeFileSync(f2, "brand new\n");
    const snap2 = captureSnapshot(ws, "新增", [f2]);
    assert.ok(snap2?.id);
    const undoneAdd = restoreSnapshot(ws, snap2.id);
    assert.equal(undoneAdd.removedCount >= 1, true);
    assert.equal(existsSync(f2), false);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("providers store keys with 0600, mask keyHint, enforce HTTPS, and expose virtual catalog", () => {
  const dir = makeTemp("octo-prov-");
  try {
    assert.throws(
      () => saveProvider(dir, { id: "custom", base: "http://insecure.example/v1", key: "test-api-key-0123456789abcdef", models: ["m1"] }),
      /HTTPS/,
    );
    const saved = saveProvider(dir, {
      id: "deepseek",
      base: "https://api.deepseek.com",
      key: "test-api-key-0123456789abcdef",
      models: ["deepseek-chat", "deepseek-reasoner"],
      defaultModel: "deepseek-chat",
    });
    assert.equal(saved.configured, true);
    assert.ok(saved.keyHint.includes("…"));
    assert.equal(JSON.stringify(saved).includes("0123456789abcdef"), false);

    const mode = statSync(join(dir, ".api-providers.json")).mode & 0o777;
    if (process.platform !== "win32") assert.equal(mode, 0o600);

    const listed = listProviders(dir);
    assert.equal(listed.find((p) => p.id === "deepseek").configured, true);
    assert.equal(JSON.stringify(listed).includes("0123456789abcdef"), false);

    const cat = providerCatalogEntries(dir);
    assert.equal(cat.length, 1);
    assert.equal(cat[0].id, "api-deepseek");
    assert.equal(cat[0].ready, true);
    assert.equal(cat[0].virtual, true);

    deleteProvider(dir, "deepseek");
    assert.equal(providerCatalogEntries(dir).length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("playbooks provide 5 built-ins and support custom CRUD", () => {
  const dir = makeTemp("octo-pb-");
  try {
    const builtins = listPlaybooks(dir);
    assert.equal(builtins.length, 5);
    assert.ok(getPlaybook(dir, "quant-research"));

    const custom = savePlaybook(dir, {
      name: "我的调研模板",
      desc: "快速竞品对比",
      guidance: "先列对比维度再核查官网数据",
      criteria: ["数据有出处", "结论简洁"],
    });
    assert.ok(custom.id);
    assert.equal(listPlaybooks(dir).length, 6);
    assert.equal(getPlaybook(dir, custom.id).name, "我的调研模板");

    deletePlaybook(dir, custom.id);
    assert.equal(listPlaybooks(dir).length, 5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("mcp discovery redacts secret env values and supports toggle/add/delete", () => {
  const dir = makeTemp("octo-mcp-");
  const fakeHome = makeTemp("octo-home-");
  try {
    writeFileSync(
      join(fakeHome, ".claude.json"),
      JSON.stringify({
        mcpServers: {
          docs: {
            command: "npx",
            args: ["-y", "docs-mcp"],
            env: { SUPER_SECRET_TOKEN: "never-expose-this-value-999" },
          },
        },
      }),
    );
    mkdirSync(join(fakeHome, ".codex"), { recursive: true });
    writeFileSync(
      join(fakeHome, ".codex", "config.toml"),
      `[mcp_servers.search]\ncommand = "uvx"\n`,
    );
    const list = listMcpServers(dir, fakeHome);
    assert.equal(list.length, 2);
    const serialized = JSON.stringify(list);
    assert.equal(serialized.includes("never-expose-this-value-999"), false);
    const docs = list.find((x) => x.name === "docs");
    assert.deepEqual(docs.envKeys, ["SUPER_SECRET_TOKEN"]);

    toggleMcpServer(dir, docs.id, false);
    const afterToggle = listMcpServers(dir, fakeHome);
    assert.equal(afterToggle.find((x) => x.id === docs.id).enabled, false);

    const added = saveMcpServer(dir, { name: "custom-http", url: "https://mcp.example.com/sse?token=hidden" });
    assert.equal(added.ok, true);
    const addedItem = added.servers.find((x) => x.name === "custom-http");
    assert.ok(addedItem);
    assert.equal(addedItem.id, "octo:custom-http");
    assert.equal(addedItem.target.includes("token="), false);
    const afterAdd = listMcpServers(dir, fakeHome);
    const customItem = afterAdd.find((x) => x.name === "custom-http");
    assert.ok(customItem);
    assert.equal(customItem.target.includes("token="), false);

    deleteMcpServer(dir, "octo:custom-http");
    assert.equal(listMcpServers(dir, fakeHome).some((x) => x.name === "custom-http"), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});

test("token/cache extraction and conservative cost estimation", () => {
  const codexState = { text: "", session: "", model: "", events: [] };
  parseEvent("codex", {
    type: "turn.completed",
    usage: { input_tokens: 10000, output_tokens: 2000, cached_input_tokens: 6000 },
  }, codexState);
  assert.deepEqual(codexState.usage, { input: 10000, output: 2000, cached: 6000 });

  const cost = estimateCostUsd("deepseek-chat", { input: 1000000, output: 1000000, cached: 0 });
  assert.equal(typeof cost, "number");
  assert.ok(cost > 0);
  assert.equal(estimateCostUsd("unknown-private-model-xyz", { input: 1000, output: 200 }), null);

  const summary = tokenSummaryText({ input: 10000, output: 2000, cached: 5000, costUsd: 0.1234, reportedCalls: 2 }, false);
  assert.ok(summary.includes("12.0K Tokens"));
  assert.ok(summary.includes("缓存命中 50%"));
  assert.ok(summary.includes("$0.12"));
});

test("server previewFile blocks symlink/traversal and linkPath/unlinkRef manage read-only refs", async () => {
  const dir = makeTemp("octo-srv-");
  const ws = makeTemp("octo-ws-");
  const outside = makeTemp("octo-out-");
  const dispatch = api(dir, {
    catalog: [{ id: "codex", name: "Codex", ready: true, models: ["gpt-5"], efforts: {} }],
    agentModel: () => ({ agent: "codex", model: "gpt-5", base: "agent:codex", source: "agent" }),
    runAgent: async () => ({ text: "{}" }),
  });
  try {
    const created = await dispatch({ action: "new", title: "Preview test", goal: "test", folder: ws, draft: true, agent: "codex", playbookId: "web-build" });
    const pid = created.project.id;
    assert.equal(created.project.playbook.id, "web-build");
    const projectFolder = created.project.workspace.folder;

    const mdFile = join(projectFolder, "summary.md");
    const csvFile = join(projectFolder, "data.csv");
    const secretFile = join(outside, "secret.txt");
    const linkFile = join(projectFolder, "evil-link.txt");
    writeFileSync(mdFile, "# Hello\nWorld\n");
    writeFileSync(csvFile, "colA,colB\n1,2\n");
    writeFileSync(secretFile, "top secret");
    symlinkSync(secretFile, linkFile);

    const mdPreview = await dispatch({ action: "previewFile", id: pid, path: mdFile });
    assert.equal(mdPreview.kind, "markdown");
    assert.ok(mdPreview.content.includes("Hello"));

    const csvPreview = await dispatch({ action: "previewFile", id: pid, path: csvFile });
    assert.equal(csvPreview.kind, "csv");
    assert.deepEqual(csvPreview.rows[1], ["1", "2"]);

    await assert.rejects(async () => dispatch({ action: "previewFile", id: pid, path: secretFile }), /目录/);
    await assert.rejects(async () => dispatch({ action: "previewFile", id: pid, path: linkFile }), /链接/);

    const ref = await dispatch({ action: "linkPath", id: pid, paths: [outside] });
    assert.equal(ref.ok, true);
    assert.equal(ref.linkedRefs.length, 1);
    assert.equal(ref.linkedRefs[0].kind, "dir");

    const unlinked = await dispatch({ action: "unlinkRef", id: pid, refId: ref.linkedRefs[0].id });
    assert.equal(unlinked.linkedRefs.length, 0);

    const pref = await dispatch({ action: "preferencesUI", patch: { notifications: false } });
    assert.equal(pref.preferences.notifications, false);
  } finally {
    dispatch.close?.();
    rmSync(dir, { recursive: true, force: true });
    rmSync(ws, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("mobile PWA worker and script bundle include offline cache and serialized helpers", async () => {
  assert.ok(mobileWorker.includes("octo-mobile-v2"));
  assert.ok(mobileWorker.includes("'/mobile'"));
  assert.ok(mobileScript.includes("octo-mobile-cache-v1"));
  assert.ok(mobileScript.includes("tokenSummaryText"));
  assert.ok(mobileScript.includes("PREVIEWABLE_RE"));
  assert.ok(mobileScript.includes("renderDigestCard"));
  assert.ok(mobileScript.includes("执行路线图"));
  assert.ok(mobileScript.includes("notifyPref"));
  assert.ok(mobileScript.includes("formatExecutor"));
  assert.ok(mobileScript.includes("HARNESS_NAMES"));
  assert.ok(mobileScript.includes("formatModelName"));
  // Execute serialized workflowMarkup + doneMarkup in isolation to guarantee zero ReferenceError
  const vm = await import("node:vm");
  const helperEnd = mobileScript.indexOf("\nconst $=s=>document.querySelector(s)");
  assert.ok(helperEnd > 100);
  const helpersOnly = mobileScript.slice(0, helperEnd) + `
    globalThis.__wf = workflowMarkup({
      workflow:{nodes:[{id:'n1',title:'调研',role:'研究帮手',kind:'task'}],edges:[]},
      workflowProgress:[{nodeId:'n1',state:'running',agent:'codex',model:'gpt-5',modelReported:true}],
      state:'running',
    });
    globalThis.__dn = doneMarkup({
      remote:true,state:'done',
      coreSummary:{text:'一切顺利'},
      deliverables:{primary:[],remaining:[],groups:[]},
    });
  `;
  const ctx = {};
  vm.runInNewContext(helpersOnly, ctx);
  assert.match(ctx.__wf, /Codex · gpt-5/);
  assert.match(ctx.__dn, /一切顺利/);
});

test("relay validates and accepts mobile settings command for project details", async (t) => {
  const { createAuthService } = await import("../auth/service.mjs");
  const s = createAuthService({ origin: "http://127.0.0.1:8787", secret: "settings-test-secret-1234567890123456", relayEnabled: true });
  t.after(() => s.close());
  const { DatabaseSync } = await import("node:sqlite");
  // Exercise via desktop flow + relay HTTP endpoints
  const sent = [];
  const s2 = createAuthService({ origin: "http://127.0.0.1:8787", secret: "settings-test-secret-1234567890123456", relayEnabled: true, sendEmail: async m => sent.push(m) });
  t.after(() => s2.close());
  const postJson = (p, body, token) => s2.handle(new Request("http://127.0.0.1:8787" + p, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body) }));
  const st = await (await postJson("/v1/desktop/start", {})).json();
  const lr = await s2.handle(new Request(st.url));
  const cookie = lr.headers.get("set-cookie").split(";")[0];
  const csrf = (await lr.text()).match(/name="csrf" value="([^"]+)"/)[1];
  const id = new URL(st.url).searchParams.get("session");
  await s2.handle(new Request("http://127.0.0.1:8787/login/email", { method: "POST", headers: { origin: "http://127.0.0.1:8787", cookie, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ id, csrf, email: "m@example.test" }) }));
  await s2.handle(new Request("http://127.0.0.1:8787/login/verify", { method: "POST", headers: { origin: "http://127.0.0.1:8787", cookie, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ id, csrf, code: sent[0].code }) }));
  const { token } = await (await postJson("/v1/desktop/poll", { id: st.id, poll: st.poll })).json();
  const dev = { device: "desk-device-1", secret: "d".repeat(40), name: "Mac" };
  assert.equal((await postJson("/v1/relay/register", { ...dev, kind: "desktop" }, token)).status, 200);
  const created = await postJson("/v1/relay/create", { ...dev, project: "proj-settings-1", snapshot: { title: "Demo", description: "Old desc", goal: "g", state: "paused", chat: [], plan: [], chatStyle: { length: 1, depth: 1 }, agentsSummary: { core: { agent: "codex", model: "gpt-5" }, subs: [] } } }, token);
  assert.equal(created.status, 200);
  const createdJson = await created.json();
  assert.equal(createdJson.project.snapshot.description, "Old desc");
  assert.equal(createdJson.project.snapshot.agentsSummary.core.agent, "codex");
  // Malformed JSON rejected with 400
  const bad = await postJson("/v1/relay/command", { ...dev, project: "proj-settings-1", command: "cmd-bad-json-1", action: "settings", text: "{bad" }, token);
  assert.equal(bad.status, 400);
  // Valid JSON accepted
  const ok = await postJson("/v1/relay/command", { ...dev, project: "proj-settings-1", command: "cmd-ok-json-1", action: "settings", text: JSON.stringify({ title: "New Title", description: "New desc", mode: "step", chatStyle: { length: 2, depth: 3 } }) }, token);
  assert.equal(ok.status, 200);
  const polled = await (await postJson("/v1/relay/poll", { ...dev, project: "proj-settings-1" }, token)).json();
  assert.equal(polled.commands[0].action, "settings");
});
