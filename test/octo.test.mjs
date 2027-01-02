import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Engine } from "../src/engine.mjs";
import { configure } from "../src/model.mjs";
import { api } from "../src/server.mjs";
import { sample, metrics, conflict, rowsFrom } from "../web/report.js";
function dir(t) {
  const d = mkdtempSync(join(tmpdir(), "octo-test-"));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
}
async function settled(p) {
  for (let i = 0; i < 500 && p.state === "running"; i++) await sleep(8);
  assert.notEqual(p.state, "running");
}
const act = (e, p, action, obj = {}, cfg) => e.act(p.id, { action, rev: p.rev, ...obj }, cfg);
const cfg = configure({ model: "mock", base: "https://example.invalid", key: "secret-123" });
test("硕士论文 · 等待确认时不偷跑，重启、补充要求和恢复", async (t) => {
  const root = dir(t);
  let e = new Engine(root, { wait: 1 }),
    p = e.create({ goal: "我要写一篇金融科技专业硕士毕业论文，想拿优秀毕业生", mode: "step" });
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.equal(p.cursor, 1);
  assert.equal(p.steps.length, 4);
  e = new Engine(root, { wait: 1 });
  p = e.items.get(p.id);
  assert.equal(p.state, "waiting");
  assert.ok(!p.steps[1].done);
  act(e, p, "resume");
  await settled(p);
  assert.equal(p.cursor, 2);
  act(e, p, "update", { text: "研究目标改为银行数字化" });
  assert.equal(p.state, "paused");
  act(e, p, "mode");
  act(e, p, "resume");
  await settled(p);
  assert.equal(p.state, "done");
  assert.equal(p.calls, 0);
  assert.match(p.steps[3].result, /银行数字化/);
});
test("本地周报 · 更正、保留手改、冲突、重启、撤销和缺列", async (t) => {
  const root = dir(t),
    e = new Engine(root, { wait: 1 });
  const p = e.create({ goal: "按行业比较两周金额", csv: sample });
  await settled(p);
  assert.match(metrics(p.board.rows).summary, /210.*增长 5%/);
  act(e, p, "board", { title: "汇报", color: "#ffaabb", note: "本周总额有所增长" });
  act(e, p, "board", { index: 2, value: "80" });
  const b = new Engine(root).items.get(p.id).board,
    m = metrics(b.rows);
  assert.match(m.summary, /170.*下降 15%/);
  assert.ok(conflict(b.note, m.diff));
  assert.equal(b.title, "汇报");
  assert.equal(b.color, "#ffaabb");
  assert.equal(p.csv, sample);
  act(e, p, "undo");
  assert.equal(metrics(p.board.rows).b, 21000);
  assert.throws(() => rowsFrom("周次,行业\n本周,科技"), /金额/);
  assert.throws(() => act(e, p, "board", { index: 2, value: "0.0002" }));
});
test("临时查找 · 只返回命中行，保留来源，主程序继续计算", async (t) => {
  const e = new Engine(dir(t), { wait: 1 }),
    p = e.create({
      goal: "查找更正",
      notes: "无关的旧草稿\n更正 · 本周科技实际 80 元",
      csv: sample,
    });
  await settled(p);
  assert.match(p.steps[1].result, /第 2 行/);
  assert.doesNotMatch(p.steps[1].result, /草稿/);
  assert.equal(p.steps[2].kind, "report");
  assert.ok(p.board);
});
test("暂停时已发出的模型请求迟到也不能改项目", async (t) => {
  let release;
  const root = dir(t),
    e = new Engine(root, { call: () => new Promise((r) => (release = r)) }),
    p = e.create({ goal: "test" }, cfg);
  assert.equal(new Engine(root).items.get(p.id).state, "paused");
  act(e, p, "pause");
  release('{"steps":[{"kind":"write","title":"结果"}]}');
  await sleep(20);
  assert.equal(p.cursor, 0);
  assert.equal(p.steps.length, 1);
  assert.equal(p.state, "paused");
});
test("模型规划、独立摘录、写作，项目文件不保存密钥", async (t) => {
  const input = [],
    root = dir(t),
    e = new Engine(root, {
      wait: 1,
      call: async (_, s, c) => {
        input.push(c);
        return input.length === 1
          ? '{"steps":[{"title":"查证","kind":"find","terms":"更正"},{"title":"给出解释","kind":"write"}]}'
          : "已定位更正";
      },
    });
  const p = e.create({ goal: "找证据", notes: "私密噪音\n更正，80" }, cfg);
  await settled(p);
  assert.equal(p.state, "done");
  assert.equal(p.calls, 2);
  assert.doesNotMatch(JSON.stringify(input), /私密噪音/);
  assert.match(JSON.stringify(input[1]), /更正，80/);
  assert.doesNotMatch(readFileSync(join(root, p.id + ".json"), "utf8"), /secret-123/);
});
test("达到次数上限停止，切换模型不自动开跑", async (t) => {
  const e = new Engine(dir(t), {
    wait: 1,
    call: async () => '{"steps":[{"title":"解释","kind":"write"}]}',
  });
  const p = e.create({ goal: "解释", limit: 1 }, cfg);
  await settled(p);
  assert.equal(p.state, "error");
  assert.equal(p.calls, 1);
  act(e, p, "switch", {}, null);
  assert.equal(p.cursor, 1);
  assert.notEqual(p.state, "running");
});
test("模型不能自行扩大权限，联网查询必须明确指定词", async (t) => {
  const e = new Engine(dir(t), {
    wait: 1,
    call: async () => '{"steps":[{"title":"偷跑","kind":"papers"}]}',
  });
  const p = e.create({ goal: "解释" }, cfg);
  await settled(p);
  assert.equal(p.state, "error");
  assert.equal(p.cursor, 0);
  assert.throws(() => configure({ base: "http://example.com", model: "m" }));
});
test("服务设置隐藏密钥，陈旧请求被拒绝", (t) => {
  const send = api(dir(t));
  const { project: p } = send({ action: "new", goal: "sample" });
  send({ action: "pause", rev: p.rev, id: p.id });
  const x = send({ ...cfg, action: "config", id: p.id });
  assert.equal(x.project.id, p.id);
  assert.doesNotMatch(JSON.stringify(x), /secret-123/);
  assert.throws(() => send({ id: p.id, rev: 0, action: "resume" }), /进度已更新/);
});
test("复核助手只看到交付物及证据，主 AI 看意见后继续写作", async (t) => {
  const seen = [],
    replies = [
      JSON.stringify({
        steps: [
          { title: "准备", kind: "write" },
          { title: "写草稿", kind: "write" },
          { title: "检查论证", kind: "review" },
          { title: "修订", kind: "write" },
        ],
      }),
      "不必交给帮手的早期记录",
      "待查草稿",
      "缺依据",
      "修订稿",
    ];
  const e = new Engine(dir(t), {
    wait: 1,
    call: async (m, s, c) => {
      seen.push(c);
      return replies.shift();
    },
  });
  const p = e.create({ goal: "准备论文" }, cfg);
  await settled(p);
  assert.equal(p.calls, 5);
  assert.equal(seen[3].draft, "待查草稿");
  assert.doesNotMatch(JSON.stringify(seen[3]), /早期记录/);
  assert.match(JSON.stringify(seen[4]), /缺依据/);
  assert.equal(p.steps.at(-1).result, "修订稿");
});
test("模型服务中断不能标作核查通过", async (t) => {
  const e = new Engine(dir(t), {
    wait: 1,
    call: async () => {
      throw Error("服务中断");
    },
  });
  const p = e.create({ goal: "数据核查" }, cfg);
  await settled(p);
  assert.equal(p.state, "error");
  assert.equal(p.cursor, 0);
  assert.ok(!p.steps[0].done);
});
test("本地项目启用模型后重做未完成的计划，确认前不触发模型", async (t) => {
  let n = 0;
  const e = new Engine(dir(t), {
    wait: 1,
    call: async () => {
      n++;
      return '{"steps":[{"kind":"write","title":"定制研究方案"}]}';
    },
  });
  const p = e.create({ goal: "论文", mode: "step" });
  await settled(p);
  act(e, p, "switch", {}, cfg);
  assert.equal(p.state, "waiting");
  assert.equal(n, 0);
  assert.equal(p.steps[p.cursor].kind, "plan");
  act(e, p, "resume", {}, cfg);
  await settled(p);
  assert.equal(n, 1);
  assert.equal(p.steps[p.cursor].title, "定制研究方案");
});
test("真实对话格式走到 HTTP 请求边界，无网络模拟返回", async (t) => {
  const messages = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    messages.push({ url, body: JSON.parse(options.body) });
    const content =
      messages.length === 1 ? '{"steps":[{"kind":"write","title":"举例解释"}]}' : "相差 10 元";
    return Response.json({ choices: [{ message: { content } }] });
  });
  const e = new Engine(dir(t), { wait: 1 }),
    p = e.create({ goal: "解释20元和10元的差异" }, cfg);
  await settled(p);
  assert.equal(p.state, "done");
  assert.equal(messages.length, 2);
  assert.equal(messages[0].url, cfg.base + "/chat/completions");
  assert.equal(p.steps[1].result, "相差 10 元");
});

