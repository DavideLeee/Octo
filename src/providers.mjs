import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, resolve, relative, isAbsolute } from "node:path";
import { complete } from "./model.mjs";

const STORE_FILE = ".api-providers.json";

export const PROVIDER_PRESETS = Object.freeze({
  deepseek: {
    id: "deepseek",
    harnessId: "api-deepseek",
    name: "DeepSeek API",
    base: "https://api.deepseek.com",
    models: ["deepseek-chat", "deepseek-reasoner"],
    defaultModel: "deepseek-chat",
  },
  openai: {
    id: "openai",
    harnessId: "api-openai",
    name: "OpenAI API",
    base: "https://api.openai.com/v1",
    models: ["gpt-5.4", "gpt-4.1", "gpt-4.1-mini", "o3"],
    defaultModel: "gpt-4.1",
  },
  anthropic: {
    id: "anthropic",
    harnessId: "api-anthropic",
    name: "Claude API",
    base: "https://api.anthropic.com/v1",
    protocol: "anthropic",
    models: ["claude-sonnet-4-6", "claude-opus-4-6", "claude-haiku-4-5"],
    defaultModel: "claude-sonnet-4-6",
  },
  gemini: {
    id: "gemini",
    harnessId: "api-gemini",
    name: "Gemini API",
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: ["gemini-2.5-pro", "gemini-2.5-flash"],
    defaultModel: "gemini-2.5-flash",
  },
  custom: {
    id: "custom",
    harnessId: "api-custom",
    name: "自定义 OpenAI 接口",
    base: "",
    models: [],
    defaultModel: "",
  },
});

function maskKey(key) {
  const s = String(key || "").trim();
  if (!s) return "";
  if (s.length <= 8) return "••••";
  return s.slice(0, 3) + "…" + s.slice(-4);
}

function validateBaseUrl(raw) {
  const url = new URL(String(raw || "").trim());
  const isLocal = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" && !isLocal)
  ) {
    throw Error("接口地址必须使用 HTTPS（本机测试允许 localhost）");
  }
  return url.href.replace(/\/+$/, "").replace(/\/chat\/completions$/, "").replace(/\/messages$/, "");
}

function storePath(dir) {
  return join(dir, STORE_FILE);
}

function readRawProviders(dir) {
  try {
    const data = JSON.parse(readFileSync(storePath(dir), "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeRawProviders(dir, map) {
  const p = storePath(dir);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p + ".tmp", JSON.stringify(map, null, 2), { mode: 0o600 });
  renameSync(p + ".tmp", p);
}

/** Public masked list safe to send to renderer UI. Never exposes raw API keys. */
export function listProviders(dir) {
  const saved = readRawProviders(dir);
  return Object.values(PROVIDER_PRESETS).map((preset) => {
    const entry = saved[preset.id];
    const configured = !!(entry?.key && entry?.base);
    return {
      id: preset.id,
      harnessId: preset.harnessId,
      name: entry?.name || preset.name,
      base: entry?.base || preset.base,
      protocol: preset.protocol || "openai",
      models: Array.isArray(entry?.models) && entry.models.length ? entry.models : preset.models,
      defaultModel: entry?.defaultModel || preset.defaultModel,
      configured,
      keyHint: configured ? maskKey(entry.key) : "",
    };
  });
}

export function saveProvider(dir, input = {}) {
  const id = String(input.id || "").trim().toLowerCase();
  const preset = PROVIDER_PRESETS[id];
  if (!preset) throw Error("不支持的 API 服务商");
  const saved = readRawProviders(dir);
  const existing = saved[id] || {};
  const base = validateBaseUrl(input.base || existing.base || preset.base);
  const key = String(input.key || "").trim() || existing.key || "";
  if (!key) throw Error("请输入 API Key");
  const modelsInput = Array.isArray(input.models)
    ? input.models
    : typeof input.models === "string"
      ? input.models.split(/[\n,，\s]+/)
      : existing.models || preset.models;
  const models = [...new Set(modelsInput.map((m) => String(m || "").trim()).filter(Boolean))].slice(0, 30);
  if (!models.length) throw Error("请至少填写一个模型名称");
  const defaultModel = models.includes(input.defaultModel) ? input.defaultModel : models[0];
  saved[id] = {
    id,
    name: String(input.name || existing.name || preset.name).trim().slice(0, 60) || preset.name,
    base,
    protocol: preset.protocol || "openai",
    key,
    models,
    defaultModel,
    updatedAt: Date.now(),
  };
  writeRawProviders(dir, saved);
  return listProviders(dir).find((p) => p.id === id);
}

export function deleteProvider(dir, id) {
  const key = String(id || "").trim().toLowerCase();
  const saved = readRawProviders(dir);
  if (saved[key]) {
    delete saved[key];
    writeRawProviders(dir, saved);
  }
  return { ok: true, providers: listProviders(dir) };
}

export function getProviderConfig(dir, harnessIdOrId) {
  const raw = String(harnessIdOrId || "").replace(/^api-/, "");
  const saved = readRawProviders(dir);
  const entry = saved[raw];
  if (!entry?.key || !entry?.base) return null;
  return entry;
}

export function providerCatalogEntries(dir) {
  const saved = readRawProviders(dir);
  const out = [];
  for (const preset of Object.values(PROVIDER_PRESETS)) {
    const entry = saved[preset.id];
    if (!entry?.key || !entry?.base || !entry?.models?.length) continue;
    out.push({
      id: preset.harnessId,
      name: entry.name || preset.name,
      ready: true,
      virtual: true,
      providerId: preset.id,
      models: entry.models,
      defaultModel: entry.defaultModel || entry.models[0],
      modelNames: Object.fromEntries(entry.models.map((m) => [m, m])),
      reason: "API 直连已配置（无需命令行）",
    });
  }
  return out;
}

async function callAnthropic(cfg, system, userContent, signal, modelOverride) {
  const model = modelOverride || cfg.defaultModel || cfg.models[0];
  const r = await fetch(cfg.base + "/messages", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(150000)]),
    headers: {
      "Content-Type": "application/json",
      "x-api-key": cfg.key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 8192,
      system,
      messages: [{ role: "user", content: userContent }],
    }),
  });
  if (!r.ok) throw Error("Claude API 请求失败（" + r.status + "），请检查密钥与余额");
  const v = await r.json();
  const text = (v.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
  if (!text) throw Error("Claude API 未返回正文");
  const u = v.usage;
  const usage = u
    ? {
        input: Number(u.input_tokens) || 0,
        output: Number(u.output_tokens) || 0,
        cached: Number(u.cache_read_input_tokens) || 0,
      }
    : null;
  return { text, reportedModel: v.model || model, usage };
}

