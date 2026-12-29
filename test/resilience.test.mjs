import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { Engine } from "../src/engine.mjs";
import { superStep } from "../src/super.mjs";
import { runAgent, classifyError } from "../src/agents.mjs";

const dir = (t) => {
  const p = realpathSync(mkdtempSync(join(tmpdir(), "octo-resilience-")));
  t.after(() => rmSync(p, { recursive: true, force: true }));
  return p;
};
const localCodex = { agent: "codex", model: "Codex", base: "agent:codex", source: "agent" };
const roleConfig = {
  core: { agent: "codex", model: "" },
  dispatcher: { agent: "dsh", model: "" },
  chat: null,
  helpers: [
    { agent: "opencode", model: "" },
    { agent: "workbuddy", model: "" },
  ],
  retries: 3,
  preference: "质量",
};
async function settled(p, ms = 4000) {
  const end = Date.now() + ms;
  while (["running", "pausing", "queued"].includes(p.state) && Date.now() < end) await delay(10);
}

test("Super Agent auto-retries transient network interruption and malformed JSON, tracking usage and memoryLog", async (t) => {
  const e = new Engine(dir(t), { wait: 1, retryMs: 12 });
  let phase = 0, netGlitch = 0, jsonGlitch = 0;
  e.runAgent = async (r) => {
    if (r.prompt.includes("你是 Octo 唯一项目负责人")) {
      if (netGlitch === 0) {
        netGlitch++;
        throw Object.assign(Error("fetch failed: ECONNRESET"), { octoError: "transient" });
      }
      if (jsonGlitch === 0) {
        jsonGlitch++;
        return { text: "抱歉，刚才没按 JSON 格式回复。" };
      }
      phase++;
      if (phase === 1) return { text: JSON.stringify({ decision: "task", reason: "启动核心计算", task: "输出报告", memory: "保持口径一致" }) };
      if (phase === 2) return { text: JSON.stringify({ decision: "accept", reason: "核对通过", doneSummary: "完成核对", memory: "已验收初稿" }) };
      return { text: JSON.stringify({ decision: "done", reason: "交付完成", doneSummary: "最终成果完成" }) };
    }
    if (r.prompt.includes("你只负责选择临时帮手")) {
      return { text: JSON.stringify({ index: 0, reason: "默认选择", brief: "生成报告" }) };
    }
    writeFileSync(join(r.cwd, "report.md"), "ok");
    return { text: JSON.stringify({ summary: "报告已生成" }) };
  };
  const p = e.create({ goal: "长周期稳健测试", folder: dir(t), roles: roleConfig, limit: 30 }, localCodex);
  await settled(p);
  assert.equal(p.state, "done");
  assert.equal(p.accepted.length, 1);
  assert.ok(p.usage.retries >= 2);
  assert.ok(p.usage.core >= 3);
  assert.ok(p.memoryLog.some((m) => m.decision === "accept"));
  assert.ok(p.memoryLog.some((m) => m.decision === "done"));
  assert.ok(p.events.some((ev) => /自动重试/.test(ev.text)));
  assert.ok(p.events.some((ev) => /非标准格式/.test(ev.text)));
});

test("Sub Agent quota exhaustion triggers cooldown so Dispatcher switches helper; Core quota exhaustion pauses cleanly as waiting", async (t) => {
  const d = dir(t);
  const e = new Engine(d, { wait: 1, retryMs: 10, cooldownMs: 60000 });
  const dispatchPrompts = [];
  let coreCalls = 0, subCalls = 0;
  e.runAgent = async (r) => {
    if (r.prompt.includes("你是 Octo 唯一项目负责人")) {
      coreCalls++;
      if (coreCalls === 1) return { text: JSON.stringify({ decision: "task", reason: "派发任务", task: "验证数据" }) };
      if (coreCalls === 2) return { text: JSON.stringify({ decision: "accept", reason: "验收通过" }) };
      throw Object.assign(Error("429 rate limit exceeded"), { octoError: "quota" });
    }
    if (r.prompt.includes("你只负责选择临时帮手")) {
      dispatchPrompts.push(r.prompt);
      const data = JSON.parse(r.prompt.split("\n").at(-1));
      const chosen = data.candidates.find((c) => !c.coolingDown) || data.candidates[0];
      return { text: JSON.stringify({ index: chosen.index, reason: "避开冷却候选", brief: "执行验证" }) };
    }
    subCalls++;
    if (r.id === "opencode") {
      throw Object.assign(Error("quota exhausted 429"), { octoError: "quota" });
    }
    writeFileSync(join(r.cwd, "verified.txt"), "42");
    return { text: JSON.stringify({ summary: "由 workbuddy 成功交付" }) };
  };
  const p = e.create({ goal: "额度切换测试", folder: dir(t), roles: roleConfig, limit: 30 }, localCodex);
  await settled(p);
  assert.equal(subCalls, 2);
  assert.equal(dispatchPrompts.length, 2);
  assert.match(dispatchPrompts[1], /"coolingDown":true/);
  assert.equal(p.accepted.length, 1);
  // Final Core hit quota -> paused cleanly as waiting (not error)
  assert.equal(p.state, "waiting");
  assert.match(p.events.at(-1).text, /额度不足|限流/);
  // Stats persisted across engine restarts
  const reopened = new Engine(d, { wait: 1 });
  const stats = reopened.dispatchStatsSnapshot();
  assert.equal(stats["opencode::"].quotaHits, 1);
  assert.equal(stats["workbuddy::"].accepted, 1);
});

