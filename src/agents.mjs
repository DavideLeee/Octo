import {locateBuddy} from "./discovery.mjs";
import { randomUUID } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
  readFileSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  accessSync,
  constants,
  realpathSync,
  statSync,
  existsSync,
} from "node:fs";

const jobs = new Set();
export function stopAgents() {
  for (const stop of jobs) stop(true);
}
const home = homedir();
const isWin = process.platform === "win32";
const dirs = isWin
  ? [
      ...(process.env.PATH || "").split(";").filter(Boolean),
      ...(process.env.APPDATA ? [join(process.env.APPDATA, "npm")] : []),
      ...(process.env.LOCALAPPDATA ? [join(process.env.LOCALAPPDATA, "Programs", "nodejs"), join(process.env.LOCALAPPDATA, "Microsoft", "WindowsApps")] : []),
      join(home, ".local", "bin"),
      join(home, ".opencode", "bin"),
      join(home, ".claude", "local"),
    ]
  : [
      "/usr/local/bin",
      "/opt/homebrew/bin",
      join(home, ".local/bin"),
      join(home, ".opencode/bin"),
      join(home, ".claude/local"),
      "/usr/bin",
      "/bin",
      "/usr/sbin",
      "/sbin",
      ...(process.env.PATH||"").split(":").filter(d=>d.startsWith("/")),
    ];
