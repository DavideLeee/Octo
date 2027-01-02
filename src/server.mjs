import {locateBuddy,refreshDiscovery} from "./discovery.mjs";
import {loadRuntime,saveRuntime} from "./preferences.mjs";
import { normalizeWorkflow } from "./workflow.mjs";
import { normalizeChatStyle, chatStyleGuidance, buildNarratorPrompt, extractNarratorObject, stripSummaryTag, applyNarration } from "./narrator.mjs";
import {deliverableView} from "./deliverables.mjs";
import { collaboration } from "./collaboration.mjs";
import { accountClient } from "./account.mjs";
import { versionInfo, onlineVersionInfo, downloadAndVerifyUpdate } from "./version.mjs";
import { restoreSnapshot } from "./snapshots.mjs";
import { listProviders, saveProvider, deleteProvider, testProvider, providerCatalogEntries, runProviderAgent } from "./providers.mjs";
import { listPlaybooks, getPlaybook, savePlaybook, deletePlaybook } from "./playbooks.mjs";
import { listMcpServers, saveMcpServer, toggleMcpServer, deleteMcpServer, enabledMcpSummary } from "./mcp.mjs";
import { SKILL_CATEGORIES, listSkills, getSkill, toggleSkill, saveSkill, deleteSkill, previewLocalSkillImport, previewGithubSkillImport } from "./skills.mjs";
import { basename, extname, relative, isAbsolute } from "node:path";
import { statSync, lstatSync } from "node:fs";
import { identitySnapshot, roleIdentity, beginInvocation, finishInvocation } from "./invocations.mjs";
import { roles, snapshot } from "./super.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { agentModel, catalog, stopAgents, runAgent } from "./agents.mjs";
import { lanAddresses, openRoom } from "./room.mjs";
import { discover } from "./sources.mjs";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync, realpathSync, readdirSync } from "node:fs";
import { Engine } from "./engine.mjs";
import { readGateway } from "./magpie.mjs";
import { configure, complete } from "./model.mjs";