/**
 * Execute an Octo agent turn directly against a configured API provider.
 * For non-readOnly Sub Agent turns, supports safe `<octo_file path="...">...</octo_file>`
 * blocks strictly scoped inside `cwd`.
 */
export async function runProviderAgent(dir, { id, model, cwd, prompt, signal, readOnly = false, progress = () => {} }) {
  const cfg = getProviderConfig(dir, id);
  if (!cfg) throw Error("未找到对应的 API 直连配置，请在设置中重新填写 API Key。");
  const chosenModel = model && cfg.models.includes(model) ? model : cfg.defaultModel || cfg.models[0];
  progress("正在处理任务");
  const fileInstr = readOnly
    ? "你当前处于只读模式，直接按要求返回答案或 JSON。"
    : "你可以通过输出 <octo_file path=\"相对路径\">文件内容</octo_file> 来创建交付文件（仅允许相对路径），系统会自动保存到当前工作目录；最后请返回规定的 JSON summary。";
  const systemPrompt = "你是 Octo 托管的 API 直连智能体。" + fileInstr;

  let text = "", reportedModel = chosenModel, usage = null;
  if (cfg.protocol === "anthropic") {
    const res = await callAnthropic(cfg, systemPrompt, prompt, signal, chosenModel);
    text = res.text;
    reportedModel = res.reportedModel;
    usage = res.usage;
  } else {
    text = await complete(
      { base: cfg.base, model: chosenModel, key: cfg.key },
      systemPrompt,
      prompt,
      signal,
      (m) => { reportedModel = m; },
      (u) => { usage = u; },
    );
  }

  if (!readOnly && cwd && existsSync(cwd)) {
    const fileRe = /<octo_file\s+path="([^"]+)">\r?\n?([\s\S]*?)\r?\n?<\/octo_file>/gi;
    let m;
    while ((m = fileRe.exec(text)) !== null) {
      const relRaw = m[1].trim();
      if (!relRaw || isAbsolute(relRaw) || relRaw.includes("..")) continue;
      const target = resolve(cwd, relRaw);
      const rel = relative(resolve(cwd), target);
      if (!rel || /^\.\.(?:[\\/]|$)/.test(rel) || isAbsolute(rel)) continue;
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, m[2], "utf8");
      progress("已处理文件变更");
    }
  }
  return { text: text.trim(), reportedModel, usage };
}

export async function testProvider(dir, id) {
  const ctl = AbortSignal.timeout(30000);
  const res = await runProviderAgent(dir, {
    id,
    prompt: "请仅回复两个字母：OK",
    signal: ctl,
    readOnly: true,
  });
  return { ok: /OK/i.test(res.text), reportedModel: res.reportedModel, usage: res.usage };
}
