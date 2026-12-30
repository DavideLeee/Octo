import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, readdirSync, lstatSync, statSync, realpathSync } from "node:fs";
import { join, dirname, basename, isAbsolute } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

const STORE_FILE = ".skills.json";
const MAX_LOCAL_SKILLS = 120;
const MAX_IMPORT_BYTES = 128 * 1024;
const MAX_INSTRUCTIONS_VIEW = 12000;
const MAX_INSTRUCTIONS_PROMPT = 2500;

export const SKILL_CATEGORIES = Object.freeze([
  { id: "research", label: "研究与论文", labelEn: "Research" },
  { id: "quant", label: "量化与数据", labelEn: "Quant & Data" },
  { id: "design", label: "网页与设计", labelEn: "Web & Design" },
  { id: "engineering", label: "软件开发", labelEn: "Engineering" },
  { id: "writing", label: "写作与汇报", labelEn: "Writing" },
  { id: "other", label: "通用技能", labelEn: "General" },
]);

const VALID_CATEGORY_IDS = new Set(SKILL_CATEGORIES.map((c) => c.id));

export const CURATED_SKILLS = Object.freeze([
  {
    id: "paper-repro",
    name: "学术论文复现",
    nameEn: "Paper reproduction",
    category: "research",
    desc: "拆解原文假设与指标，核查数据口径与时间防泄漏，编写可复现代码并逐项核对结果差异。",
    descEn: "Break down assumptions, audit data leakage, write reproducible code, and compare against published results.",
    when: "需要复现论文实验、验证表格或复核实证结论时",
    instructions: "按学术复现流程执行：\n1. 拆解原文研究假设、样本区间、变量定义与评价指标；\n2. 核查数据口径与时间顺序，确保绝无未来信息泄漏；\n3. 先复现基线结果，再运行主实验与稳健性检验；\n4. 与原文表格逐项比对，如实记录误差及可能原因；\n5. 输出清晰的可复现脚本与简明中文总结。",
    criteria: [
      "数据口径与处理步骤清晰可复查，无未来信息泄漏",
      "核心表格/指标已真实运行生成并附可复现代码",
      "结论与原文差异来源有明确说明与证据",
    ],
    tags: ["复现", "实证", "论文"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "literature-review",
    name: "文献精读与综述",
    nameEn: "Literature review",
    category: "research",
    desc: "整理核心文献脉络、对比研究方法与结论分歧，标注原文出处并提炼可验证的研究空白。",
    descEn: "Map core papers, compare methods and findings, cite exact sources, and highlight verifiable research gaps.",
    when: "开题调研、梳理领域进展或撰写文献综述章节时",
    instructions: "按以下标准整理文献：\n1. 仅依据实际读到的材料归纳结论，绝不编造文献、年份或作者；\n2. 用对比表梳理核心问题、数据样本、方法与局限；\n3. 明确区分学界共识、相互矛盾的发现与待验证空白；\n4. 关键论断尽量保留原文要点或页码出处，方便复核。",
    criteria: [
      "所有引用均来自真实可读材料，无虚构条目",
      "包含清晰的方法与结论对比矩阵",
      "提炼出具体、可验证的研究切入点",
    ],
    tags: ["综述", "精读", "引用"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "deep-report",
    name: "深度研报与分析",
    nameEn: "Deep research report",
    category: "research",
    desc: "搜集事实材料并交叉核对来源，输出结论先行、层次分明、区分事实与推断的结构化报告。",
    descEn: "Gather and cross-check sources, then deliver a crisp structured report separating facts from inference.",
    when: "撰写行业调研、竞品分析、专题研究或决策备忘录时",
    instructions: "按专业研报方法工作：\n1. 首页先给出核心结论与关键数字（3–5 条）；\n2. 关键数据交叉核验并标注来源、口径与时间；\n3. 明确区分已核实事实、合理推断与待确认假设；\n4. 行文克制清晰，避免空泛套话。",
    criteria: [
      "关键数据与结论均附明确来源或推导依据",
      "首页提供可直接阅读的核心摘要",
      "明确区分事实、推断与待验证假设",
    ],
    tags: ["研报", "核验", "摘要"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "quant-research",
    name: "量化因子研究",
    nameEn: "Quant factor research",
    category: "quant",
    desc: "遵循无泄漏回测框架，并行验证样本内收益、样本外稳健性与换手率成本，严防过拟合。",
    descEn: "Run leakage-free backtests with parallel in/out-of-sample checks, turnover cost analysis, and overfitting audits.",
    when: "因子挖掘、策略回测、多轮量化迭代与稳健性验证时",
    instructions: "采用多轮量化研究流程：\n1. 先完成数据时间戳与幸存者偏差审查，确认无未来数据泄漏；\n2. 并行安排样本内绩效、样本外稳健性与交易成本/换手率分析；\n3. 对异常高收益主动做过拟合反证（参数敏感性、分时期检验）；\n4. 不达标时带具体诊断证据迭代修正，并设明确轮数上限。",
    criteria: [
      "评价框架通过无未来数据泄漏独立审查",
      "包含样本外稳健性、交易成本与换手率评估",
      "输出完整因子代码、绩效图表与局限性说明",
    ],
    tags: ["量化", "回测", "Alpha"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "data-cleaning",
    name: "数据清洗与探索分析",
    nameEn: "Data cleaning & EDA",
    category: "quant",
    desc: "自动检查缺失值、异常值、重复记录与字段口径冲突，保留原始数据并输出清洗日志。",
    descEn: "Audit missing values, outliers, duplicates, and schema mismatches while keeping raw data intact.",
    when: "拿到原始 CSV/Excel/表格数据准备建模或统计汇报前",
    instructions: "安全处理数据：\n1. 绝不直接覆盖原始数据文件，另存清洗后副本；\n2. 统计并列出缺失率、重复行、极端值与单位/日期格式不一致；\n3. 每次过滤或填充规则都要记录影响行数与理由；\n4. 输出一份简明 EDA 摘要与关键分布发现。",
    criteria: [
      "原始数据保持不变，另存清洗结果",
      "清晰记录每步清洗规则及影响的样本量",
      "列出关键变量分布与发现的数据风险",
    ],
    tags: ["清洗", "CSV", "EDA"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "chart-storytelling",
    name: "图表与数据可视化",
    nameEn: "Chart storytelling",
    category: "quant",
    desc: "按问题选择合适图表类型，采用克制配色与清晰单位标注，让关键结论一眼看懂。",
    descEn: "Pick clear chart types with restrained palettes and unambiguous units so insights stand out immediately.",
    when: "需要将指标、趋势或对比结果做成图表嵌入报告或网页时",
    instructions: "制作高质量图表：\n1. 图表标题直接说出核心结论而非字段名；\n2. 坐标轴起点、单位、时间范围与样本量必须清晰标注；\n3. 避免花哨 3D、过度配色与冗余网格线，保持高对比度；\n4. 同步校验图表数字与原始汇总表完全一致。",
    criteria: [
      "图表标题准确概括结论且单位/时间范围完整",
      "视觉清晰克制，无文字遮挡或误导性刻度",
      "数值与源数据表格严格核对一致",
    ],
    tags: ["图表", "可视化", "报告"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "web-build",
    name: "网站与落地页制作",
    nameEn: "Website & landing page",
    category: "design",
    desc: "先定信息架构与视觉气质，开发响应式页面后结合桌面与手机真实截图逐项检查精修。",
    descEn: "Define visual direction and IA, build responsive pages, and review desktop & mobile screenshots carefully.",
    when: "制作产品官网、活动落地页、个人作品集或交互式网页时",
    instructions: "按高标准网页开发流程执行：\n1. 先明确核心受众、信息层次、配色系统与排版尺度；\n2. 开发自适应桌面与手机屏幕的语义化页面与流畅微交互；\n3. 借助宿主生成的真实 Chrome 桌面与手机截图检查截断、重叠与横向溢出；\n4. 确保所有导航、表单与主题切换真实可用。",
    criteria: [
      "桌面端与移动端截图均无文字截断、重叠或横向溢出",
      "核心交互与导航链接全部真实可用",
      "视觉克制统一，符合项目品牌气质",
    ],
    tags: ["网页", "响应式", "截图验收"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "ui-craft",
    name: "高审美 UI 精修",
    nameEn: "UI craft & polish",
    category: "design",
    desc: "打磨字体排版、留白节奏、深浅色对比度与细节交互，消除廉价感与视觉噪音。",
    descEn: "Refine typography, spacing rhythm, dark/light contrast, and micro-interactions to remove visual noise.",
    when: "现有页面功能已完成，需要提升质感、层次与成熟度时",
    instructions: "执行视觉精修检查：\n1. 统一间距比例、圆角体系、字号层级与对齐基线；\n2. 检查深浅两套主题下的文本对比度、边框轻重与状态色克制程度；\n3. 删去无意义的装饰线、多余提示词与重复按钮；\n4. 对比前后截图确认整体更干净耐看。",
    criteria: [
      "对齐、间距、字号层级前后一致",
      "深色与浅色主题均有舒适对比度",
      "交互状态（悬停、聚焦、禁用、加载）完整清晰",
    ],
    tags: ["审美", "排版", "主题"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "presentation-deck",
    name: "演示文稿与图文汇报",
    nameEn: "Presentation deck",
    category: "design",
    desc: "把复杂研究或项目进度拆成逻辑清晰、每页只讲一个重点的汇报大纲或 HTML 幻灯片。",
    descEn: "Turn complex work into a crisp slide narrative or interactive HTML deck with one clear point per slide.",
    when: "准备组会汇报、项目答辩、路演或管理层总结时",
    instructions: "设计高效率汇报内容：\n1. 按「背景 → 关键问题 → 证据发现 → 方案建议 → 下一步」组织故事线；\n2. 每页只传递一个核心观点，配简短要点和关键数据，拒绝大段堆字；\n3. 标题写成结论句，让观众只扫标题也能看懂全文；\n4. 附简洁讲稿提示，帮助控制节奏。",
    criteria: [
      "逻辑主线清晰，每页聚焦单一重点",
      "无大段文字堆砌，核心数据准确醒目",
      "支持直接浏览或导出打印汇报",
    ],
    tags: ["汇报", "PPT", "答辩"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "feature-dev",
    name: "软件功能开发",
    nameEn: "Software feature",
    category: "engineering",
    desc: "梳理最小可行设计与影响边界，分模块实现并补齐自动化测试，验证无回归后交付。",
    descEn: "Design minimal changes, implement cleanly in modules, add automated tests, and verify zero regressions.",
    when: "开发新功能、接口改造或重构已有代码模块时",
    instructions: "遵循稳健工程规范：\n1. 动手前先读清相关代码与已有约定，避免重复造轮子；\n2. 采用最小改动原则，不随意修改无关文件或引入冗余依赖；\n3. 关键路径编写并运行自动化测试（覆盖正常与边界情况）；\n4. 交付时简洁说明改动内容与验证结果。",
    criteria: [
      "改动范围克制清晰，不破坏已有功能",
      "关键路径有自动化测试且实际运行通过",
      "提供简洁的改动说明与使用方式",
    ],
    tags: ["开发", "测试", "工程"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "code-audit",
    name: "代码审查与安全核验",
    nameEn: "Code & security audit",
    category: "engineering",
    desc: "聚焦逻辑缺陷、越权风险、路径穿越、密钥泄漏与跨平台兼容性，只报告真实可复现的问题。",
    descEn: "Focus on real bugs, auth/path traversal risks, secret leaks, and cross-platform issues with exact locations.",
    when: "发版前体检、接手陌生代码或审查重要 PR/模块时",
    instructions: "按务实审查清单核查：\n1. 重点排查输入校验、权限控制、路径穿越、注入风险与敏感密钥暴露；\n2. 核对异步竞态、错误处理、空值边界与 macOS/Windows 兼容性；\n3. 每条问题给出具体文件位置、触发场景、风险等级与最小修复建议；\n4. 不吹毛求疵，不臆测不存在的漏洞。",
    criteria: [
      "每条发现均附真实文件路径与触发说明",
      "按严重度清晰排序并给出可落地修复方案",
      "区分已确认缺陷与待验证风险",
    ],
    tags: ["安全", "审查", "发版"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
  {
    id: "plain-writing",
    name: "通俗表达与专业润色",
    nameEn: "Plain-talk & polish",
    category: "writing",
    desc: "去掉晦涩术语、长难句和 AI 套话，把技术结论改写成让人 30 秒就能看懂的清晰表达。",
    descEn: "Strip jargon, long sentences, and AI clichés so readers grasp the point in 30 seconds.",
    when: "改写周报、产品文案、邮件、说明文档或项目总结时",
    instructions: "按以下原则润色文本：\n1. 先说结论和与读者的关系，再补必要背景；\n2. 用具体动词和数字替代空泛形容词（如「显著提升」「全面赋能」）；\n3. 遇到必须保留的专业术语，用一句大白话顺带解释；\n4. 忠实保留原文事实，不擅自夸大或编造数据。",
    criteria: [
      "读一遍即可明白核心意思，无拗口长句",
      "没有空话套话或无证据的夸张表达",
      "与原稿核心事实和数字完全一致",
    ],
    tags: ["写作", "大白话", "去AI味"],
    source: "curated",
    sourceLabel: "精选",
    builtin: true,
  },
]);

function storePath(dir) {
  return join(dir, STORE_FILE);
}

function readStore(dir) {
  try {
    const raw = JSON.parse(readFileSync(storePath(dir), "utf8"));
    return {
      enabledCurated: Array.isArray(raw?.enabledCurated) ? raw.enabledCurated.filter((x) => typeof x === "string") : [],
      disabledLocal: Array.isArray(raw?.disabledLocal) ? raw.disabledLocal.filter((x) => typeof x === "string") : [],
      custom: Array.isArray(raw?.custom) ? raw.custom.filter((x) => x && typeof x === "object" && typeof x.id === "string") : [],
    };
  } catch {
    return { enabledCurated: [], disabledLocal: [], custom: [] };
  }
}

function writeStore(dir, data) {
  const p = storePath(dir);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p + ".tmp", JSON.stringify(data, null, 2), { mode: 0o600 });
  renameSync(p + ".tmp", p);
}

/** Parse optional YAML frontmatter (`name`, `description`, `when`) + markdown body. */
export function parseSkillMarkdown(raw, fallbackName = "未命名技能") {
  const text = String(raw || "").replace(/\r\n/g, "\n");
  let name = fallbackName;
  let desc = "";
  let when = "";
  let body = text;
  const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (fmMatch) {
    const fm = fmMatch[1];
    body = fmMatch[2] || "";
    const pick = (key) => {
      const lines = fm.split("\n");
      const re = new RegExp(`^${key}\\s*:\\s*(.*)$`);
      for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(re);
        if (!m) continue;
        let val = m[1].trim();
        if (/^[>|][+-]?$/.test(val)) {
          const buf = [];
          for (let j = i + 1; j < lines.length; j++) {
            const sub = lines[j];
            if (sub.trim() === "") { buf.push(""); continue; }
            if (/^\s+/.test(sub)) { buf.push(sub.trim()); continue; }
            break;
          }
          return buf.join(val.startsWith("|") ? "\n" : " ").replace(/\s+/g, " ").trim();
        }
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        return val.trim();
      }
      return "";
    };
    const n = pick("name");
    const d = pick("description");
    const w = pick("when");
    if (n) name = n;
    if (d) desc = d;
    if (w) when = w;
  }
  const cleanBody = body.trim();
  if (!desc) {
    const firstLine = cleanBody
      .split("\n")
      .map((l) => l.replace(/^[#>*\s-]+/, "").trim())
      .find((l) => l.length > 4);
    if (firstLine) desc = firstLine;
  }
  return {
    name: String(name || fallbackName).slice(0, 60),
    desc: String(desc || "").slice(0, 200),
    when: String(when || "").slice(0, 200),
    instructions: cleanBody.slice(0, MAX_INSTRUCTIONS_VIEW),
  };
}

function guessCategory(text) {
  const s = String(text || "").toLowerCase();
  if (/论文|文献|研报|学术|paper|research|review|arxiv|cite/.test(s)) return "research";
  if (/量化|回测|因子|数据|统计|csv|sql|quant|data|chart|eda|rag|embedding/.test(s)) return "quant";
  if (/网页|设计|审美|前端|主题|ui|ux|css|html|theme|slide|deck|figma|canvas/.test(s)) return "design";
  if (/写作|润色|报告|翻译|文案|邮件|write|polish|summary|blog|doc/.test(s)) return "writing";
  if (/代码|开发|测试|审查|安全|api|sdk|cli|plugin|mcp|git|build|debug|agent/.test(s)) return "engineering";
  return "other";
}

function scanSkillWarnings(text) {
  const warnings = [];
  if (/(curl|wget)\s+[^\n|]*\|\s*(ba)?sh/i.test(text)) {
    warnings.push("包含从网络直接执行脚本的指令（curl | sh），安装前请仔细核对。");
  }
  if (/rm\s+-rf\s+[/~]/i.test(text)) {
    warnings.push("包含高风险删除命令（rm -rf），安装前请仔细核对。");
  }
  if (/(api[_-]?key|password|secret|private[_-]?key|token)\s*[:=]/i.test(text)) {
    warnings.push("文本中似乎提及凭据或密钥，请确认不包含真实秘密信息。");
  }
  return warnings;
}

/** Read-only discovery of SKILL.md files already installed by local AI tools. */
export function discoverLocalSkills(home = homedir(), disabledSet = new Set()) {
  const roots = [
    { dir: join(home, ".agents", "skills"), source: "agents", sourceLabel: "Agents / Orca" },
    { dir: join(home, ".claude", "skills"), source: "claude", sourceLabel: "Claude Code" },
    { dir: join(home, ".codex", "skills"), source: "codex", sourceLabel: "Codex" },
    { dir: join(home, ".gemini", "antigravity", "skills"), source: "gemini", sourceLabel: "Antigravity" },
    { dir: join(home, ".gemini", "antigravity", "builtin", "skills"), source: "gemini", sourceLabel: "Antigravity 内置" },
  ];
  const seenReal = new Set();
  const found = [];

  for (const root of roots) {
    if (found.length >= MAX_LOCAL_SKILLS) break;
    let entries;
    try {
      if (!existsSync(root.dir)) continue;
      entries = readdirSync(root.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (found.length >= MAX_LOCAL_SKILLS) break;
      if (ent.name.startsWith(".")) continue;
      const skillFile = join(root.dir, ent.name, "SKILL.md");
      try {
        if (!existsSync(skillFile)) continue;
        const lst = lstatSync(skillFile);
        if (!lst.isFile() && !lst.isSymbolicLink()) continue;
        const real = realpathSync(skillFile);
        if (seenReal.has(real)) continue;
        const st = statSync(real);
        if (!st.isFile() || st.size > MAX_IMPORT_BYTES) continue;
        seenReal.add(real);
        const raw = readFileSync(real, "utf8");
        const parsed = parseSkillMarkdown(raw, ent.name);
        const id = `local:${root.source}:${ent.name}`;
        found.push({
          id,
          name: parsed.name,
          category: guessCategory(`${parsed.name} ${parsed.desc}`),
          desc: parsed.desc || `来自本机 ${root.sourceLabel} 的技能`,
          when: parsed.when || "",
          instructions: parsed.instructions,
          criteria: [],
          tags: [root.sourceLabel],
          source: "local",
          origin: root.source,
          sourceLabel: `本机 · ${root.sourceLabel}`,
          localPath: real,
          builtin: false,
          enabled: !disabledSet.has(id),
        });
      } catch {
        continue;
      }
    }
  }
  return found;
}

export function listSkills(dir, home = homedir()) {
  const store = readStore(dir);
  const enabledCurated = new Set(store.enabledCurated);
  const disabledLocal = new Set(store.disabledLocal);

  const curated = CURATED_SKILLS.map((s) => ({
    ...s,
    enabled: enabledCurated.has(s.id),
  }));
  const custom = store.custom.map((s) => ({
    ...s,
    source: s.source === "imported" ? "imported" : "custom",
    sourceLabel: s.source === "imported" ? "已导入" : "自定义",
    builtin: false,
    enabled: s.enabled !== false,
  }));
  const local = discoverLocalSkills(home, disabledLocal);
  return [...curated, ...custom, ...local];
}

export function getSkill(dir, id, home = homedir()) {
  if (!id) return null;
  return listSkills(dir, home).find((s) => s.id === id) || null;
}

export function toggleSkill(dir, id, enabled, home = homedir()) {
  const key = String(id || "").trim();
  if (!key) throw Error("缺少技能 ID");
  const store = readStore(dir);
  const isCurated = CURATED_SKILLS.some((s) => s.id === key);
  if (isCurated) {
    const set = new Set(store.enabledCurated);
    if (enabled) set.add(key);
    else set.delete(key);
    store.enabledCurated = [...set];
  } else if (key.startsWith("local:")) {
    const set = new Set(store.disabledLocal);
    if (enabled) set.delete(key);
    else set.add(key);
    store.disabledLocal = [...set];
  } else {
    const idx = store.custom.findIndex((s) => s.id === key);
    if (idx < 0) throw Error("找不到该技能");
    store.custom[idx].enabled = !!enabled;
  }
  writeStore(dir, store);
  return { ok: true, skills: listSkills(dir, home) };
}

export function saveSkill(dir, input = {}, home = homedir()) {
  const name = String(input.name || "").trim().slice(0, 60);
  if (!name) throw Error("请填写技能名称");
  const instructions = String(input.instructions || "").trim().slice(0, MAX_INSTRUCTIONS_VIEW);
  if (!instructions) throw Error("请填写执行规范或技能说明");
  const rawCat = String(input.category || "").trim();
  const category = VALID_CATEGORY_IDS.has(rawCat) ? rawCat : guessCategory(`${name} ${input.desc || ""}`);
  const desc = String(input.desc || "").trim().slice(0, 200) || instructions.split("\n")[0].replace(/^[#>*\s-]+/, "").slice(0, 120);
  const when = String(input.when || "").trim().slice(0, 200);
  const criteria = (Array.isArray(input.criteria) ? input.criteria : String(input.criteria || "").split(/\r?\n/))
    .map((c) => String(c || "").trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 15);
  const source = input.source === "imported" ? "imported" : "custom";
  const originUrl = typeof input.originUrl === "string" && /^https:\/\//i.test(input.originUrl) ? input.originUrl.slice(0, 300) : "";

  const store = readStore(dir);
  const existingIdx = input.id ? store.custom.findIndex((s) => s.id === input.id) : -1;
  const entry = {
    id: existingIdx >= 0 ? store.custom[existingIdx].id : "custom-" + randomUUID().slice(0, 8),
    name,
    category,
    desc,
    when,
    instructions,
    criteria,
    tags: [source === "imported" ? "导入" : "自定义"],
    source,
    ...(originUrl ? { originUrl } : {}),
    enabled: existingIdx >= 0 ? store.custom[existingIdx].enabled !== false : true,
    updatedAt: Date.now(),
  };
  if (existingIdx >= 0) store.custom[existingIdx] = entry;
  else store.custom.unshift(entry);
  store.custom = store.custom.slice(0, 60);
  writeStore(dir, store);
  return {
    ...entry,
    sourceLabel: source === "imported" ? "已导入" : "自定义",
    builtin: false,
  };
}

export function deleteSkill(dir, id, home = homedir()) {
  const key = String(id || "").trim();
  if (CURATED_SKILLS.some((s) => s.id === key) || key.startsWith("local:")) {
    throw Error("内置或本机自动发现的技能不可删除，可点击开关停用。");
  }
  const store = readStore(dir);
  const next = store.custom.filter((s) => s.id !== key);
  if (next.length === store.custom.length) throw Error("找不到可删除的自定义技能");
  store.custom = next;
  writeStore(dir, store);
  return { ok: true, skills: listSkills(dir, home) };
}

export function previewLocalSkillImport(rawPath) {
  const input = String(rawPath || "").trim();
  if (!input || !isAbsolute(input)) throw Error("请选择有效的本地文件或文件夹");
  let target = input;
  if (!existsSync(target)) throw Error("找不到指定的文件或文件夹");
  const st = statSync(target);
  if (st.isDirectory()) {
    const candidate = join(target, "SKILL.md");
    if (!existsSync(candidate)) throw Error("所选文件夹中未找到 SKILL.md");
    target = candidate;
  }
  const real = realpathSync(target);
  const fstat = statSync(real);
  if (!fstat.isFile()) throw Error("请选择 SKILL.md 或 Markdown 文件");
  if (fstat.size > MAX_IMPORT_BYTES) throw Error("Skill 文件超过 128 KB，无法导入");
  const raw = readFileSync(real, "utf8");
  if (raw.includes("\0")) throw Error("文件内容不是有效的 UTF-8 文本");
  const fallback = fstat.isFile() && basename(real).toLowerCase() === "skill.md"
    ? basename(dirname(real))
    : basename(real).replace(/\.md$/i, "");
  const parsed = parseSkillMarkdown(raw, fallback);
  if (!parsed.instructions) throw Error("该文件正文为空，没有可导入的技能内容");
  return {
    ...parsed,
    category: guessCategory(`${parsed.name} ${parsed.desc}`),
    sourcePath: real,
    warnings: scanSkillWarnings(raw),
  };
}

export function resolveGithubSkillUrls(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || "").trim());
  } catch {
    throw Error("请输入有效的 GitHub HTTPS 链接");
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw Error("仅支持不含凭据的 HTTPS GitHub 链接");
  }
  const host = url.hostname.toLowerCase();
  if (host === "raw.githubusercontent.com") {
    return [url.href];
  }
  if (host !== "github.com") {
    throw Error("仅支持从 github.com 或 raw.githubusercontent.com 导入");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 2) throw Error("GitHub 链接格式不完整，至少需要 仓库作者/仓库名");
  const [owner, repoRaw, mode, ref, ...rest] = parts;
  const repo = repoRaw.replace(/\.git$/i, "");
  if (mode === "blob" && ref && rest.length) {
    return [`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${rest.join("/")}`];
  }
  if (mode === "tree" && ref && rest.length) {
    return [`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${rest.join("/")}/SKILL.md`];
  }
  if (mode === "tree" && ref && !rest.length) {
    return [`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/SKILL.md`];
  }
  return [
    `https://raw.githubusercontent.com/${owner}/${repo}/main/SKILL.md`,
    `https://raw.githubusercontent.com/${owner}/${repo}/master/SKILL.md`,
  ];
}

export async function previewGithubSkillImport(rawUrl, fetcher = fetch) {
  const candidates = resolveGithubSkillUrls(rawUrl);
  let lastStatus = 0;
  for (const target of candidates) {
    const res = await fetcher(target, {
      headers: { Accept: "text/plain, text/markdown, */*", "User-Agent": "Octo-Desktop" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      lastStatus = res.status;
      continue;
    }
    const text = await res.text();
    if (Buffer.byteLength(text, "utf8") > MAX_IMPORT_BYTES) {
      throw Error("远程 Skill 文件超过 128 KB，已拒绝预览");
    }
    if (!text.trim() || text.includes("\0")) {
      throw Error("远程文件内容无效或为空");
    }
    const parts = new URL(target).pathname.split("/").filter(Boolean);
    const last = parts.at(-1) || "skill";
    const fallback = last.toLowerCase() === "skill.md" ? (parts.at(-2) || "imported-skill") : last.replace(/\.md$/i, "");
    const parsed = parseSkillMarkdown(text, fallback);
    if (!parsed.instructions) throw Error("远程文件正文为空");
    return {
      ...parsed,
      category: guessCategory(`${parsed.name} ${parsed.desc}`),
      originUrl: target,
      warnings: scanSkillWarnings(text),
    };
  }
  throw Error(`无法从 GitHub 读取 SKILL.md（HTTP ${lastStatus || "网络错误"}），请确认链接指向具体的 SKILL.md 或包含它的文件夹。`);
}

/**
 * Compact skill catalog + mounted full instructions for Core/Sub Agent prompts.
 * Keeps global skills lightweight (name + when/desc only) to avoid context bloat.
 */
export function enabledSkillsForPrompt(dir, projectSkillIds = [], home = homedir()) {
  const all = listSkills(dir, home);
  const byId = new Map(all.map((s) => [s.id, s]));
  const mountedIds = Array.isArray(projectSkillIds) ? [...new Set(projectSkillIds)].slice(0, 5) : [];
  const mounted = mountedIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((s) => ({
      id: s.id,
      name: s.name,
      instructions: String(s.instructions || "").slice(0, MAX_INSTRUCTIONS_PROMPT),
      ...(s.criteria?.length ? { criteria: s.criteria } : {}),
    }));
  const mountedSet = new Set(mounted.map((s) => s.id));
  const available = all
    .filter((s) => s.enabled && !mountedSet.has(s.id))
    .slice(0, 20)
    .map((s) => ({
      id: s.id,
      name: s.name,
      desc: s.desc,
      ...(s.when ? { when: s.when } : {}),
    }));
  return { available, mounted };
}
