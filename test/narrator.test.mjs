import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { EventEmitter } from "node:events";
import { api } from "../src/server.mjs";
import { runAgent } from "../src/agents.mjs";
import { normalizeChatStyle, chatStyleGuidance, applyNarration } from "../src/narrator.mjs";
import { doneMarkup } from "../web/deliverable-view.js";

function dir(t) {
  const d = mkdtempSync(join(tmpdir(), "octo-narrator-test-"));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
}

const mockCatalog = ["codex", "dsh", "opencode", "workbuddy"].map((id) => ({ id, ready: true, models: [] }));

test("chatStyle defaults to 1/1 (简短 + 大白话) and clamps out-of-range values", () => {
  assert.deepEqual(normalizeChatStyle(), { length: 1, tone: 1 });
  assert.deepEqual(normalizeChatStyle({ length: 9, tone: -1 }), { length: 1, tone: 1 });
  assert.deepEqual(normalizeChatStyle({ length: 3, tone: 2 }), { length: 3, tone: 2 });
  assert.match(chatStyleGuidance({ length: 1, tone: 1 }), /第1档·简短/);
  assert.match(chatStyleGuidance({ length: 1, tone: 1 }), /第1档·大白话/);
  assert.match(chatStyleGuidance({ length: 3, tone: 3 }), /第3档·详尽/);
  assert.match(chatStyleGuidance({ length: 3, tone: 3 }), /第3档·专业/);
});

test("Chat Agent narrates Done/Plan asynchronously on Core milestones, honors style sliders, and supports in-chat rewrite without touching Core ledger", async (t) => {
  const root = dir(t);
  const prompts = [];
  const effortCalls=[];
  let coreRound = 0;
  const dispatch = api(root, {
    wait: 1,
    catalog: mockCatalog.map(x=>x.id==="codex"?{...x,models:["model-a"],efforts:{"model-a":["high"]}}:x),
    runAgent: async (r) => {
      prompts.push(r.prompt);
      effortCalls.push([r.prompt.includes("你是 Octo 唯一项目负责人"),r.effort]);
      if (r.prompt.includes("Done 与 Plan 对外汇报人")) {
        const input = JSON.parse(r.prompt.slice(r.prompt.lastIndexOf("\n") + 1));
        if (input.style.tone === 3 && input.style.length === 3) {
          return {
            text: JSON.stringify({
              doneSummary: "已完成收益对比测算并经过复核验证，输出主报告。",
              highlights: ["主报告 report.md 经定量核验通过"],
              attention: "无需干预，全部里程碑已闭环",
              planSummary: "后续无待执行节点，项目已进入终态验收归档。",
            }),
            reportedModel: "mock-chat",
          };
        }
        return {
          text: JSON.stringify({
            doneSummary: "东西已经算好了，报告也检查过没问题，你可以直接看结果了。",
            highlights: ["两周金额对比表已经算完核对好了"],
            attention: "不用你管，基本收尾了",
            planSummary: "目前已经做完核心部分，正在做最后收尾。",
          }),
          reportedModel: "mock-chat",
        };
      }
      if (r.prompt.includes("你是只读项目对话助手")) {
        return {
          text: '好的，我已经按大白话帮你改写好了。<octo_summary>{"doneSummary":"一句话：报告做好了，数据核对无误。","highlights":["主报告已出炉"],"attention":"不用你管，已完工","planSummary":"活已经干完，随时可以查看成果。"}</octo_summary>',
          reportedModel: "mock-chat",
        };
      }
      if (r.prompt.includes("你是 Octo 唯一项目负责人")) {
        coreRound++;
        if (coreRound === 1) {
          return {
            text: JSON.stringify({
              decision: "task",
              reason: "执行计算",
              task: "生成 report.md",
              plan: ["完成报告"],
              doneSummary: "尚未完成",
              planSummary: "正在生成报告",
            }),
          };
        }
        if (coreRound === 2) {
          return {
            text: JSON.stringify({
              decision: "accept",
              reason: "核对无误",
              artifacts: [{ file: "report.md", title: "最终报告", purpose: "汇总对比", evidence: "已核对数据", primary: true }],
              doneSummary: "Core 工程验收通过 report.md",
              planSummary: "准备结束",
            }),
          };
        }
        return {
          text: JSON.stringify({
            decision: "done",
            reason: "全部完成",
            doneSummary: "Core 结束项目",
            planSummary: "无剩余阶段",
          }),
        };
      }
      if (r.prompt.includes("你只负责选择")) {
        return { text: JSON.stringify({ index: 0, reason: "测试", brief: "写入报告" }) };
      }
      writeFileSync(join(r.cwd, "report.md"), "# Report\nOK");
      return { text: JSON.stringify({ summary: "已写入 report.md" }) };
    },
  });
  t.after(() => dispatch.close?.());

  const created = dispatch({
    action: "new",
    title: "测试通俗汇报",
    goal: "统计两周数据并写报告",
    folder: root,
    agent: "codex",
    draft: true,
    roles: {
      core: { agent: "codex", model: "model-a", effort:"high" },
      dispatcher: { agent: "codex", model: "" },
      chat: { agent: "codex", model: "" },
      helpers: [{ agent: "codex", model: "" }],
      retries: 2,
      preference: "质量",
    },
  }).project;
  assert.deepEqual(created.chatStyle, { length: 1, tone: 1 });

  dispatch({ action: "start", id: created.id, rev: created.rev });
  for (let i = 0; i < 80; i++) {
    await wait(25);
    const cur = dispatch({ action: "get", id: created.id }).project;
    if (cur.state === "done" && cur.coreSummary?.narrator) break;
  }
  await wait(80);
  const doneView = dispatch({ action: "get", id: created.id }).project;
  assert.equal(doneView.state, "done");
  assert.equal(doneView.accepted.length, 1);
  assert.ok(effortCalls.some(([core])=>core));
  for(const [core,level] of effortCalls)assert.equal(level,core?"high":undefined);
  assert.ok(doneView.identity.recent.some(r=>r.role==="Core Agent"&&r.effort==="high"));
  assert.match(doneView.coreSummary.text, /不用你管|报告也检查过没问题|你可以直接看结果/);
  assert.match(doneView.corePlanSummary.text, /核心部分|最后收尾/);
  assert.match(doneMarkup(doneView), /不用你管，基本收尾了/);

  // Adjusting the sliders triggers a fresh re-narration immediately (narrating=true) without breaking ledger
  const updated = dispatch({ action: "projectSettings", id: created.id, rev: doneView.rev, chatStyle: { length: 3, tone: 3 } }).project;
  assert.equal(updated.narrating, true);
  assert.match(doneMarkup(updated), /正在按新风格重写总结/);
  for (let i = 0; i < 40 && dispatch({ action: "get", id: created.id }).project.narrating; i++) await wait(20);
  const proView = dispatch({ action: "get", id: created.id }).project;
  assert.equal(proView.narrating, false);
  assert.deepEqual(proView.chatStyle, { length: 3, tone: 3 });
  assert.match(proView.coreSummary.text, /收益对比测算/);
  assert.match(proView.corePlanSummary.text, /终态验收归档/);

  // Chat rewrite via <octo_summary> strips hidden tag from chat bubble and updates Done & Plan
  dispatch({ action: "chat", id: created.id, rev: proView.rev, text: "帮我用大白话重写一下 Done 和 Plan", ask: true });
  await wait(120);
  const afterChat = dispatch({ action: "get", id: created.id }).project;
  const lastReply = afterChat.chat.at(-1).text;
  assert.doesNotMatch(lastReply, /<octo_summary>/);
  assert.match(lastReply, /帮你改写好了/);
  assert.equal(afterChat.coreSummary.text, "一句话：报告做好了，数据核对无误。");
  assert.equal(afterChat.corePlanSummary.text, "活已经干完，随时可以查看成果。");
  assert.equal(afterChat.accepted.length, 1);
});