test("Partial parallel batch retry reuses succeeded branch files and only re-runs failed branch", async (t) => {
  const root = dir(t);
  const e = new Engine(dir(t), { wait: 1, retryMs: 10 });
  const ranRoles = [];
  let failBOnce = true;
  const flow = {
    nodes: [
      { id: "a", title: "因子实验 A", kind: "task", role: "实验员 A", purpose: "测试 A", criteria: "A 文件", maxRuns: 3 },
      { id: "b", title: "反证审查 B", kind: "task", role: "独立审查员", purpose: "审查 B", criteria: "B 文件", maxRuns: 3 },
      { id: "gate", title: "Core 评审", kind: "decision", role: "Core", purpose: "评审", criteria: "均通过", maxRuns: 1 },
    ],
    edges: [
      { from: "a", to: "gate", kind: "next", label: "" },
      { from: "b", to: "gate", kind: "next", label: "" },
    ],
  };
  let coreTurn = 0;
  e.runAgent = async (r) => {
    if (r.prompt.includes("你是 Octo 唯一项目负责人")) {
      coreTurn++;
      if (coreTurn === 1) {
        return { text: JSON.stringify({ decision: "task", reason: "并行验证", workflow: flow, tasks: [{ nodeId: "a", task: "跑 A" }, { nodeId: "b", task: "跑 B" }] }) };
      }
      if (coreTurn === 2) {
        return { text: JSON.stringify({ decision: "reject", reason: "B 分支失败，请重试失败分支" }) };
      }
      return { text: JSON.stringify({ decision: "accept", reason: "两分支均成功", artifacts: [{ file: "a.md", title: "A 成果", purpose: "A", evidence: "ok", primary: true }] }) };
    }
    if (r.prompt.includes("你只负责为指定业务角色")) {
      return { text: JSON.stringify({ index: 0, reason: "合适", brief: "执行" }) };
    }
    const isB = r.prompt.includes("独立审查员");
    ranRoles.push(isB ? "B" : "A");
    if (isB && failBOnce) {
      failBOnce = false;
      throw Error("模拟业务脚本错误");
    }
    writeFileSync(join(r.cwd, isB ? "b.md" : "a.md"), "ok");
    return { text: JSON.stringify({ summary: (isB ? "B" : "A") + " 成功交付" }) };
  };
  const p = e.create({ goal: "并行恢复测试", folder: root, roles: roleConfig, limit: 30, draft: true }, localCodex);
  let step = p.steps[0];
  const sig = new AbortController().signal;
  // Core -> batch (A ok, B fails) -> Core (reject) -> batch (A reused, B re-runs & succeeds) -> Core (accept)
  for (let i = 0; i < 5; i++) {
    const out = await superStep(e, p, step, sig);
    step = out.insert[0];
  }
  assert.deepEqual(ranRoles, ["A", "B", "B"]);
  assert.equal(p.accepted.length, 1);
  assert.equal(p.workflowProgress.findLast((x) => x.nodeId === "gate")?.state, "passed");
});

