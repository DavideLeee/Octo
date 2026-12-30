import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { randomUUID } from "node:crypto";

const STORE_FILE = ".playbooks.json";

export const BUILTIN_PLAYBOOKS = Object.freeze([
  {
    id: "paper-repro",
    builtin: true,
    name: "学术论文复现",
    nameEn: "Paper reproduction",
    desc: "拆解方法 → 核查数据与基线 → 复现代码与稳健性检验 → 独立复核与报告",
    descEn: "Method breakdown → data & baseline check → replication code & robustness → review & report",
    guidance: "按学术复现流程规划：先拆解原文假设与评价指标，再核对数据口径与时间防泄漏，接着编写复现代码与敏感性实验，最后与原文结果逐项比对并由独立审查核对结论。",
    criteria: [
      "数据口径与处理步骤清晰可复查，无未来信息泄漏",
      "核心表格/指标已真实运行生成并附可复现代码",
      "结论与原文差异来源有明确说明与证据",
    ],
  },
  {
    id: "quant-research",
    builtin: true,
    name: "量化因子研究",
    nameEn: "Quant factor research",
    desc: "数据防泄漏审查 → 样本内/样本外并行回测 → 过拟合反证 → 限轮迭代达标",
    descEn: "Leakage audit → in/out-of-sample backtests → overfitting falsification → bounded iteration",
    guidance: "采用多轮量化研究流程：先建立无泄漏的回测评价框架，并行安排样本内收益与样本外稳健性/换手率检验，遇到过拟合或夏普不达标时带具体证据退回迭代（设置合理轮数上限）。",
    criteria: [
      "评价框架通过无未来数据泄漏独立审查",
      "包含样本外稳健性、交易成本与换手率评估",
      "输出完整因子代码、绩效图表与局限性说明",
    ],
  },
  {
    id: "web-build",
    builtin: true,
    name: "网站与落地页制作",
    nameEn: "Website & landing page",
    desc: "信息架构与审美定调 → 页面开发 → 桌面/手机真实截图验收 → 精修",
    descEn: "IA & visual direction → build → desktop & mobile screenshot review → polish",
    guidance: "先明确视觉语言、配色与信息层次，再开发响应式页面；每个阶段结束后依靠宿主提供的桌面与手机真实截图核对排版、对比度、溢出与交互体验，不达标则退回局部精修。",
    criteria: [
      "桌面端与移动端截图均无文字截断、重叠或横向溢出",
      "核心交互与导航链接全部真实可用",
      "视觉克制统一，符合项目品牌气质",
    ],
  },
  {
    id: "deep-report",
    builtin: true,
    name: "深度研报与分析",
    nameEn: "Deep research report",
    desc: "事实资料搜集 → 数据交叉核对 → 结构化撰写 → 证据逐条复核",
    descEn: "Source gathering → cross-check → structured report → evidence review",
    guidance: "先搜集并分类整理原始材料与数据，进行交叉核验并标注来源与不确定性，再撰写逻辑清晰、重点突出的结构化报告，最后由审查环节核对所有数字和引用是否均有据可查。",
    criteria: [
      "关键数据与结论均附明确来源或推导依据",
      "结构清晰，首页提供可直接阅读的核心摘要",
      "明确区分事实、推断与待验证假设",
    ],
  },
  {
    id: "feature-dev",
    builtin: true,
    name: "软件功能开发",
    nameEn: "Software feature",
    desc: "方案设计 → 模块实现 → 自动化测试验证 → 审查返工",
    descEn: "Design → implementation → automated tests → review & rework",
    guidance: "先梳理最小可行设计与影响边界，再拆分独立模块并行实现，随后运行并补齐自动化测试，确认无回归后再交付并附改动说明。",
    criteria: [
      "改动范围克制清晰，不破坏已有功能",
      "关键路径有自动化测试且实际运行通过",
      "提供简洁的改动说明与使用方式",
    ],
  },
]);

function storePath(dir) {
  return join(dir, STORE_FILE);
}

function readCustom(dir) {
  try {
    const raw = JSON.parse(readFileSync(storePath(dir), "utf8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeCustom(dir, list) {
  const p = storePath(dir);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p + ".tmp", JSON.stringify(list, null, 2), { mode: 0o600 });
  renameSync(p + ".tmp", p);
}

export function listPlaybooks(dir) {
  const custom = readCustom(dir).map((x) => ({ ...x, builtin: false }));
  return [...BUILTIN_PLAYBOOKS, ...custom];
}

export function getPlaybook(dir, id) {
  if (!id) return null;
  return listPlaybooks(dir).find((p) => p.id === id) || null;
}

export function savePlaybook(dir, input = {}) {
  const name = String(input.name || "").trim().slice(0, 60);
  if (!name) throw Error("请填写模板名称");
  const desc = String(input.desc || "").trim().slice(0, 160);
  const guidance = String(input.guidance || "").trim().slice(0, 2000);
  const criteria = (Array.isArray(input.criteria) ? input.criteria : [])
    .map((c) => String(c || "").trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 15);
  const nodes = Array.isArray(input.workflow?.nodes)
    ? input.workflow.nodes.slice(0, 16).map((n) => ({
        title: String(n.title || "").slice(0, 80),
        role: String(n.role || "").slice(0, 40),
        kind: n.kind || "task",
      }))
    : [];
  const list = readCustom(dir);
  const entry = {
    id: "custom-" + randomUUID().slice(0, 8),
    builtin: false,
    name,
    desc: desc || (nodes.length ? nodes.slice(0, 4).map((n) => n.title).join(" → ") : "自定义项目模板"),
    guidance:
      guidance ||
      (nodes.length
        ? "参考以下阶段路线规划本项目：" + nodes.map((n) => `${n.title}（${n.role || "帮手"}）`).join(" → ")
        : "按项目目标稳步规划、独立验收。"),
    criteria,
    createdAt: Date.now(),
  };
  list.unshift(entry);
  writeCustom(dir, list.slice(0, 30));
  return entry;
}

export function deletePlaybook(dir, id) {
  const list = readCustom(dir);
  const next = list.filter((p) => p.id !== id);
  writeCustom(dir, next);
  return { ok: true, playbooks: listPlaybooks(dir) };
}