const deep = "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh";
const gemini = "/Applications/Gemini.app/Contents/Helpers/agy";
export function dshRoute(desktop, backend, effort = "") {
  const section = desktop.split(/^- id: /m).find((s) => s.startsWith("agent-default-model "));
  const provider = section?.match(/^    provider: (magpie(?:-responses)?) *$/m)?.[1];
  const model = section?.match(/^    model: ([a-zA-Z0-9_/.-]{1,150}) *$/m)?.[1];
  if (!provider || !model || !backend.includes("\n      " + provider + ":")) return "";
  const validEffort = typeof effort === "string" && /^[a-z][a-z0-9_-]{0,23}$/.test(effort) ? effort : "";
  return (
    "- id: agent-default-model\n  config:\n    provider: " +
    provider +
    "\n    model: " +
    model +
    "\n" +
    (validEffort ? "    reasoningEffort: " + validEffort + "\n" : "")
  );
}
function route(effort = "") {
  const read = (d) => readFileSync(join(home, ".dsh/profiles", d, "cordis.patch.yml"), "utf8");
  try {
    return dshRoute(read("desktop"), read("headless"), effort);
  } catch {
    return "";
  }
}
function buddyGroup() {
  try {
    return readFileSync(join(home, ".workbuddy/models.json"), "utf8").includes('"group/group"');
  } catch {
    return false;
  }
}
const names = {
  gemini: "Gemini",
  workbuddy: "WorkBuddy",
  codex: "Codex",
  dsh: "DeepSeek Harness",
  opencode: "OpenCode",
  claude: "Claude Code",
};
function binary(id, buddy) {
  if(id==="workbuddy")return (buddy??locateBuddy()).entry ? process.execPath : undefined;
  if (!Object.hasOwn(names, id)) return;
  if (!isWin) {

    if (id === "gemini" && existsSync(gemini)) return gemini;
  }
  const exts = isWin ? [".exe", ".cmd", ".bat", ""] : [""];
  const paths = [];
  if(id==="codex"){
    if(isWin && process.env.LOCALAPPDATA)paths.push(join(process.env.LOCALAPPDATA,"Programs","Codex","resources","codex.exe"));
    if(!isWin)paths.push("/Applications/Codex.app/Contents/Resources/codex",join(home,"Applications/Codex.app/Contents/Resources/codex"));
  }
  if (!isWin && id === "dsh" && existsSync(deep)) return deep;
  for (const d of [...dirs].reverse()) for (const ext of [...exts].reverse()) paths.unshift(join(d, id + ext));
  return paths.find((f) => {
    try {
      if (!isWin) accessSync(f, constants.X_OK);
      else accessSync(f, constants.R_OK);
      return statSync(f).isFile();
    } catch {
      return false;
    }
  });
}
export function resolveLaunchSpec(file, args, platform = process.platform, env = process.env) {
  if (platform === "win32" && /\.(cmd|bat)$/i.test(file)) {
    // cmd /s strips the outer quote pair. Keep individual paths intact, including spaced usernames.
    if([file,...args].some(x=>/["%\r\n]/.test(x)))throw Error("命令路径包含不支持的字符，请使用独立安装的 Agent。");
    if([file,...args].some(x=>/[\s&|<>^()]/.test(x))){
      const quoted=[file,...args].map(x=>'"'+x+'"').join(' ');
      return {command:env.ComSpec||"cmd.exe",args:["/d","/v:off","/s","/c",'"'+quoted+'"'],windowsHide:true,windowsVerbatimArguments:true};
    }
    return {
      command: env.ComSpec || "cmd.exe",
      args: ["/d", "/s", "/c", file, ...args],
      windowsHide: true,
    };
  }
  return { command: file, args, windowsHide: platform === "win32" };
}
export function agentSpawnEnv(platform = process.platform, env = process.env) {
  const noAutoUpdate = {
    AGY_CLI_DISABLE_AUTO_UPDATE: "1",
    CLAUDE_CODE_DISABLE_AUTO_UPDATE: "1",
    DISABLE_AUTOUPDATER: "1",
    OPENCODE_DISABLE_AUTOUPDATE: "1",
  };
  if (platform === "win32") {
    const out = { ...noAutoUpdate };
    for (const k of ["SystemRoot", "ComSpec", "PATH", "Path", "PATHEXT", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "HOME", "ProgramFiles", "ProgramFiles(x86)"]) {
      if (env[k] !== undefined) out[k] = env[k];
    }
    out.PATH = [join(process.execPath,".."),out.PATH||out.Path].filter(Boolean).join(";");
    delete out.Path;
    out.LANG = "en_US.UTF-8";
    return out;
  }
  return {
    ...noAutoUpdate,
    HOME: home,
    PATH: dirs.join(":"),
    TMPDIR: tmpdir(),
    LANG: "en_US.UTF-8",
    USER: env.USER || home.split("/").pop(),
    SHELL: "/bin/zsh",
  };
}
const validModel = v => typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_:/.-]{0,149}$/.test(v);
const validEffortToken = v => typeof v === "string" && /^[a-z][a-z0-9_-]{0,23}$/.test(v);
const EFFORT_ORDER = ["none", "off", "minimal", "low", "medium", "high", "xhigh", "max", "ultra", "persistent"];
function normalizeEfforts(list) {
  const clean = [...new Set((Array.isArray(list) ? list : []).filter(validEffortToken))];
  return clean.sort((a, b) => {
    const ia = EFFORT_ORDER.indexOf(a), ib = EFFORT_ORDER.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return 0;
  });
}
const uniqueModels = xs => [...new Set(xs.filter(validModel))];
const localJson = path => JSON.parse(readFileSync(join(home,path),"utf8"));
const codexHome=process.env.CODEX_HOME||join(home,".codex");
export function codexOptions(cache, configured="") {
  const models=Array.isArray(cache?.models)?cache.models.filter(x=>x&&x.visibility!=="hide"&&validModel(x.slug)):[];
  const efforts=Object.fromEntries(models.map(x=>[x.slug,[...new Set((Array.isArray(x.supported_reasoning_levels)?x.supported_reasoning_levels:[]).map(y=>typeof y==="string"?y:y?.effort).filter(validEffortToken))]]));
  const modelNames=Object.fromEntries(models.filter(x=>typeof x.display_name==="string"&&x.display_name.trim()).map(x=>[x.slug,x.display_name.trim().slice(0,120)]));
  return {models:uniqueModels([...models.map(x=>x.slug),configured]),efforts,modelNames,defaultModel:validModel(configured)?configured:""};
}
function codexCatalog(){
  let cache;
  try{cache=JSON.parse(readFileSync(join(codexHome,"models_cache.json"),"utf8"))}catch{}
  return codexOptions(cache,describeAgent("codex").configured);
}
export function effortArgs(agent,model,effort,entry){
  if(!effort)return [];
  if(entry?.id && entry.id !== agent)throw Error("当前模型不支持此思考强度，请刷新或跟随默认设置。");
  const id=model||entry?.defaultModel;
  if(!validEffortToken(effort)||!Array.isArray(entry?.efforts?.[id])||!entry.efforts[id].includes(effort))throw Error("当前模型不支持此思考强度，请刷新或跟随默认设置。");
  if(agent==="codex")return ["-c","model_reasoning_effort="+effort];
  if(agent==="workbuddy"||agent==="gemini")return ["--effort",effort];
  if(agent==="dsh"||agent==="opencode")return [];
  throw Error("当前模型不支持此思考强度，请刷新或跟随默认设置。");
}
const geminiSettings = join(home,".gemini/antigravity-cli/magpie-settings.json");
// Read the locally configured IDs only. Do not log or return connection details.
export function geminiModelIds(cfg) {
  return uniqueModels([...Object.keys(cfg?.customModelsConfig?.customModels||{}),cfg?.model]);
}
export function geminiOptions(cfg) {
  const rawModels = cfg?.customModelsConfig?.customModels || {};
  const keys = uniqueModels([...Object.keys(rawModels), cfg?.model]);
  const keySet = new Set(keys);
  const baseModels = [];
  const efforts = {};
  const variantModels = {};
  for (const k of keys) {
    const colon = k.lastIndexOf(":");
    const suffix = colon > 0 ? k.slice(colon + 1) : "";
    const base = colon > 0 ? k.slice(0, colon) : "";
    const thinking = rawModels[k]?.thinkingLevel;
    if (base && keySet.has(base) && EFFORT_ORDER.includes(suffix)) {
      efforts[base] = efforts[base] || [];
      efforts[base].push(suffix);
      variantModels[base] = variantModels[base] || {};
      variantModels[base][suffix] = k;
      continue;
    }
    if (base && keySet.has(base) && validEffortToken(thinking)) {
      efforts[base] = efforts[base] || [];
      efforts[base].push(thinking);
      variantModels[base] = variantModels[base] || {};
      variantModels[base][thinking] = k;
      continue;
    }
    baseModels.push(k);
  }
  for (const [base, list] of Object.entries(efforts)) efforts[base] = normalizeEfforts(list);
  const def = validModel(cfg?.model) ? cfg.model : "";
  return { models: uniqueModels(baseModels), efforts, modelNames: {}, variantModels, defaultModel: def };
}
export function parseAgyModels(stdout) {
  const models = [];
  const rawModels = [];
  const modelNames = {};
  const efforts = {};
  const variantModels = {};
  const defaultVariant = {};
  for (const line of String(stdout || "").split(/\r?\n/)) {
    const tab = line.indexOf("\t");
    if (tab <= 0) continue;
    const rawId = line.slice(0, tab).trim();
    const rawLabel = line.slice(tab + 1).trim();
    if (!validModel(rawId)) continue;
    rawModels.push(rawId);
    const dash = rawId.lastIndexOf("-");
    const suffix = dash > 0 ? rawId.slice(dash + 1).toLowerCase() : "";
    const base = dash > 0 ? rawId.slice(0, dash) : "";
    const labelMatch = rawLabel.match(/^(.+?)\s*\(([^()]+)\)$/);
    if (base && EFFORT_ORDER.includes(suffix) && labelMatch) {
      if (!models.includes(base)) models.push(base);
      if (!modelNames[base]) modelNames[base] = labelMatch[1].trim().slice(0, 120);
      efforts[base] = efforts[base] || [];
      if (!efforts[base].includes(suffix)) efforts[base].push(suffix);
      variantModels[base] = variantModels[base] || {};
      variantModels[base][suffix] = rawId;
      if (!defaultVariant[base]) defaultVariant[base] = rawId;
    } else {
      if (!models.includes(rawId)) models.push(rawId);
      if (rawLabel) modelNames[rawId] = rawLabel.slice(0, 120);
    }
  }
  for (const [base, list] of Object.entries(efforts)) efforts[base] = normalizeEfforts(list);
  return {
    models: uniqueModels(models),
    rawModels: uniqueModels(rawModels),
    efforts,
    modelNames,
    variantModels,
    defaultVariant,
    defaultModel: models[0] || "",
  };
}
let agyNativeCache = { at: 0, value: null };
function agyNativeOptions() {
  if (isWin || !existsSync(gemini)) return { models: [], rawModels: [], efforts: {}, modelNames: {}, variantModels: {}, defaultVariant: {}, defaultModel: "" };
  const now = Date.now();
  if (agyNativeCache.value && now - agyNativeCache.at < 300000) return agyNativeCache.value;
  try {
    const out = execFileSync(gemini, ["models"], { timeout: 6000, encoding: "utf8", env: agentSpawnEnv(), stdio: ["ignore", "pipe", "ignore"] });
    const parsed = parseAgyModels(out);
    if (parsed.models.length) agyNativeCache = { at: now, value: parsed };
    return parsed;
  } catch {
    return agyNativeCache.value || { models: [], rawModels: [], efforts: {}, modelNames: {}, variantModels: {}, defaultVariant: {}, defaultModel: "" };
  }
}
function magpieGeminiUsable(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  if (cfg.modelProvider === "gemini" && !process.env.GEMINI_API_KEY) return false;
  return true;
}
export function opencodeOptions(cfg, pluginText="") {
  const providers=cfg?.provider||cfg?.providers||{};
  const manual=Object.entries(providers).flatMap(([k,v])=>Object.keys(v?.models||{}).map(m=>k+"/"+m));
  let dynamic=[];
  const modelNames={};
  const efforts={};
  // Magpie's generated plugin includes its fallback model catalogue in a JSON literal.
  // Parse data, never execute the plugin or return the credential fields.
  if(providers.magpie&&pluginText)try{
    const literal=pluginText.split(/\r?\n/).find(l=>l.startsWith("const M = "))?.slice(10).trim().replace(/;$/,"");
    const snapshot=JSON.parse(literal);
    const entries=cfg.providers?(snapshot.v2||snapshot.v1):(snapshot.v1||snapshot.v2);
    if(Array.isArray(entries)){
      for(const x of entries){
        if(!validModel(x?.id))continue;
        const full="magpie/"+x.id;
        dynamic.push(full);
        if(typeof x?.entry?.name==="string"&&x.entry.name.trim())modelNames[full]=x.entry.name.trim().slice(0,120);
        const v=x?.entry?.variants;
        const levels=Array.isArray(v)?v.map(it=>it?.id):v&&typeof v==="object"?Object.keys(v):[];
        const clean=normalizeEfforts(levels);
        if(clean.length)efforts[full]=clean;
      }
    }
  }catch{}
  return {models:uniqueModels([cfg?.model,...manual,...dynamic]),efforts,modelNames,defaultModel:validModel(cfg?.model)?cfg.model:""};
}
export function opencodeModelIds(cfg, pluginText="") {
  return opencodeOptions(cfg, pluginText).models;
}
// DSH takes separate provider and model IDs. Match only Magpie providers,
// model ids, display names, and reasoningEfforts under their models section.
export function dshOptions(text, configured = "") {
  const models=[];
  const modelNames={};
  const efforts={};
  let provider="",providerIndent=-1,modelsIndent=-1,cur="",effortIndent=-1;
  for(const line of String(text||"").split(/\r?\n/)){
    if(!line.trim()||line.trimStart().startsWith("#"))continue;
    const indent=line.length-line.trimStart().length;
    if(provider&&indent<=providerIndent){provider="";modelsIndent=-1;cur="";effortIndent=-1;}
    if(modelsIndent>=0&&indent<=modelsIndent){modelsIndent=-1;cur="";effortIndent=-1;}
    if(effortIndent>=0&&indent<=effortIndent){effortIndent=-1;}
    const p=line.match(/^\s{6}(magpie(?:-responses)?):\s*$/);
    if(p){provider=p[1];providerIndent=indent;continue;}
    if(provider&&line.match(/^\s*models:\s*$/)){modelsIndent=indent;continue;}
    if(provider&&modelsIndent>=0&&indent===modelsIndent+2){
      const m=line.match(/^\s*- id:\s*["']?([A-Za-z0-9_./:-]+)["']?\s*$/);
      if(m&&validModel(m[1])){cur=provider+"/"+m[1];models.push(cur);effortIndent=-1;}
      else cur="";
      continue;
    }
    if(cur&&indent>modelsIndent+2){
      if(effortIndent>=0&&indent>effortIndent){
        const em=line.match(/^\s*["']?([a-z][a-z0-9_-]{0,23})["']?\s*:/);
        if(em&&validEffortToken(em[1])){
          efforts[cur]=efforts[cur]||[];
          if(!efforts[cur].includes(em[1]))efforts[cur].push(em[1]);
        }
        continue;
      }
      const nm=line.match(/^\s*name:\s*["']?(.+?)["']?\s*$/);
      if(nm&&nm[1].trim()){modelNames[cur]=nm[1].trim().slice(0,120);continue;}
      if(/^\s*reasoningEfforts:\s*$/.test(line)){effortIndent=indent;continue;}
    }
  }
  return {models:uniqueModels(models),efforts,modelNames,defaultModel:validModel(configured)?configured:""};
}
export function dshModelIds(text) {
  return dshOptions(text).models;
}
export function dshSelectedOverlay(model, available, effort = "") {
  if(!available.includes(model))throw Error("所选模型未在 DeepSeek Harness 的后台配置中发现");
  const slash=model.indexOf("/"), provider=model.slice(0,slash), id=model.slice(slash+1);
  if(!/^magpie(?:-responses)?$/.test(provider)||!validModel(id))throw Error("模型路由无效");
  const validEffort=validEffortToken(effort)?effort:"";
  return "- id: agent-default-model\n  config:\n    provider: "+provider+"\n    model: "+id+"\n"+(validEffort?"    reasoningEffort: "+validEffort+"\n":"");
}
export function workbuddyOptions(items, configured = "") {
  const arr=Array.isArray(items)?items:[];
  const models=[], modelNames={}, efforts={};
  for(const x of arr){
    if(!x||typeof x.id!=="string")continue;
    const full="custom-local:"+x.id;
    if(!validModel(full))continue;
    models.push(full);
    if(typeof x.name==="string"&&x.name.trim())modelNames[full]=x.name.trim().slice(0,120);
    const sup=normalizeEfforts(x.reasoning?.supportedEfforts);
    if(sup.length)efforts[full]=sup;
  }
  const def=validModel(configured)?configured:(models.includes("custom-local:group/group")?"custom-local:group/group":"");
  return {models:uniqueModels(models),efforts,modelNames,defaultModel:def};
}
function agentOptions(id) {
  try {
    if (id === "codex") return codexCatalog();
    if (id === "workbuddy") return workbuddyOptions(localJson(".workbuddy/models.json"), describeAgent("workbuddy").configured);
    if (id === "gemini" && !existsSync(gemini)) {
      const m = localJson(".gemini/settings.json")?.model?.name;
      return { models: uniqueModels([m]), efforts: {}, modelNames: {}, defaultModel: validModel(m) ? m : "" };
    }
    if (id === "gemini") {
      const nativeOpt = agyNativeOptions();
      let magpieCfg = null;
      try { magpieCfg = localJson(".gemini/antigravity-cli/magpie-settings.json"); } catch {}
      const magpieOpt = magpieCfg && magpieGeminiUsable(magpieCfg) ? geminiOptions(magpieCfg) : null;
      if (!nativeOpt.models.length && magpieOpt) return magpieOpt;
      if (!magpieOpt) return nativeOpt;
      return {
        models: uniqueModels([...nativeOpt.models, ...magpieOpt.models]),
        rawModels: nativeOpt.rawModels,
        efforts: { ...magpieOpt.efforts, ...nativeOpt.efforts },
        modelNames: { ...magpieOpt.modelNames, ...nativeOpt.modelNames },
        variantModels: { ...magpieOpt.variantModels, ...nativeOpt.variantModels },
        defaultVariant: nativeOpt.defaultVariant,
        defaultModel: nativeOpt.defaultModel || magpieOpt.defaultModel,
      };
    }
    if (id === "dsh") {
      const desc = describeAgent("dsh");
      const def = desc.provider && desc.configured ? desc.provider + "/" + desc.configured : "";
      return dshOptions(readFileSync(join(home,".dsh/profiles/headless/cordis.patch.yml"),"utf8"), def);
    }
    if (id === "claude") {
      const m = localJson(".claude/settings.json")?.model;
      return { models: uniqueModels([m]), efforts: {}, modelNames: {}, defaultModel: validModel(m) ? m : "" };
    }
    if (id === "opencode") {
      let plugin="";try{plugin=readFileSync(join(home,".config/opencode/plugins/magpie-models.js"),"utf8");}catch{}
      return opencodeOptions(localJson(".config/opencode/opencode.json"),plugin);
    }
  } catch {}
  return { models: [], efforts: {}, modelNames: {}, defaultModel: "" };
}
export function modelIds(id) {
  try {
    if (id === "gemini" && existsSync(gemini)) {
      let magpie = [];
      try { magpie = geminiModelIds(localJson(".gemini/antigravity-cli/magpie-settings.json")); } catch {}
      const nativeOpt = agyNativeOptions();
      return uniqueModels([...magpie, ...nativeOpt.models, ...nativeOpt.rawModels]);
    }
    return agentOptions(id).models;
  } catch {}
  return [];
}
// Only extract whitelisted model identifiers, never print credential/config data.
export function describeAgent(id, requested = "") {
  if (typeof id === "string" && id.startsWith("api-")) {
    const apiNames = { "api-deepseek": "DeepSeek API", "api-openai": "OpenAI API", "api-anthropic": "Claude API", "api-gemini": "Gemini API", "api-custom": "自定义 API" };
    return { agent: id, agentName: apiNames[id] || id, requested: validModel(requested) ? requested : "", configured: validModel(requested) ? requested : "", provider: "api" };
  }
  let configured="", provider="";
  if(validModel(requested)) configured=requested;
  try {
    if(id==="codex") {
      const top=readFileSync(join(codexHome,"config.toml"),"utf8").split(/^\s*\[/m)[0];
      provider=top.match(/^\s*model_provider\s*=\s*["']([a-zA-Z0-9_.-]+)["']/m)?.[1]||"";
      if(!configured) configured=top.match(/^\s*model\s*=\s*["']([a-zA-Z0-9_:/.-]+)["']/m)?.[1]||"";
    } else if(id==="dsh" && configured) {
      const i=configured.indexOf("/");if(i>0){provider=configured.slice(0,i);configured=configured.slice(i+1);}
    } else if(id==="dsh" && !configured) {
      const overlay=route();
      configured=overlay.match(/^    model: (.+)$/m)?.[1]||"";
      provider=overlay.match(/^    provider: (.+)$/m)?.[1]||"";
    } else if(id==="workbuddy"&&!configured&&buddyGroup()) {
      configured="custom-local:group/group";provider="custom-local";
    } else if(id==="opencode"&&!configured) {
      configured=JSON.parse(readFileSync(join(home,".config/opencode/opencode.json"),"utf8")).model||"";
    }
  } catch {}
  return {agent:id,agentName:names[id]||id,requested:validModel(requested)?requested:"",configured:validModel(configured)?configured:"",provider:validModel(provider)?provider:""};
}
export function catalog() {
  const buddy=locateBuddy();
  return [
    ...Object.entries(names).map(([id, name]) => {
      const opt = agentOptions(id);
      return {
        id,
        name,
        ready: !!binary(id, buddy),
        models: opt.models,
        efforts: opt.efforts,
        modelNames: opt.modelNames,
        defaultModel: opt.defaultModel,
        ...(id==="workbuddy"?{reason:buddy.entry?"已找到 WorkBuddy 内置命令行":buddy.desktop?"已检测到桌面版，未找到内置命令行。请更新 WorkBuddy 或选择安装目录。":"未找到 WorkBuddy。请启动一次后刷新，或选择安装目录。"}:{}),
      };
    }),
    {
      id: "agy",
      name: "Antigravity",
      ready: false,
      reason: existsSync("/Applications/Antigravity.app") ? "仅检测到桌面版" : "未接入",
    },
  ];
}
export function agentModel(id) {
  if (!binary(id)) throw Error("没有找到可用的本地 Agent，请检查安装或更换主 Agent。");
  return { agent: id, model: names[id], base: "agent:" + id, source: "agent" };
}
export function command(id, session, buddyEntry) {
  if (session && !/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,159}$/.test(session))
    throw Error("本地会话编号无效");
  switch (id) {
    case "gemini":
      return [
        "--disable-slash-commands",
        "--output-format",
        "text",
        ...(session ? ["--conversation", session] : []),
      ];
    case "workbuddy":
      return [
        ...((buddyEntry||locateBuddy().entry)?[buddyEntry||locateBuddy().entry]:[]),
        ...(buddyGroup() ? ["--model", "custom-local:group/group"] : []),
        "-p",
        "--verbose",
        "--output-format",
        "stream-json",
        ...(session ? ["--resume", session] : []),
      ];
    case "codex":
      return [
        "exec",
        "--sandbox",
        "workspace-write",
        ...(session ? ["resume"] : []),
        "--skip-git-repo-check",
        "--json",
        ...(session ? [session] : []),
        "-",
      ];
    case "dsh":
      return [
        "headless",
        "--json",
        "--permission-mode",
        "workspace-write",
        ...(session ? ["--session-id", session] : []),
        "-",
      ];
    case "opencode":
      return ["run", "--format", "json", ...(session ? ["--session", session] : [])];
    case "claude":
      return [
        "-p",
        "--output-format",
        "stream-json",
        "--verbose",
        ...(session ? ["--resume", session] : []),
      ];
    default:
      throw Error("未知主 Agent");
  }
}
export function parseEvent(id, v, state, progress = () => {}) {
  if (typeof progress !== "function") progress = () => {};
  const item = v.item;
  // Trust protocol metadata only, not model names printed in generated text.
  if(["thread.started","turn.started","turn.completed","system","assistant","result","status","final","step_finish","text","message"].includes(v.type)) {
    const declared=v.model||v.model_id||v.modelID||v.message?.model||v.part?.modelID||v.part?.model?.modelID;
    if(validModel(declared)) state.reportedModel=declared;
  }
  const session =
    v.conversation_id ||
    v.conversationId ||
    v.thread_id ||
    v.sessionId ||
    v.sessionID ||
    v.session_id;
  if (typeof session === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,159}$/.test(session))
    state.session = session;
  // Extract real protocol token/cache usage when reported (never fabricate).
  const rawUsage = v.usage || v.usageMetadata || v.part?.tokens || v.message?.usage;
  if (rawUsage && typeof rawUsage === "object") {
    const inp = Number(rawUsage.input_tokens ?? rawUsage.input ?? rawUsage.prompt_tokens ?? rawUsage.promptTokenCount) || 0;
    const out = Number(rawUsage.output_tokens ?? rawUsage.output ?? rawUsage.completion_tokens ?? rawUsage.candidatesTokenCount) || 0;
    const cached = Number(
      rawUsage.cached_input_tokens ??
      rawUsage.cache_read_input_tokens ??
      rawUsage.cache?.read ??
      rawUsage.prompt_tokens_details?.cached_tokens ??
      rawUsage.prompt_cache_hit_tokens ??
      rawUsage.cachedContentTokenCount
    ) || 0;
    if (inp > 0 || out > 0) {
      state.usage ??= { input: 0, output: 0, cached: 0 };
      if (v.type === "turn.completed" || v.type === "step_finish" || v.type === "result" || v.type === "final") {
        state.usage.input += inp;
        state.usage.output += out;
        state.usage.cached += cached;
      } else {
        state.usage.input = Math.max(state.usage.input, inp);
        state.usage.output = Math.max(state.usage.output, out);
        state.usage.cached = Math.max(state.usage.cached, cached);
      }
    }
  }
  if (v.type === "error" || v.type === "turn.failed" || v.is_error || v.reason?.kind === "error")
    state.error = JSON.stringify(v).slice(0, 2000);
  if (id === "gemini" || id === "workbuddy") {
    if (v.type === "result") {
      state.text =
        typeof v.result === "string" ? v.result : v.result?.text || v.response || state.text;
      state.complete = true;
      if (v.status === "error" || v.subtype?.startsWith("error"))
        state.error = JSON.stringify(v).slice(0, 1800);
    }
    if (v.type === "assistant") {
      const blocks = v.message?.content;
      if (Array.isArray(blocks)) {
        const text = blocks
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("");
        if (text) state.text = text;
      }
      progress("正在处理任务");
    }
    if (v.type === "message" && v.role === "assistant" && typeof v.content === "string")
      state.text = (v.delta ? state.text || "" : "") + v.content;
    if (v.type === "tool_use") progress("正在使用本地工具");
  } else if (id === "codex") {
    if (v.type === "item.completed" && item?.type === "agent_message") state.text = item.text;
    if (v.type === "item.started" && item?.type === "command_execution")
      progress("正在执行本地命令");
    if (v.type === "item.completed" && item?.type === "command_execution")
      progress("已执行本地命令");
    if (item?.type === "file_change" && v.type === "item.completed") progress("已处理文件变更");
    if (v.type === "turn.completed") state.complete = true;
  } else if (id === "dsh") {
    if (v.type === "status" && v.phase === "step_start")
      progress("正在处理第 " + Number(v.step) + " 步");
    if (v.type === "final") {
      state.text = v.text;
      state.complete = true;
    }
  } else if (id === "opencode") {
    if (v.type === "text" && v.part?.text) {
      state.text = v.part.text;
      state.complete = true;
    }
    if (v.type === "tool_use") progress("正在使用本地工具");
  } else if (id === "claude") {
    if (v.type === "result") {
      state.text = v.result;
      state.complete = true;
    }
    if (v.type === "assistant") progress("正在处理任务");
  }
}
export function classifyError(detail) {
  const s = String(detail || "");
  if (/GEMINI_API_KEY.*not set|modelProvider is set to "gemini"/i.test(s))
    return {
      kind: "auth",
      message:
        "Gemini 的 magpie-settings.json 缺少 GEMINI_API_KEY 环境变量。请在项目详情中改选 Gemini 原生模型（如 Gemini Neon），或改用 OpenCode / DeepSeek Harness / Codex。",
    };
  if (/MISSING_CREDENTIAL/.test(s))
    return {
      kind: "auth",
      message:
        "DeepSeek Harness 后台缺少模型凭据。请在 Harness 中配置官方模型后重试，或点「更换主 Agent」选择 Codex。Octo 不会自动转交其他服务的密钥。",
    };
  if (
    /MISSING_CREDENTIAL|authentication required|unauthorized|login|log in|sign in|401|api.?key/i.test(
      s,
    )
  )
    return { kind: "auth", message: "请在对应 Agent 中登录或配置模型，再继续。" };
  if (/session.*not found|unknown session|no rollout/i.test(s))
    return { kind: "session", message: "原会话已找不到，请在主 Agent 设置中重建会话。" };
  if (/permission denied|not permitted|access denied/i.test(s))
    return { kind: "permission", message: "本地 Agent 缺少权限，请检查项目目录和 Agent 设置。" };
  if (
    /quota|rate.?limit|429|too many requests|insufficient.?quota|insufficient.?balance|credit.*exhaust|额度不足|调用过快/i.test(
      s,
    )
  )
    return { kind: "quota", message: "本地 Agent 的可用额度不足或调用过快。" };
  if (
    /fetch failed|econnreset|etimedout|enotfound|econnrefused|ehostunreach|network|socket hang up|50[0234]|timeout|timed out|overloaded|temporarily unavailable|连接暂时失败|执行超时/i.test(
      s,
    )
  )
    return { kind: "transient", message: "网络或模型服务暂时不可用，可自动重试。" };
  return { kind: "error", message: "本地 Agent 未正常交付，请检查它自己的登录、网络与默认模型。" };
}
function failure(detail) {
  const info = classifyError(detail);
  return Object.assign(Error(info.message), { octoError: info.kind });
}
export function runAgent({ id, cwd, session, prompt, signal, progress = () => {}, model, effort, readOnly = false, images = [], launch = spawn, executable, timeoutMs = 900000, idleTimeoutMs }) {
  signal.throwIfAborted();
  const buddy = id==="workbuddy" ? locateBuddy() : null;
  const file = executable || binary(id,buddy);
  const canonicalCwd = realpathSync(cwd);
  if (!file || (!isWin && canonicalCwd !== cwd) || (isWin && canonicalCwd.toLowerCase() !== cwd.toLowerCase()) || !statSync(cwd).isDirectory())
    throw Error("请检查 Agent 安装和项目目录。");
  const args = command(id, session, buddy?.entry);
  const nativeGemini=id==="gemini" && file!==gemini && !executable;
  if(nativeGemini)args.splice(0,args.length,"--output-format","text","-p","Read the task from standard input.",...(session?["--resume",session]:[]));
  const opt = effort || id === "gemini" ? agentOptions(id) : null;
  const resolvedEffortArgs = effort ? effortArgs(id, model, effort, { id, ...opt }) : [];
  if (effort && id === "codex") args.splice(1, 0, ...resolvedEffortArgs);
  else if (effort && id === "workbuddy") args.push(...resolvedEffortArgs);
  const validImages = Array.isArray(images)
    ? images
        .filter((img) => typeof img === "string" && /\.(?:png|jpe?g|webp)$/i.test(img) && existsSync(img))
        .slice(0, 4)
    : [];
  if (id === "codex" && !session && validImages.length) {
    args.splice(1, 0, ...validImages.flatMap((img) => ["-i", img]));
  }
  if (model) {
    if (!modelIds(id).includes(model)) throw Error("所选模型未在本地 Agent 配置中发现，请刷新或跟随默认设置。");
    if (id === "codex") args.splice(1, 0, "--model", model);
    else if (id === "claude") args.push("--model",model);
    else if (id === "opencode") args.splice(1, 0, "--model", effort ? model + "#" + effort : model);
    else if (id === "gemini") {
      const nativeOpt = !nativeGemini ? agyNativeOptions() : null;
      const isNativeAgy = !!nativeOpt && (nativeOpt.models.includes(model) || nativeOpt.rawModels.includes(model));
      if (isNativeAgy) {
        const resolved = (effort && nativeOpt.variantModels?.[model]?.[effort]) || nativeOpt.defaultVariant?.[model] || model;
        args.push("--model", resolved);
      } else {
        const variant = effort ? opt?.variantModels?.[model]?.[effort] : "";
        if (variant) args.push(...(nativeGemini?[]:["--settings",geminiSettings]),"--model",variant);
        else args.push(...(nativeGemini?[]:["--settings",geminiSettings]),"--model",model,...resolvedEffortArgs);
      }
    }
    else if (id === "workbuddy") {
      const i = args.indexOf("--model");
      if (i >= 0) args[i + 1] = model;
      else args.splice(1, 0, "--model", model);
    }
  } else if (effort) {
    if (id === "opencode" && opt?.defaultModel) args.splice(1, 0, "--model", opt.defaultModel + "#" + effort);
    else if (id === "gemini") {
      const nativeOpt = !nativeGemini ? agyNativeOptions() : null;
      const defModel = opt?.defaultModel || "";
      const nativeVar = nativeOpt?.variantModels?.[defModel]?.[effort];
      if (nativeVar) args.push("--model", nativeVar);
      else {
        const variant = defModel ? opt?.variantModels?.[defModel]?.[effort] : "";
        if (variant) args.push(...(nativeGemini?[]:["--settings",geminiSettings]),"--model",variant);
        else args.push(...resolvedEffortArgs);
      }
    }
  }
  if (readOnly && id === "codex") args[args.indexOf("--sandbox") + 1] = "read-only";
  return new Promise((resolve, reject) => {
    let scratch, inputFile;
    if (id === "gemini" && !nativeGemini) {
      const name = "octo-input-" + randomUUID() + ".txt";
      inputFile = join(cwd, name);
      writeFileSync(inputFile, prompt, { mode: 0o600, flag: "wx" });
      args.push(
        "--print=请先读取当前目录的 " +
          name +
          " 这份临时任务单。按其中要求完成任务并直接返回答案，不要编辑任务单。若无法读取只回答 NO_INPUT。",
      );
    }

    if (id === "dsh") {
      const overlay = model?dshSelectedOverlay(model,modelIds("dsh"),effort):route(effort);
      if (overlay) {
        scratch = mkdtempSync(join(tmpdir(), "octo-route-"));
        const path = join(scratch, "model.yml");
        writeFileSync(path, overlay, { mode: 0o600 });
        args.splice(0, 1, "--profile", "headless", "--patch", path);
        progress(model?"使用项目指定的 DeepSeek Harness 模型":"沿用 DeepSeek Harness 桌面版的 Magpie 模型组");
      }
    }
    const spec = resolveLaunchSpec(file, args);
    const child = launch(spec.command, spec.args, {
      cwd,
      shell: false,
      detached: !isWin,
      windowsHide: !!spec.windowsHide,
      windowsVerbatimArguments: !!spec.windowsVerbatimArguments,
      stdio: ["pipe", "pipe", "pipe"],
      env: {...agentSpawnEnv(),...(id==="codex"&&process.env.CODEX_HOME?{CODEX_HOME:codexHome}:{})},
    });
    let buffer = "",
      diagnostics = "",
      stopped = false,
      timedOut = false,
      maxTimer = null,
      idleTimer = null;
    const state = {};
    function clearTimers() {
      if (maxTimer) { clearTimeout(maxTimer); maxTimer = null; }
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    }
    function stop(force = false) {
      clearTimers();
      if (stopped && force !== true) return;
      stopped = true;
      if (child.pid) {
        if (isWin) {
          try {
            spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }).on("error", () => {});
          } catch {}
          return;
        }
        const kill = (s) => {
          try {
            process.kill(-child.pid, s);
          } catch {}
        };
        if (force === true) return kill("SIGKILL");
        kill("SIGTERM");
        setTimeout(() => kill("SIGKILL"), 1500).unref();
      }
    }
    const onTimeout = () => {
      timedOut = true;
      stop();
    };
    const maxMs = Number(timeoutMs) > 0 ? Number(timeoutMs) : 0;
    const idleMs = Number(idleTimeoutMs) > 0 ? Number(idleTimeoutMs) : maxMs ? Math.min(maxMs, 600000) : 0;
    const bumpIdle = () => {
      if (!idleMs || stopped) return;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(onTimeout, idleMs);
      idleTimer.unref?.();
    };
    if (maxMs) {
      maxTimer = setTimeout(onTimeout, maxMs);
      maxTimer.unref?.();
    }
    bumpIdle();
    jobs.add(stop);
    signal.addEventListener("abort", stop, { once: true });
    const line = (s) => {
      if (stopped || !s.trim()) return;
      let v;
      try {
        v = JSON.parse(s);
      } catch {
        return;
      }
      if (v && typeof v === "object") {
        parseEvent(id, v, state, progress);
      }
    };
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (s) => {
      bumpIdle();
      buffer += s;
      if (id === "gemini") {
        if (buffer.length > 4000000) stop();
        return;
      }
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const l of lines) line(l);
      if (buffer.length > 4000000) stop();
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (s) => {
      bumpIdle();
      diagnostics = (diagnostics + s).slice(-4000);
    });
    child.stdin.on("error", () => {});
    child.on("error", () => {
      clearTimers();
      jobs.delete(stop);
      signal.removeEventListener("abort", stop);
      reject(Error("无法启动本地 Agent，请检查安装。"));
    });
    child.on("close", (code) => {
      clearTimers();
      if (inputFile)
        try {
          rmSync(inputFile, { force: true });
        } catch {}
      if (scratch) rmSync(scratch, { recursive: true, force: true });
      jobs.delete(stop);
      signal.removeEventListener("abort", stop);
      if (timedOut) {
        return reject(
          Object.assign(Error("本地 Agent 执行超时，已停止该次调用以便重试。"), {
            octoError: "transient",
            name: "TimeoutError",
          }),
        );
      }
      if (stopped) return reject(Error("本地 Agent 已停止或输出过大。"));
      if (id === "gemini") {
        state.text = buffer.trim();
        state.complete = !!state.text;
        if (state.text.includes("NO_INPUT")) return reject(Error("Gemini 未读取任务内容。"));
      } else line(buffer);
      if (
        code !== 0 ||
        state.error ||
        !state.complete ||
        typeof state.text !== "string" ||
        !state.text.trim()
      )
        return reject(failure(state.error || diagnostics));
      resolve({ text: state.text.trim(), session: state.session || session, reportedModel: state.reportedModel||"", ...(state.usage ? { usage: state.usage } : {}) });
    });
    child.stdin.end(id === "gemini" && !nativeGemini ? "" : prompt + "\n");
  });
}