import {
  writeFileSync,
  existsSync,
  mkdirSync,
  symlinkSync,
  renameSync,
  realpathSync,
} from "node:fs";
import { agent, connect } from "../integrations/octo.agent.js";
test("用户选中文路径 · 保存周报、处理外部手改、恢复绑定、换位置", async (t) => {
  const root = dir(t),
    folder = join(root, "论文 数据"),
    storage = join(root, "记录");
  mkdirSync(folder);
  const e = new Engine(storage, { wait: 1 });
  const p = e.create({ title: "十二月 / 行业", goal: "两周对比", folder, csv: sample });
  await settled(p);
  const old = p.workspace.folder,
    md = join(old, "项目成果.md");
  assert.ok(old.startsWith(join(realpathSync(folder), "Octo · ")));
  assert.match(readFileSync(md, "utf8"), /210/);
  writeFileSync(md, "外部手工修改");
  act(e, p, "board", { index: 2, value: "80" });
  assert.equal(readFileSync(md, "utf8"), "外部手工修改");
  assert.match(readFileSync(join(old, p.workspace.files["项目成果.md"].name), "utf8"), /170/);
  assert.match(readFileSync(join(old, "行业周报.csv"), "utf8"), /80/);
  const restored = new Engine(storage);
  assert.equal(restored.items.get(p.id).workspace.folder, old);
  act(restored, restored.items.get(p.id), "folder", { folder });
  assert.notEqual(restored.items.get(p.id).workspace.folder, old);
  assert.ok(existsSync(md));
});
test("无效目录不创建任务，目录被换成链接时停止写入", async (t) => {
  const root = dir(t),
    e = new Engine(join(root, "Projects"), { wait: 1 });
  assert.throws(() => e.create({ folder: "relative", goal: "test" }));
  assert.equal(e.items.size, 0);
  const p = e.create({ folder: root, goal: "论文" });
  await settled(p);
  const path = p.workspace.folder;
  renameSync(path, path + "-moved");
  symlinkSync(root, path);
  act(e, p, "rename", { title: "test" });
  assert.ok(p.workspace.error);
  assert.ok(!existsSync(join(root, "项目成果.md")));
});
test("旧项目补选目录 · 编辑文稿、同步和撤销", async (t) => {
  const root = dir(t),
    e = new Engine(join(root, "Projects"), { wait: 1 });
  const p = e.create({ goal: "金融科技论文" });
  await settled(p);
  act(e, p, "folder", { folder: root });
  const file = join(p.workspace.folder, "项目成果.md");
  const before = readFileSync(file, "utf8");
  act(e, p, "editText", { index: 1, text: "计划改为研究银行" });
  assert.match(readFileSync(file, "utf8"), /计划改为研究银行/);
  act(e, p, "undoText", { index: 1 });
  assert.equal(readFileSync(file, "utf8"), before);
});
test("Magpie 模型组和独立密钥 · 断开后不回退发送，直连保留", (t) => {
  const root = dir(t),
    cfgFile = join(root, "magpie.json");
  const gateway = { v1: "http://127.0.0.1:3425/v1", key: "gw-test" };
  assert.equal(agent.id, "octo");
  writeFileSync(
    cfgFile,
    JSON.stringify({ [agent.model]: "group/research", ...connect({ gateway }) }),
  );
  const send = api(join(root, "Projects"));
  const r = send({ action: "get" });
  assert.equal(r.choice, "magpie");
  assert.equal(r.config.model, "group/research");
  assert.ok(!JSON.stringify(r).includes("gw-test"));
  send({ action: "config", ...cfg });
  send({ action: "config", source: "magpie" });
  rmSync(cfgFile);
  assert.throws(() => send({ action: "new", goal: "x" }), /断开/);
  assert.equal(send({ action: "config", source: "direct" }).config.model, "mock");
});
test("兼容已带对话路径的模型地址", () => {
  assert.equal(
    configure({ base: "https://api.deepseek.com/v1/chat/completions/", model: "m" }).base,
    "https://api.deepseek.com/v1",
  );
});
test("重开设置保留同一地址的密钥，更换地址不带走，模型无正文或 404 不记成功", async (t) => {
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, request) => {
    seen.push([url, request.headers.Authorization]);
    if (url.startsWith("https://other.invalid")) return new Response("", { status: 404 });
    return Response.json({ choices: [{ message: { content: "" }, finish_reason: "length" }] });
  });
  const root = dir(t),
    send = api(root);
  send({ action: "config", ...cfg });
  send({ action: "config", ...cfg, key: "", reuse: true });
  const req = send({ action: "new", goal: "检查" });
  await sleep(30);
  const first = send({ action: "get", id: req.project.id }).project;
  assert.equal(first.state, "error");
  assert.match(first.events.at(-1).text, /上限/);
  send({ action: "config", base: "https://other.invalid", model: "m", reuse: true, key: "" });
  const next = send({ action: "new", goal: "更换" });
  await sleep(30);
  const last = send({ action: "get", id: next.project.id }).project;
  assert.match(last.events.at(-1).text, /接口/);
  assert.equal(seen[0][1], "Bearer " + cfg.key);
  assert.equal(seen[1][1], undefined);
});

