import { basename } from "node:path";

export const DEFAULT_CHAT_STYLE = { length: 1, tone: 1 };
export const LENGTH_LABELS = { 1: "简短", 2: "适中", 3: "详尽" };
export const TONE_LABELS = { 1: "大白话", 2: "商务", 3: "专业" };

export function normalizeChatStyle(raw) {
  const clamp = (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 3 ? n : 1;
  };
  return {
    length: clamp(raw?.length),
    tone: clamp(raw?.tone),
  };
}

export function chatStyleGuidance(rawStyle) {
  const style = normalizeChatStyle(rawStyle);
  const lengthGuide = {
    1: "篇幅要求【第1档·简短】：能一句话说清绝不用两句。聊天回复尽量不超过3句；Done和Plan总结各自控制在1–2句短话加最多2–3条极短要点（每条尽量不超过22字），不要客套和重复。",
    2: "篇幅要求【第2档·适中】：重点突出、条理清楚。可用2–3句概括现状，并列出关键结论、主要风险或后续2–3步安排。",
    3: "篇幅要求【第3档·详尽】：充分展开细节，说明完整背景、核验依据、前置依赖与潜在风险边界。",
  }[style.length];
  const toneGuide = {
    1: "专业度要求【第1档·大白话】：像得力助手给忙不过来的老板发微信，口语化、接地气、一看就懂。严禁出现 workflow、nodeId、JSON、Dispatch、Dispatcher、Sub Agent、Harness、Core、本地文件路径等系统词和生僻术语，把技术动作翻译成日常大白话（例如“找帮手干活”“核对数据”“正在改稿”）。",
    2: "专业度要求【第2档·商务】：干练清晰的职场汇报口吻，先结论后行动，明确说明可信度、进度节点与是否需要拍板，避免底层系统术语。",
    3: "专业度要求【第3档·专业】：使用严谨的领域专业术语与工程/研究表达，保留具体指标、验证方法、约束条件与技术细节。",
  }[style.tone];
  return `${lengthGuide}\n${toneGuide}`;
}