test("applyNarration blocks fabricated highlights when no accepted deliverables exist", () => {
  const proj = { accepted: [], doneOverview: null, chatStyle: { length: 1, tone: 1 } };
  const ok = applyNarration(proj, {
    doneSummary: "刚开始准备，暂时还没产出结果。",
    highlights: ["虚假的已完成成果"],
    attention: "不用你管，正在推进",
    planSummary: "先开始第一步调研。",
  });
  assert.equal(ok, true);
  assert.deepEqual(proj.doneOverview.verified, []);
});

test("runAgent does not crash when progress callback is omitted and agent emits tool/progress events", async (t) => {
  const cwd = realpathSync(dir(t));
  const fakeLaunch = () => {
    const child = new EventEmitter();
    child.pid = 0;
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    child.stderr.setEncoding = () => {};
    child.stdin = Object.assign(new EventEmitter(), { end() {} });
    setTimeout(() => {
      child.stdout.emit("data", JSON.stringify({ type: "item.started", item: { type: "command_execution" } }) + "\n");
      child.stdout.emit("data", JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "ok" } }) + "\n");
      child.stdout.emit("data", JSON.stringify({ type: "turn.completed" }) + "\n");
      child.emit("close", 0);
    }, 5);
    return child;
  };
  const res = await runAgent({
    id: "codex",
    cwd,
    prompt: "hello",
    signal: new AbortController().signal,
    launch: fakeLaunch,
    executable: process.execPath,
  });
  assert.equal(res.text, "ok");
});