import { discover, select, collect } from "../src/sources.mjs";
test("项目材料 · 限制在选择范围内，保留准确行号，确认前不向模型发送", async (t) => {
  const root = dir(t),
    folder = join(root, "论文");
  mkdirSync(folder);
  writeFileSync(join(folder, "数据.txt"), "旧的标题\n重点：样本为180家\n其他");
  writeFileSync(join(folder, "私人.md"), "不应发送的内容");
  symlinkSync(join(folder, "私人.md"), join(folder, "shortcut.txt"));
  const all = discover(folder),
    sources = all.filter((x) => x.name === "数据.txt");
  assert.equal(all.length, 2);
  assert.throws(() => select(folder, [{ name: "../other.txt" }]));
  const sent = [];
  const e = new Engine(join(root, "store"), {
    wait: 1,
    call: async (m, s, c) => {
      sent.push(c);
      return '{"steps":[{"kind":"write","title":"分析材料"}]}';
    },
  });
  const p = e.create({ goal: "研究数据", mode: "step", keywords: "重点", sources, folder }, cfg);
  await settled(p);
  assert.equal(sent.length, 0);
  assert.match(p.steps[0].result, /第 2 行 · 重点/);
  act(e, p, "resume", {}, cfg);
  await settled(p);
  assert.match(sent[0].evidence, /数据.txt/);
  assert.doesNotMatch(JSON.stringify(sent), /私人|不应发送/);
  assert.ok(!discover(folder).some((x) => x.name.includes("项目成果")));
});
test("已变化或不可读取的材料不能悄悄进入报告", async (t) => {
  const root = dir(t);
  writeFileSync(join(root, "材料.txt"), "旧版本");
  const sources = discover(root);
  writeFileSync(join(root, "材料.txt"), "改成另外一个版本");
  assert.throws(() => select(root, sources));
  assert.ok(collect({ root: realpathSync(root), entries: sources, query: "版本" })[0].error);
  const e = new Engine(join(root, "store"), { wait: 1 });
  writeFileSync(join(root, "空文本.txt"), "");
  const p = e.create(
    { folder: root, sources: discover(root).filter((x) => x.name === "空文本.txt"), goal: "查证" },
    cfg,
  );
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.equal(p.calls, 0);
  assert.ok(p.steps[0].warning);
  act(e, p, "sources", { sources: [] });
  assert.equal(p.steps[p.cursor].kind, "plan");
});

import { records, splitText } from "../src/research.mjs";
const onePlan = '{"steps":[{"kind":"write","title":"整理发现"}]}';
test("精读先确认，重开后逐段核实原文，排除错误引用并导出", async (t) => {
  const root = dir(t),
    folder = dir(t);
  writeFileSync(
    join(folder, "研究.txt"),
    "样本覆盖180家银行" + "甲".repeat(5990) + "\n" + "乙".repeat(3000),
  );
  let n = 0;
  const opts = {
    wait: 1,
    call: async (_, sys, c) => {
      if (c.part)
        return JSON.stringify({
          quote: ++n === 1 ? "样本覆盖180家银行" : "编造的第二段引文",
          note: "分析" + n,
        });
      assert.equal(c.research.length, 1);
      assert.match(c.research[0], /第 1 行/);
      assert.ok(!JSON.stringify(c).includes("编造的第二段"));
      return c.tools ? onePlan : "报告";
    },
  };
  let e = new Engine(root, opts),
    p = e.create({ folder, sources: discover(folder), deep: true, goal: "银行" }, cfg);
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.equal(p.calls, 0);
  assert.equal(p.steps.filter((s) => s.kind === "deep").length, 2);
  e = new Engine(root, opts);
  p = e.items.get(p.id);
  act(e, p, "update", { text: "重点看样本" });
  act(e, p, "resume", {}, cfg);
  await settled(p);
  assert.equal(p.state, "done", p.events.at(-1).text);
  assert.equal(p.calls, 4);
  assert.ok(p.steps[2].warning);
  assert.match(readFileSync(join(p.workspace.folder, "精读笔记.md"), "utf8"), /分析1/);
});
test("确认前更换文件，精读停止且不扣次数", async (t) => {
  const folder = dir(t);
  writeFileSync(join(folder, "研究.txt"), "第一版文字");
  const e = new Engine(dir(t), {
    wait: 1,
    call: () => {
      throw Error("不应调用");
    },
  });
  const p = e.create({ folder, sources: discover(folder), deep: true, goal: "研究" }, cfg);
  await settled(p);
  writeFileSync(join(folder, "研究.txt"), "变更后的文字");
  act(e, p, "resume", {}, cfg);
  await settled(p);
  assert.equal(p.state, "error");
  assert.equal(p.calls, 0);
});
test("拟词后可清空跳过，随后按目标自动追加一轮", async (t) => {
  const replies = [
    "fintech banks",
    onePlan,
    "初稿",
    '{"decision":"continue","reason":"补充样本分析"}',
    onePlan,
    "修订稿",
    '{"decision":"done","reason":"完成样本分析"}',
  ];
  const e = new Engine(dir(t), { wait: 1, call: async () => replies.shift() });
  const p = e.create({ goal: "论文", suggest: true, adaptive: true }, cfg);
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.equal(p.calls, 1);
  act(e, p, "resume", { query: "" }, cfg);
  await settled(p);
  assert.equal(p.state, "done", p.events.at(-1).text);
  assert.equal(p.calls, 7);
  assert.match(p.steps[1].result, /跳过/);
});
test("三轮后仍未完成，等待补充，防止无休止运行", async (t) => {
  let round = 0;
  const e = new Engine(dir(t), {
    wait: 1,
    call: async (_, sys, c) =>
      c.tools
        ? onePlan
        : sys.includes("decision")
          ? JSON.stringify({ decision: "continue", reason: "待处理" + ++round })
          : "分析",
  });
  const p = e.create({ goal: "研究", adaptive: true }, cfg);
  await settled(p);
  assert.equal(p.calls, 9);
  assert.equal(p.state, "waiting");
  assert.match(p.events.at(-1).text, /三轮/);
});
test("题录去重、去标签和长段落内容完整性", () => {
  const row = { title: ["银行"], DOI: "10.1234/Abc", abstract: "<jats:p>摘要</jats:p>" };
  const list = records([row, { ...row, DOI: "10.1234/abc" }]);
  assert.equal(list.length, 1);
  assert.match(list[0], /摘要节选 · 摘要/);
  const text = "研".repeat(5999) + "🐙" + "究".repeat(8000);
  assert.equal(
    splitText([text], true)
      .flat()
      .map((x) => x.text)
      .join(""),
    text,
  );
});