test("Restart recovery, legacy schema migration, state pruning, and pinned-first queue", async (t) => {
  const dataDir = dir(t);
  const workDir = dir(t);
  // Write a legacy v0.6-style project JSON missing newer fields plus a running project with bloated events.
  const legacyId = "legacy-project-001";
  writeFileSync(
    join(dataDir, legacyId + ".json"),
    JSON.stringify({ id: legacyId, title: "旧版项目", goal: "旧目标", state: "paused", cursor: 0 }),
    { mode: 0o600 },
  );
  const interruptedId = "interrupted-project-002";
  const keptFile = join(workDir, "kept.md");
  writeFileSync(keptFile, "valid output");
  const manyEvents = Array.from({ length: 620 }, (_, i) => ({ time: i, text: "ev " + i, type: "note" }));
  const manyProgress = [
    { nodeId: "n1", state: "accepted", time: 1 },
    ...Array.from({ length: 340 }, (_, i) => ({ nodeId: "n2", state: "running", time: i + 2 })),
  ];
  writeFileSync(
    join(dataDir, interruptedId + ".json"),
    JSON.stringify({
      id: interruptedId,
      title: "中断恢复项目",
      goal: "跨日运行",
      state: "running",
      cursor: 0,
      steps: [{ title: "Core · 验收", kind: "core" }],
      events: manyEvents,
      workflowProgress: manyProgress,
      delivery: { request: "r", summary: "s", files: [keptFile] },
      roles: roleConfig,
    }),
    { mode: 0o600 },
  );

  const e = new Engine(dataDir, { wait: 1, maxProjects: 1 });
  const legacy = e.items.get(legacyId);
  assert.ok(Array.isArray(legacy.events));
  assert.ok(Array.isArray(legacy.chat));
  assert.ok(legacy.usage && typeof legacy.usage.core === "number");

  const recovered = e.items.get(interruptedId);
  assert.equal(recovered.state, "paused");
  assert.equal(recovered.interrupted.from, "running");
  assert.ok(recovered.delivery); // intact delivery preserved
  assert.equal(recovered.events.length, 500);
  assert.ok(recovered.archivedEvents >= 120);
  // Pruning kept the early accepted entry!
  assert.ok(recovered.workflowProgress.some((x) => x.nodeId === "n1" && x.state === "accepted"));

  // Verify pinned-first priority queue order
  let releaseFirst;
  const startedOrder = [];
  e.runAgent = async (r) => {
    if (r.prompt.includes("项目一")) {
      startedOrder.push("一");
      return new Promise((res) => (releaseFirst = res));
    }
    startedOrder.push(r.prompt.includes("置顶项目") ? "置顶" : "普通");
    return { text: JSON.stringify({ decision: "wait", reason: "ok" }) };
  };
  const p1 = e.create({ goal: "项目一", folder: workDir, roles: roleConfig }, localCodex);
  const pNormal = e.create({ goal: "普通项目", folder: workDir, roles: roleConfig }, localCodex);
  const pPinned = e.create({ goal: "置顶项目", folder: workDir, roles: roleConfig, draft: true }, localCodex);
  e.act(pPinned.id, { action: "preferences", pin: true, rev: pPinned.rev }, localCodex);
  e.act(pPinned.id, { action: "start", rev: pPinned.rev }, localCodex);
  assert.equal(e.queuePosition(pPinned.id), 1);
  assert.equal(e.queuePosition(pNormal.id), 2);
  releaseFirst({ text: JSON.stringify({ decision: "wait", reason: "done1" }) });
  await settled(p1);
  await settled(pPinned);
  await settled(pNormal);
  assert.deepEqual(startedOrder, ["一", "置顶", "普通"]);
});

test("runAgent watchdog timeout cleanly aborts a hung agent process with transient TimeoutError", async (t) => {
  assert.equal(classifyError("429 Too Many Requests").kind, "quota");
  assert.equal(classifyError("ECONNRESET socket hang up").kind, "transient");
  const cwd = dir(t);
  let killed = false;
  const fakeLaunch = () => {
    const child = new EventEmitter();
    child.pid = 0; // avoid killing real pgid in mock
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.stderr.setEncoding = () => {};
    child.stdin = Object.assign(new EventEmitter(), { end() {} });
    // Simulate process exiting once timeout triggers stop()
    setTimeout(() => {
      killed = true;
      child.emit("close", null);
    }, 60);
    return child;
  };
  await assert.rejects(
    runAgent({
      id: "codex",
      cwd,
      prompt: "hang",
      signal: new AbortController().signal,
      progress: () => {},
      launch: fakeLaunch,
      executable: process.execPath,
      timeoutMs: 25,
    }),
    (err) => err.octoError === "transient" && err.name === "TimeoutError",
  );
  assert.equal(killed, true);
});