export function extractNarratorObject(text) {
  const s = String(text ?? "").trim();
  if (!s) return null;
  const tagged = s.match(/<octo_summary>([\s\S]*?)<\/octo_summary>/i);
  const candidate = tagged ? tagged[1].trim() : s;
  const fence = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1].trim() : candidate;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(body.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function stripSummaryTag(text) {
  return String(text ?? "").replace(/<octo_summary>[\s\S]*?<\/octo_summary>/gi, "").trim();
}

export function buildNarratorInput(p, { reason = "milestone", instruction = "" } = {}) {
  const style = normalizeChatStyle(p.chatStyle);
  const accepted = (p.accepted || []).slice(-8).map((a) => ({
    task: String(a.task || "").slice(0, 200),
    reason: String(a.reason || "").slice(0, 300),
    recheck: !!a.recheck,
    files: (a.files || []).map((f) => basename(String(f))),
    artifacts: (a.artifacts || []).slice(0, 6).map((x) => ({
      title: String(x.title || "").slice(0, 80),
      purpose: String(x.purpose || "").slice(0, 180),
      evidence: String(x.evidence || "").slice(0, 180),
      primary: !!x.primary,
    })),
  }));
  const progressMap = new Map();
  for (const row of p.workflowProgress || []) {
    if (row?.nodeId) progressMap.set(row.nodeId, row.state);
  }
  const upcomingNodes = (p.workflow?.nodes || []).slice(0, 12).map((n) => ({
    title: n.title,
    kind: n.kind,
    status: progressMap.get(n.id) || "pending",
  }));
  const recentStyleChats = (p.chat || [])
    .filter((m) => m.by !== "Octo")
    .slice(-6)
    .map((m) => String(m.text || "").slice(0, 300));
  return {
    trigger: reason,
    title: p.title,
    goal: String(p.goal || "").slice(0, 1200),
    state: p.state,
    pendingReview: !!p.delivery,
    needsUserAttention: p.state === "waiting" || p.state === "error",
    style,
    verifiedLedger: {
      acceptedCount: (p.accepted || []).filter((a) => !a.recheck).length,
      recheckCount: (p.accepted || []).filter((a) => a.recheck).length,
      accepted,
      verifiedFacts: (p.doneOverview?.verified || []).slice(0, 6),
      coreDoneFact: String(p.coreSummary?.text || "").slice(0, 600),
    },
    inProgressOrGaps: {
      currentTask: String(p.assignment?.request || "").slice(0, 400),
      latestFeedback: String(p.assignment?.attempts?.at(-1)?.feedback || "").slice(0, 300),
      gaps: (p.doneOverview?.gaps || []).slice(0, 5),
    },
    upcomingPlan: {
      corePlanFact: String(p.corePlanSummary?.text || "").slice(0, 600),
      phases: (p.superPlan || []).slice(0, 10),
      nodes: upcomingNodes,
      criteria: (p.criteria || []).slice(0, 6),
    },
    recentUserMessages: recentStyleChats,
    explicitUserInstruction: String(instruction || "").slice(0, 400),
  };
}

export function buildNarratorPrompt(p, opts = {}) {
  const style = normalizeChatStyle(p.chatStyle);
  const sys = [
    "你是只读项目对话助手，现在同时担任本项目的 Done 与 Plan 对外汇报人。",
    chatStyleGuidance(style),
    "严格事实原则（绝不可违反）：",
    "1. verifiedLedger 里才是已经过验收或核实的真实成果；inProgressOrGaps 里的内容只能写成“正在做 / 待审核 / 还缺什么”，绝对不能说成已经完成。",
    "2. 若项目刚启动或尚无已验收成果，直白说明“暂时还没做出可交付成果，正在推进第一步”，不要编造结果或数字。",
    "首句会单独出现在项目卡片上，请用一句短话说清具体结果，计划先说下一步要做什么。只有确实需要用户决定时才填写 attention，否则留空。不要重复项目名、罗列文件或估算百分比。",
    "3. 只返回纯 JSON，格式如下：{\"doneSummary\":\"说明已验收的结果和仍有的不确定性\",\"highlights\":[\"最多3条简洁核心结果（无已验收成果时返回空数组）\"],\"attention\":\"需要用户决定的问题，或空字符串\",\"planSummary\":\"说明现在正在做什么以及接下来1-2步计划\"}。",
  ].join("\n");
  return sys + "\n" + JSON.stringify(buildNarratorInput(p, opts));
}

export function applyNarration(p, obj, style, now = Date.now()) {
  if (!obj || typeof obj !== "object") return false;
  const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const doneSummary = clip(obj.doneSummary, 2500);
  const planSummary = clip(obj.planSummary, 2500);
  const attention = clip(obj.attention, 160);
  if (!doneSummary && !planSummary) return false;
  const hasAccepted = (p.accepted || []).length > 0 || (p.doneOverview?.verified || []).length > 0;
  const highlights = Array.isArray(obj.highlights) && hasAccepted
    ? obj.highlights.map((x) => clip(x, 220)).filter(Boolean).slice(0, 5)
    : undefined;
  const normalized = normalizeChatStyle(style || p.chatStyle);
  if (doneSummary) {
    p.doneOverview = {
      conclusion: doneSummary,
      verified: highlights !== undefined ? highlights : (p.doneOverview?.verified || []),
      gaps: p.doneOverview?.gaps || [],
      attention: attention || p.doneOverview?.attention || "",
      stale: false,
      time: now,
      narratorStyle: normalized,
    };
    p.coreSummary = { text: doneSummary, time: now, narrator: true, stale: false };
  }
  if (planSummary) {
    p.corePlanSummary = { text: planSummary, time: now, narrator: true, stale: false };
  }
  return true;
}