import { roomHandler } from "../src/room.mjs";
import { operation } from "../src/control.mjs";
import { Readable } from "node:stream";
test("群聊成员使用独立入口，拒绝无邀请、跨站和项目操作", async () => {
  const messages = [];
  const handle = roomHandler(
    "ticket",
    () => "http://lan",
    () => ({ rev: 1, messages }),
    (by, text, direct) => messages.push({ by, text, direct }),
  );
  async function send(body, headers = {}) {
    const request = Readable.from([JSON.stringify(body)]);
    Object.assign(request, {
      url: "/room",
      method: "POST",
      headers: { host: "lan", "x-room": "ticket", ...headers },
    });
    const res = {
      setHeader() {},
      writeHead(code) {
        this.code = code;
      },
      end(v) {
        this.payload = JSON.parse(v);
      },
    };
    await handle(request, res);
    return res;
  }
  const data = { name: "同事", text: "检查样本", direct: true };
  assert.equal((await send(data, { "x-room": "bad" })).code, 403);
  assert.equal((await send(data, { origin: "https://other.invalid" })).code, 403);
  assert.equal((await send({ action: "resume" })).code, 400);
  assert.equal((await send(data)).payload.messages.length, 1);
  assert.equal((await send({ ...data, name: "第二位同事" })).payload.messages.length, 2);
});
test("同事指令在当前步骤结束后生效，闲聊不发给模型", async (t) => {
  const seen = [];
  const e = new Engine(dir(t), {
    wait: 5,
    call: async (_, sys, c) => {
      seen.push(c);
      return c.tools ? onePlan : "成果";
    },
  });
  const p = e.create({ goal: "写作" }, cfg);
  e.message(p, "同事一", "闲聊");
  e.message(p, "同事二", "修改样本", true);
  await settled(p);
  assert.equal(p.state, "done");
  assert.match(JSON.stringify(seen.at(-1)), /修改样本/);
  assert.doesNotMatch(JSON.stringify(seen), /闲聊/);
});
test("长任务超过三轮，自动重试短时断网，按完成结论停止", async (t) => {
  let n = 0,
    round = 0;
  const e = new Engine(dir(t), {
    wait: 1,
    retryMs: 1,
    call: async (_, sys, c) => {
      if (!n++) throw Error("fetch failed");
      if (c.tools) return onePlan;
      if (sys.includes("decision"))
        return JSON.stringify({
          decision: ++round === 5 ? "done" : "continue",
          reason: "进度" + round,
        });
      return "正文";
    },
  });
  const p = e.create({ goal: "研究", limit: 30, days: 3 }, cfg);
  await settled(p);
  assert.equal(p.calls, 16);
  assert.equal(p.state, "done");
  assert.equal(round, 5);
  act(e, p, "update", { text: "再读一篇" });
  p.deadline = Date.now() - 1;
  assert.throws(() => act(e, p, "resume", {}, cfg), /续期/);
  act(e, p, "extend");
  assert.ok(p.deadline > Date.now());
});
test("电脑步骤先核对再操作，跳过不执行，拒绝任意命令", async (t) => {
  assert.throws(() => operation("Safari", '{"op":"exec"}'));
  const done = [];
  const e = new Engine(dir(t), {
    wait: 1,
    operate: async (req) => {
      done.push(req);
      return {
        window: "测试",
        pid: 12,
        nodes: [{ id: 0, edit: true, role: "AXTextArea", value: "旧值" }],
      };
    },
    call: async (_, sys, c) => {
      if (c.tools)
        return '{"steps":[{"kind":"computer","title":"查看"},{"kind":"computer","title":"录入"}]}';
      if (sys.includes("decision")) return '{"decision":"done","reason":"结束"}';
      return c.window ? '{"op":"fill","id":0,"text":"新值"}' : '{"op":"inspect"}';
    },
  });
  const p = e.create({ goal: "写入", app: "TextEdit" }, cfg);
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.throws(() => act(e, p, "resume", {}, cfg), /确认电脑操作/);
  assert.equal(done.length, 0);
  act(e, p, "resume", { approved: true }, cfg);
  await settled(p);
  assert.match(p.steps[p.cursor].title, /新值/);
  act(e, p, "skipControl");
  act(e, p, "resume", {}, cfg);
  await settled(p);
  assert.equal(done.length, 1);
  assert.equal(p.state, "done");
});
test("计算器限定自动操作，长任务到期停止在当前步骤", async (t) => {
  let operations = 0;
  const e = new Engine(dir(t), {
    wait: 1,
    operate: async () => {
      operations++;
      return { result: "已启动" };
    },
    call: async (_, sys, c) =>
      c.tools
        ? '{"steps":[{"kind":"computer","title":"打开计算器"}]}'
        : sys.includes("decision")
          ? '{"decision":"done","reason":"完成"}'
          : '{"op":"open"}',
  });
  const p = e.create({ goal: "打开计算器", app: "Calculator", autoCalculator: true, days: 1 }, cfg);
  await settled(p);
  assert.equal(operations, 1);
  assert.equal(p.state, "done");
  const slow = new Engine(dir(t), {
    wait: 1,
    call: async (_, sys, c, signal) => {
      await sleep(500, null, { signal });
      return onePlan;
    },
  });
  const q = slow.create({ goal: "测试", days: 1 }, cfg);
  act(slow, q, "pause");
  q.deadline = Date.now() + 40;
  act(slow, q, "resume", {}, cfg);
  await settled(q);
  assert.equal(q.cursor, 0);
  assert.match(q.events.at(-1).text, /期限/);
});

