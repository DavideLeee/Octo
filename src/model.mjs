export function configure({ base, model, key }) {
  const url = new URL(base);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
  )
    throw Error("请使用 HTTPS 或本机模型地址");
  if (!model?.trim()) throw Error("请填写模型名称");
  return {
    base: url.href.replace(/\/+$/, "").replace(/\/chat\/completions$/, ""),
    model: model.trim(),
    key: key?.trim() || "",
  };
}

export async function complete(cfg, system, context, signal, onModel, onUsage) {
  const userContent = typeof context === "string" ? context : JSON.stringify(context);
  const r = await fetch(cfg.base + "/chat/completions", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(150000)]),
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Octo-Desktop/0.9.42",
      ...(cfg.key ? { Authorization: "Bearer " + cfg.key } : {}),
    },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userContent },
      ],
      max_tokens: 8192,
    }),
  });
  if (r.status === 404)
    throw Error(
      "找不到模型或接口。请填写服务根地址（如 https://api.deepseek.com），检查模型名后重试。",
    );
  if (!r.ok) throw Error("模型请求失败（" + r.status + "），请检查地址、模型、密钥和余额");
  const v = await r.json(),
    text = v.choices?.[0]?.message?.content;
  if (v.choices?.[0]?.finish_reason === "length")
    throw Error("模型输出达到上限。本步未完成，请缩小任务范围再试。");
  if (typeof text !== "string" || !text.trim()) throw Error("模型没有返回可用正文");
  if (typeof v.model === "string") onModel?.(v.model);
  const u = v.usage;
  if (u && typeof u === "object") {
    const input = Number(u.prompt_tokens ?? u.input_tokens) || 0;
    const output = Number(u.completion_tokens ?? u.output_tokens) || 0;
    const cached = Number(u.prompt_tokens_details?.cached_tokens ?? u.prompt_cache_hit_tokens ?? u.cached_tokens) || 0;
    if (input > 0 || output > 0) onUsage?.({ input, output, cached });
  }
  return text.trim().slice(0, 16000);
}

export function readPlan(reply, allowed) {
  let obj;
  try {
    obj = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {}
  if (!Array.isArray(obj?.steps) || !obj.steps.length || obj.steps.length > 7)
    throw Error("模型未返回有效计划。请重试或补充任务要求。");
  return obj.steps.map((s) => {
    if (!s || typeof s.title !== "string" || !s.title.trim() || !allowed.includes(s.kind))
      throw Error("计划包含未获授权的工具或无效步骤，请重试");
    return {
      title: s.title.trim().slice(0, 75),
      kind: s.kind,
      terms: String(s.terms || "").slice(0, 150),
    };
  });
}