const CORE_ACTION_LABELS = {
  start: "已启动 Core",
  steer: "已通知 Core 调整方向",
  pause: "已暂停 Core",
  restart: "已恢复 Core",
  end: "已终止项目",
};
function extractCoreAction(raw) {
  const s = String(raw || "");
  const m = s.match(/<octo_action>\s*([\s\S]*?)\s*<\/octo_action>/i);
  if (!m) return null;
  let body = m[1].trim();
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) body = fence[1].trim();
  const start = body.indexOf("{"), end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(body.slice(start, end + 1));
    const rawAct = String(obj?.action || "").trim().toLowerCase();
    const action = rawAct === "stop" ? "pause" : rawAct;
    if (!["start", "steer", "pause", "restart", "end"].includes(action)) return null;
    const text = String(obj?.text || obj?.instruction || obj?.note || "").trim().slice(0, 2000);
    return { action, text };
  } catch {
    return null;
  }
}
function stripActionTag(raw) {
  return String(raw || "").replace(/<octo_action>[\s\S]*?<\/octo_action>/gi, "").trim();
}
export function api(dir, options = {}) {
  let runtime=loadRuntime(dir);
  const narrating = new Map();
  let engine, direct = null, choice = readGateway(dir) ? "magpie" : "local";
  const currentLegacyModel = () => (choice === "magpie" ? gateway : choice === "direct" ? direct : null);
  const runNarration = async (project, opts = {}) => {
    const cfg = project?.roles?.chat;
    const chatCfg = cfg || (!project?.roles ? currentLegacyModel() : null);
    if (!project || options.narrate === false || !chatCfg) return;
    if (project.calls >= project.limit) return;
    const slot = narrating.get(project.id);
    if (slot) { slot.queued = opts; return; }
    const job = { queued: null };
    narrating.set(project.id, job);
    try {
      let currentOpts = opts;
      while (currentOpts) {
        job.queued = null;
        const stepCfg = project.roles ? project.roles.chat : currentLegacyModel();
        if (!stepCfg || project.calls >= project.limit) break;
        const ctl = AbortSignal.timeout(60000);
        const cwd = stepCfg.agent ? realpathSync(mkdtempSync(join(tmpdir(), "octo-narrate-"))) : null;
        let inv;
        try {
          inv = beginInvocation(engine, project, "chat", stepCfg);
          project.calls++;
          project.chatCalls = (project.chatCalls || 0) + 1;
          project.usage ??= { core: 0, dispatcher: 0, sub: 0, chat: 0, retries: 0, elapsedMs: 0 };
          project.usage.chat++;
          engine.save(project, { keepUpdated: true, skipSync: true });
          let result;
          if (stepCfg.agent) {
            result = await engine.runAgent({
              id: stepCfg.agent,
              model: stepCfg.model,
              ...(stepCfg.effort ? { effort: stepCfg.effort } : {}),
              cwd,
              prompt: buildNarratorPrompt(project, currentOpts),
              signal: ctl,
              readOnly: true,
              progress: () => {},
            });
          } else {
            let reportedModel;
            const fullPrompt = buildNarratorPrompt(project, currentOpts);
            const split = fullPrompt.lastIndexOf("\n");
            const text = await complete(stepCfg, fullPrompt.slice(0, split), JSON.parse(fullPrompt.slice(split + 1)), ctl, (m) => { reportedModel = m; });
            result = { text, reportedModel };
          }
          finishInvocation(engine, project, inv, result);
          const parsed = extractNarratorObject(result?.text);
          if (parsed && applyNarration(project, parsed, project.chatStyle)) {
            engine.save(project, { keepUpdated: true, skipSync: true });
          }
        } catch {
          if (inv?.status === "running") finishInvocation(engine, project, inv, null, "failed");
        } finally {
          if (cwd) rmSync(cwd, { recursive: true, force: true });
        }
        currentOpts = job.queued;
      }
    } finally {
      if (narrating.get(project.id) === job) narrating.delete(project.id);
    }
  };
  engine = new Engine(dir, {
    maxProjects: runtime.maxProjects,
    onMilestone: (project, reason) => { void runNarration(project, { reason }); },
    ...options,
  });
  engine.keepAwake=runtime.keepAwake;
  const accounts=accountClient(dir,options.accountOptions);
  const buddyPref=join(dir,".workbuddy-dir");
  if(process.platform==="win32")try{
    const root=readFileSync(buddyPref,"utf8").trim();
    if(root&&locateBuddy({extra:root}).entry)process.env.OCTO_WORKBUDDY_DIR=root;
  }catch{}
  const mergedCatalog = () => options.catalog ? options.catalog : [...catalog(), ...providerCatalogEntries(dir)];
  let allowedAgents = mergedCatalog();
  const findAgentModel = options.agentModel || ((agentId) => {
    const entry = allowedAgents.find((x) => x.id === agentId && x.ready);
    if (entry?.virtual) return { agent: agentId, model: entry.name || agentId, base: "api:" + agentId, source: "agent" };
    if (options.catalog) {
      if (!entry) throw Error("没有找到可用的本地 Agent，请检查安装或更换主 Agent。");
      return { agent: agentId, model: entry.name || agentId, base: "agent:" + agentId, source: "agent" };
    }
    return agentModel(agentId);
  });
  if (options.runAgent) {
    engine.runAgent = options.runAgent;
  } else {
    engine.runAgent = (args) => {
      if (typeof args?.id === "string" && args.id.startsWith("api-")) return runProviderAgent(dir, args);
      return runAgent(args);
    };
  }
  const conversations = new Map();
  const rooms = new Map(),
    checks = new Map();
  let collab;
  const dispatch=(a,actor=null) => {
    if(!actor && (a.refreshAgents || a.roles || a.action==="new" || a.action==="chatRole")){
      if(a.refreshAgents)refreshDiscovery();
      allowedAgents=mergedCatalog();
    }
    if(a.action==="desktopPlatform")return {platform:process.platform,desktop:process.env.OCTO_DESKTOP==="1"};
    if(a.action==="usagePing"){
      if(!runtime.usageStats)return {ok:false,reason:"disabled"};
      const installPath=join(dir,".install-id");
      let install="";
      try{install=readFileSync(installPath,"utf8").trim();}catch{}
      if(!/^[a-f0-9-]{16,64}$/.test(install)){
        install=randomBytes(16).toString("hex");
        try{writeFileSync(installPath,install,{mode:0o600});}catch{return {ok:false};}
      }
      return accounts({action:"usagePing",install,version:versionInfo().current,platform:process.platform});
    }
    if(a.action==="revealFile"){
      const target=String(a.path||"");
      if(process.platform==="win32"&&/^[A-Za-z]:[\\/]/.test(target)){
        return new Promise((resolve)=>{
          import("node:child_process").then(({spawn})=>{
            const c=spawn("explorer.exe",["/select,"+target],{windowsHide:true,stdio:"ignore"});
            c.on("error",()=>resolve({ok:false}));
            resolve({ok:true});
          });
        });
      }
      return {ok:false};
    }
    if(!actor && (a.action==="pickFolderWin"||a.action==="pickBuddyWin")&&process.platform==="win32"&&process.env.OCTO_DESKTOP==="1"){
      return new Promise((resolve,reject)=>{
        import("node:child_process").then(({execFile})=>{
          const ps="[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $f=New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description='" + (a.action==="pickBuddyWin"?"请选择包含 WorkBuddy.exe 的安装文件夹":"选择项目文件夹") + "'; if($f.ShowDialog() -eq 'OK'){Write-Output $f.SelectedPath}";
          execFile("powershell.exe",["-NoProfile","-STA","-Command",ps],{windowsHide:true,timeout:120000},(err,out)=>{
            if(err)return reject(Error("无法打开文件夹选择框"));
            const path=String(out||"").trim();
            if(a.action==="pickBuddyWin"&&path){
              if(!/^[a-z]:[\\/]/i.test(path)||!locateBuddy({extra:path}).entry)return reject(Error("此文件夹中没有找到 WorkBuddy 内置命令行，请选择安装目录或更新 WorkBuddy。"));
              try{writeFileSync(buddyPref,path,{mode:0o600});process.env.OCTO_WORKBUDDY_DIR=path;allowedAgents=catalog()}
              catch{return reject(Error("无法保存 WorkBuddy 安装位置"))}
            }
            resolve({path});
          });
        });
      });
    }
    if(typeof a.action==="string"&&a.action.startsWith("collab"))return collab.action(a);
    if(a.id&&collab?.blocked(a.id)&&!["get","browserTranscript","projectMeta","deleteProject"].includes(a.action))throw Error("此项目的本地主机已冻结或转移，请从群聊中的当前主机操作。");
    if (typeof a.action==="string"&&a.action.startsWith("account")){
      const res=accounts(a);
      if(a.action==="accountSignOut")return Promise.resolve(res).then(v=>{void collab?.sync();return v;});
      return res;
    }
    if (a.action === "version") return versionInfo();
    if (a.action === "checkUpdate") return onlineVersionInfo({fetcher:options.versionFetcher});
    if (a.action === "installUpdate") {
      return downloadAndVerifyUpdate({ fetcher: options.versionFetcher }).then((res) => {
        if (process.platform === "win32" && res.filePath.endsWith(".exe")) {
          import("node:child_process").then(({ spawn }) => {
            const child = spawn(res.filePath, [], { detached: true, stdio: "ignore" });
            child.unref();
          });
          return { ok: true, restarting: true, version: res.version, message: "更新包校验通过，已启动安装向导。" };
        }
        return { ok: true, needsNativeApply: true, filePath: res.filePath, version: res.version, sha256: res.sha256 };
      });
    }
    if (a.action === "apiProviders") return { providers: listProviders(dir) };
    if (a.action === "saveApiProvider") {
      const provider = saveProvider(dir, a.provider || a);
      allowedAgents = mergedCatalog();
      return { ok: true, provider, providers: listProviders(dir), agents: allowedAgents };
    }
    if (a.action === "deleteApiProvider") {
      const out = deleteProvider(dir, a.providerId || a.id);
      allowedAgents = mergedCatalog();
      return { ...out, agents: allowedAgents };
    }
    if (a.action === "testApiProvider") return testProvider(dir, a.providerId || a.id);
    if (a.action === "listPlaybooks") return { playbooks: listPlaybooks(dir) };
    if (a.action === "savePlaybook") {
      const pSrc = a.projectId ? engine.items.get(a.projectId) : null;
      const pb = savePlaybook(dir, pSrc ? {
        name: a.name || pSrc.title,
        desc: a.desc || pSrc.description || "",
        guidance: a.guidance || pSrc.corePlanSummary?.text || "",
        criteria: a.criteria || pSrc.criteria || [],
        workflow: pSrc.workflow || null,
      } : a);
      return { ok: true, playbook: pb, playbooks: listPlaybooks(dir) };
    }
    if (a.action === "deletePlaybook") return deletePlaybook(dir, a.playbookId || a.id);
    if (a.action === "mcpList") return { servers: listMcpServers(dir) };
    if (a.action === "mcpSave") return saveMcpServer(dir, a.server || a);
    if (a.action === "mcpToggle") return toggleMcpServer(dir, a.serverId || a.id, !!a.enabled);
    if (a.action === "mcpDelete") return deleteMcpServer(dir, a.serverId || a.id);
    if (a.action === "skillsList") return { skills: listSkills(dir, options.skillsHome), categories: SKILL_CATEGORIES };
    if (a.action === "skillToggle") return toggleSkill(dir, a.skillId || a.id, !!a.enabled, options.skillsHome);
    if (a.action === "skillSave") {
      const skill = saveSkill(dir, a.skill || a, options.skillsHome);
      return { ok: true, skill, skills: listSkills(dir, options.skillsHome) };
    }
    if (a.action === "skillDelete") return deleteSkill(dir, a.skillId || a.id, options.skillsHome);
    if (a.action === "skillImportPreview") {
      if (a.url) return previewGithubSkillImport(a.url, options.skillFetcher);
      return previewLocalSkillImport(a.path);
    }
    if (a.action === "projectSkills") {
      const p = engine.items.get(a.id);
      if (!p) throw Error("找不到项目");
      const rawIds = Array.isArray(a.skillIds) ? a.skillIds : [];
      p.skillIds = [...new Set(rawIds.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 120)))].slice(0, 8);
      engine.save(p);
      return { ok: true, skillIds: p.skillIds };
    }
    if (a.action === "previewFile") {
      const p = engine.items.get(a.id);
      if (!p?.workspace?.folder) throw Error("找不到项目工作目录");
      const target = String(a.path || "");
      if (!target || !isAbsolute(target)) throw Error("文件路径无效");
      let realRoot, realTarget, st;
      try {
        realRoot = realpathSync(p.workspace.folder);
        if (lstatSync(target).isSymbolicLink()) throw Error("不允许预览外部链接");
        realTarget = realpathSync(target);
        const rel = relative(realRoot, realTarget);
        if (!rel || /^\.\.(?:[\\/]|$)/.test(rel) || isAbsolute(rel)) throw Error("仅允许预览项目目录内的文件");
        st = statSync(realTarget);
        if (!st.isFile()) throw Error("只能预览文件");
      } catch (err) {
        throw Error(err.message && /链接|目录|文件/.test(err.message) ? err.message : "找不到该文件或无权限读取");
      }
      const name = basename(realTarget);
      const ext = extname(name).toLowerCase();
      if ([".html", ".htm"].includes(ext)) {
        if (st.size > 2 * 1024 * 1024) throw Error("HTML 文件过大，请用浏览器打开。");
        return { kind: "html", name, path: realTarget, content: readFileSync(realTarget, "utf8") };
      }
      if ([".md", ".markdown"].includes(ext)) {
        const buf = readFileSync(realTarget);
        const truncated = buf.length > 512 * 1024;
        return { kind: "markdown", name, path: realTarget, content: buf.subarray(0, 512 * 1024).toString("utf8"), truncated };
      }
      if ([".csv", ".tsv"].includes(ext)) {
        const sep = ext === ".tsv" ? "\t" : ",";
        const raw = readFileSync(realTarget).subarray(0, 512 * 1024).toString("utf8");
        const lines = raw.split(/\r?\n/).filter((l) => l.length);
        const parseLine = (line) => {
          if (sep === "\t") return line.split("\t");
          const out = []; let cur = ""; let q = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
            else if (ch === "," && !q) { out.push(cur); cur = ""; }
            else cur += ch;
          }
          out.push(cur);
          return out;
        };
        const rows = lines.slice(0, 120).map(parseLine);
        return { kind: "csv", name, path: realTarget, rows, truncated: lines.length > 120 };
      }
      const imgMime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml" };
      if (imgMime[ext]) {
        if (st.size > 8 * 1024 * 1024) throw Error("图片超过 8 MB，请在访达中打开查看。");
        return { kind: "image", name, path: realTarget, mime: imgMime[ext], dataUrl: "data:" + imgMime[ext] + ";base64," + readFileSync(realTarget).toString("base64") };
      }
      if (ext === ".pdf") {
        if (st.size > 8 * 1024 * 1024) return { kind: "binary", name, path: realTarget, size: st.size };
        return { kind: "pdf", name, path: realTarget, size: st.size, dataUrl: "data:application/pdf;base64," + readFileSync(realTarget).toString("base64") };
      }
      if ([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".json", ".css", ".txt", ".yml", ".yaml", ".r", ".sql", ".sh", ".toml", ".xml", ".log"].includes(ext) || st.size < 256 * 1024) {
        const buf = readFileSync(realTarget);
        const sample = buf.subarray(0, 2048);
        if (sample.includes(0)) return { kind: "binary", name, path: realTarget, size: st.size };
        const truncated = buf.length > 512 * 1024;
        return { kind: "code", name, path: realTarget, content: buf.subarray(0, 512 * 1024).toString("utf8"), truncated };
      }
      return { kind: "binary", name, path: realTarget, size: st.size };
    }
    if (a.action === "restoreSnapshot") {
      const p = engine.items.get(a.id);
      if (!p?.workspace?.folder) throw Error("找不到项目工作目录");
      if (engine.running.has(p.id) || engine.queue.has(p.id) || ["running", "pausing", "queued"].includes(p.state)) {
        throw Error("请先暂停项目，再恢复历史版本。");
      }
      const res = restoreSnapshot(p.workspace.folder, a.snapshotId);
      if (res.backup) p.snapshots = [...(p.snapshots || []).slice(-11), { id: res.backup.id, time: res.backup.time, title: res.backup.title, fileCount: res.backup.fileCount }];
      if (p.coreSummary) p.coreSummary.stale = true;
      p.events.push({ time: Date.now(), text: "已恢复到「" + res.title + "」之前的版本（恢复 " + res.restoredCount + " 个文件，移除新增 " + res.removedCount + " 个文件）。", type: "status" });
      engine.save(p);
      return { ok: true, result: res, project: p };
    }
    if (a.action === "linkPath") {
      const p = engine.items.get(a.id);
      if (!p) throw Error("找不到项目");
      const rawPaths = Array.isArray(a.paths) ? a.paths : [a.path];
      p.linkedRefs ??= [];
      const existing = new Set(p.linkedRefs.map((x) => x.path));
      const added = [];
      for (const rp of rawPaths.slice(0, 20)) {
        if (typeof rp !== "string" || !isAbsolute(rp)) continue;
        try {
          const real = realpathSync(rp);
          if (existing.has(real)) continue;
          const st = statSync(real);
          const ref = {
            id: randomBytes(5).toString("hex"),
            name: basename(real),
            path: real,
            kind: st.isDirectory() ? "dir" : "file",
            size: st.isFile() ? st.size : 0,
            addedAt: Date.now(),
          };
          p.linkedRefs.push(ref);
          existing.add(real);
          added.push(ref);
        } catch {}
      }
      p.linkedRefs = p.linkedRefs.slice(-30);
      engine.save(p);
      return { ok: true, added, linkedRefs: p.linkedRefs };
    }
    if (a.action === "unlinkRef") {
      const p = engine.items.get(a.id);
      if (!p) throw Error("找不到项目");
      p.linkedRefs = (p.linkedRefs || []).filter((x) => x.id !== a.refId && x.path !== a.path);
      engine.save(p);
      return { ok: true, linkedRefs: p.linkedRefs };
    }
    if (a.action === "layout") {
      const path=join(dir,".layout");
      if(Object.hasOwn(a,"width")){
        if(a.width!==null&&(!Number.isInteger(a.width)||a.width<170||a.width>520))throw Error("无效的列表宽度");
        const temp=path+".tmp";
        writeFileSync(temp,JSON.stringify({width:a.width}),{mode:0o600});
        renameSync(temp,path);
        return {width:a.width};
      }
      try{const {width}=JSON.parse(readFileSync(path,"utf8"));return {width:Number.isInteger(width)&&width>=170&&width<=520?width:null};}catch{return {width:null};}
    }
    if(a.action==="runtimePreferences"){
      if(a.patch){const patch={...a.patch};if(Object.hasOwn(patch,"defaultAgent")&&patch.defaultAgent!==runtime.defaultAgent&&!Object.hasOwn(patch,"defaultModel"))patch.defaultModel="";const chosen=patch.defaultAgent??runtime.defaultAgent;if(patch.defaultModel&&!mergedCatalog().find(x=>x.id===chosen&&x.ready)?.models?.includes(patch.defaultModel))throw Error("请选择已发现的默认模型");runtime=saveRuntime(dir,runtime,patch);engine.maxProjects=runtime.maxProjects;engine.keepAwake=runtime.keepAwake;engine.updateKeepAwake?.();engine.drain();}
      return {preferences:runtime};
    }
    if(a.action==="preferencesUI"){
      const path=join(dir,".preferences");
      let prefs={language:"zh",theme:"dark",font:100,name:"",timezone:"auto",notifications:true,autoUpdate:true,dismissedUpdate:""};
      const validTz=v=>{if(v==="auto")return true;if(typeof v!=="string"||!v||v.length>64)return false;try{new Intl.DateTimeFormat("en-US",{timeZone:v});return true;}catch{return false;}};
      try{const saved=JSON.parse(readFileSync(path,"utf8"));if(["zh","en"].includes(saved.language))prefs.language=saved.language;if(["dark","light"].includes(saved.theme))prefs.theme=saved.theme;if(Number.isInteger(saved.font)&&saved.font>=75&&saved.font<=155&&saved.font%5===0)prefs.font=saved.font;if(typeof saved.name==="string")prefs.name=saved.name.slice(0,40);if(validTz(saved.timezone))prefs.timezone=saved.timezone;if(typeof saved.notifications==="boolean")prefs.notifications=saved.notifications;if(typeof saved.autoUpdate==="boolean")prefs.autoUpdate=saved.autoUpdate;if(typeof saved.dismissedUpdate==="string")prefs.dismissedUpdate=saved.dismissedUpdate.slice(0,20);}catch{}
      if(a.patch){
        const x=a.patch;
        if(Object.hasOwn(x,"language")){if(!["zh","en"].includes(x.language))throw Error("无效的语言");prefs.language=x.language;}
        if(Object.hasOwn(x,"theme")){if(!["dark","light"].includes(x.theme))throw Error("无效的主题");prefs.theme=x.theme;}
        if(Object.hasOwn(x,"font")){if(!(Number.isInteger(x.font)&&x.font>=75&&x.font<=155&&x.font%5===0))throw Error("无效的字号");prefs.font=x.font;}
        if(Object.hasOwn(x,"name")){if(typeof x.name!=="string"||x.name.length>40)throw Error("无效的用户名");prefs.name=x.name.trim();}
        if(Object.hasOwn(x,"timezone")){if(!validTz(x.timezone))throw Error("无效的时区");prefs.timezone=x.timezone;}
        if(Object.hasOwn(x,"notifications")){if(typeof x.notifications!=="boolean")throw Error("无效的通知设置");prefs.notifications=x.notifications;}
        if(Object.hasOwn(x,"autoUpdate")){if(typeof x.autoUpdate!=="boolean")throw Error("无效的更新设置");prefs.autoUpdate=x.autoUpdate;}
        if(Object.hasOwn(x,"dismissedUpdate")){if(typeof x.dismissedUpdate!=="string"||x.dismissedUpdate.length>20)throw Error("无效的更新设置");prefs.dismissedUpdate=x.dismissedUpdate;}
        writeFileSync(path+".tmp",JSON.stringify(prefs),{mode:0o600});renameSync(path+".tmp",path);
      }
      return {preferences:prefs};
    }
    if(a.action==="projectTrash"){
      const folder=join(dir,".trash");mkdirSync(folder,{recursive:true,mode:0o700});
      if(a.restore){
        if(!/^[a-zA-Z0-9-]+$/.test(a.restore)||engine.items.has(a.restore))throw Error("无法恢复项目");
        const path=join(folder,a.restore+".json"),project=JSON.parse(readFileSync(path,"utf8"));
        if(project.id!==a.restore)throw Error("项目记录无效");
        renameSync(path,join(dir,a.restore+".json"));delete project.sharing;engine.items.set(project.id,project);engine.save(project);
      }
      return {items:readdirSync(folder).filter(f=>/^[a-zA-Z0-9-]+\.json$/.test(f)).flatMap(f=>{try{const p=JSON.parse(readFileSync(join(folder,f),"utf8"));return [{id:p.id,title:p.title}];}catch{return [];}})};
    }
    if(a.action==="deleteProjects"){
      if(!Array.isArray(a.ids)||!a.ids.length)throw Error("请先选择要删除的项目");
      const unique=[...new Set(a.ids.filter(v=>typeof v==="string"&&v.trim()))].slice(0,200);
      if(!unique.length)throw Error("请先选择要删除的项目");
      return (async()=>{
        const deleted=[],failed=[];
        const folder=join(dir,".trash");mkdirSync(folder,{recursive:true,mode:0o700});
        for(const id of unique){
          const p=engine.items.get(id);
          if(!p){failed.push({id,title:id,error:"找不到项目"});continue;}
          if(engine.running.has(p.id)||engine.queue.has(p.id)||conversations.has(p.id)||["running","pausing","queued"].includes(p.state)){
            failed.push({id:p.id,title:p.title,error:"请先暂停项目并等待所有回复完成"});continue;
          }
          try{
            if(collab?.linkFor(p.id))await collab.unlinkForDelete(p.id);
            rooms.get(p.id)?.stop();rooms.delete(p.id);
            renameSync(join(dir,p.id+".json"),join(folder,p.id+".json"));engine.items.delete(p.id);
            deleted.push(p.id);
          }catch(e){
            failed.push({id:p.id,title:p.title,error:e.message||String(e)});
          }
        }
        return {deleted,failed};
      })();
    }
    if(["projectMeta","deleteProject","browserTranscript"].includes(a.action)){
      const p=engine.items.get(a.id);if(!p)throw Error("找不到项目");
      if(a.action==="projectMeta"){
        if(typeof a.pin==="boolean")p.pin=a.pin;
        if(typeof a.unread==="boolean")p.unread=a.unread;
        if(a.title!==undefined){if(typeof a.title!=="string"||!a.title.trim()||a.title.length>60)throw Error("项目名称不能为空或超过限制");p.title=a.title.trim();}
        // Metadata-only changes should not change ordering by last project activity.
        engine.save(p,{keepUpdated:true,skipSync:true});
        return {ok:true};
      }
      if(a.action==="deleteProject"){
        if(engine.running.has(p.id)||engine.queue.has(p.id)||conversations.has(p.id)||["running","pausing","queued"].includes(p.state))throw Error("请先暂停项目并等待所有回复完成");
        const finishDelete=()=>{
          const folder=join(dir,".trash");mkdirSync(folder,{recursive:true,mode:0o700});
          rooms.get(p.id)?.stop();rooms.delete(p.id);
          renameSync(join(dir,p.id+".json"),join(folder,p.id+".json"));engine.items.delete(p.id);
          return {ok:true};
        };
        if(!collab?.linkFor(p.id))return finishDelete();
        return (async()=>{await collab.unlinkForDelete(p.id);return finishDelete();})();
      }
      const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
      const messages=(p.chat?.length?p.chat:[{by:"主持人",text:p.goal}]).map(m=>'<section><small>'+esc(m.by)+'</small><p>'+esc(m.text)+'</p></section>').join("");
      const html=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(p.title)}</title><style>body{font:15px system-ui;max-width:780px;margin:36px auto;padding:0 20px;color:#282828;background:#fafafa}section{border-top:1px solid #ddd;padding:12px 0}small{color:#666}p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6}</style><h1>${esc(p.title)}</h1><small>Octo · Local read-only snapshot / 本地只读快照</small>${messages}`;
      const folder=join(dir,".browser");mkdirSync(folder,{recursive:true,mode:0o700});
      const path=join(folder,p.id+".html");writeFileSync(path,html,{mode:0o600});
      return {path,html};
    }
    if (a.action === "checkAgent") {
      const m = findAgentModel(a.agent);
      if (a.start && !checks.get(a.agent)?.busy) {
        const cwd = realpathSync(mkdtempSync(join(tmpdir(), "octo-check-")));
        const signal = AbortSignal.timeout(65000);
        const test = { busy: true, text: "正在连接" };
        checks.set(a.agent, test);
        const token = randomBytes(4).toString("hex");
        Promise.resolve()
          .then(() =>
            engine.runAgent({
              id: m.agent,
              cwd,
              prompt: "只回复以下字符串，倒序排列每个字符，不要解释：" + token,
              signal,
              readOnly: true,
              progress: (t) => (test.text = t),
            }),
          )
          .then((r) => {
            test.text = r.text.includes([...token].reverse().join(""))
              ? "已收到正确回复"
              : "已收到回复，内容未通过检查";
          })
          .catch((e) => (test.text = signal.aborted ? "连接超时" : e.message))
          .finally(() => {
            test.busy = false;
            rmSync(cwd, { recursive: true, force: true });
          });
      }
      return checks.get(a.agent) || { text: "未测试" };
    }
    if (a.action === "discover") return { files: discover(a.folder) };
    if(["restart","start"].includes(a.action)&&conversations.has(a.id))throw Error("请等聊天助手回答完毕，再将最新对话交给 Core。");
    let item;
    const gateway = readGateway(dir);
    if (a.action === "config") {
      if (a.source === "magpie") {
        if (!gateway)
          throw Error("还未接入。请在 Magpie 的 Agent 页面为 Octo 选择模型，再点刷新。");
        choice = "magpie";
      } else if (a.source === "direct" && !a.model) {
        if (!direct) throw Error("请先配置直连模型");
        choice = "direct";
      } else if (a.model) {
        const incoming = configure(a);
        if (!incoming.key && direct?.base === incoming.base && a.reuse) incoming.key = direct.key;
        direct = incoming;
        choice = "direct";
      } else choice = "local";
      item = engine.items.get(a.id);
    }
    const model = choice === "magpie" ? gateway : choice === "direct" ? direct : null;
    if(a.action==="new"){for(const [k,v] of Object.entries({mode:runtime.mode,days:runtime.days,limit:runtime.callLimit,helperParallelism:runtime.helperParallelism}))if(a[k]===undefined)a[k]=v;if(a.folder===undefined&&runtime.defaultFolder)a.folder=runtime.defaultFolder;}
    const id = (["new", "changeAgent","roles"].includes(a.action)||a.action==="projectSettings"&&a.roles) ? a.agent : engine.items.get(a.id)?.agent;
    if(a.roles && id) a.roles=roles(a.roles,id,allowedAgents);
    if(a.action==="chatRole"){
      if(!id) throw Error("尚未配置项目 Agent");
      a.chatRole=roles({chat:a.chatRole},id,allowedAgents).chat;
    }
    if(a.action==="new" && a.draft && id && !a.roles) a.roles=roles({chat:{agent:id},retries:runtime.retries,preference:runtime.preference},id,allowedAgents);
    const active =
      id && (["new", "changeAgent", "resume","start","restart","roles"].includes(a.action)||a.action==="projectSettings"&&a.roles) ? findAgentModel(id) : model;
    if (
      !id &&
      choice === "magpie" &&
      !gateway &&
      ["new", "resume", "switch", "changeAgent"].includes(a.action)
    )
      throw Error("Magpie 连接已断开，请在模型设置中切换。");
    if (["share", "unshare", "chat"].includes(a.action)) {
      item = engine.items.get(a.id);
      if (!item) throw Error("找不到项目");
      if (a.action === "chat") {
        if(a.ask&&conversations.has(item.id)) throw Error("Octo 正在回答上一条消息，请稍后再发");
        engine.message(item, actor?"成员 "+actor.name:"主持人", a.text,false,null,null,actor?.account||accounts.account()?.id);
        if(a.ask && !conversations.has(item.id)) {
          const project=item;
          const state=snapshot(project);
          const question=String(a.text).slice(0,4000);
          const cfg=project.roles?.chat;
          const style=normalizeChatStyle(project.chatStyle);
          const sys=[
            "你是只读项目对话助手，依据给定项目记录回答用户，也是用户与 Core Agent 之间唯一的自然语言交互与指挥窗口。不要直接改文件、派任务或编造进展。若仍在立项讨论，则帮助梳理需求，提出必要问题。",
            chatStyleGuidance(style),
            "核心规则（自然语言判断是否操控 Core）：用户不再需要输入斜杠命令，由你直接根据用户意图判断是「直接回答」还是「先操控 Core 再回答」：",
            "1. 仅询问进度、查看文件/计划、探讨想法或试探性提问（例如「现在做到哪了」「你觉得改成蓝色怎么样」「要不要加个动画」）→ 只自然回答，绝不输出任何操控标签，绝不打断 Core。",
            "2. 只有当用户明确下达操控指令时，才在回复最末尾附带一行 <octo_action>{\"action\":\"...\",\"text\":\"...\"}</octo_action>（系统会自动剥离该标签并立刻操控 Core）：",
            "   - 明确开工/启动项目（如「可以了，开工吧」「开始执行」）→ <octo_action>{\"action\":\"start\"}</octo_action>",
            "   - 明确修改需求/调整方向（如「把主色调改成莫兰迪松石绿」「加上深色模式」）→ <octo_action>{\"action\":\"steer\",\"text\":\"简明准确的新要求\"}</octo_action>（若仍在立项未启动阶段，无需输出 steer，继续记录讨论即可；若同时要求立刻开工，直接输出 start）",
            "   - 明确暂停/停止当前推进（如「先停一下」「暂停运行」）→ <octo_action>{\"action\":\"pause\"}</octo_action>",
            "   - 明确恢复或按最新讨论重新推进（如「继续跑吧」「按刚才聊的接着推进」）→ <octo_action>{\"action\":\"restart\"}</octo_action>",
            "   - 明确且坚决要彻底终止项目（如「彻底终止这个项目，不用做了」）→ <octo_action>{\"action\":\"end\"}</octo_action>（语气含糊时绝不输出 end，先反问一句确认）。",
            "3. 严禁说「我无法联系或控制 Core Agent」或要求用户输入 /start、/steer 等斜杠指令。当你输出 <octo_action> 时，回复正文要自然清楚地告诉用户你已经帮他转达/执行给 Core 了。",
            "identity 是程序真实记录，能看到当前各角色配置、自身调用方式和历史调用。问模型或 Agent 时直接据此回答，区别配置、实际报告、路由组上游未知。pendingSteer 为已转达、待 Core 下一步采纳的指令。",
            "如果用户在聊天中明确要求按照某种风格或口吻重写/精简 Done（成果总结）或 Plan（计划说明），可以在回复末尾附带一段 <octo_summary>{\"doneSummary\":\"...\",\"highlights\":[\"...\"],\"attention\":\"...\",\"planSummary\":\"...\"}</octo_summary>（严格只写已验收和真实计划事实，未验收成果不可写成已完成），系统会自动提取并同步更新 Done 和 Plan；普通提问不要输出该标签。",
          ].join("\n");
          const history=(project.chat||[]).slice(-12).map(m=>({by:m.by,text:m.text}));
          const chatCfg=cfg||(!project.roles?model:null);
          const identity=identitySnapshot(project,chatCfg);
          const data={...state,identity,self:roleIdentity("chat",chatCfg),history,question,completed:project.steps.filter(s=>s.done).slice(-8).map(s=>({title:s.title,result:String(s.result||"").slice(0,900)})),last:project.events.at(-1)?.text};
          const localAnswer=()=>/agent|agnet|模型|model/i.test(question)&&/什么|哪个|哪些|调用|使用/i.test(question)
            ? "当前角色配置：\n"+identity.configured.map(r=>r.role+" · "+r.agentName+" · "+(r.requested||r.configured||"默认模型未报告")).join("\n")+"\n\n最近实际调用：\n"+(identity.recent.slice(-6).map(r=>r.role+" · "+r.agentName+" · "+(r.reportedModel||r.requested||r.configured||"默认模型未报告")+" · "+r.status).join("\n")||"历史调用未记录，无法确认之前的模型。")+"\n本条由 Octo 本地记录回答，未调用模型。指定或配置的模型不一定是实际路由到的上游模型。"
            :project.state==="draft"
            ?"已记录你的想法。给 Chat Agent 配置模型后即可直接对话指挥，或直接点击下方「启动」按钮开工。"
            :"当前状态："+project.state+"。已完成 "+project.cursor+" 步。"+(project.steps[project.cursor]?.title||"没有待运行步骤")+"。"+(project.events.filter(e=>e.type!=="chat").at(-1)?.text||"")+"（本地记录，未调用对话模型）";
          const ctl=AbortSignal.timeout(120000);
          let invocation;
          const activity={id:project.chat.at(-1).seq,started:Date.now(),mode:chatCfg?"model":"local",events:[]};
          // Only adapter-reported, allowlisted operational progress, never private reasoning or raw tool arguments.
          const progress=(label)=>{
            const text=String(label);
            if(!/^(正在处理任务|正在使用本地工具|正在执行本地命令|已执行本地命令|已处理文件变更|正在处理第 \d+ 步|使用项目指定的 DeepSeek Harness 模型|沿用 DeepSeek Harness 桌面版的 Magpie 模型组)$/.test(text))return;
            const last=activity.events.at(-1);
            if(last?.text===text){last.count=Math.min(999,last.count+1);return;}
            activity.events.push({text,time:Date.now(),count:1});
            if(activity.events.length>40)activity.events.shift();
          };
          const finishActivity=status=>({...activity,finished:Date.now(),status});
          const work=async()=>{
            if(chatCfg) {
              if(project.calls>=project.limit) throw Error("项目调用次数已用完，可在项目详情增加次数");
              invocation=beginInvocation(engine,project,"chat",chatCfg);
              data.self=invocation;
            }
            if(chatCfg) {
              project.calls++;project.chatCalls=(project.chatCalls||0)+1;project.usage??={core:0,dispatcher:0,sub:0,chat:0,retries:0,elapsedMs:0};project.usage.chat++;engine.save(project);
            }
            if(cfg) {
              const cwd=realpathSync(mkdtempSync(join(tmpdir(),"octo-chat-")));
              try {const result=await engine.runAgent({id:cfg.agent,model:cfg.model,...(cfg.effort?{effort:cfg.effort}:{}),cwd,prompt:sys+"\n"+JSON.stringify(data),signal:ctl,readOnly:true,progress});finishInvocation(engine,project,invocation,result);return result.text;}
              finally {rmSync(cwd,{recursive:true,force:true});}
            }
            if(chatCfg) {let reportedModel;const text=await complete(chatCfg,sys,data,ctl,m=>reportedModel=m);finishInvocation(engine,project,invocation,{reportedModel});return text;}
            return localAnswer();
          };
          conversations.set(project.id,activity);
          Promise.resolve().then(work).then(text=>{
            const raw=String(text);
            const coreDirective=extractCoreAction(raw);
            const summaryObj=extractNarratorObject(raw);
            if(summaryObj&&/<octo_summary>/i.test(raw)&&applyNarration(project,summaryObj,project.chatStyle)){
              engine.save(project,{keepUpdated:true,skipSync:true});
            }else if(/(重写|改写|更新|换个.*写|用.*总结|精简|通俗).{0,20}(done|plan|成果|计划|总结)/i.test(question)||/(done|plan|成果|计划).{0,20}(重写|改写|太长|看不懂|大白话|口语|通俗)/i.test(question)){
              void runNarration(project,{reason:"chat-rewrite",instruction:question});
            }
            let cleanText=stripActionTag(stripSummaryTag(raw));
            const replyInv=invocation||roleIdentity("chat",null);
            // Release conversation lock before invoking Core actions so start/restart work cleanly.
            conversations.delete(project.id);
            if(coreDirective && !project.hostFrozen){
              let act=coreDirective.action;
              let actText=coreDirective.text;
              let skipReason="";
              if(act==="start"&&project.state!=="draft"){
                if(["paused","waiting","error","done"].includes(project.state))act="restart";
                else if(["running","queued"].includes(project.state))skipReason="项目当前已在推进中。";
              }else if(act==="restart"&&project.state==="draft"){
                act="start";
              }else if(act==="restart"&&["running","queued"].includes(project.state)){
                if(actText)act="steer";
                else skipReason="项目当前已在推进中。";
              }else if(act==="pause"&&!["running","queued"].includes(project.state)){
                skipReason="项目当前并未在运行。";
              }else if(act==="steer"){
                if(!actText)actText=question.slice(0,1000);
                if(project.state==="draft"){
                  // In draft, the message is already in chat history for handoff when started.
                  skipReason="";
                  act="";
                }
              }
              if(act && !skipReason){
                try{
                  const coreActive=project.agent?findAgentModel(project.agent):model;
                  const payload={action:act,rev:project.rev};
                  if(act==="steer"||act==="restart")payload.text=actText;
                  engine.act(project.id,payload,coreActive);
                  if(act==="steer"&&actText){
                    const snippet=actText.length>80?actText.slice(0,80)+"…":actText;
                    project.steerRelayPending=snippet;
                    engine.save(project);
                  }
                  replyInv.coreAction={action:act,label:CORE_ACTION_LABELS[act]||act,text:act==="steer"?actText.slice(0,120):""};
                  if(!cleanText){
                    cleanText=act==="start"?"已通知 Core Agent 启动项目并制定执行计划。"
                      :act==="steer"?`已把你的新要求转达给 Core Agent：「${actText.length>80?actText.slice(0,80)+"…":actText}」。`
                      :act==="pause"?"已通知 Core Agent 暂停项目，正在安全保存当前进度。"
                      :act==="restart"?"已通知 Core Agent 结合最新讨论恢复推进。"
                      :"已通知 Core Agent 终止本项目，已验收成果和记录均已保留。";
                  }
                }catch(err){
                  cleanText=(cleanText?cleanText+"\n\n":"")+`（未能向 Core 执行「${CORE_ACTION_LABELS[act]||act}」：${err.message}）`;
                }
              }else if(skipReason&&!cleanText){
                cleanText=skipReason;
              }
            }
            if(!cleanText)cleanText=stripActionTag(raw)||"已收到。";
            engine.message(project,"Octo",cleanText.slice(0,4000),false,replyInv,finishActivity("success"));
          }).catch(e=>{if(invocation?.status==="running")finishInvocation(engine,project,invocation,null,"failed");engine.message(project,"Octo","对话助手暂时无法回答："+e.message,false,invocation,finishActivity("failed"));}).finally(()=>conversations.delete(project.id));
        }
      }
      else {
        rooms.get(item.id)?.stop();
        rooms.delete(item.id);
        delete item.sharing;
        if (a.action === "share") {
          const beginning = item.chat?.at(-1)?.time || 0;
          const read = () => ({
            title: item.title,
            rev: item.rev,
            progress:
              {
                draft:"待启动",pausing:"正在暂停",ended:"已终止",queued:"排队中",
                running: "正在推进",
                done: "已结束",
                paused: "已暂停",
                error: "需要处理",
                waiting: "等待确认",
              }[item.state] +
              " · 已完成 " +
              item.cursor +
              " 步 / 当前计划 " +
              item.steps.length +
              " 步",
            messages: (item.chat || []).filter((m) => m.time > beginning).slice(-100),
          });
          const room = (options.roomFactory || openRoom)(
            a.address,
            read,
            (name, text, direct) => {if(collab?.blocked(item.id)||rooms.get(item.id)!==room||!engine.items.has(item.id))throw Error("群聊已关闭");engine.message(item, "成员 " + name, text, direct);},
            () => {
              if(collab?.blocked(item.id)||rooms.get(item.id)!==room||!engine.items.has(item.id))return;
              item.sharing = !!room.url;
              engine.save(item);
            },
          );
          rooms.set(item.id, room);
        }
        engine.save(item);
      }
    } else if (a.action === "new") {
      item = engine.create(a, active);
      if (a.playbookId) {
        const pb = getPlaybook(dir, a.playbookId);
        if (pb) {
          item.playbook = { id: pb.id, name: pb.name, guidance: pb.guidance, criteria: pb.criteria || [] };
          if (!item.criteria?.length && pb.criteria?.length) item.criteria = [...pb.criteria];
          engine.save(item);
        }
      }
      const rawSkillIds = Array.isArray(a.skillIds) ? a.skillIds : a.skillId ? [a.skillId] : [];
      if (rawSkillIds.length) {
        const cleanIds = [...new Set(rawSkillIds.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 120)))].slice(0, 8);
        item.skillIds = cleanIds;
        const firstSkill = getSkill(dir, cleanIds[0], options.skillsHome);
        if (firstSkill?.criteria?.length && !item.criteria?.length) item.criteria = [...firstSkill.criteria];
        engine.save(item);
      }
    }
    else if (!["get", "config"].includes(a.action)) {
      const prev = engine.items.get(a.id);
      const prevStyle = a.action === "projectSettings" && a.chatStyle ? JSON.stringify(prev?.chatStyle || null) : null;
      const prevChat = a.action === "projectSettings" && a.roles ? JSON.stringify(prev?.roles?.chat || null) : null;
      item = engine.act(a.id, a, active);
      if (item && ["start", "steer", "pause", "restart", "end"].includes(a.action) && (a.fromChat || actor)) {
        const rawNote = String(a.text || "").trim();
        const snippet = rawNote.length > 80 ? rawNote.slice(0, 80) + "…" : rawNote;
        const pos = engine.queuePosition(item.id);
        let ack = "";
        if (a.action === "start") {
          ack = item.state === "queued"
            ? `已转达给 Core Agent。Core 已收到你的项目要求，当前排在队列第 ${pos || 1} 位，空出名额后会立刻开工。`
            : "已转达给 Core Agent。Core 已收到你的项目要求，已经开始制定计划并安排帮手推进。";
        } else if (a.action === "steer") {
          if (rawNote) item.steerRelayPending = snippet;
          ack = ["running", "queued"].includes(item.state)
            ? `已把你的新要求转达给 Core Agent：「${snippet}」。Core 已收到，会在当前这一步完成后立刻按新方向调整计划，不会打断正在干活的帮手。`
            : `已把你的新要求转达给 Core Agent：「${snippet}」。Core 已记录，等你点「继续」或在聊天里告诉我继续推进后，就会直接按新方向重新规划。`;
        } else if (a.action === "pause") {
          ack = "已转达给 Core Agent 暂停项目。正在让当前帮手安全收尾并保留已完成进度，你可以随时点「继续」或在聊天里告诉我恢复推进。";
        } else if (a.action === "restart") {
          ack = item.state === "queued"
            ? `已把最新讨论一并转达给 Core Agent。Core 已收到，当前排在队列第 ${pos || 1} 位，空出名额后会重新评估计划并继续。`
            : "已把最新讨论一并转达给 Core Agent。Core 已收到，正在重新评估计划并恢复推进。";
        } else if (a.action === "end") {
          ack = "已通知 Core Agent 终止本项目。已验收的成果和聊天记录均已保留。";
        }
        if (ack) {
          engine.message(item, "Octo", ack, false, { role: "Chat Agent", agent: "relay", agentName: "Chat Agent", status: "ok", coreAction: { action: a.action, label: CORE_ACTION_LABELS[a.action] || "已转达给 Core" } });
        }
      }
      const styleChanged = prevStyle && JSON.stringify(item?.chatStyle || null) !== prevStyle;
      const chatChanged = prevChat !== null && JSON.stringify(item?.roles?.chat || null) !== prevChat;
      if (item && (styleChanged || chatChanged) && (item.state !== "draft" || item.accepted?.length || item.superPlan?.length || item.workflow)) {
        void runNarration(item, { reason: "style-change" });
      }
    }
    else item = engine.items.get(a.id);
    const list = [...engine.items.values()].filter(p=>!collab?.hiddenLocal(p.id))
      .sort((a, b) => Number(!!b.pin)-Number(!!a.pin)||b.updated - a.updated)
      .map(({ id, title, description, goal, state, rev, model, base,pin,mute,avatar,unread,events,updated }) => ({ id, title, description: description || "", goal: goal || "", state, rev, model, base,pin,mute,avatar,unread,updated,sharing:rooms.has(id)||!!collab?.linkFor(id),preview:events.filter(e=>e.type!=="chat").at(-1)?.text }));
    let project = null;
    if (item) {
      const { versions, notes, csv, ...rest } = item;
      const room = rooms.get(item.id);
      let outputs = [];
      if (item.workspace && item.steps.some((s) => s.kind === "agent")) {
        const w = item.workspace;
        try {
          if (realpathSync(w.folder) === w.folder) {
            const owned = new Set(Object.values(w.files).map((f) => f.name));
            outputs = readdirSync(w.folder, { withFileTypes: true })
              .filter(
                (f) =>
                  !f.name.startsWith(".") &&
                  !f.name.startsWith("octo-input-") &&
                  !owned.has(f.name) &&
                  (f.isFile() || f.isDirectory()),
              )
              .slice(0, 100)
              .map((f) => f.name + (f.isDirectory() ? "/" : ""));
          }
        } catch {}
      }
      project = {
        outputs,
        ...rest,
        chatStyle: normalizeChatStyle(item.chatStyle),
        narrating: narrating.has(item.id),
        deliverables:deliverableView(item,{outputs}),
        identity:identitySnapshot(item,item.roles ? item.roles.chat : model),
        chatting:conversations.has(item.id),
        chatActivity:conversations.get(item.id)||null,
        room: room ? { status: room.status, url: room.url } : null,
        canUndo: !!versions.length,
        queuePosition: engine.queuePosition(item.id),
        collaboration:collab?.cloudFor(item.id)||null,
        hostFrozen:collab?.blocked(item.id)||false,
      };
    }
    const publicInfo = (m) => (m ? { base: m.base, model: m.model } : null);
    const mcpList = (() => { try { return enabledMcpSummary(dir); } catch { return []; } })();
    return {
      project,
      agents: allowedAgents,
      mcpEnabled: mcpList.length,
      addresses: item ? (options.roomAddresses || lanAddresses)() : [],
      list,
      collaboration:collab?.list(),
      config: publicInfo(model),
      choice,
      direct: publicInfo(direct),
      gateway: publicInfo(gateway),
    };
  };
  collab=collaboration({dir,accounts,engine,auto:options.relayAuto!==false,deviceName:options.deviceName,
    chatting:id=>conversations.has(id),
    canFreeze:id=>{const p=engine.items.get(id);return p&&!["running","queued","pausing"].includes(p.state)&&!engine.running.has(id)&&!engine.queue.has(id)&&!conversations.has(id)&&!rooms.has(id);},
    execute:async(id,c)=>{
      if(c.action==="import"){
        if(!c.folder||!c.agent)throw Error("请选择目标 Mac 的工作文件夹和本地 Agent");
        const model=findAgentModel(c.agent),r=roles(null,c.agent,allowedAgents);
        const p=engine.create({title:c.snapshot.title,goal:c.snapshot.goal,folder:c.folder,roles:r,draft:true},model);
        p.chat=c.snapshot.chat||[];p.chatSequence=Math.max(0,...p.chat.map(m=>Number(m.seq)||0));
        p.instructions=[...(c.snapshot.requirements||[]),"从另一台 Mac 交接：请核对原有聊天及计划，工作文件不会自动迁移；根据目标机已提供的材料重新规划、重新验收。"+(c.snapshot.done?" 原主机总结："+c.snapshot.done:"")];
        p.superPlan=c.snapshot.plan||[];if(c.snapshot.workflow){try{p.workflow=normalizeWorkflow(c.snapshot.workflow);}catch{}}
        if(Array.isArray(c.snapshot.workflowProgress)&&c.snapshot.workflowProgress.length){p.workflowProgress=c.snapshot.workflowProgress.slice(-100);for(const n of p.workflow?.nodes||[]){if(p.workflowProgress.some(x=>x.nodeId===n.id&&x.state==="accepted"))p.workflowProgress.push({nodeId:n.id,state:"recheck",time:Date.now(),reason:"项目已交接至新主机，成果待在新工作区核对。"});}}
        if(Array.isArray(c.snapshot.criteria))p.criteria=c.snapshot.criteria;
        if(c.snapshot.deliverables?.overview)p.doneOverview={...c.snapshot.deliverables.overview,stale:true,time:Date.now()};
        if(Number.isInteger(c.snapshot.limit)&&c.snapshot.limit>=10&&c.snapshot.limit<=5000)p.limit=c.snapshot.limit;
        p.coreSummary=c.snapshot.done?{text:c.snapshot.done,stale:true,time:Date.now()}:null;
        p.corePlanSummary=c.snapshot.future?{text:c.snapshot.future,stale:true,time:Date.now()}:null;
        engine.save(p);return p.id;
      }
      const p=engine.items.get(id);if(!p)throw Error("找不到本机项目");
      if(c.action==="chat"){dispatch({action:"chat",id,rev:p.rev,text:c.text,ask:true},c);return;}
      if(c.action==="settings"){
        let raw;try{raw=JSON.parse(String(c.text||""));}catch{throw Error("无效的项目设置数据");}
        if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("无效的项目设置数据");
        const safePatch={};
        if(typeof raw.title==="string"){const t=raw.title.trim().slice(0,60);if(t)safePatch.title=t;}
        if(typeof raw.description==="string")safePatch.description=raw.description.slice(0,160);
        if(raw.mode==="auto"||raw.mode==="step")safePatch.mode=raw.mode;
        if(raw.chatStyle&&typeof raw.chatStyle==="object"){
          const len=Number(raw.chatStyle.length),tone=Number(raw.chatStyle.tone);
          if([1,2,3].includes(len)&&[1,2,3].includes(tone))safePatch.chatStyle={length:len,tone};
        }
        if(Object.keys(safePatch).length)dispatch({action:"projectSettings",id,rev:p.rev,...safePatch},c);
        return;
      }
      const allowed=["start","pause","restart","steer","end","resume"];if(!allowed.includes(c.action))throw Error("不支持的远程指令");
      if(c.action==="start"&&p.state==="draft"&&c.text?.trim())engine.message(p,"成员 "+c.name,c.text,false,null,null,c.account);
      dispatch({action:c.action,id,rev:p.rev,text:c.text},c);
      engine.message(p,"成员 "+c.name,"/"+c.action+(c.text?" "+c.text:""),false,null,null,c.account);
    }
  });
  // Only local test harnesses need to explicitly stop the unref'd background poller.
  dispatch.close=collab.stop;
  return dispatch;
}
export async function serve(dir) {
  const dispatch = api(dir);
  let origin;
  const token = randomBytes(32).toString("hex");
  const script = ["/app.js", "/boot-guard.js", "/report.js", "/workflow-view.js", "/deliverable-view.js", "/dispatch-view.js"];
  const server = createServer(async (req, res) => {
    const respond = (v, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(v));
    };
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (
      "http://" + req.headers.host !== origin ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return respond({}, 403);
    if (req.method === "GET" && ["/", "/style.css", "/octo.svg", "/favicon.ico", ...script].includes(req.url)) {
      const svg = req.url === "/octo.svg" || req.url === "/favicon.ico";
      res.setHeader(
        "Content-Type",
        (req.url === "/"
          ? "text/html"
          : svg
            ? "image/svg+xml"
            : script.includes(req.url)
              ? "text/javascript"
              : "text/css") + "; charset=utf-8",
      );
      return res.end(
        readFileSync(
          new URL("../web" + (req.url === "/" ? "/index.html" : svg ? "/octo.svg" : req.url), import.meta.url),
        ),
      );
    }
    if (req.method !== "POST" || req.url !== "/api" || req.headers["x-octo"] !== token)
      return respond({}, 403);
    try {
      let chunks = [],
        len = 0;
      for await (const c of req) {
        if ((len += c.length) > 1400000) throw Error("文件过大");
        chunks.push(c);
      }
      const a = JSON.parse(Buffer.concat(chunks).toString());
      respond(await dispatch(a));
    } catch (e) {
      respond({ error: e.message }, 400);
    }
  });
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  origin = "http://127.0.0.1:" + server.address().port;
  return { server, url: origin + "/#" + token };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.once("exit", stopAgents);
  process.once("SIGTERM", () => process.exit());
  process.once("SIGINT", () => process.exit());
  const dir = process.env.OCTO_HOME || (process.env.OCTO_DESKTOP === "1" && process.platform === "win32"
    ? join(process.env.LOCALAPPDATA || join(process.env.USERPROFILE || process.cwd(), "AppData", "Local"), "Octo", "Projects")
    : fileURLToPath(new URL("../.data/", import.meta.url)));
  if (process.env.OCTO_NATIVE) {
    const dispatch = api(dir);
    const { createInterface } = await import("node:readline");
    const input = createInterface({ input: process.stdin });
    for await (const line of input) {
      const { nonce, data } = JSON.parse(line);
      try {
        console.log(JSON.stringify({ nonce, data: await dispatch(data) }));
      } catch (e) {
        console.log(JSON.stringify({ nonce, data: { error: e.message } }));
      }
    }
    process.exit();
  } else {
    const { url } = await serve(dir);
    console.log(url);
  }
}