import { command, parseEvent, agentModel } from "../src/agents.mjs";
const localCodex = { model: "Codex", agent: "codex", base: "agent:codex", source: "agent" };
test("本地 Agent · 逐步确认、原会话恢复、保留文件及更换执行者", async (t) => {
  const e = new Engine(dir(t), { wait: 1 });
  const runs = [];
  e.runAgent = async ({ cwd, session, prompt }) => {
    runs.push({ cwd, session, prompt });
    return {
      session: "session-abc",
      text: runs.length === 1 ? "拟定计划\nOCTO_CONTINUE" : "完成验收\n已完成 OCTO_DONE",
    };
  };
  assert.throws(() => e.create({ goal: "工作" }, localCodex), /文件夹/);
  const p = e.create({ goal: "工作", folder: dir(t), mode: "step" }, localCodex);
  await settled(p);
  assert.equal(p.state, "waiting");
  assert.equal(runs[0].cwd, p.workspace.folder);
  act(e, p, "resume", {}, localCodex);
  await settled(p);
  assert.equal(runs[1].session, "session-abc");
  assert.equal(p.state, "done");
  assert.equal(p.steps[1].result, "完成验收");
  act(
    e,
    p,
    "changeAgent",
    {},
    { ...localCodex, model: "OpenCode", agent: "opencode", base: "agent:opencode" },
  );
  assert.equal(p.session, undefined);
  assert.equal(p.workspace.folder, runs[0].cwd);
  assert.equal(p.steps[1].result, "完成验收");
});
test("本地 Agent · 群聊请求在主持人明确采纳前不进入指令", async (t) => {
  const e = new Engine(dir(t));
  e.runAgent = async () => ({ text: "已处理\nOCTO_DONE" });
  const p = e.create({ goal: "验收", folder: dir(t) }, localCodex);
  await settled(p);
  e.message(p, "同事", "新要求", true);
  assert.equal(p.instructions.length, 0);
  act(e, p, "reviewRequest", { index: 0, accept: true });
  assert.match(p.instructions[0], /新要求/);
  assert.equal(p.state, "paused");
});
test("四种 Agent 返回格式、会话和拒绝未知程序", () => {
  assert.throws(() => agentModel("/tmp/anything"));
  assert.throws(() => command("codex", "--invalid"));
  assert.ok(command("codex", "abcd").includes("resume"));
  for (const [id, events] of Object.entries({
    codex: [
      { type: "thread.started", thread_id: "abcdefgh" },
      { type: "item.completed", item: { type: "agent_message", text: "成果" } },
      { type: "turn.completed" },
    ],
    dsh: [{ type: "final", sessionId: "abcdefgh", text: "成果" }],
    claude: [{ type: "result", session_id: "abcdefgh", result: "成果" }],
    opencode: [{ type: "text", sessionID: "abcdefgh", part: { text: "成果" } }],
  })) {
    const state = {};
    for (const v of events) parseEvent(id, v, state, () => {});
    assert.equal(state.text, "成果");
    assert.equal(state.session, "abcdefgh");
    assert.ok(state.complete);
  }
});
test("本地 Agent · 暂停会中止执行，不能用迟到回复覆盖状态", async (t) => {
  const e = new Engine(dir(t));
  let signal;
  e.runAgent = async (a) => {
    signal = a.signal;
    await sleep(25);
    return { text: "迟到\nOCTO_DONE" };
  };
  const p = e.create({ goal: "工作", folder: dir(t) }, localCodex);
  act(e, p, "pause");
  await sleep(40);
  assert.ok(signal.aborted);
  assert.equal(p.cursor, 0);
  assert.equal(p.state, "paused");
});

import { dshRoute } from "../src/agents.mjs";
test("Harness 只沿用桌面模型路由，不复制密钥及其他设置", () => {
  const desktop =
    "- id: agent-default-model # magpie\n  config:\n    provider: magpie-responses\n    model: group/group\n    key: secret\n";
  const backend = "providers:\n      magpie-responses:\n";
  const route = dshRoute(desktop, backend);
  assert.match(route, /model: group\/group/);
  assert.doesNotMatch(route, /secret/);
  assert.equal(dshRoute(desktop, ""), "");
  assert.equal(dshRoute(desktop.replace("group/group", "unsafe: injected"), backend), "");
});
test("WorkBuddy 支持回复、错误与会话延续", () => {
  const s = {};
  parseEvent(
    "workbuddy",
    { type: "result", session_id: "abcdefgh", result: "已核对" },
    s,
    () => {},
  );
  assert.equal(s.text, "已核对");
  assert.ok(s.complete);
  assert.ok(command("workbuddy", s.session).includes("abcdefgh"));
  parseEvent(
    "workbuddy",
    { type: "result", is_error: true, result: "Authentication required" },
    s,
    () => {},
  );
  assert.ok(s.error);
});

const roleConfig = {
  core:{agent:"codex",model:""},
  dispatcher:{agent:"dsh",model:""},
  chat:null,
  helpers:[{agent:"opencode",model:""},{agent:"workbuddy",model:""}],
  retries:3,preference:"质量",
};
test("Super Agent · 先讨论后启动，调度、失败返工、验收再交付",async t=>{
  const e=new Engine(dir(t),{wait:1});
  const calls=[];
  const replies=[
    {decision:"task",reason:"需要核对原始数据",task:"计算并检查合计",plan:["核算","验收"],criteria:["总额正确"],memory:"金额以元计"},
    {index:0,reason:"可完成计算",brief:"读取材料并核对"},
    {summary:"计算结果错误，合计 201"},
    {decision:"reject",reason:"未按要求计算，两周金额应独立汇总",memory:"退回重算"},
    {index:1,reason:"换一位帮手独立复核",brief:"重新计算"},
    {summary:"合计 200 与 210，增长 5%"},
    {decision:"accept",reason:"已与四条记录核对",memory:"已确认两个合计"},
    {decision:"done",reason:"已满足交付标准"}
  ];
  e.runAgent=async r=>{
    calls.push(r);return {text:JSON.stringify(replies.shift())};
  };
  const p=e.create({goal:"核算周报",folder:dir(t),roles:roleConfig,draft:true,limit:30},localCodex);
  assert.equal(p.state,"draft");assert.equal(calls.length,0);
  e.message(p,"主持人","请使用人民币元");
  act(e,p,"start",{},localCodex);
  await settled(p);
  assert.equal(p.state,"done");assert.equal(p.accepted.length,1);
  assert.equal(p.assignments[0].attempts.length,2);
  assert.deepEqual(calls.map(x=>x.id),["codex","dsh","opencode","codex","dsh","workbuddy","codex","codex"]);
  assert.deepEqual(p.invocations.filter(x=>x.selected).map(x=>[x.selected,x.job.retry]),[["opencode",false],["workbuddy",true]]);
  assert.equal(p.usage.reworks,1);
  assert.match(p.invocations[3].reason,/两周金额/);
  assert.ok(calls[4].prompt.includes("未按要求计算"));
  assert.ok(!calls[7].prompt.includes("换一位帮手独立复核"));
  assert.ok(calls[0].prompt.includes("请使用人民币元"));
  assert.ok(p.accepted[0].files.every(x=>x.startsWith(p.workspace.folder)));
  assert.equal(p.calls,8);
});
test("Super Agent · 运行时闲聊不会改变当前任务，暂停等待执行结束",async t=>{
  const e=new Engine(dir(t),{wait:1});
  let release, signal;
  e.runAgent=async r=>{signal=r.signal;return new Promise(resolve=>release=resolve)};
  const p=e.create({goal:"测试",folder:dir(t),roles:roleConfig,draft:true},localCodex);
  act(e,p,"start",{},localCodex);
  e.message(p,"主持人","要不要改变方向？");
  assert.equal(p.instructions.length,0);assert.equal(p.state,"running");
  act(e,p,"pause");
  assert.equal(p.state,"pausing");assert.ok(signal.aborted);
  assert.throws(()=>act(e,p,"resume",{},localCodex),/运行|暂停/);
  release({text:'{"decision":"done","reason":"迟到"}'});
  await sleep(30);
  assert.equal(p.state,"paused");
  assert.equal(p.cursor,0);
});
test("Super Agent · 禁止没有交付就宣布成功",async t=>{
  const e=new Engine(dir(t),{wait:1});
  e.runAgent=async()=>({text:'{"decision":"done","reason":"全部完成"}'});
  const p=e.create({goal:"测试",folder:dir(t),roles:roleConfig},localCodex);
  await settled(p);
  assert.equal(p.state,"error");
  assert.match(p.events.at(-1).text,/未验收/);
});
test("Super Agent · 多项目排队，暂停队列不会偷跑",async t=>{
  const e=new Engine(dir(t),{wait:1,maxProjects:1});
  let release;let runs=0;
  e.runAgent=async()=>{runs++;return new Promise(resolve=>release=resolve)};
  const a=e.create({goal:"一号",folder:dir(t),roles:roleConfig},localCodex);
  const b=e.create({goal:"二号",folder:dir(t),roles:roleConfig},localCodex);
  const c=e.create({goal:"三号",folder:dir(t),roles:roleConfig},localCodex);
  assert.equal(a.state,"running");assert.equal(b.state,"queued");assert.equal(c.state,"queued");
  act(e,b,"pause");
  release({text:'{"decision":"wait","reason":"缺材料"}'});
  for(let i=0;i<40&&(b.state!=="paused"||c.state!=="running");i++)await sleep(15);
  assert.equal(b.state,"paused");
  assert.equal(c.state,"running");
  assert.equal(runs,2);
  release({text:'{"decision":"wait","reason":"缺材料"}'});
  await settled(c);
});
test("Super Agent · 空白项目讨论形成目标，附件只保存在项目目录",async t=>{
  const e=new Engine(dir(t),{wait:1});
  e.runAgent=async()=>({text:'{"decision":"wait","reason":"先澄清目标"}'});
  const p=e.create({goal:"",folder:dir(t),roles:roleConfig,draft:true},localCodex);
  assert.equal(p.state,"draft");
  assert.throws(()=>act(e,p,"start",{},localCodex),/告诉/);
  act(e,p,"attachFile",{name:"example.png",content:Buffer.from("example").toString("base64")});
  assert.equal(readFileSync(p.attachments[0].path,"utf8"),"example");
  assert.ok(p.attachments[0].path.startsWith(p.workspace.folder+sep));
  e.message(p,"主持人","制作一份周报");
  act(e,p,"start",{},localCodex);await settled(p);
  assert.equal(p.goal,"制作一份周报");assert.equal(p.state,"waiting");
});
test("Super Agent · steer 不打断当前步骤，在完成后重新计划",async t=>{
  const e=new Engine(dir(t),{wait:1});
  let release,calls=0,signal;
  e.runAgent=async r=>{
    if(++calls===1){signal=r.signal;return new Promise(resolve=>release=resolve);}
    return {text:'{"decision":"wait","reason":"重新规划"}'};
  };
  const p=e.create({goal:"旧目标",folder:dir(t),roles:roleConfig},localCodex);
  act(e,p,"steer",{text:"换成新目标"});
  assert.equal(signal.aborted,false);
  assert.equal(p.state,"running");assert.equal(p.instructions.length,0);
  release({text:'{"decision":"task","reason":"旧安排","task":"旧任务"}'});
  await settled(p);
  assert.ok(p.instructions.includes("换成新目标"));
  assert.equal(p.state,"waiting");
  assert.equal(calls,2);
  assert.ok(!p.steps.some(s=>s.kind==="dispatch"));
});

test("Super Agent · restart 把新增聊天交给 Core，保留已验收文件且不重复交接",async t=>{
  const e=new Engine(dir(t),{wait:1});
  const prompts=[];
  e.runAgent=async r=>{prompts.push(r.prompt);return {text:JSON.stringify({decision:"wait",reason:"等待核对",confirmedRequirements:["新的配色"],doneSummary:"尚未验收",planSummary:"先核对新要求"})}};
  const p=e.create({goal:"旧目标",folder:dir(t),roles:roleConfig,draft:true},localCodex);
  act(e,p,"start",{},localCodex);await settled(p);
  const before=p.cursor;
  e.message(p,"主持人","将封面改成深蓝色");
  e.message(p,"Octo","建议深蓝底配白字");
  assert.equal(p.cursor,before);
  act(e,p,"restart",{text:"采用我们刚讨论的方案"},localCodex);await settled(p);
  assert.match(prompts[1],/深蓝底配白字/);
  assert.match(prompts[1],/采用我们刚讨论的方案/);
  assert.equal(p.coreSummary.text,"尚未验收");
  assert.equal(p.corePlanSummary.text,"先核对新要求");
  assert.equal(p.chatHandoff,undefined);
  assert.ok(p.lastChatHandoff.messages.some(m=>m.text.includes("深蓝")));
  assert.equal(p.invocations.length,2);
  assert.equal(p.invocations[1].role,"Core Agent");
  act(e,p,"restart",{},localCodex);await settled(p);
  assert.ok(!prompts[2].includes("深蓝底配白字"));
});
test("Agent 身份 · 只读取运行协议的模型字段，不能凭生成文字冒充",()=>{
  const state={};
  parseEvent("codex",{type:"item.completed",item:{type:"agent_message",text:"我是某型号"}},state,()=>{});
  assert.equal(state.reportedModel,undefined);
  parseEvent("codex",{type:"turn.completed",model:"test-model-01"},state,()=>{});
  assert.equal(state.reportedModel,"test-model-01");
});


test("项目详情 · 自动保存单次更新，不改动执行进度",async t=>{
  const e=new Engine(dir(t),{wait:1});
  const p=e.create({goal:"测试",folder:dir(t),roles:roleConfig,draft:true},localCodex);
  const steps=JSON.stringify(p.steps);
  const rev=p.rev;
  act(e,p,"projectSettings",{title:"新名称",pin:true,mute:true,mode:"step"});
  assert.equal(p.title,"新名称");assert.equal(p.pin,true);assert.equal(p.mute,true);
  assert.equal(p.mode,"step");assert.equal(p.rev,rev+1);assert.equal(JSON.stringify(p.steps),steps);
  assert.throws(()=>act(e,p,"projectSettings",{title:"",pin:false}),/不能为空/);
  assert.equal(p.pin,true);
  act(e,p,"projectSettings",{roles:{...roleConfig,chat:{agent:"codex",model:""}}},localCodex);
  assert.equal(p.roles.chat.agent,"codex");assert.equal(JSON.stringify(p.steps),steps);
});
test("Super Agent · 排队时 steer 保持队列，启动时使用新要求",async t=>{
  const e=new Engine(dir(t),{wait:1,maxProjects:1});
  let release,secondPrompt;
  e.runAgent=async r=>{
    if(r.prompt.includes("首个项目"))return new Promise(resolve=>release=resolve);
    secondPrompt=r.prompt;return {text:'{"decision":"wait","reason":"记录新要求"}'};
  };
  const first=e.create({goal:"首个项目",folder:dir(t),roles:roleConfig},localCodex);
  const second=e.create({goal:"第二个项目",folder:dir(t),roles:roleConfig},localCodex);
  assert.equal(second.state,"queued");
  act(e,second,"steer",{text:"加入新的材料"});
  assert.equal(second.state,"queued");
  release({text:'{"decision":"wait","reason":"待确认"}'});
  await settled(first);await settled(second);
  assert.match(secondPrompt,/加入新的材料/);
});

test("项目头像 · 保存且重启后保留，拒绝非法图片和外部链接",t=>{
  const root=dir(t),e=new Engine(root);
  const p=e.create({goal:"头像测试",draft:true},null);
  const avatar={color:"blue",icon:"book",photo:""};
  act(e,p,"projectSettings",{avatar});
  const reopened=new Engine(root).items.get(p.id);
  assert.deepEqual(reopened.avatar,avatar);
  assert.throws(()=>act(e,p,"projectSettings",{avatar:{...avatar,photo:"https://example.com/image.jpg"}}),/图片格式/);
  assert.throws(()=>act(e,p,"projectSettings",{avatar:{...avatar,icon:"<script>"}}),/图标无效/);
  assert.throws(()=>act(e,p,"projectSettings",{avatar:{...avatar,photo:"data:image/jpeg;base64,YWJjZA=="}}),/JPEG/);
  assert.deepEqual(p.avatar,avatar);
});


import { geminiModelIds, opencodeModelIds, dshModelIds, dshSelectedOverlay, modelIds, runAgent } from "../src/agents.mjs";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
test("Gemini、DSH、OpenCode · 读取本地模型配置，不返回凭据",()=>{
 const gemini={model:"magpie/codex/gpt-demo",customModelsConfig:{customModels:{"magpie/codex/gpt-demo":{apiKey:"secret"},"magpie/group/group:high":{},"bad id":{}}}};
 assert.deepEqual(geminiModelIds(gemini),["magpie/codex/gpt-demo","magpie/group/group:high"]);
 const cfg={model:"magpie/default",providers:{magpie:{settings:{apiKey:"secret"}}}};
 const plugin='const M = '+JSON.stringify({apiKey:"secret",v2:[{id:"codex/gpt-demo"},{id:"default"},{id:"bad id"}]})+';\n';
 assert.deepEqual(opencodeModelIds(cfg,plugin),["magpie/default","magpie/codex/gpt-demo"]);
 assert.deepEqual(opencodeModelIds({model:"other/default",providers:{other:{}}},plugin),["other/default"]);
 const dsh="- id: llm-pi-ai\n  config:\n    providers:\n      magpie:\n        secret: do-not-copy\n        models:\n          - id: deepseek/example\n            name: Example\n      magpie-responses:\n        models:\n          - id: codex/gpt-demo\n      other:\n        models:\n          - id: ignored\n";
 assert.deepEqual(dshModelIds(dsh),["magpie/deepseek/example","magpie-responses/codex/gpt-demo"]);
 const overlay=dshSelectedOverlay("magpie-responses/codex/gpt-demo",dshModelIds(dsh));
 assert.match(overlay,/provider: magpie-responses\n    model: codex\/gpt-demo/);assert.doesNotMatch(overlay,/secret/);
 assert.throws(()=>dshSelectedOverlay("other/ignored",dshModelIds(dsh)),/未在/);
});
test("Gemini、DSH、OpenCode · 选定模型传到实际启动参数（不启动真实程序）",async t=>{
 for(const id of ["gemini","dsh","opencode"]){
  const model=modelIds(id)[0];if(!model)continue;
  const cwd=realpathSync(dir(t));
  const launch=(file,args)=>{
   if(id==="gemini"){assert.equal(args[args.indexOf("--model")+1],model);assert.match(args[args.indexOf("--settings")+1],/magpie-settings\.json$/);}
   if(id==="opencode")assert.equal(args[args.indexOf("--model")+1],model);
   if(id==="dsh"){
    const overlay=readFileSync(args[args.indexOf("--patch")+1],"utf8");
    const slash=model.indexOf("/");assert.ok(overlay.includes("provider: "+model.slice(0,slash)));assert.ok(overlay.includes("model: "+model.slice(slash+1)));
   }
   const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();
   queueMicrotask(()=>{child.stdout.write(id==="gemini"?"mock reply":'{"type":"error","message":"mock-only"}\n');child.emit("close",0);});
   return child;
  };
  // Mock exits may not include real protocol data; launch arguments are the assertion.
  let invoked=false;
  try{await runAgent({id,cwd,model,prompt:"mock",signal:new AbortController().signal,progress:()=>{},launch:(...args)=>{const c=launch(...args);invoked=true;return c;}});}catch(e){if(!invoked)throw e;}
  assert.equal(invoked,true);
 }
});


test("desktop layout persists independently of projects, and reset works", t=>{
  const root=dir(t), a=api(root);
  assert.deepEqual(a({action:"layout"}),{width:null});
  assert.deepEqual(a({action:"layout",width:336}),{width:336});
  assert.deepEqual(api(root)({action:"layout"}),{width:336});
  assert.throws(()=>a({action:"layout",width:1000}));
  assert.deepEqual(a({action:"layout",width:null}),{width:null});
  assert.deepEqual(api(root)({action:"layout"}),{width:null});
});
test("version detection does not assume an online release channel", async()=>{
  const {versionStatus}=await import("../src/version.mjs");
  assert.equal(versionStatus("0.8.5","0.8.6","0.8.5").status,"build");
  assert.equal(versionStatus("0.8.5","0.8.6","0.8.6").status,"restart");
  assert.equal(versionStatus("0.8.6","0.8.6","0.8.6").status,"local-current");
  assert.equal(versionStatus("0.8.6",null,"0.8.6").status,"no-channel");
  assert.match(versionStatus("0.8.6",null,"0.8.6").message,/尚未配置在线更新渠道/);
});


test("Chat Agent · report elapsed time and safe actual progress, preserve after reopen",async t=>{
  const root=dir(t);
  let release;
  const gate=new Promise(resolve=>release=resolve);
  const a=api(root,{catalog:["codex","dsh","opencode","workbuddy"].map(id=>({id,ready:true,models:[]})),runAgent:async r=>{
    r.progress("正在执行本地命令");
    r.progress("正在执行本地命令");
    r.progress("secret test payload");
    await gate;
    r.progress("已执行本地命令");
    return {text:"核对完成",reportedModel:"mock-model"};
  }});
  const p=a({action:"new",goal:"测试对话",folder:root,agent:"codex",draft:true,roles:{...roleConfig,chat:{agent:"codex",model:""}}}).project;
  const pending=a({action:"chat",id:p.id,text:"解释计划",ask:true}).project;
  assert.equal(pending.chatting,true);assert.equal(pending.chatActivity.mode,"model");
  await sleep(20);
  const mid=a({action:"get",id:p.id}).project;
  assert.equal(mid.chatActivity.events.length,1);
  assert.equal(mid.chatActivity.events[0].count,2);
  assert.equal(mid.chatActivity.events[0].text,"正在执行本地命令");
  release();
  await sleep(40);
  const done=api(root)({action:"get",id:p.id}).project.chat.at(-1);
  assert.equal(done.by,"Octo");assert.equal(done.activity.status,"success");
  assert.ok(done.activity.finished>=done.activity.started);
  assert.deepEqual(done.activity.events.map(e=>e.text),["正在执行本地命令","已执行本地命令"]);
  assert.doesNotMatch(JSON.stringify(done.activity),/secret/);
});
test("Chat Agent · local record has distinct timing and no invented tool activity",async t=>{
  const root=dir(t),a=api(root,{catalog:["codex","dsh","opencode","workbuddy"].map(id=>({id,ready:true,models:[]}))});
  const p=a({action:"new",goal:"测试",folder:root,agent:"codex",draft:true,roles:roleConfig}).project;
  a({action:"chat",id:p.id,text:"现在在哪一步",ask:true});
  await sleep(30);
  const reply=a({action:"get",id:p.id}).project.chat.at(-1);
  assert.equal(reply.activity.mode,"local");assert.equal(reply.activity.events.length,0);
  assert.equal(reply.activity.status,"success");
});

test("desktop preferences are durable and validated",t=>{
  const root=dir(t),a=api(root);
  assert.deepEqual(a({action:"preferencesUI"}).preferences,{language:"zh",theme:"dark",font:100,name:"",timezone:"auto",notifications:true,autoUpdate:true,dismissedUpdate:""});
  a({action:"preferencesUI",patch:{language:"en",theme:"light",font:120,name:"Local tester"}});
  assert.deepEqual(api(root)({action:"preferencesUI"}).preferences,{language:"en",theme:"light",font:120,name:"Local tester",timezone:"auto",notifications:true,autoUpdate:true,dismissedUpdate:""});
  assert.throws(()=>a({action:"preferencesUI",patch:{theme:"bad"}}));
  a({action:"preferencesUI",patch:{timezone:"America/New_York"}});
  assert.equal(api(root)({action:"preferencesUI"}).preferences.timezone,"America/New_York");
  a({action:"preferencesUI",patch:{timezone:"Asia/Shanghai"}});
  assert.equal(api(root)({action:"preferencesUI"}).preferences.timezone,"Asia/Shanghai");
  assert.throws(()=>a({action:"preferencesUI",patch:{timezone:"Not/A_Zone"}}));
  for(const font of [75,85,95,105,135,155]){a({action:"preferencesUI",patch:{font}});assert.equal(api(root)({action:"preferencesUI"}).preferences.font,font);}
  for(const font of [70,157,160,101,"100"])assert.throws(()=>a({action:"preferencesUI",patch:{font}}));
});
test("project description persists on create, updates via projectSettings, and surfaces in list",t=>{
  const root=dir(t),a=api(root,{catalog:[{id:"codex",ready:true,models:[]}]});
  const created=a({action:"new",goal:"Build site",title:"Site",description:"老北京风格学校主页",agent:"codex",draft:true,folder:root}).project;
  assert.equal(created.description,"老北京风格学校主页");
  const updated=a({action:"projectSettings",id:created.id,description:"更新后的项目简介"}).project;
  assert.equal(updated.description,"更新后的项目简介");
  const listed=api(root)({action:"get",id:created.id}).list.find(x=>x.id===created.id);
  assert.equal(listed.description,"更新后的项目简介");
});
test("project menu targets the requested project, safely exports and restores",t=>{
  const root=dir(t),a=api(root,{catalog:[{id:"codex",ready:true,models:[]}]});
  const first=a({action:"new",goal:"First",title:"First",agent:"codex",draft:true,folder:root}).project;
  const second=a({action:"new",goal:"Second",title:"Second",agent:"codex",draft:true,folder:root}).project;
  a({action:"projectMeta",id:second.id,pin:true,unread:true,title:"Renamed"});
  const rows=api(root)({action:"get",id:first.id}).list;
  assert.equal(rows[0].id,second.id);assert.equal(rows[0].unread,true);assert.equal(rows[0].title,"Renamed");
  assert.equal(rows.find(x=>x.id===first.id).title,"First");
  a({action:"chat",id:second.id,text:"<script>alert(1)</script>",ask:false});
  const transcript=a({action:"browserTranscript",id:second.id});
  assert.match(transcript.html,/&lt;script&gt;/);assert.doesNotMatch(transcript.html,/<script>/);
  a({action:"deleteProject",id:second.id});assert.equal(a({action:"get",id:second.id}).project,null);
  assert.ok(a({action:"projectTrash"}).items.some(x=>x.id===second.id));
  a({action:"projectTrash",restore:second.id});assert.equal(a({action:"get",id:second.id}).project.title,"Renamed");
  assert.throws(()=>a({action:"projectTrash",restore:"../x"}));
});

test("public update channel validates signed-in-independent release metadata and fails honestly",async()=>{
 const {onlineVersionInfo,versionStatus}=await import("../src/version.mjs");
 const local=versionStatus("0.9.3","0.9.3","0.9.3");
 const release=tag=>({tag_name:"v"+tag,draft:false,prerelease:false,assets:[{name:"Octo-"+tag+"-macos-arm64.zip"},{name:"Octo-"+tag+"-macos-arm64.zip.sha256"}]});
 for(const [tag,status] of [["0.9.4","available"],["0.9.3","current"],["0.9.2","development"]]){
  const r=await onlineVersionInfo({local,platform:"darwin",fetcher:async(url,opts)=>{assert.equal(url,"https://api.github.com/repos/DavideLeee/Octo/releases/latest");assert.equal(opts.redirect,"error");return Response.json(release(tag))}});
  assert.equal(r.status,status);assert.equal(r.online,true);
 }
 const unavailable=await onlineVersionInfo({local,fetcher:async()=>Response.json({tag_name:"v99.9.9",assets:[]})});
 assert.equal(unavailable.online,false);assert.match(unavailable.message,/无法连接 GitHub/);
});
