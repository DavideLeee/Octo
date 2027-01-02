import {dispatchMarkup} from "./dispatch-view.js";
import {doneMarkup,planGlance,tokenSummaryText} from "./deliverable-view.js";
import {workflowMarkup} from "./workflow-view.js";
import { sample, metrics, amount, money, conflict } from "./report.js";
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const native = window.webkit?.messageHandlers?.octo;
const token = location.hash.slice(1);
let serial = 0,
  dead = false;
const pending = new Map();
window.octoReceive = (s) => {
  const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const { nonce, data } = JSON.parse(new TextDecoder().decode(bytes));
  pending.get(nonce)?.(data);
  pending.delete(nonce);
};
window.octoStopped = () => {
  dead = true;
  for (const finish of pending.values()) finish({ error: "本机服务已退出，请重新打开 Octo" });
  pending.clear();
  toast("本机服务已退出，请重新打开 Octo");
};
async function api(data) {
  if (dead) throw Error("本机服务已退出");
  let result;
  if (native) {
    result = await new Promise((resolve, reject) => {
      const nonce = ++serial;
      pending.set(nonce, (v) => {
        clearTimeout(t);
        resolve(v);
      });
      const t = setTimeout(() => {
        pending.delete(nonce);
        reject(Error("本机响应超时，请重试"));
      }, 10000);
      native.postMessage(JSON.stringify({ nonce, data }));
    });
  } else {
    // Browser-hosted (Windows) mode: never hang forever. If the local backend is
    // gone or stuck, fail fast with a clear message instead of spinning the splash.
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "X-Octo": token },
        body: JSON.stringify(data),
        signal: ctl.signal,
      });
      if (!res.ok) {
        throw Error(res.status === 403 ? "本机服务拒绝了连接，请重新打开 Octo。" : "本机服务响应异常（" + res.status + "），请重新打开 Octo。");
      }
      result = await res.json();
    } catch (e) {
      if (e?.name === "AbortError") throw Error("本机服务长时间没有响应，请重新打开 Octo。");
      if (e instanceof TypeError) throw Error("无法连接本机服务，请重新打开 Octo。");
      throw e;
    } finally {
      clearTimeout(t);
    }
  }
  if (result.error) throw Error(result.error);
  return result;
}
const mark = '<svg class="octoMark" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M12 34V25C12 0 52 0 52 25V34Q52 42 59 41Q58 57 43 46Q43 50 48 54Q37 63 32 49Q27 63 16 54Q21 50 21 46Q6 57 5 41Q12 42 12 34Z" fill="currentColor"/><path d="M19 24Q22 15 31 15" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round"/><g class="octoEyes" fill="#303030"><ellipse cx="25" cy="31" rx="3.1" ry="4.4"/><ellipse cx="39" cy="31" rx="3.1" ry="4.4"/></g></svg>';
const icon = (d) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>';
const monitorIcon=icon("M3 4h18v13H3zM8 21h8m-4-4v4");
const pinIcon=icon("M16 3l5 5-3 1-4 4v4l-2 2-3-6-6-3 2-2h4l4-4zM9 15l-6 6");
const paper = icon("M5 3h10l4 4v14H5z M9 11h6M9 15h4M14 3v5h5");
const file = icon("M9 13l6-6a3 3 0 0 1 4 4L10 20a5 5 0 0 1-7-7L14 2");
const gear = icon(
  "M3 7h7m4 0h7M3 17h3m4 0h11M14 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
);
const profileIcon = icon("M12 12a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2ZM4.8 19.6a7.2 7.2 0 0 1 14.4 0");
const gearMenuIcon = icon("M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a1.9 1.9 0 1 1-3.8 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3.6a1.9 1.9 0 1 1 0-3.8h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3.6a1.9 1.9 0 1 1 3.8 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a1.9 1.9 0 1 1 0 3.8h-.1a1.6 1.6 0 0 0-1.5 1Z");
const globeMenuIcon = icon("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18");
const signOutMenuIcon = icon("M10 17l5-5-5-5M15 12H3M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3");
const signInMenuIcon = icon("M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3");
const chart = icon("M4 3v17h17M9 15v-4m5 4V5m5 10V9");
const find = icon("M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0");
const btn = (action, label, cls = "") => {
  const tooltip = {
    toggle: "切换侧边栏",
    rename: "重命名",
    options: "检索与费用选项",
    clearfolder: "移除位置",
    settings: "模型设置",
  }[action];
  return (
    '<button type="button" class="' +
    cls +
    '" data-do="' +
    action +
    '" ' +
    (tooltip ? 'title="' + tooltip + '"' : "") +
    ">" +
    label +
    "</button>"
  );
};
const label = {
  draft:"未启动",pausing:"正在暂停",ended:"已终止",queued:"排队中",
  paused: "已暂停",
  done: "已完成",
  running: "运行中",
  waiting: "等待确认",
  error: "需处理",
};
const mode = (m) => (m === "auto" ? "连续推进" : "逐步确认");
const tag = {
  sources: "本地摘录",
  deep: "逐段精读",
  suggest: "检索建议",
  agent: "本地主 Agent",
  checkpoint: "目标检查",
  computer: "操作建议",
  perform: "电脑操作",
  plan: "计划",
  write: "主 AI",
  review: "独立复核",
  report: "本地技能",
  find: "临时查找",
  papers: "临时检索",
};
let p = null,
  list = [],
  config = null,
  busy = false,
  timer;
let attach = {};
const modal = $("#modal"),
  page = $("#page");
$("#brand").innerHTML = mark + "Octo";
function toast(text) {
  clearTimeout(timer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 4200);
}
let isWinHost=false,winDesktop=false;
api({action:"desktopPlatform"}).then(r=>{isWinHost=r.platform==="win32";winDesktop=!!r.desktop;}).catch(()=>{});
function isAbsPath(v){return /^(\/|[A-Za-z]:[\\/])/.test(String(v||"").trim());}
const desk = window.webkit?.messageHandlers?.desk;
let folder = "",
  gateway = null,
  choice = "local",
  direct = null,
  tab = "chat";
const folderIcon = icon("M2 7V5a1 1 0 0 1 1-1h6l2 2h10a1 1 0 0 1 1 1v12H2zM2 10h20");
const menuIcon = icon("M3 5h18v14H3zM9 5v14");
const arrow = icon("M5 12h14m-6-6 6 6-6 6");
const logIcon = icon("M4 6h16M4 12h16M4 18h10");
const pencil = icon("M4 16 16 4l4 4L8 20H4zM13 7l4 4");
const eye = icon("M3 12Q12-1 21 12Q12 25 3 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0");
const plus = icon("M5 12h14M12 5v14");
const selectModeIcon = icon("M8.5 12.2 11 14.7 15.8 9.6M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z");
const trashIcon = icon("M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3");
const mascot = `<svg class="mascot" viewBox="0 0 184 104" aria-hidden="true">
<defs><linearGradient id="body" x1=".3" y1="0" x2=".6" y2="1"><stop stop-color="#9986f6"/><stop offset="1" stop-color="#6344c7"/></linearGradient></defs>
<ellipse cx="97" cy="94" rx="71" ry="6" fill="#ebe5fc"/>
<g fill="none" stroke="#8068db" stroke-linecap="round" stroke-width="11">
<path d="M75 76Q37 91 35 65Q34 54 43 58M118 69C154 81 140 43 162 49"/>
</g><path d="M55 70C45 6 122-4 133 47Q136 64 133 72L57 80Z" fill="url(#body)"/>
<path d="M68 39 Q72 28 87 26" fill="none" stroke="#bcabff" stroke-width="4" stroke-linecap="round"/>
<g fill="#271e55"><ellipse cx="75" cy="52" rx="4" ry="5.7"/><ellipse cx="103" cy="50" rx="4" ry="5.7"/></g>
<path d="M85 56q4 5 8-1" fill="none" stroke="#332361" stroke-width="2" stroke-linecap="round"/>
<g stroke-linejoin="round"><path d="M32 64L90 71L143 59L137 87L89 98L41 90Z" fill="#372769" stroke="#372769" stroke-width="4"/>
<path d="M32 61Q64 56 90 69Q118 55 142 56L136 83L90 95L42 86Z" fill="#f9f8ff" stroke="#c1b7e4" stroke-width="1.4"/>
<path d="M90 70V94M49 68l25 4M53 74l19 3M106 71l21-5M105 77l23-6" stroke="#cec5ef" stroke-width="2.2" stroke-linecap="round"/></g>
<path d="M50 80q8-20 14-4M132 79q-4-22-14-8" fill="none" stroke="#765bd7" stroke-width="10" stroke-linecap="round"/>
<g fill="none" stroke="#aa96f1" stroke-width="3" stroke-linecap="round"><path d="M33 32l8 5M47 22l4 8M149 22l8-9M154 33l11-3"/></g></svg>`;
const leaf = (path) => path.split("/").filter(Boolean).at(-1) || "/";
const modelLabel = () =>
  choice === "magpie" ? "Magpie · " + (gateway?.model || "待连接") : config?.model || "本地模式";
const settingsLabel = () =>
  '<span class="modeldot ' +
  (config ? "done" : "") +
  '"></span><span>' +
  esc(modelLabel()) +
  "</span>⌄";
const top = (title, extra = "") =>
  "<header>" +
  btn("toggle", menuIcon, "flat iconbtn") +
  '<span class="crumb">工作台</span><span class="sep">/</span><b>' +
  esc(title) +
  "</b>" +
  extra +
  "</header>";
$("#railBrand").innerHTML = mark;
$("#brand").innerHTML = "Octo";
$("#new").innerHTML = plus;
if($("#batchToggle"))$("#batchToggle").innerHTML = selectModeIcon;
$("#search").oninput = () => {sidebar();if(railView==="skills")renderSkillsPage();};
// Resize only the project column; leave the row height and toolbar intact.
const divider=$("#projectDivider"), projectColumn=document.querySelector("aside");
let preferredWidth=null, resizeStart=null, widthChanged=false;
function defaultWidth(){return window.innerWidth<=900?210:256;}
function widthLimit(){return Math.max(170,Math.min(520,window.innerWidth-(window.innerWidth<=900?48:52)-330));}
function setColumnWidth(width){
  preferredWidth=width===null?null:Math.round(Math.max(170,Math.min(width,520)));
  const applied=Math.min(preferredWidth??defaultWidth(),widthLimit());
  document.body.style.setProperty("--project-list-width",applied+"px");
  divider.setAttribute("aria-valuemin","170");
  divider.setAttribute("aria-valuemax",String(widthLimit()));
  divider.setAttribute("aria-valuenow",String(applied));
}
function saveColumnWidth(){widthChanged=true;api({action:"layout",width:preferredWidth}).catch(fail);}
setColumnWidth(null);
api({action:"layout"}).then(r=>{if(!widthChanged&&!resizeStart)setColumnWidth(r.width??null);}).catch(()=>{});
divider.addEventListener("pointerdown",e=>{
  if(e.button!==0)return;
  e.preventDefault();
  resizeStart={id:e.pointerId,x:e.clientX,width:projectColumn.getBoundingClientRect().width||Math.min(preferredWidth??defaultWidth(),widthLimit())};
  document.body.classList.add("resizingColumns");
  divider.setPointerCapture?.(e.pointerId);
});
window.addEventListener("pointermove",e=>{
  if(!resizeStart||resizeStart.id!==e.pointerId)return;
  setColumnWidth(Math.min(widthLimit(),resizeStart.width+e.clientX-resizeStart.x));
});
function endResize(e){if(!resizeStart||resizeStart.id!==e.pointerId)return;resizeStart=null;document.body.classList.remove("resizingColumns");saveColumnWidth();}
window.addEventListener("pointerup",endResize);
window.addEventListener("pointercancel",endResize);
divider.addEventListener("lostpointercapture",endResize);
divider.addEventListener("dblclick",()=>{setColumnWidth(null);saveColumnWidth();});
divider.addEventListener("keydown",e=>{
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
  e.preventDefault();
  const current=Number(divider.getAttribute("aria-valuenow"));
  setColumnWidth(e.key==="Home"?null:e.key==="End"?widthLimit():Math.min(widthLimit(),current+(e.key==="ArrowRight"?12:-12)));
  saveColumnWidth();
});
window.addEventListener("resize",()=>setColumnWidth(preferredWidth));
const avatarColors={teal:"#789589",blue:"#8196ae",violet:"#998da9",rose:"#b18d98",amber:"#b29a7d",slate:"#92949b",moss:"#929975",sand:"#c0ad92",peach:"#c29b8b",indigo:"#777e9b",mint:"#9eafa5",graphite:"#88837e"};
const avatarIcons={folder:folderIcon,book:icon("M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 2-4-4-9-2zM12 7v14"),chart,code:icon("M8 6 2 12l6 6m8-12 6 6-6 6M14 4l-4 16"),globe:icon("M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2q7 10 0 20-7-10 0-20"),spark:icon("M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"),briefcase:icon("M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 12v3h4v-3"),atom:icon("M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14ZM5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 12h.1")};
const avatarNames={folder:"文件夹",book:"书籍",chart:"数据",code:"代码",globe:"地球",spark:"灵感",briefcase:"工作",atom:"科研"};
Object.assign(avatarIcons,{document:icon("M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8"),graduation:icon("M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7"),flask:icon("M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 16h10"),calculator:icon("M5 3h14v18H5zM8 7h8M8 11h1m6 0h1M8 15h1m6 0h1M8 18h1m6 0h1"),bank:icon("M2 8l10-5 10 5zM5 9v9m5-9v9m4-9v9m5-9v9M2 21h20"),calendar:icon("M3 5h18v16H3zM7 2v6M17 2v6M3 10h18"),checklist:icon("M5 3h14v18H5zM8 8l1 1 2-2m2 1h3M8 14l1 1 2-2m2 1h3"),terminal:icon("M3 4h18v16H3zM6 8l4 4-4 4m6 0h5"),chip:icon("M6 6h12v12H6zM9 2v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4M9 18v4m6-4v4M9 9h6v6H9z"),pen:icon("M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3"),compass:icon("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM16 8l-2 6-6 2 2-6z"),lightbulb:icon("M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 3H9z"),network:icon("M9 3h6v6H9zM3 15h6v6H3zm12 0h6v6h-6zM12 9v3H6v3m6-3h6v3"),shield:icon("M12 3l8 3v6q0 5-8 9-8-4-8-9V6zM8 12l3 3 5-6"),database:icon("M4 6q8-6 16 0v12q-8 6-16 0zM4 6q8 6 16 0M4 12q8 6 16 0"),leaf:icon("M4 20Q2 4 20 3q2 18-13 15M4 20l12-12"),music:icon("M9 18V5l12-2v13M9 18a3 3 0 1 1-3-3q2 0 3 3M21 16a3 3 0 1 1-3-3q2 0 3 3"),camera:icon("M3 7h5l2-3h4l2 3h5v13H3zM12 10a4 4 0 1 0 0 8 4 4 0 1 0 0-8"),heart:icon("M12 20L4 12Q0 5 7 4q3 0 5 3 2-3 5-3 7 1 3 8z"),flag:icon("M5 22V3q5-3 14 1v10q-9-4-14-1")});
Object.assign(avatarNames,{"document": "文档", "graduation": "毕业", "flask": "实验", "calculator": "计算", "bank": "金融", "calendar": "日历", "checklist": "清单", "terminal": "终端", "chip": "芯片", "pen": "写作", "compass": "探索", "lightbulb": "创意", "network": "网络", "shield": "安全", "database": "数据库", "leaf": "自然", "music": "音乐", "camera": "摄影", "heart": "心愿", "flag": "目标"});
function avatarFor(project){
  const palette=Object.keys(avatarColors),index=[...String(project.id||"")].reduce((a,c)=>a+c.charCodeAt(0),0)%palette.length;
  return {color:palette[index],icon:"folder",photo:"",...project.avatar};
}
function avatarTiming(seed){
  const h=[...String(seed||"")].reduce((acc,ch)=>((acc*31+ch.charCodeAt(0))&0x7fffffff),7);
  const period=(4.8+(h%23)*0.08).toFixed(2);
  const delay=(-((h*17)%640)/100).toFixed(2);
  return {period,delay};
}
function avatarKey(a){
  return [a.color||"",a.icon||"",typeof a.photo==="string"?a.photo.slice(0,48)+":"+a.photo.length:""].join("|");
}
function avatarMarkup(a,seed=""){
  const bg=avatarColors[a.color]||avatarColors.teal;
  const photo=typeof a.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(a.photo)?'<img alt="" src="'+esc(a.photo)+'">':(avatarIcons[a.icon]||avatarIcons.folder);
  const timing=seed?avatarTiming(seed):null;
  const vars='--avatar:'+bg+(timing?';--period:'+timing.period+'s;--delay:'+timing.delay+'s':'');
  return '<span class="projectAvatar" data-avatar-key="'+esc(avatarKey(a))+'" style="'+vars+'">'+photo+'</span>';
}
async function avatarPhoto(file){
  if(!file||file.size>20*1024*1024||!file.type.startsWith("image/"))throw Error("请选择 20 MB 以内的图片");
  const url=URL.createObjectURL(file);
  try{
    const bitmap=new Image();
    await new Promise((resolve,reject)=>{bitmap.onload=resolve;bitmap.onerror=()=>reject(Error("无法读取图片，请尝试 JPG 或 PNG"));bitmap.src=url;});
    const n=Math.min(bitmap.naturalWidth,bitmap.naturalHeight);
    if(!n)throw Error("图片无效");
    const canvas=document.createElement("canvas");canvas.width=144;canvas.height=144;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#30353a";ctx.fillRect(0,0,144,144);
    ctx.drawImage(bitmap,(bitmap.naturalWidth-n)/2,(bitmap.naturalHeight-n)/2,n,n,0,0,144,144);
    let result=canvas.toDataURL("image/jpeg",.82);
    if(result.length>48000)result=canvas.toDataURL("image/jpeg",.6);
    if(result.length>48000)throw Error("头像图片太大");
    return result;
  }finally{URL.revokeObjectURL(url);}
}
let railView="projects",chosenAgent="",returnProjectId=null,returnTab="chat",homeNodes=null;
const chatDrafts=new Map(),probeStates=new Map();
let runtimePrefs={maxProjects:3,helperParallelism:2,callLimit:60,days:0,mode:"auto",retries:3,preference:"质量",keepAwake:true,sendKey:"enter",defaultAgent:"",defaultModel:"",defaultFolder:""};
const runtimeReady=api({action:"runtimePreferences"}).then(r=>{runtimePrefs=r.preferences;}).catch(()=>{});
let skillsCatalog=[],skillCategories=[],skillFilter="curated",newSkillIds=[];
let prefs={language:"zh",theme:"dark",font:100,name:"",timezone:"auto",notifications:true},settingsTab="general";
let playbooksList=[],apiProvidersList=[],mcpServersList=[];
const prevProjectStates=new Map();
let lastTrayKey="";
window.octoOpenProject=id=>{if(!id)return;navigate("projects").then(()=>actions.open(id)).catch(fail);};
function sendDesktopNotice(title,body,projectId=""){
  if(prefs.notifications===false)return;
  if(desk){Promise.resolve(desk.postMessage({action:"notify",title:String(title||"Octo"),body:String(body||""),projectId:String(projectId||"")})).catch(()=>{});return;}
  try{
    if(typeof Notification!=="undefined"&&Notification.permission==="granted"){
      const n=new Notification(title,{body});
      n.onclick=()=>{window.focus?.();if(projectId)window.octoOpenProject?.(projectId);};
    }
  }catch{}
}
function syncTrayAndNotify(rows){
  const listRows=Array.isArray(rows)?rows:[];
  const runningCount=listRows.filter(x=>["running","queued","pausing"].includes(x.state)).length;
  const trayLabel=runningCount?(prefs.language==="en"?runningCount+" running":runningCount+" 个进行中"):"";
  const trayKey=runningCount+"|"+trayLabel;
  if(desk&&trayKey!==lastTrayKey){
    lastTrayKey=trayKey;
    Promise.resolve(desk.postMessage({action:"trayStatus",running:String(runningCount),label:trayLabel})).catch(()=>{});
  }
  const hasBaseline=prevProjectStates.size>0;
  for(const row of listRows){
    const prevState=prevProjectStates.get(row.id);
    if(hasBaseline&&prevState&&prevState!==row.state&&["running","queued"].includes(prevState)&&!row.mute){
      if(row.state==="done")sendDesktopNotice("Octo · "+row.title,prefs.language==="en"?"Project completed. Click to view deliverables.":"项目已完成，点击查看成果。",row.id);
      else if(row.state==="waiting")sendDesktopNotice("Octo · "+row.title,prefs.language==="en"?"Waiting for your confirmation.":"正在等待你的确认，点击查看。",row.id);
      else if(row.state==="error")sendDesktopNotice("Octo · "+row.title,prefs.language==="en"?"Needs your attention.":"运行遇到问题，需要你查看。",row.id);
    }
    prevProjectStates.set(row.id,row.state);
  }
}
const systemTimeZone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";}catch{return "UTC";}};
const activeTimeZone=()=>{const z=prefs.timezone;if(!z||z==="auto")return undefined;try{new Intl.DateTimeFormat("en-US",{timeZone:z});return z;}catch{return undefined;}};
const timezoneChoices=()=>{
  const sys=systemTimeZone(),en=prefs.language==="en";
  return [
    ["auto",(en?"System default":"跟随系统")+" ("+sys+")"],
    ["Asia/Shanghai",en?"Beijing / Shanghai (UTC+8)":"北京 / 上海 (UTC+8)"],
    ["Asia/Hong_Kong",en?"Hong Kong (UTC+8)":"香港 (UTC+8)"],
    ["Asia/Taipei",en?"Taipei (UTC+8)":"台北 (UTC+8)"],
    ["Asia/Singapore",en?"Singapore (UTC+8)":"新加坡 (UTC+8)"],
    ["Asia/Tokyo",en?"Tokyo (UTC+9)":"东京 (UTC+9)"],
    ["Asia/Seoul",en?"Seoul (UTC+9)":"首尔 (UTC+9)"],
    ["Australia/Sydney",en?"Sydney":"悉尼"],
    ["Europe/London",en?"London":"伦敦"],
    ["Europe/Paris",en?"Paris":"巴黎"],
    ["Europe/Berlin",en?"Berlin":"柏林"],
    ["America/New_York",en?"New York":"纽约"],
    ["America/Chicago",en?"Chicago":"芝加哥"],
    ["America/Denver",en?"Denver":"丹佛"],
    ["America/Los_Angeles",en?"Los Angeles":"洛杉矶"],
    ["UTC","UTC"],
  ];
};
function tzParts(ts,timeZone){
  const opts={year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false,...(timeZone?{timeZone}:{})};
  const map={};
  for(const part of new Intl.DateTimeFormat("en-US",opts).formatToParts(new Date(ts)))map[part.type]=part.value;
  if(map.hour==="24")map.hour="00";
  return map;
}
function formatListTime(ts){
  if(!Number.isFinite(ts)||ts<=0)return "";
  try{const p=tzParts(ts,activeTimeZone());return p.hour+":"+p.minute;}catch{return "";}
}
function formatChatTime(ts){
  if(!Number.isFinite(ts)||ts<=0)return "";
  try{
    const tz=activeTimeZone(),m=tzParts(ts,tz),now=tzParts(Date.now(),tz);
    return (m.year===now.year?m.month+"/"+m.day:m.year+"/"+m.month+"/"+m.day)+" "+m.hour+":"+m.minute;
  }catch{return "";}
}
function formatFullTime(ts){
  if(!Number.isFinite(ts)||ts<=0)return "";
  try{const p=tzParts(ts,activeTimeZone());return p.year+"/"+p.month+"/"+p.day+" "+p.hour+":"+p.minute+":"+p.second;}catch{return "";}
}
const dictionary=Object.fromEntries([
["项目","Projects"],["测试本地 Agent","Local Agents"],["项目成员","Members"],["搜索项目","Search projects"],["搜索 Agent","Search agents"],["新建项目","New project"],["我的项目","Projects"],["本地 Agent","Local agents"],["用户","Account"],["设置","Settings"],["返回应用","Back to Octo"],["通用","General"],["外观","Appearance"],["版本","Version"],["检查更新","Check for updates"],["检查 GitHub 是否有新版。","Check for local updates."],["语言","Language"],["字体大小","Font size"],["主题","Theme"],["深色","Dark"],["浅色","Light"],["小","Small"],["标准","Default"],["大","Large"],["特大","Extra large"],["本地用户","Local user"],["个人资料","Profile"],["退出本地身份","Sign out locally"],["创建本地身份","Create local profile"],["姓名","Name"],["在线账号尚未接入。此身份仅保存在本机。","Online accounts are not connected. This profile is stored locally."],["共享对话","Share chat"],["在浏览器中打开","Open in browser"],["置顶","Pin"],["取消置顶","Unpin"],["重命名","Rename"],["标为未读","Mark as unread"],["标为已读","Mark as read"],["删除项目","Delete project"],["最近删除","Recently deleted"],["恢复","Restore"],["没有已删除项目","No deleted projects"],["取消","Cancel"],["确认","Confirm"],["关闭","Close"],["未启动","Not started"],["正在暂停","Pausing"],["已终止","Ended"],["排队中","Queued"],["已暂停","Paused"],["已完成","Completed"],["运行中","Running"],["等待确认","Awaiting confirmation"],["需处理","Needs attention"],["项目详情","Project details"],["项目名称","Project name"],["工作位置","Workspace"],["邀请同事","Invite colleagues"],["免打扰","Mute"],["推进方式","Run mode"],["连续推进","Autonomous"],["逐步确认","Step by step"],["Agent 配置","Agent configuration"],["Sub Agents · 帮手","Sub Agents · Helpers"],["调度偏好","Dispatch preference"],["最大尝试次数","Maximum attempts"],["默认模型","Default model"],["跟随默认模型","Use default model"],["仅本地记录","Local records only"],["搜索模型","Search models"],["选择资料","Select files"],["检测 Agent","Detect agents"],["增加调用额度","Increase call limit"],["项目调度记录","Project activity"],["已保存","Saved"],["发送","Send"],["消息","Message"],["项目指令","Project commands"],["与 Octo 对话，或输入 / 使用项目指令","Chat with Octo or type / for commands"],["Shift ↵ 换行","Shift ↵ New line"],["你","You"],["启动","Start"],["暂停","Pause"],["继续","Resume"],["确认下一步","Continue"],["已经完成","Completed"],["接下来","Next steps"],["阶段计划","Plan stages"],["执行记录","Execution history"],["文件","Files"],["详细执行记录","Detailed activity"],["验收标准","Acceptance criteria"],["刷新","Refresh"],["连接测试","Connection test"],["运行连接测试","Run test"],["尚未测试","Not tested"],["已发现模型","Detected models"],["开启群聊","Enable group chat"],["关闭群聊","Close group chat"],["邀请链接","Invite link"],["复制链接","Copy link"],["成员","Members"],["主持人","Owner"],["群聊已开启","Group chat enabled"],["群聊尚未开启","Group chat not enabled"],["未找到相关项目","No matching projects"],["新建后，项目会保存在这里","Your projects will appear here"],["创建项目","Create project"],["主 Agent","Core Agent"],["材料","Files"],["推进模式","Run mode"],["本项目模型请求次数上限","Project model call limit"],["从示例开始","Start from an example"],["重命名项目","Rename project"],["颜色","Color"],["图标","Icon"],["上传图片","Upload image"],["质量","Quality"],["速度","Speed"],["成本","Cost"],["未读","Unread"],["本地模式","Local mode"]
]);
Object.assign(dictionary,{"请选择 Agent":"Choose an agent","跟随默认":"Use default","设置项目头像":"Set project avatar","尚未选择项目文件夹":"No workspace selected","减少尝试次数":"Decrease attempts","增加尝试次数":"Increase attempts","保存中…":"Saving…","旧版 API 连接":"Legacy API connection","同事请求":"Colleague requests","纳入要求":"Add to requirements","忽略":"Dismiss","跳过":"Skip","检索词":"Search terms","打印 / PDF":"Print / PDF","等待 Core 更新计划说明。":"Waiting for Core to update the plan.","项目已完成，没有待执行的计划。":"Project completed. No remaining plan.","告诉 Octo 你想完成什么，聊清楚后直接说一声「开工吧」即可。":"Tell Octo what you want to achieve — when you're ready, just say to get started.","与 Octo 对话，询问进展，或直接告诉它开工、暂停或调整方向":"Talk to Octo — ask about progress, or tell it to start, pause, or change direction","已启动 Core":"Started Core","已通知 Core 调整方向":"Sent direction change to Core","已暂停 Core":"Paused Core","已恢复 Core":"Resumed Core","已终止项目":"Ended project","Core 已采纳新要求":"Core adopted changes","正在检查更新…":"Checking for updates…","项目操作":"Project actions","调整项目列表宽度":"Resize project list","持续工作期限":"Work duration","普通项目":"Standard project","最多 24 小时":"Up to 24 hours","最多 3 天":"Up to 3 days","最多 7 天":"Up to 7 days","在说明文件中查找（空格分隔）":"Search notes (space-separated)","公开论文检索词（可选）":"Paper search terms (optional)","选择项目文件夹":"Choose workspace folder","项目文件夹":"Workspace folder","选择文件夹":"Choose folder","项目材料":"Project materials","自动保存的成果":"Auto-saved deliverables","未检测到本地 Agent。":"No local agent detected.","请先选择一个项目。":"Select a project first.","未找到 Agent":"No matching agents"});
Object.assign(dictionary,{"给项目起个名字":"Name your project","项目文件夹":"Project folder","配置原生 API":"Configure native API","选择文件夹":"Choose folder"});
Object.assign(dictionary,{"开启群聊":"Enable group chat","同一可信局域网内可通过链接加入。连接未加密，不共享旧聊天及项目文件。":"Anyone with the link on a trusted local network can join. Unencrypted; earlier chats and project files are not shared.","局域网地址":"Local network address","未检测到可用的局域网地址。":"No local network address available.","名单来自发言记录，并非实时在线状态。":"Members shown have sent messages; this is not an online-status list.","正在开启":"Starting…","分享中":"Sharing","无法开启，请检查本地网络权限":"Could not start. Check local network permissions.","成员":"Members","曾发言":"Has chatted","主持人":"Host","邀请链接":"Invite link","复制链接":"Copy link"});
Object.assign(dictionary,{"登录":"Sign in","退出登录":"Sign out","未登录":"Not signed in","账户服务":"Account service","配置账户服务":"Configure account service","账户服务地址":"Account service URL","尚未配置":"Not configured","在浏览器中登录":"Sign in in browser","再次打开浏览器":"Open browser again","等待浏览器授权…":"Waiting for browser authorization…","在浏览器中核对授权码":"Match this code in your browser","登录已完成":"Signed in","登录已过期，请重试。":"Sign-in expired. Try again.","账户服务暂时不可用，显示上次验证的账户。":"Offline · last verified account","本机已退出，远程会话暂未撤销。":"Signed out locally; remote session was not revoked.","本地项目无需登录即可使用。":"Local projects remain available without an account.","电子邮箱":"Email","登录方式":"Sign-in method","配置服务后即可使用浏览器授权登录。":"Configure the account service to sign in through your browser.","授权服务不可用，请检查配置。":"Account service unavailable. Check configuration."});
Object.assign(dictionary,{"跨网络群聊":"Group chat","局域网群聊":"LAN chat","加入项目":"Join project","拒绝邀请":"Decline invitation","共享项目":"Shared project","主机":"Host","主机在线":"Host online","主机离线，消息将等待主机上线":"Host offline · commands will wait","邀请同事邮箱":"Invite by Octo email","邀请":"Invite","交接主机":"Transfer host","取消交接":"Cancel transfer","接管项目":"Accept host transfer","等待同事确认接管":"Waiting for the destination host","待接受":"Invited","移除":"Remove","关闭群聊":"Disable group chat","请先登录 Octo 账户":"Sign in to Octo first"});
Object.assign(dictionary,{"手机远程控制":"Mobile remote","复制链接":"Copy link","打开手机工作台":"Open mobile workspace","汇报篇幅":"Report length","专业程度":"Technical depth","简短":"Brief","适中":"Balanced","详尽":"Detailed","大白话":"Plain talk","中等":"Balanced","专业":"Technical","同步控制 Chat 对话及 Done / Plan 的汇报口吻（默认最简大白话）":"Applies to Chat replies and Done / Plan summaries (defaults to brief plain talk)","保存":"Save","未修改":"No changes","有未保存的修改":"Unsaved changes","还有未保存的修改":"Unsaved changes","你修改了项目设置，是否保存后再关闭？":"You have unsaved changes. Save before closing?","继续编辑":"Keep editing","不保存":"Discard","时区":"Time zone","跟随系统":"System default","项目简介":"Description","暂无项目简介":"No description","添加一句项目简介，将显示在左侧列表":"Add a short summary shown in the sidebar","官方网站":"Website","收到群聊邀请":"Group chat invitation","当前时间":"Current time","基础设置":"General","运行与资源":"Execution & limits","最大返工次数":"Max rework rounds","项目内并行帮手":"Parallel helpers","减少返工次数":"Decrease rework rounds","增加返工次数":"Increase rework rounds","多选管理":"Select projects","全选":"All","删除":"Delete","批量删除":"Delete selected","运行中不可修改":"Locked while running","未启用":"Disabled","下一步任务清单":"Upcoming task list","项目目标、验收标准与执行记录":"Goal, criteria & run history","桌面通知":"Desktop notifications","项目完成、等待确认或需要处理时发送系统通知。":"Notify when a project finishes, waits for confirmation, or needs attention.","一键下载并安装":"Download & install","API 直连密钥":"Direct API keys","外部工具（MCP）":"External tools (MCP)","项目模板":"Playbook template","自由项目（默认）":"Blank project (default)","存为我的模板":"Save as template","预览":"Preview","版本记录（随时可撤回）":"Version history","只读参考资料":"Read-only reference","在访达中打开":"Show in Finder","技能市场":"Skills","精选市场":"Featured","已启用技能":"Enabled","本机已发现":"Local","我的技能":"My skills","搜索技能与模板":"Search skills","导入 Skill":"Import","新建技能":"New skill","用此新建项目":"Use in new project","查看详情":"Details","刷新本机":"Refresh","项目技能":"Project skills","适用时机":"When to use","执行规范":"Instructions","已挂载技能":"Mounted skills","确认安装并启用":"Install & enable","读取并预览":"Load preview"});
const t=v=>prefs.language==="en"?(dictionary[v]||v):v;
const originalText=new WeakMap(),originalAttrs=new WeakMap();
const userDataSelector=".bubbleText,.projectTitle b,.listText b,.listText small,.projectGoal,article,.senderIdentity,.summaryMeta,.coreNarrative,.utilityProfile h2,.testResult,.identityRow,.path,#aboutStatus,.activityStrip span,.utilityRow,.planNode,.task b,.artifact span,.userMenuProfile b,[data-user-text]";
function translateUI(){
  document.documentElement.lang=prefs.language==="en"?"en":"zh-CN";
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let n;while(n=walker.nextNode()){
    const parent=n.parentElement;if(!parent||parent.closest(userDataSelector+",script,style,textarea"))continue;
    const raw=n.nodeValue,old=originalText.get(n),source=old&&raw===old.rendered?old.source:raw,v=source.trim();
    if(!dictionary[v]&&!old)continue;
    if(parent.tagName==="OPTION"&&!parent.hasAttribute("value"))parent.setAttribute("value",source.trim());
    const result=source.replace(v,t(v));originalText.set(n,{source,rendered:result});if(result!==raw)n.nodeValue=result;
  }
  for(const el of document.querySelectorAll("[placeholder],[aria-label],[title]")){
    if(el.matches("#list button[data-do=open]"))continue;
    const saved=originalAttrs.get(el)||{};
    for(const key of ["placeholder","aria-label","title"]){
      if(!el.hasAttribute(key))continue;
      const raw=el.getAttribute(key),old=saved[key],source=old&&raw===old.rendered?old.source:raw;
      if(!dictionary[source]&&!old)continue;
      const rendered=t(source);saved[key]={source,rendered};if(rendered!==raw)el.setAttribute(key,rendered);
    }originalAttrs.set(el,saved);
  }
  // Anchor newly created project avatars once to the document clock without resetting running ones.
  for(const avatar of document.querySelectorAll("#list .projectAvatar:not([data-bubble-anchored])")){
    avatar.dataset.bubbleAnchored="1";
    for(const anim of avatar.getAnimations?.()||[]){
      if(anim.animationName==="octoBubbleEdge")anim.startTime=0;
    }
  }
}
let translationQueued=false;
new MutationObserver(()=>{if(translationQueued)return;translationQueued=true;queueMicrotask(()=>{translationQueued=false;translateUI();});}).observe(document.body,{subtree:true,childList:true,characterData:true});
const accountButton=$('[data-do="userMenu"]');
const guestAvatar=accountButton.innerHTML;
let accountState={configured:false,origin:"",account:null},signInWait=null;
let relayState={configured:false,online:false,projects:[]},localProjects=[];
const sharedRows=()=>relayState.projects.filter(x=>!x.isHost||!x.localId).map(x=>({id:x.id,title:x.title,description:x.snapshot?.description||"",goal:x.snapshot?.goal||"",updated:x.updated,state:x.snapshot?.state||"draft",preview:x.accepted?(x.snapshot?.chat?.at(-1)?.text||"共享项目"):"收到群聊邀请",remote:true,sharing:true}));
function mergeProjects(){list=[...localProjects,...sharedRows()].sort((a,b)=>Number(!!b.pin)-Number(!!a.pin)||(b.updated||0)-(a.updated||0));}
function cacheRelay(r){if(r){relayState=r;mergeProjects();}}
function relayProject(id){return relayState.projects.find(x=>x.id===id);}
const remoteHistory=new Map();
function remoteShape(x){const s=x.snapshot||{},chat=[...new Map([...(remoteHistory.get(x.id)||[]),...(s.chat||[])].map(m=>[m.seq,m])).values()].sort((a,b)=>a.seq-b.seq);return {id:x.id,title:x.title,remote:true,collaboration:x,rev:x.version,goal:s.goal||"",state:s.state||"draft",chat,workflow:s.workflow||null,workflowProgress:s.workflowProgress||[],deliverables:s.deliverables||null,criteria:s.criteria||[],calls:s.calls,limit:s.limit,deadline:s.deadline,lastEvent:s.lastEvent||"",steps:["done","ended"].includes(s.state)?[]:[{title:"远程项目",kind:"core"}],cursor:0,events:[],superPlan:s.plan||[],coreSummary:s.done?{text:s.done,time:x.updated}:null,corePlanSummary:s.future?{text:s.future,time:x.updated}:null,chatting:!!s.chatting,hostFrozen:!!x.target};}

function accountInitial(){return Array.from((accountState.account?.name||accountState.account?.email||"").trim())[0]?.toUpperCase()||"";}
function renderAccount(){
  accountButton.innerHTML=accountState.account?'<span class="accountInitial">'+esc(accountInitial())+'</span>':guestAvatar;
  accountButton.classList.toggle("hasProfile",!!accountState.account);
  accountButton.setAttribute("title",accountState.account?.name||t("用户"));
}
function applyPrefs(){
  renderAccount();
  document.documentElement.dataset.theme=prefs.theme;
  document.documentElement.style.setProperty("--font-scale",String(prefs.font/100));
  if(desk)Promise.resolve(desk.postMessage({action:"theme",theme:prefs.theme})).catch(()=>{});
  translateUI();
}
async function savePrefs(patch){const r=await api({action:"preferencesUI",patch});prefs=r.preferences;applyPrefs();}
api({action:"preferencesUI"}).then(r=>{prefs=r.preferences;applyPrefs();}).catch(()=>{});
api({action:"accountStatus"}).then(r=>{accountState=r;renderAccount();if(railView==="mobileAccess")mobilePageView();}).catch(()=>{});
async function openAccountBrowser(url){
  if(desk){if(!await desk.postMessage({action:"openAuth",url}))throw Error("无法打开浏览器");}
  else {window.open(url,"_blank","noopener,noreferrer");}
}
function accountConfigDialog(){
  hideMenu();dialog('<h2>账户服务</h2><p class="muted">配置服务后即可使用浏览器授权登录。</p><label for="accountOrigin">账户服务地址</label><input id="accountOrigin" type="url" placeholder="https://auth.octodesk.cn" value="'+esc(accountState.origin||"")+'"><p class="muted">HTTPS · 本机测试可使用 http://127.0.0.1:8787</p>');
  submit=async()=>{accountState=await api({action:"accountConfig",origin:$("#accountOrigin").value.trim()});renderAccount();if(railView==="preferences")await renderPreferences();};
}
async function startAccountSignIn(){
  hideMenu();
  if(!accountState.configured){accountConfigDialog();return;}
  const result=await api({action:"accountStart"});
  const wait={url:result.url,active:true};signInWait=wait;
  dialog('<div id="accountWait" class="accountWait"><h2>在浏览器中登录</h2><p class="muted">在浏览器中核对授权码</p><div class="accountPair" data-user-text>'+esc(result.code)+'</div><p id="accountWaitStatus" class="muted" role="status">等待浏览器授权…</p><button type="button" data-do="reopenSignIn">再次打开浏览器</button><button type="button" class="flat" data-do="cancelSignIn">取消</button></div>');
  $("#form>.row:last-child")?.remove();submit=()=>{};
  try{await openAccountBrowser(wait.url);}catch(e){$("#accountWaitStatus").textContent=e.message;}
  while(signInWait===wait&&wait.active&&modal.open&&$("#accountWait")){
    await new Promise(r=>setTimeout(r,1200));
    if(signInWait!==wait||!wait.active||!modal.open)break;
    try{
      const r=await api({action:"accountPoll"});
      if(signInWait!==wait||!wait.active)break;
      if(r.status==="authenticated"){
        accountState=r;signInWait=null;renderAccount();modal.close();toast(t("登录已完成"));updateCloud().catch(()=>{});if(railView==="preferences")await renderPreferences();if(railView==="mobileAccess"){sidebar();await mobilePageView();}return;
      }
      if(r.status==="expired"||r.status==="cancelled"){
        signInWait=null;$("#accountWaitStatus").textContent=t("登录已过期，请重试。");$('[data-do=reopenSignIn]').disabled=true;return;
      }
      $("#accountWaitStatus").textContent=t("等待浏览器授权…");
    }catch(e){if($("#accountWaitStatus"))$("#accountWaitStatus").textContent=e.message;}
  }
}
async function cancelAccountSignIn(){
  if(signInWait){signInWait.active=false;signInWait=null;await api({action:"accountCancel"});}
  if(modal.open&&$("#accountWait"))modal.close();
}
async function signOutAccount(){
  hideMenu();const r=await api({action:"accountSignOut"});accountState=r;renderAccount();remoteHistory.clear();relayState={configured:false,online:false,projects:[]};mergeProjects();if(p?.remote)home();else sidebar();
  if(!r.revoked)toast(t("本机已退出，远程会话暂未撤销。"));
  if(railView==="preferences")await renderPreferences();
  if(railView==="mobileAccess"){sidebar();await mobilePageView();}
}
function accountProfile(){
  hideMenu();const a=accountState.account;if(!a)return startAccountSignIn();
  dialog('<div class="accountProfile"><span class="localAvatar">'+esc(accountInitial())+'</span><h2 data-user-text>'+esc(a.name)+'</h2><p class="muted" data-user-text>'+esc(a.email)+'</p><div class="settingRow"><span>登录方式</span><span>'+esc(a.provider==="google"?"Google":t("电子邮箱"))+'</span></div>'+(!accountState.online?'<p class="muted">'+esc(t("账户服务暂时不可用，显示上次验证的账户。"))+'</p>':"")+'</div>');
  $("#form>.row:last-child").innerHTML='<button type="button" data-do="close">关闭</button>';submit=()=>{};
}
const pop=$("#contextMenu");
function hideMenu(){pop.hidden=true;pop.innerHTML="";pop.classList.remove("userMenuPop");}
function showMenu(html,x,y,up=false,cls=""){
  pop.className="popMenu"+(cls?" "+cls:"");
  pop.innerHTML=html;pop.hidden=false;pop.style.left="0px";pop.style.top="0px";
  const box=pop.getBoundingClientRect();
  pop.style.left=Math.max(6,Math.min(x,window.innerWidth-box.width-8))+"px";
  pop.style.top=Math.max(6,Math.min(up?y-box.height:y,window.innerHeight-box.height-8))+"px";
  pop.querySelector("button")?.focus({preventScroll:true});
}
const menuItem=(action,title,id="",symbol="",danger=false,trailing="")=>'<button type="button" role="menuitem" class="'+(danger?"danger":"")+'" data-do="'+action+'" data-id="'+esc(id)+'"><span class="menuSymbol">'+symbol+'</span><span class="menuLabel">'+esc(t(title))+'</span>'+(trailing?'<span class="menuTrailing">'+esc(trailing)+'</span>':'')+'</button>';
function projectMenu(id,x,y){
  const row=list.find(v=>v.id===id);if(!row)return;
  if(row.remote){showMenu(menuItem("shareProject","共享项目",id,"↗"),x,y);return;}
  showMenu(menuItem("shareProject","共享对话",id,"↗")+menuItem("browserProject","在浏览器中打开",id,"↗")+'<hr>'+menuItem("pinProject",row.pin?"取消置顶":"置顶",id,pinIcon)+menuItem("renameProject","重命名",id,pencil)+menuItem("unreadProject",row.unread?"标为已读":"标为未读",id,"●")+'<hr>'+menuItem("selectProject","多选管理",id,selectModeIcon)+menuItem("removeProject","删除项目",id,"×",true),x,y);
}
document.addEventListener("contextmenu",e=>{const b=e.target.closest('#list [data-do="open"]');if(b&&railView==="projects"){e.preventDefault();projectMenu(b.dataset.id,e.clientX,e.clientY);}});
document.addEventListener("pointerdown",e=>{if(!pop.hidden&&!pop.contains(e.target)&&!e.target.closest('[data-do="userMenu"],[data-do="projectMenu"]'))hideMenu();});
document.addEventListener("keydown",e=>{
  if(!pop.hidden&&e.key==="Escape"){e.preventDefault();hideMenu();return;}
  if(selectMode&&e.key==="Escape"&&!modal.open&&pop.hidden){e.preventDefault();exitSelectMode();return;}
  if(!pop.hidden&&["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();const b=[...pop.querySelectorAll("button")],i=b.indexOf(document.activeElement);b[(i+(e.key==="ArrowDown"?1:-1)+b.length)%b.length]?.focus();return;}
  if((e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10"))&&document.activeElement?.matches('#list [data-do="open"]')){e.preventDefault();const b=document.activeElement,r=b.getBoundingClientRect();projectMenu(b.dataset.id,r.right-16,r.top+12);}
  if((e.metaKey||e.ctrlKey)&&e.key===","){e.preventDefault();navigate("preferences").catch(fail);}
});
function userMenu(){
  if(!pop.hidden&&pop.querySelector(".userMenuProfile")){hideMenu();return;}
  const r=accountButton.getBoundingClientRect(),a=accountState.account;
  const shortcut=winDesktop?"Ctrl+,":"⌘,";
  showMenu('<div class="userMenuProfile"><div class="localAvatar">'+esc(a?accountInitial():"●")+'</div><div class="userMenuIdentity"><b>'+esc(a?.name||t("未登录"))+'</b><small data-user-text>'+esc(a?(a.email+(accountState.online===false?" · Offline":"")):t("本地项目无需登录即可使用。"))+'</small></div></div>'+
    (a?menuItem("accountProfile","个人资料","",profileIcon):menuItem("signInAccount","登录","",signInMenuIcon))+
    menuItem("preferencesPage","设置","",gearMenuIcon,false,shortcut)+
    menuItem("openWebsite","官方网站","",globeMenuIcon,false,"›")+
    (a?menuItem("signOutAccount","退出登录","",signOutMenuIcon):""),r.right+10,r.bottom+2,true,"userMenuPop");
}
async function refreshProjectList(){while(busy)await new Promise(r=>setTimeout(r,20));await send({action:"get",id:p?.id??null});}
async function metaProject(id,patch){await api({action:"projectMeta",id,...patch});await refreshProjectList();}
async function preferencesPage(){hideMenu();await navigate("preferences");}
const settingsLabels={general:"通用",appearance:"外观",agents:"Agent",execution:"运行与资源"};
const settingsEnglish={general:"General",appearance:"Appearance",agents:"Agents",execution:"Execution"};
const settingsName=k=>prefs.language==="en"?settingsEnglish[k]:settingsLabels[k];
function settingsSidebar(){
  document.body.classList.remove("noAside");
  if(!settingsLabels[settingsTab])settingsTab="general";
  if(selectMode){selectMode=false;selectedIds.clear();lastSelectedId=null;}
  if($("#batchBar"))$("#batchBar").hidden=true;
  $(".listHead").hidden=true;$("#list").dataset.listKind="settings";$("#list").innerHTML='<div class="settingsNav"><button data-do="projects">← '+esc(t("返回应用"))+'</button>'+Object.keys(settingsLabels).map(k=>'<button data-do="settingsTab" data-id="'+k+'" class="'+(settingsTab===k?"active":"")+'">'+esc(settingsName(k))+'</button>').join("")+'</div>';
}
async function renderPreferences(){
  if(!settingsLabels[settingsTab])settingsTab="general";
  sidebar();
  if(!["general","appearance"].includes(settingsTab)){await renderRuntimeSettings();return;}
  page.innerHTML='<header class="utilityHeader"><b>'+esc(t("设置"))+' / '+esc(t(settingsTab==="general"?"通用":"外观"))+'</b>'+btn("projects","×","flat iconbtn")+'</header><div class="utilityPage preferencesPage"><h2>'+esc(t(settingsTab==="general"?"通用":"外观"))+'</h2>'+(settingsTab==="general"?
  '<section class="prefsGroup"><div class="prefsRow"><div><label for="prefTimezone"><b>'+esc(t("时区"))+'</b></label><p class="muted" id="tzPreview">'+esc(t("当前时间"))+'：'+esc(formatFullTime(Date.now()))+'</p></div><select id="prefTimezone">'+timezoneChoices().map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join("")+'</select></div><label class="prefsRow switchRow"><div><b>'+esc(t("桌面通知"))+'</b><p class="muted">'+esc(t("项目完成、等待确认或需要处理时发送系统通知。"))+'</p></div><input class="switch" type="checkbox" role="switch" id="prefNotify" '+(prefs.notifications!==false?"checked":"")+' aria-label="'+esc(t("桌面通知"))+'"></label><label class="prefsRow switchRow"><div><b>'+esc(t("自动检查新版本"))+'</b><p class="muted">'+esc(t("后台定期检查 GitHub，有新版时在右下角提示，不会打断你。"))+'</p></div><input class="switch" type="checkbox" role="switch" id="prefAutoUpdate" '+(prefs.autoUpdate!==false?"checked":"")+' aria-label="'+esc(t("自动检查新版本"))+'"></label></section>'+
  '<section class="prefsGroup"><div class="prefsRow"><div class="settingsOcto">'+mark+'<div><b>Octo</b><p id="aboutVersion" class="muted">…</p></div></div><div class="row">'+btn("openWebsite",prefs.language==="en"?"Website":"官方网站","flat")+'<button data-do="checkUpdate">'+esc(t("检查更新"))+'</button></div></div><p id="aboutStatus" class="muted">'+esc(t("检查 GitHub 是否有新版。"))+'</p></section><section class="prefsGroup"><h3>'+esc(t("最近删除"))+'</h3><div id="trashList"></div></section>':
  '<section class="prefsGroup"><div class="prefsRow"><label for="prefLang">'+esc(t("语言"))+'</label><select id="prefLang"><option value="zh">简体中文</option><option value="en">English</option></select></div><div class="prefsRow"><label for="prefFont">'+esc(t("字体大小"))+'</label><select id="prefFont">'+Array.from({length:17},(_,i)=>75+i*5).map(v=>'<option value="'+v+'">'+v+'%'+(v===100?" · "+esc(t("标准")):"")+'</option>').join("")+'</select></div><div class="prefsRow"><span>'+esc(t("主题"))+'</span><div class="themeChoices">'+["dark","light"].map(k=>'<button data-do="setTheme" data-id="'+k+'" aria-pressed="'+String(prefs.theme===k)+'" class="'+(prefs.theme===k?"selected":"")+'"><i class="themeSample '+k+'"></i>'+esc(t(k==="dark"?"深色":"浅色"))+'</button>').join("")+'</div></div></section>')+'</div>';
  if(settingsTab==="appearance"){
    $("#prefLang").value=prefs.language;$("#prefFont").value=String(prefs.font);
    $("#prefLang").onchange=async()=>{try{await savePrefs({language:$("#prefLang").value});await renderPreferences();}catch(e){fail(e);}};
    $("#prefFont").onchange=async()=>{try{await savePrefs({font:Number($("#prefFont").value)});}catch(e){fail(e);}};
  }else{
    const tzSel=$("#prefTimezone");
    if(tzSel){
      if(prefs.timezone&&![...tzSel.options].some(o=>o.value===prefs.timezone))tzSel.add(new Option(prefs.timezone,prefs.timezone));
      tzSel.value=prefs.timezone||"auto";
      tzSel.onchange=async()=>{try{await savePrefs({timezone:tzSel.value});const pv=$("#tzPreview");if(pv)pv.textContent=t("当前时间")+"："+formatFullTime(Date.now());sidebar();}catch(e){fail(e);}};
    }
    const notifyToggle=$("#prefNotify");
    if(notifyToggle){
      notifyToggle.onchange=async()=>{
        const on=notifyToggle.checked;
        try{
          await savePrefs({notifications:on});
          if(on&&!desk&&typeof Notification!=="undefined"&&Notification.permission==="default"){Notification.requestPermission?.().catch(()=>{});}
        }catch(e){notifyToggle.checked=!on;fail(e);}
      };
    }
    const autoUpdateToggle=$("#prefAutoUpdate");
    if(autoUpdateToggle){
      autoUpdateToggle.onchange=async()=>{
        const on=autoUpdateToggle.checked;
        try{
          await savePrefs({autoUpdate:on});
          if(on){lastUpdateProbe=0;void probeUpdate(true);}
          else renderUpdateBanner();
        }catch(e){autoUpdateToggle.checked=!on;fail(e);}
      };
    }
    const version=$("#aboutVersion"),trash=$("#trashList"),[v,r]=await Promise.all([api({action:"version"}),api({action:"projectTrash"})]);
    if(version.isConnected)version.textContent=t("版本")+" "+v.current;
    if(trash.isConnected)trash.innerHTML=r.items.map(x=>'<div class="prefsRow"><span data-user-text>'+esc(x.title)+'</span><button data-do="restoreProject" data-id="'+esc(x.id)+'">'+esc(t("恢复"))+'</button></div>').join("")||'<p class="muted">'+esc(t("没有已删除项目"))+'</p>';
  }
}
async function renderRuntimeSettings(){
  const en=prefs.language==="en",L=(zh,enText)=>en?enText:zh,cat=settingsTab;
  const reqs=[api({action:"runtimePreferences"})];
  if(cat==="agents")reqs.push(api({action:"apiProviders"}).catch(()=>({providers:[]})),api({action:"mcpList"}).catch(()=>({servers:[]})));
  const [response,provRes,mcpRes]=await Promise.all(reqs);
  if(railView!=="preferences"||settingsTab!==cat)return;
  runtimePrefs=response.preferences;
  if(provRes)apiProvidersList=provRes.providers||[];
  if(mcpRes)mcpServersList=mcpRes.servers||[];
  const row=(key,name,desc,options)=>'<div class="prefsRow runtimeRow"><div><b>'+esc(name)+'</b><p class="muted">'+esc(desc)+'</p></div><select data-runtime="'+key+'">'+options.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(runtimePrefs[key])===String(v)?'selected':'')+'>'+esc(l)+'</option>').join("")+'</select></div>';
  const nums=(values)=>values.map(v=>[v,String(v)]);
  let body="";
  let extraSections="";
  if(cat==="agents"){
    body=row("defaultAgent",L("默认主 Agent","Default Core Agent"),L("新项目默认使用；每个项目仍可单独配置。","Used for new projects; each project can override it."),[["",L("自动选择本机 Agent","Auto-select local Agent")],...agents.filter(a=>a.ready).map(a=>[a.id,a.name]) ])+row("defaultModel",L("默认主模型","Default Core model"),L("仅显示已选 Harness 发现的模型。","Models discovered by the selected Harness."),[["",L("跟随 Harness 默认设置","Harness default")],...(agents.find(a=>a.id===runtimePrefs.defaultAgent)?.models||[]).map(m=>[m,m])])+'<div class="prefsRow"><b>'+L("本机 Harness","Local harnesses")+'</b>'+btn("diagnose",L("检测与模型列表","Diagnostics"))+'</div>';
    const provRows=apiProvidersList.map(pr=>'<div class="prefsRow apiProviderRow"><div><b data-user-text>'+esc(pr.name)+'</b><p class="muted" data-user-text>'+esc(pr.configured?(pr.keyHint+" · "+pr.base):L("未配置密钥 · 可直接填入 Key 使用，无需安装命令行","Not configured · paste an API key to run without CLI tools"))+'</p></div><div class="row">'+(pr.configured?'<button type="button" class="flat" data-do="testApiProvider" data-id="'+esc(pr.id)+'">'+L("测试","Test")+'</button><button type="button" class="flat" data-do="deleteApiProvider" data-id="'+esc(pr.id)+'">'+L("移除","Remove")+'</button>':'')+'<button type="button" data-do="editApiProvider" data-id="'+esc(pr.id)+'">'+esc(pr.configured?L("修改","Edit"):L("配置","Configure"))+'</button></div></div>').join("");
    extraSections+='<section class="prefsGroup"><div class="prefsSectionHead"><div><h3>'+esc(L("API 直连密钥","Direct API keys"))+'</h3><p class="muted">'+esc(L("零命令行直连 DeepSeek / OpenAI / Claude / Gemini 或自定义接口，密钥仅保存在本机。","Connect directly via API key with zero CLI setup. Keys stay local."))+'</p></div></div>'+provRows+'</section>';
    const mcpRows=mcpServersList.length?mcpServersList.map(s=>'<div class="prefsRow mcpRow"><div class="mcpInfo"><div class="mcpNameLine"><b data-user-text>'+esc(s.name)+'</b><span class="mcpSourceBadge">'+esc(s.source==='octo'?L('自定义','Custom'):s.source)+'</span><span class="mcpSourceBadge">'+esc(s.transport)+'</span></div><p class="muted" data-user-text>'+esc(s.target||"")+(s.envKeys?.length?' · '+L('环境变量键：','Env keys: ')+esc(s.envKeys.join(', ')):'')+'</p></div><div class="row">'+(s.custom?'<button type="button" class="flat" data-do="deleteMcp" data-id="'+esc(s.id)+'">'+L("删除","Delete")+'</button>':'')+'<input class="switch" type="checkbox" role="switch" data-mcp-toggle="'+esc(s.id)+'" '+(s.enabled?"checked":"")+' aria-label="'+esc(s.name)+'"></div></div>').join(""):'<p class="muted">'+esc(L("未在 Claude / Cursor / Codex 中发现已配置的外部工具，你也可以手动添加。","No MCP tools detected in Claude / Cursor / Codex yet. You can add one manually."))+'</p>';
    extraSections+='<section class="prefsGroup"><div class="prefsSectionHead"><div><h3>'+esc(L("外部工具（MCP）","External tools (MCP)"))+'</h3><p class="muted">'+esc(L("自动读取本机已配置的 MCP 工具（敏感密钥值已自动脱敏隐藏）。","Automatically discovers local MCP servers with secret values strictly redacted."))+'</p></div><button type="button" data-do="openMcpModal">'+esc(L("+ 添加 MCP 工具","+ Add MCP tool"))+'</button></div>'+mcpRows+'</section>';
  }
  if(cat==="execution")body=row("maxProjects",L("同时运行项目","Concurrent projects"),L("超过上限的项目进入等待队列。","Extra projects wait in the queue."),nums([1,2,3,4,5,6,8,10]))+row("mode",L("默认推进方式","Default execution mode"),L("新项目自动推进或每步确认。","New projects run autonomously or step by step."),[["auto",L("自主推进","Autonomous")],["step",L("逐步确认","Step by step")]])+row("days",L("默认最长运行时间","Default run duration"),L("新项目运行期限。","Time limit for new projects."),[[0,L("不设期限","No time limit")],[1,L("1 天","1 day")],[3,L("3 天","3 days")],[7,L("7 天","7 days")]])+row("keepAwake",L("长时间执行保持唤醒","Keep Mac awake"),L("有项目运行时防止 Mac 空闲休眠（无需管理员权限，不影响手动关机或合盖）。","Prevents macOS idle sleep while any project is running (no admin permission needed)."),[["true",L("开启","On")],["false",L("关闭","Off")]])+row("sendKey",L("发送快捷键","Send shortcut"),L("聊天输入框的发送方式。","How to send chat messages."),[["enter","Enter"],["mod-enter","⌘ / Ctrl + Enter"]])+row("usageStats",L("匿名使用统计","Anonymous usage stats"),L("仅在你开启后，每天上报一次「已打开 Octo」，只含随机安装编号、版本和系统类型；绝不上传项目内容、文件、邮箱或任何个人信息。默认关闭。","Only when enabled, sends one daily \"opened Octo\" ping containing just a random install id, version and OS type. Never uploads project content, files, email or any personal data. Off by default."),[["false",L("关闭","Off")],["true",L("开启","On")]]);
  page.innerHTML='<header class="utilityHeader"><b>'+esc(t("设置"))+' / '+esc(settingsName(cat))+'</b>'+btn("projects","×","flat iconbtn")+'</header><div class="utilityPage preferencesPage"><h2>'+esc(settingsName(cat))+'</h2><section class="prefsGroup">'+body+'</section>'+extraSections+'</div>';
  page.querySelectorAll("[data-runtime]").forEach(el=>el.onchange=async()=>{try{let v=el.value,k=el.dataset.runtime;if(["maxProjects","helperParallelism","callLimit","days","retries"].includes(k))v=Number(v);if(k==="keepAwake"||k==="usageStats")v=v==="true";const r=await api({action:"runtimePreferences",patch:{[k]:v}});runtimePrefs=r.preferences;if(k==="defaultAgent")await renderRuntimeSettings();if(k==="usageStats"){void api({action:"usagePing"}).catch(()=>{});toast(v?L("已开启匿名使用统计","Anonymous usage stats enabled"):L("已关闭匿名使用统计","Anonymous usage stats disabled"));}}catch(e){fail(e);await renderRuntimeSettings();}});
  page.querySelectorAll("[data-mcp-toggle]").forEach(el=>el.onchange=async()=>{const id=el.dataset.mcpToggle,on=el.checked;try{await api({action:"mcpToggle",serverId:id,enabled:on});toast(on?L("已启用 MCP 工具","MCP tool enabled"):L("已停用 MCP 工具","MCP tool disabled"));}catch(e){el.checked=!on;fail(e);}});
}
let selectMode=false,lastSelectedId=null;
const selectedIds=new Set();
const canSelectForDelete=x=>!!x&&!x.remote&&!["running","pausing","queued"].includes(x.state);
function exitSelectMode(){
  selectMode=false;selectedIds.clear();lastSelectedId=null;
  sidebar();
}
function renderBatchBar(visibleRows){
  const bar=$("#batchBar"),toggle=$("#batchToggle");
  if(toggle){
    toggle.hidden=railView!=="projects";
    toggle.setAttribute("aria-pressed",String(selectMode));
    toggle.classList.toggle("isSelectActive",selectMode);
    toggle.title=selectMode?t("取消"):t("多选管理");
  }
  if(!bar)return;
  if(!selectMode||railView!=="projects"){bar.hidden=true;bar.innerHTML="";return;}
  const deletable=visibleRows.filter(canSelectForDelete);
  const selectedVisible=deletable.filter(x=>selectedIds.has(x.id)).length;
  const allSelected=deletable.length>0&&selectedVisible===deletable.length;
  const partial=selectedVisible>0&&!allSelected;
  const count=selectedIds.size;
  const en=prefs.language==="en";
  bar.hidden=false;
  bar.innerHTML=
    '<button type="button" class="batchAllBtn" data-do="batchSelectAll" role="checkbox" aria-checked="'+(allSelected?"true":partial?"mixed":"false")+'" '+(deletable.length?"":"disabled")+'>'+
      '<span class="batchCheck '+(allSelected?"isChecked":partial?"isPartial":"")+'" aria-hidden="true">'+(allSelected?"✓":partial?"−":"")+'</span>'+
      '<span>'+esc(t("全选"))+'</span>'+
    '</button>'+
    '<div class="batchActions">'+
      '<button type="button" class="batchDeleteBtn" data-do="batchDelete" '+(count?"":"disabled")+' title="'+esc(t("删除"))+'">'+trashIcon+'<span>'+esc(t("删除"))+(count?" ("+count+")":"")+'</span></button>'+
      '<button type="button" class="batchCancelBtn flat" data-do="exitSelectMode">'+esc(t("取消"))+'</button>'+
    '</div>';
}
function statusIcon(state,unread=false){
  const tip=(label[state]||state)+(state==="done"&&unread?(prefs.language==="en"?" · Unread":" · 未读"):"");
  if(state==="running"){
    return '<i class="dot statusIcon running" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-opacity=".22" stroke-width="2"/><path d="M8 2.5A5.5 5.5 0 0 1 13.5 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></i>';
  }
  if(state==="done"){
    if(unread){
      return '<i class="dot statusIcon done isDoneUnread unreadDot" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M4.8 8.2 7 10.4 11.4 5.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
    }
    return '<i class="dot statusIcon done" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.4 6.5 11.6 13 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
  }
  if(state==="error"){
    return '<i class="dot statusIcon error" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M8 4.4v4.4" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="11.6" r="1.05" fill="#fff"/></svg></i>';
  }
  if(state==="waiting"){
    return '<i class="dot statusIcon waiting" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.7"/><path d="M8 4.7v3.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.2" r=".95" fill="currentColor"/></svg></i>';
  }
  if(state==="paused"||state==="pausing"){
    return '<i class="dot statusIcon '+esc(state)+'" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="4.5" y="3.5" width="2.4" height="9" rx="1" fill="currentColor"/><rect x="9.1" y="3.5" width="2.4" height="9" rx="1" fill="currentColor"/></svg></i>';
  }
  if(state==="queued"){
    return '<i class="dot statusIcon queued" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.6"/><path d="M8 5v3.2l2.2 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></i>';
  }
  if(state==="ended"){
    return '<i class="dot statusIcon ended" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="4.5" y="4.5" width="7" height="7" rx="1.5" fill="currentColor"/></svg></i>';
  }
  return '<i class="dot statusIcon draft" title="'+esc(tip)+'" aria-label="'+esc(tip)+'"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.4 2.2"/></svg></i>';
}
function skillCategoryName(id){
  const en=prefs.language==="en";
  const found=skillCategories.find(c=>c.id===id);
  if(found)return en?found.labelEn:found.label;
  return ({research:en?"Research":"研究与论文",quant:en?"Quant & Data":"量化与数据",design:en?"Web & Design":"网页与设计",engineering:en?"Engineering":"软件开发",writing:en?"Writing":"写作与汇报",other:en?"General":"通用技能"})[id]||id;
}
function filteredSkills(){
  const needle=$("#search")?.value?.trim().toLowerCase()||"";
  return skillsCatalog.filter(s=>{
    if(skillFilter==="curated"&&s.source!=="curated")return false;
    if(skillFilter==="enabled"&&!s.enabled)return false;
    if(skillFilter==="local"&&s.source!=="local")return false;
    if(skillFilter==="mine"&&!["custom","imported"].includes(s.source))return false;
    if(skillFilter.startsWith("cat:")&&s.category!==skillFilter.slice(4))return false;
    if(needle){
      const hay=[s.name,s.nameEn,s.desc,s.descEn,s.when,s.sourceLabel,...(s.tags||[])].join(" ").toLowerCase();
      if(!hay.includes(needle))return false;
    }
    return true;
  });
}
function skillsSidebar(){
  renderBatchBar([]);
  const count=(fn)=>skillsCatalog.filter(fn).length;
  const navBtn=(key,label,n)=>'<button type="button" data-do="setSkillFilter" data-id="'+esc(key)+'" class="'+(skillFilter===key?"active":"")+'"><span>'+esc(label)+'</span><em class="skillsNavCount">'+n+'</em></button>';
  const catRows=[["research","研究与论文"],["quant","量化与数据"],["design","网页与设计"],["engineering","软件开发"],["writing","写作与汇报"]].map(([k])=>navBtn("cat:"+k,skillCategoryName(k),count(s=>s.category===k))).join("");
  $("#list").dataset.listKind="skills";
  $("#list").innerHTML='<div class="skillsNav">'+
    navBtn("curated",t("精选市场"),count(s=>s.source==="curated"))+
    navBtn("enabled",t("已启用技能"),count(s=>s.enabled))+
    navBtn("local",t("本机已发现"),count(s=>s.source==="local"))+
    navBtn("mine",t("我的技能"),count(s=>["custom","imported"].includes(s.source)))+
    '<hr class="skillsNavRule">'+
    catRows+
  '</div>';
}
function renderSkillsPage(){
  const en=prefs.language==="en",L=(zh,enText)=>en?enText:zh;
  const titles={
    curated:L("精选市场","Featured skills"),
    enabled:L("已启用技能","Enabled skills"),
    local:L("本机已发现","Discovered locally"),
    mine:L("我的技能","My skills"),
  };
  const heading=skillFilter.startsWith("cat:")?skillCategoryName(skillFilter.slice(4)):(titles[skillFilter]||t("技能市场"));
  const subtitles={
    curated:L("开箱即用的高水准工作方法，开启后 Core 与帮手会在需要时参考；也可直接用来新建项目。","Curated workflows ready to toggle on or launch straight into a new project."),
    enabled:L("这些技能对所有项目可见（仅传递简短名称与适用时机，不浪费上下文）。","Visible to Core & helpers as compact metadata with zero context bloat."),
    local:L("自动读取本机 Claude / Codex / Agents / Antigravity 中已有的 SKILL.md，不改动原文件。","Read-only auto-discovery of local SKILL.md files. Original files are never modified."),
    mine:L("你新建的专属规范或从本地 / GitHub 导入的技能。","Skills you authored or imported from local files and GitHub."),
  };
  const rows=filteredSkills();
  const cardsHtml=rows.length?'<div class="skillsGrid">'+rows.map(s=>{
    const name=en?(s.nameEn||s.name):s.name;
    const desc=en?(s.descEn||s.desc):s.desc;
    const badgeCls=s.source==="curated"?"isCurated":s.source==="local"?"isLocal":"isCustom";
    return '<article class="skillCard'+(s.enabled?" isEnabled":"")+'" data-skill-id="'+esc(s.id)+'">'+
      '<div class="skillCardHead">'+
        '<div class="skillTitleGroup"><b data-user-text>'+esc(name)+'</b><span class="skillSourceBadge '+badgeCls+'">'+esc(s.sourceLabel||s.source)+'</span></div>'+
        '<input class="switch" type="checkbox" role="switch" data-skill-toggle="'+esc(s.id)+'" '+(s.enabled?"checked":"")+' aria-label="'+esc(name)+'">'+
      '</div>'+
      '<p class="skillDesc" data-user-text>'+esc(desc)+'</p>'+
      '<div class="skillCardFoot">'+
        '<span class="skillCatTag">'+esc(skillCategoryName(s.category))+'</span>'+
        '<div class="skillCardBtns">'+
          '<button type="button" class="flat" data-do="viewSkill" data-id="'+esc(s.id)+'">'+esc(t("查看详情"))+'</button>'+
          '<button type="button" data-do="useSkillNew" data-id="'+esc(s.id)+'">'+esc(t("用此新建项目"))+'</button>'+
        '</div>'+
      '</div>'+
    '</article>';
  }).join("")+'</div>':'<div class="skillsEmpty"><h3>'+esc(L("这里还没有技能","No skills here yet"))+'</h3><p class="muted">'+esc(skillFilter==="mine"?L("你可以新建专属工作规范，或从本地 SKILL.md / GitHub 链接导入。","Create a custom skill or import from a local SKILL.md or GitHub URL."):L("换个关键词或分类试试。","Try a different search or category."))+'</p>'+(skillFilter==="mine"?'<div class="row">'+btn("openSkillImport",t("导入 Skill"))+btn("openSkillEditor",t("新建技能"),"primary")+'</div>':"")+'</div>';
  page.innerHTML='<header class="utilityHeader"><b>'+esc(t("技能市场"))+'</b><div class="row">'+btn("refreshSkills",t("刷新本机"),"flat")+btn("openSkillImport",t("导入 Skill"))+btn("openSkillEditor","+ "+t("新建技能"),"primary")+'</div></header>'+
    '<div class="utilityPage skillsPage"><div class="skillsHero"><h2>'+esc(heading)+'</h2><p class="muted">'+esc(subtitles[skillFilter]||L("按领域筛选并一键挂载到项目。","Browse by domain and mount skills into your projects."))+'</p></div>'+cardsHtml+'</div>';
  page.querySelectorAll("[data-skill-toggle]").forEach(el=>{
    el.onchange=async()=>{
      const id=el.dataset.skillToggle,on=el.checked;
      el.disabled=true;
      try{
        const r=await api({action:"skillToggle",skillId:id,enabled:on});
        skillsCatalog=r.skills||skillsCatalog;
        skillsSidebar();
        el.closest(".skillCard")?.classList.toggle("isEnabled",on);
        toast(on?L("已启用技能","Skill enabled"):L("已停用技能","Skill disabled"));
      }catch(e){el.checked=!on;fail(e);}
      finally{if(el.isConnected)el.disabled=false;}
    };
  });
}
function sidebar() {
  document.body.classList.toggle("noAside",railView==="mobileAccess");
  if(railView==="preferences"){settingsSidebar();return;}
  if(railView!=="projects"&&selectMode){selectMode=false;selectedIds.clear();lastSelectedId=null;}
  $(".listHead").hidden=false;
  const isAgents=railView==="diagnose",isMobile=railView==="mobileAccess",isSkills=railView==="skills";
  document.querySelectorAll("#rail button[data-do]").forEach(b=>{b.classList.toggle("railActive",b.dataset.do===railView);b.setAttribute("aria-pressed",String(b.dataset.do===railView));});
  $("#search").placeholder=isAgents?"搜索 Agent":isSkills?"搜索技能与模板":"搜索项目";
  $("#search").setAttribute("aria-label",$("#search").placeholder);
  $("#new").hidden=railView!=="projects";
  $("#list").setAttribute("aria-label",isAgents?"本地 Agent":isMobile?"手机远程项目":isSkills?"技能市场分类":"我的项目");
  const needle = $("#search").value.trim().toLowerCase();
  if(isSkills){skillsSidebar();return;}
  if(isAgents){
    renderBatchBar([]);
    $("#list").dataset.listKind="agents";
    $("#list").innerHTML=agents.filter(a=>a.name.toLowerCase().includes(needle)).map(a=>'<button data-do="selectAgent" data-id="'+esc(a.id)+'" class="'+(chosenAgent===a.id?"active":"")+'"><span class="agentAvatar">'+harnessIcon(a.id)+'</span><span class="listText"><b>'+esc(a.name)+'</b><small>'+esc(a.ready?"已检测到 · "+(a.models?.length||0)+" 个已发现模型":a.reason||"未检测到")+'</small></span><i class="dot '+(a.ready?"done":"draft")+'"></i></button>').join("")||'<p class="muted">未找到 Agent</p>';
    return;
  }
  if(isMobile){
    renderBatchBar([]);
    $("#list").dataset.listKind="mobile";
    $("#list").innerHTML="";
    return;
  }
  const byId=new Map(list.map(x=>[x.id,x]));
  for(const id of [...selectedIds]){if(!canSelectForDelete(byId.get(id)))selectedIds.delete(id);}
  const visibleRows=list.filter((x) => x.title.toLowerCase().includes(needle));
  renderBatchBar(visibleRows);
  const listEl=$("#list");
  listEl.classList.toggle("isSelectMode",selectMode);
  if(!visibleRows.length){
    listEl.dataset.listKind="empty";
    listEl.innerHTML='<p class="muted">' + (needle ? "未找到相关项目" : "新建后，项目会保存在这里") + "</p>";
    return;
  }
  const modeKey=(selectMode?"select:":"normal:")+(railView||"projects");
  const existingButtons=listEl.dataset.listKind===modeKey?[...listEl.children]:[];
  const canPatch=existingButtons.length===visibleRows.length&&existingButtons.every((el,i)=>el.tagName==="BUTTON"&&el.dataset.id===visibleRows[i].id);
  if(canPatch){
    visibleRows.forEach((x,i)=>{
      const btnEl=existingButtons[i];
      const av=avatarFor(x);
      const avKey=avatarKey(av);
      const avEl=btnEl.querySelector(".projectAvatar");
      if(avEl&&avEl.dataset.avatarKey!==avKey){
        const bg=avatarColors[av.color]||avatarColors.teal;
        const photo=typeof av.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(av.photo)?'<img alt="" src="'+esc(av.photo)+'">':(avatarIcons[av.icon]||avatarIcons.folder);
        avEl.dataset.avatarKey=avKey;
        avEl.style.setProperty("--avatar",bg);
        avEl.innerHTML=photo;
      }
      const desc=x.description||"";
      const subtitle=railView==="members"?(x.sharing?"群聊已开启":"尚未开启群聊"):(desc||(x.remote&&!x.accepted?t("收到群聊邀请"):t("暂无项目简介")));
      const isPlaceholder=railView!=="members"&&!desc&&!(x.remote&&!x.accepted);
      const bEl=btnEl.querySelector(".listText b"),sEl=btnEl.querySelector(".listText small");
      if(bEl&&bEl.textContent!==x.title)bEl.textContent=x.title;
      if(sEl){
        if(sEl.textContent!==subtitle)sEl.textContent=subtitle;
        sEl.classList.toggle("emptyDesc",isPlaceholder);
      }
      const timeEl=btnEl.querySelector(".listMeta > small");
      const timeStr=formatListTime(x.updated);
      if(timeEl&&timeEl.textContent!==timeStr)timeEl.textContent=timeStr;
      if(selectMode){
        const allowed=canSelectForDelete(x);
        const checked=allowed&&selectedIds.has(x.id);
        const tip=!allowed?(x.remote?"他人主机项目无法删除":"运行中，请先暂停后再删除"):x.title;
        btnEl.title=tip;
        btnEl.setAttribute("aria-checked",String(checked));
        if(allowed)btnEl.removeAttribute("aria-disabled");else btnEl.setAttribute("aria-disabled","true");
        btnEl.classList.toggle("isSelected",checked);
        btnEl.classList.toggle("isSelectDisabled",!allowed);
        const chk=btnEl.querySelector(".batchCheck");
        if(chk){chk.classList.toggle("isChecked",checked);chk.textContent=checked?"✓":"";}
        const flagsEl=btnEl.querySelector(".listFlags");
        const nextFlags=statusIcon(x.state,false);
        if(flagsEl&&flagsEl.dataset.flags!==nextFlags){flagsEl.dataset.flags=nextFlags;flagsEl.innerHTML=nextFlags;}
      }else{
        btnEl.title=x.title;
        btnEl.classList.toggle("active",p?.id===x.id);
        const flagsEl=btnEl.querySelector(".listFlags");
        const nextFlags=`${x.unread&&x.state!=="done"?'<i class="unreadDot" title="Unread"></i>':""}${x.pin?'<span class="pinMarker" title="置顶">'+pinIcon+'</span>':""}${x.mute?'<span title="免打扰">⊘</span>':""}${statusIcon(x.state,!!x.unread)}`;
        if(flagsEl&&flagsEl.dataset.flags!==nextFlags){flagsEl.dataset.flags=nextFlags;flagsEl.innerHTML=nextFlags;}
      }
    });
    return;
  }
  listEl.dataset.listKind=modeKey;
  listEl.innerHTML =
    visibleRows
      .map(
        (x) => {
          const desc = x.description || "";
          const subtitle = railView==="members"
            ? (x.sharing?"群聊已开启":"尚未开启群聊")
            : (desc || (x.remote && !x.accepted ? t("收到群聊邀请") : t("暂无项目简介")));
          const isPlaceholder = railView!=="members" && !desc && !(x.remote && !x.accepted);
          if(selectMode){
            const allowed=canSelectForDelete(x);
            const checked=allowed&&selectedIds.has(x.id);
            const tip=!allowed?(x.remote?"他人主机项目无法删除":"运行中，请先暂停后再删除"):x.title;
            return `<button data-do="toggleSelectProject" data-id="${x.id}" role="checkbox" aria-checked="${checked}" ${allowed?"":'aria-disabled="true"'} title="${esc(tip)}" class="selectRow ${checked?"isSelected":""} ${allowed?"":"isSelectDisabled"}"><span class="batchCheck ${checked?"isChecked":""}" aria-hidden="true">${checked?"✓":""}</span>${avatarMarkup(avatarFor(x),x.id)}<div class="listText"><b>${esc(x.title)}</b><small class="${isPlaceholder?"emptyDesc":""}">${esc(subtitle)}</small></div><div class="listMeta"><small>${formatListTime(x.updated)}</small><span class="listFlags">${statusIcon(x.state,false)}</span></div></button>`;
          }
          return `<button data-do="open" data-id="${x.id}" title="${esc(x.title)}" class="${p?.id === x.id ? "active" : ""}">${avatarMarkup(avatarFor(x),x.id)}<div class="listText"><b>${esc(x.title)}</b><small class="${isPlaceholder?"emptyDesc":""}">${esc(subtitle)}</small></div><div class="listMeta"><small>${formatListTime(x.updated)}</small><span class="listFlags">${x.unread&&x.state!=="done"?'<i class="unreadDot" title="Unread"></i>':""}${x.pin?'<span class="pinMarker" title="置顶">'+pinIcon+'</span>':""}${x.mute?'<span title="免打扰">⊘</span>':""}${statusIcon(x.state,!!x.unread)}</span></div><span class="projectMore" data-do="projectMenu" data-id="${x.id}" title="More">···</span></button>`;
        },
      )
      .join("");
}
let agents = [];
function picker(selected = "") {
  return (
    '<div class="agentLine"><label for="agent">主 Agent</label><select id="agent"><option value="">Octo 原生 · ' +
    esc(config?.model || "本地模式") +
    "</option>" +
    agents
      .map(
        (a) =>
          '<option value="' +
          a.id +
          '" ' +
          (a.ready ? "" : "disabled ") +
          (selected === a.id ? "selected" : "") +
          ">" +
          esc(a.name + (a.ready ? "" : " · " + (a.reason || "未检测到"))) +
          "</option>",
      )
      .join("") +
    "</select></div>"
  );
}
let newRoles=null;
function defaultNewRoles(agent){
  if(!agent)return null;
  const role={agent,model:agent===runtimePrefs.defaultAgent&&agents.find(a=>a.id===agent)?.models?.includes(runtimePrefs.defaultModel)?runtimePrefs.defaultModel:""};
  return {core:{...role},dispatcher:{...role},chat:{...role},helpers:[{...role}],preference:runtimePrefs.preference,retries:runtimePrefs.retries};
}
let _harnessIconUid=0;
function harnessIcon(id){
  const u=++_harnessIconUid;
  if(id==="codex")return '<svg class="harnessSvg isCodex" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"/></svg>';
  if(id==="dsh")return '<svg class="harnessSvg isDsh" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4D6BFE" d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z"/></svg>';
  if(id==="gemini"){
    const p='M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z';
    return '<svg class="harnessSvg isGemini" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient gradientUnits="userSpaceOnUse" id="gem0-'+u+'" x1="7" x2="11" y1="15.5" y2="12"><stop stop-color="#08B962"/><stop offset="1" stop-color="#08B962" stop-opacity="0"/></linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="gem1-'+u+'" x1="8" x2="11.5" y1="5.5" y2="11"><stop stop-color="#F94543"/><stop offset="1" stop-color="#F94543" stop-opacity="0"/></linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="gem2-'+u+'" x1="3.5" x2="17.5" y1="13.5" y2="12"><stop stop-color="#FABC12"/><stop offset=".46" stop-color="#FABC12" stop-opacity="0"/></linearGradient></defs><path d="'+p+'" fill="#3186FF"/><path d="'+p+'" fill="url(#gem0-'+u+')"/><path d="'+p+'" fill="url(#gem1-'+u+')"/><path d="'+p+'" fill="url(#gem2-'+u+')"/></svg>';
  }
  if(id==="claude")return '<svg class="harnessSvg isClaude" viewBox="0 0 24 24" aria-hidden="true"><path fill="#D97757" fill-rule="nonzero" d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"/></svg>';
  if(id==="workbuddy")return '<svg class="harnessSvg isBuddy" viewBox="0 0 40 40" fill="none" aria-hidden="true"><defs><clipPath id="wbC-'+u+'"><rect width="40" height="40" rx="10"/></clipPath><linearGradient id="wb0-'+u+'" x1="20" y1="0" x2="20" y2="40" gradientUnits="userSpaceOnUse"><stop stop-color="#0EC8A9"/><stop offset="1" stop-color="#01C886"/></linearGradient><linearGradient id="wb1-'+u+'" x1="14.66" y1="11.08" x2="33.38" y2="43.49" gradientUnits="userSpaceOnUse"><stop stop-color="#fff" stop-opacity=".86"/><stop offset=".44" stop-color="#fff"/></linearGradient></defs><g clip-path="url(#wbC-'+u+')"><rect width="40" height="40" rx="10" fill="url(#wb0-'+u+')"/><path d="M28.5931 3.12762C28.9853 2.77585 29.0091 2.76226 29.2968 2.74499C29.7628 2.71096 30.1894 2.93488 30.916 3.59634C32.6132 5.13875 34.9769 8.30904 36.4462 11.0168L37.0138 12.0682L37.8156 12.4668C38.5896 12.8579 39.8593 13.6593 40.3898 14.0895C40.6297 14.2878 40.6638 14.2925 40.9133 14.1954C42.0388 13.7572 43.6506 14.3382 45.0727 15.7024C46.3529 16.9294 47.5794 19.026 48.0491 20.7757C48.1177 21.0574 48.2087 21.6628 48.2419 22.1134C48.349 23.6964 47.8414 24.9608 46.8637 25.5331C46.664 25.6484 46.6505 25.6795 46.6561 26.1774C46.7011 28.5481 46.0621 30.9144 44.7785 33.2221C43.3293 35.8133 40.7489 38.4945 37.2566 41.0199C35.3813 42.3846 30.9445 44.9701 28.9382 45.8778C24.1324 48.0414 20.2794 48.8709 16.9329 48.4609C14.9368 48.219 12.6769 47.44 11.34 46.5355C10.9885 46.2925 10.9325 46.2774 10.6637 46.3543C9.2327 46.7651 7.35867 45.9207 5.76659 44.1535C5.13165 43.4471 4.1065 41.7127 3.77404 40.7843C3.0054 38.6118 3.15852 36.6506 4.18236 35.4799C4.44671 35.1785 4.45511 35.1658 4.39735 34.6589C4.30195 33.8289 4.25837 32.6008 4.30192 31.808L4.33666 31.0674L3.22502 29.101C1.5033 26.0375 0.409325 23.4645 -0.012563 21.4992C-0.235219 20.4218 -0.221193 19.9436 0.0522186 19.5899C0.21871 19.3763 0.764928 19.1545 1.42322 19.0329C3.08041 18.742 6.69466 19.0056 10.7155 19.7155L11.1329 19.788L12.0511 18.976C13.5747 17.6264 14.587 16.8696 16.4531 15.706C18.3981 14.4891 20.5929 13.4877 23.0648 12.695L23.8577 12.4414L24.2939 11.2964C25.8547 7.17615 27.4533 4.13844 28.5931 3.12762ZM15.5182 24.243C13.7542 25.2615 12.8718 25.7706 12.2236 26.3413C9.59893 28.6526 8.61811 32.3134 9.73545 35.6274C10.0114 36.4457 10.5201 37.3283 11.5386 39.0923C12.5571 40.8564 13.0671 41.7383 13.6378 42.3864C15.9491 45.0112 19.6103 45.9929 22.9243 44.8755C23.7426 44.5995 24.6249 44.0899 26.3888 43.0714L36.5375 37.2121C38.3016 36.1936 39.184 35.6845 39.8321 35.1137C42.4568 32.8024 43.4373 29.1409 42.3198 25.8269C42.0438 25.0086 41.5342 24.1264 40.5158 22.3624C39.4973 20.5983 38.9882 19.7159 38.4175 19.0678C36.1062 16.4432 32.4454 15.4622 29.1314 16.5796C28.3131 16.8556 27.431 17.3651 25.6669 18.3836L15.5182 24.243Z" fill="url(#wb1-'+u+')"/><rect x="16.5" y="31.33" width="4.01" height="8.33" rx="2" transform="rotate(-30 16.5 31.33)" fill="#fff"/><rect x="27.31" y="25.09" width="4.01" height="8.33" rx="2" transform="rotate(-30 27.31 25.09)" fill="#fff"/></g></svg>';
  if(id==="opencode")return '<svg class="harnessSvg isOpenCode" viewBox="64 64 384 384" fill="none" aria-hidden="true"><path d="M320 224V352H192V224H320Z" fill="currentColor" opacity=".36"/><path fill-rule="evenodd" clip-rule="evenodd" d="M384 416H128V96H384V416ZM320 160H192V352H320V160Z" fill="currentColor"/></svg>';
  if(id==="antigravity")return '<svg class="harnessSvg isAntigravity" viewBox="10 14 92 86" fill="none" aria-hidden="true"><defs><linearGradient id="agG-'+u+'" x1="16" y1="90" x2="96" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#00B95C"/><stop offset=".34" stop-color="#FBBC04"/><stop offset=".68" stop-color="#FC413D"/><stop offset="1" stop-color="#3186FF"/></linearGradient></defs><path d="M89.6992 93.695C94.3659 97.195 101.366 94.8617 94.9492 88.445C75.6992 69.7783 79.7825 18.445 55.8659 18.445C31.9492 18.445 36.0325 69.7783 16.7825 88.445C9.78251 95.445 17.3658 97.195 22.0325 93.695C40.1159 81.445 38.9492 59.8617 55.8659 59.8617C72.7825 59.8617 71.6159 81.445 89.6992 93.695Z" fill="url(#agG-'+u+')"/></svg>';
  return '<svg class="harnessSvg isLocal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h9l4 4v12H6zM14 4v4h4M9 12h6M9 16h4"/></svg>';
}
const checkIcon='<svg class="checkMark" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 9.8 17.2 19 8"/></svg>';
function modelDisplay(agentId,modelId){
  if(!modelId)return t("默认");
  const entry=agents.find(a=>a.id===agentId);
  const named=entry?.modelNames?.[modelId];
  if(named)return named;
  return modelId.replace(/^custom-local:/,"");
}
function effortListFor(agentId,modelId){
  const entry=agents.find(a=>a.id===agentId);
  if(!entry)return [];
  const key=modelId||entry.defaultModel;
  const list=entry.efforts?.[key];
  return Array.isArray(list)?list:[];
}
function updateNewAgentSummary(){
  const target=$("#newAgentSummary"),agent=$("#agent")?.value;
  if(!target)return;
  if(newRoles?.core.agent!==agent)newRoles=defaultNewRoles(agent);
  const core=newRoles?.core;
  target.textContent=core?(agents.find(x=>x.id===core.agent)?.name||core.agent)+(core.model?" · "+modelDisplay(core.agent,core.model):"")+(core.effort?" · "+effortLabel(core.effort):""):"Octo";
}
function agentView() {
  const on=!!$("#agent")?.value;
  $(".entry")?.classList.toggle("delegated",on);
  if(on)deep=false;
  updateNewAgentSummary();
  folderLine();
}
function effortLabel(key){
  const en=prefs.language==="en";
  if(!key)return en?"Default":"默认";
  const labels={none:["关闭","Off"],off:["关闭","Off"],minimal:["最低","Minimal"],low:["低","Low"],medium:["中","Medium"],high:["高","High"],xhigh:["超高","Extra high"],max:["最大","Max"],ultra:["极高","Ultra"],persistent:["持续","Persistent"]};
  return labels[key]?.[+en]||key;
}
function effortRow(id){
  const label=prefs.language==="en"?"Reasoning effort":"思考强度";
  return '<label class="settingRow effortRow" hidden><span>'+label+'</span><select id="'+id+'" aria-label="'+label+'"></select></label>';
}
function refreshEffort(id,agent,model,selected="",locked=false){
  const input=$("#"+id);
  if(!input)return;
  const levels=effortListFor(agent,model);
  if(input.parentElement?.classList.contains("effortRow"))input.parentElement.hidden=!levels.length;
  input.disabled=locked||!levels.length;
  input.innerHTML='<option value="">'+(prefs.language==="en"?"Default":"默认")+'</option>'+levels.map(v=>'<option value="'+esc(v)+'">'+esc(effortLabel(v))+' · '+esc(v)+'</option>').join("");
  input.value=levels.includes(selected)?selected:"";
}
function selectNewAgents(){
  const ready=agents.filter(a=>a.ready);
  const current=newRoles?.core.agent===$("#agent").value?newRoles:defaultNewRoles($("#agent").value);
  const listOptions=(selected,allowEmpty=false)=> (allowEmpty?'<option value="">'+esc(t("仅本地记录"))+'</option>':"")+ready.map(a=>'<option value="'+esc(a.id)+'" '+(a.id===selected?"selected":"")+'>'+esc(a.name)+'</option>').join("");
  const roleRow=(k,label)=>'<div class="newRoleRow"><span>'+esc(label)+'</span><div><select id="new-role-'+k+'" aria-label="'+esc(label)+'">'+listOptions(current?.[k]?.agent||"",k==="chat")+(k==="core"?'<option value="">Octo · '+esc(t("本地模式"))+'</option>':"")+'</select><select id="new-model-'+k+'" aria-label="'+esc(label)+' model"></select></div></div>';
  dialog('<div class="newAgentDialog"><h2>'+esc(t("Agent 配置"))+'</h2>'+roleRow("core","Core Agent")+effortRow("new-effort")+roleRow("dispatcher","Dispatcher Agent")+roleRow("chat","Chat Agent")+'<div class="newRoleHelpers"><h3>Sub Agents</h3>'+ready.map(a=>'<label class="newHelper"><input type="checkbox" data-new-helper="'+esc(a.id)+'" '+(current?.helpers.some(h=>h.agent===a.id)?"checked":"")+'><span>'+esc(a.name)+'</span><select data-new-helper-model="'+esc(a.id)+'" aria-label="'+esc(a.name)+' model"></select></label>').join("")+'</div><div class="newNativeActions" hidden>'+btn("settings",esc(t("配置原生 API")),"flat")+'</div><div class="newAgentFooter">'+btn("diagnose",esc(t("测试本地 Agent")),"flat")+'</div></div>');
  const createOptions=(id,selected="")=>'<option value="">'+esc(t("跟随默认模型"))+'</option>'+(ready.find(a=>a.id===id)?.models||[]).map(m=>'<option value="'+esc(m)+'" '+(m===selected?"selected":"")+'>'+esc(modelDisplay(id,m))+'</option>').join("");
  for(const k of ["core","dispatcher","chat"]){
    const select=$("#new-role-"+k),model=$("#new-model-"+k);
    select.value=current?.[k]?.agent||"";
    if(k==="dispatcher"&&!select.value)select.value=ready[0]?.id||"";
    model.innerHTML=createOptions(select.value,current?.[k]?.model);model.disabled=!select.value;
    if(k==="core"){
      refreshEffort("new-effort",select.value,model.value,current?.core?.effort);
      model.onchange=()=>refreshEffort("new-effort",select.value,model.value);
    }
    select.onchange=()=>{
      model.innerHTML=createOptions(select.value);model.disabled=!select.value;
      if(k==="core"){
        refreshEffort("new-effort",select.value,model.value);
        if(select.value){
          for(const other of ["dispatcher","chat"]){
            const r=$("#new-role-"+other),m=$("#new-model-"+other);
            if(!r.value||r.value===current?.core.agent){r.value=select.value;m.innerHTML=createOptions(r.value);m.disabled=false;}
          }
          if(!modal.querySelector("[data-new-helper]:checked")){
            const checked=[...modal.querySelectorAll("[data-new-helper]")].find(x=>x.dataset.newHelper===select.value);if(checked)checked.checked=true;
          }
        }
        enableRoles();
      }
    };
  }
  for(const m of modal.querySelectorAll("[data-new-helper-model]"))m.innerHTML=createOptions(m.dataset.newHelperModel,current?.helpers.find(h=>h.agent===m.dataset.newHelperModel)?.model);
  function enableRoles(){
    const local=!$("#new-role-core").value;
    for(const k of ["dispatcher","chat"]){$("#new-role-"+k).disabled=local;$("#new-model-"+k).disabled=local||!$("#new-role-"+k).value;}
    modal.querySelector(".newRoleHelpers").hidden=local;
    modal.querySelector(".newNativeActions").hidden=!local;
  }
  enableRoles();
  submit=()=>{
    const core={agent:$("#new-role-core").value,model:$("#new-model-core").value};
    if($("#new-effort").value)core.effort=$("#new-effort").value;
    if(!core.agent){$("#agent").value="";newRoles=null;agentView();return;}
    const role=k=>({agent:$("#new-role-"+k).value,model:$("#new-model-"+k).value});
    const helpers=[...modal.querySelectorAll("[data-new-helper]:checked")].map(el=>({agent:el.dataset.newHelper,model:[...modal.querySelectorAll("[data-new-helper-model]")].find(m=>m.dataset.newHelperModel===el.dataset.newHelper).value}));
    if(!helpers.length)throw Error(prefs.language==="en"?"Choose at least one Sub Agent.":"请选择至少一位 Sub Agent。");
    const dispatch=role("dispatcher"),chat=role("chat");
    newRoles={core,dispatcher:dispatch.agent?dispatch:core,chat:chat.agent?chat:null,helpers,preference:runtimePrefs.preference,retries:runtimePrefs.retries};
    $("#agent").value=core.agent;agentView();
  };
}
let addresses = [];
let deep = false;
let sources = [];
async function pickSources() {
  if (p?.state === "running") throw Error("请先暂停项目再更换材料");
  const root = p?.workspace?.root || folder;
  const previous = p?.sources || sources;
  const data = await api({ action: "discover", folder: root });
  if ((p?.workspace?.root || folder) !== root) return;
  const entries = data.files;
  dialog(`<h2>从项目文件夹选材料</h2>
 <p class="muted">只读取勾选的文件。连接模型后，文件名和摘录会发给所选服务。需要先核对摘录时，请用逐步确认。</p>
 <input id="filterSources" type="search" placeholder="搜索文件名或相对路径">
 <div class="sourceList">${entries.map((f, i) => `<label><input type="checkbox" value="${i}" ${f.oversize ? "disabled" : previous.some((x) => x.name === f.name) ? "checked" : ""}><span>${esc(f.name)}</span><small>${f.oversize ? "过大" : Math.ceil(f.size / 1024) + " KB"}</small></label>`).join("") || "<p>未找到可用材料，请换一个目录。</p>"}</div>
 <div class="bar"><small id="selectionCount"></small><button type="button" id="unselect">清空选择</button></div>
 <label for="terms">优先查找的词（空格分隔）</label><input maxlength="140" id="terms" placeholder="如 数字金融 样本 回归" value="${esc(p?.keywords || $("#keywords")?.value || "")}">
 ${(p ? p.model && !p.agent : config && !$("#agent")?.value) ? `<label class="readOption"><input id="deepRead" type="checkbox" ${(p ? p.deep : deep) ? "checked" : ""}>逐段精读</label><small>确认段数后，将所选正文分段发给模型，每段一次，最多 40 段。默认只发摘录。</small>` : ""}
 <p class="muted">扫描最多 3 层子目录，列出前 300 份。PDF ≤ 24 MB，TXT、MD、CSV ≤ 1 MB。每份最多摘录 4 行。周报计算请另用「材料」添加 CSV。</p>`);
  const selected = () =>
    [...document.querySelectorAll(".sourceList input:checked")].map(
      (el) => entries[Number(el.value)],
    );
  const count = () => ($("#selectionCount").textContent = "已选 " + selected().length + " / 12 份");
  $(".sourceList").onchange = count;
  $("#unselect").onclick = () => {
    document.querySelectorAll(".sourceList input").forEach((el) => (el.checked = false));
    count();
  };
  $("#filterSources").oninput = (e) =>
    document
      .querySelectorAll(".sourceList label")
      .forEach(
        (el) => (el.hidden = !el.textContent.toLowerCase().includes(e.target.value.toLowerCase())),
      );
  count();
  submit = async () => {
    const chosen = selected(),
      keywords = $("#terms").value.trim();
    if (chosen.length > 12) throw Error("一次最多选择 12 份");
    const full = !!($("#deepRead")?.checked && chosen.length);
    if (p) {
      await send({ action: "sources", sources: chosen, keywords, deep: full });
      actions.tab("plan");
    } else {
      deep = full;
      sources = chosen;
      $("#keywords").value = keywords;
      folderLine();
    }
  };
}

function folderLine() {
  const el=$("#location");if(!el)return;
  const label=folder?leaf(folder):"选择文件夹",detail=folder?esc(folder):"";
  el.innerHTML='<button class="newConfigRow" data-do="choose" title="'+esc(folder||"选择文件夹")+'"><span class="newRowIcon">'+folderIcon+'</span><span class="newRowLabel">'+esc("项目文件夹")+(detail?'<small data-user-text>'+detail+'</small>':'')+'</span><span class="newRowValue">'+esc(label)+'</span><span class="newChevron">›</span></button>';
}
function refreshPlaybooksSelect(){
  const sel=$("#playbookSelect");if(!sel)return;
  const val=sel.value;
  const en=prefs.language==="en";
  sel.innerHTML='<option value="">'+esc(t("自由项目（默认）"))+'</option>'+playbooksList.map(pb=>'<option value="'+esc(pb.id)+'">'+esc(en?(pb.nameEn||pb.name):pb.name)+(pb.builtin?"":(en?" · custom":" · 自定义"))+'</option>').join("");
  if(val&&[...sel.options].some(o=>o.value===val))sel.value=val;
}
function refreshNewSkillsStrip(){
  const host=$("#newSkillStrip");if(!host)return;
  if(!newSkillIds.length){host.hidden=true;host.innerHTML="";return;}
  host.hidden=false;
  const en=prefs.language==="en";
  host.innerHTML=newSkillIds.map(id=>{
    const s=skillsCatalog.find(x=>x.id===id);
    const label=s?(en?(s.nameEn||s.name):s.name):id;
    return '<span class="newSkillChip"><span data-user-text>'+esc(t("已挂载技能")+"："+label)+'</span><button type="button" data-do="removeNewSkill" data-id="'+esc(id)+'" aria-label="'+esc(t("移除"))+'">×</button></span>';
  }).join("");
}
function home() {
  railView="projects";homeNodes=null;newRoles=null;
  deep=false;sources=[];p=null;delete page.dataset.project;attach={};folder=runtimePrefs.defaultFolder||"";tab="chat";
  sidebar();
  const readyAgents=agents.filter(a=>a.ready);
  const en=prefs.language==="en";
  const onboardingHtml=readyAgents.length===0?
    '<section class="onboardingCard" aria-label="'+(en?'Quick start':'60 秒快速开始')+'"><div class="onboardingHead"><b>'+(en?'Get started in 60 seconds':'60 秒快速开始')+'</b><small>'+(en?'No CLI tool detected yet. Pick a way to start immediately.':'暂未检测到本机 AI 命令行，你可以任选一种方式立刻开始：')+'</small></div><div class="onboardingBtns">'+btn("openApiSetup",en?"Configure API key (no CLI needed)":"配置 API Key（无需安装命令行）","primary")+btn("refreshAgentsHome",en?"Detect local AI tools":"检测本机 AI 工具")+btn("quickExample",en?"Try a sample project":"一键体验示例项目","flat")+'</div></section>':"";
  const playbookRow='<label class="newConfigRow playbookRowSelect"><span class="newRowIcon">'+paper+'</span><span class="newRowLabel">'+esc(t("项目模板"))+'</span><select id="playbookSelect" aria-label="'+esc(t("项目模板"))+'"><option value="">'+esc(t("自由项目（默认）"))+'</option></select></label>';
  page.innerHTML='<div class="newHome"><div class="oceanAmbience" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><svg class="kelp" viewBox="0 0 160 220" preserveAspectRatio="xMinYMax meet"><path d="M0 220Q45 202 122 220ZM8 220C70 163 -30 86 37 1C-4 99 78 150 24 220ZM26 220C66 163 17 86 95 44C42 100 86 146 37 220ZM19 220Q37 160 0 118Q10 160 3 220ZM50 220C90 210 64 147 130 112C81 159 113 199 66 220ZM76 220Q105 182 154 179Q122 190 104 220ZM45 220Q85 176 79 109Q97 174 45 220Z"/></svg><svg class="kelp" viewBox="0 0 160 220" preserveAspectRatio="xMinYMax meet"><path d="M0 220Q45 202 122 220ZM8 220C70 163 -30 86 37 1C-4 99 78 150 24 220ZM26 220C66 163 17 86 95 44C42 100 86 146 37 220ZM19 220Q37 160 0 118Q10 160 3 220ZM50 220C90 210 64 147 130 112C81 159 113 199 66 220ZM76 220Q105 182 154 179Q122 190 104 220ZM45 220Q85 176 79 109Q97 174 45 220Z"/></svg></div><div class="newShell"><h1 class="newSlogan">One Creator.<span>Thousandfold Output.</span></h1>'+onboardingHtml+'<div class="entry newEntry"><div class="newName"><label for="titleNew">'+esc("项目名称")+'</label><input id="titleNew" maxlength="60" placeholder="'+esc("给项目起个名字")+'" aria-label="'+esc("项目名称")+'"></div><div class="newConfig"><button class="newConfigRow" data-do="newAgents"><span class="newRowIcon">'+gear+'</span><span class="newRowLabel">'+esc("Agent 配置")+'</span><span id="newAgentSummary" class="newRowValue"></span><span class="newChevron">›</span></button>'+playbookRow+'<div id="location"></div><div id="newSkillStrip" class="newSkillStrip" hidden></div></div><div class="newSubmit"><button data-do="create" class="primary" title="⌘ Enter">'+esc("创建项目")+arrow+'</button></div></div></div></div><div hidden id="newCompat">'+picker()+'<textarea id="goal" maxlength="4000"></textarea><div id="attachments"></div><input type="file" id="files" accept=".txt,.md,.csv" multiple><select id="mode"><option value="auto">auto</option><option value="step">step</option></select><input id="query"><input id="keywords"><input id="limit" value="60"><input id="days" value="0"><input id="macApp"><input type="checkbox" id="adaptive"><input type="checkbox" id="suggest"><input type="checkbox" id="autoCalculator"></div>';
  refreshPlaybooksSelect();
  refreshNewSkillsStrip();
  api({action:"listPlaybooks"}).then(r=>{playbooksList=r.playbooks||[];refreshPlaybooksSelect();}).catch(()=>{});
  const available=agents.find(a=>a.id===runtimePrefs.defaultAgent&&a.ready)||agents.find(a=>a.id==="codex"&&a.ready)||agents.find(a=>a.ready);
  if(available)$("#agent").value=available.id;$("#mode").value=runtimePrefs.mode;$("#limit").value=runtimePrefs.callLimit;$("#days").value=runtimePrefs.days;
  $("#agent").onchange=agentView;
  agentView();
}
function chooseFolder() {
  dialog(`<h2>项目文件夹</h2><p class="muted">选择已有文件夹或粘贴完整路径。Octo 会在这里新建一个独立目录，自动保存文稿与表格。原有文件不会被自动读取。</p>
 <label for="dir">本地位置</label><input id="dir" placeholder="${isWinHost ? "粘贴路径，如 C:\\Users\\你的用户名\\Documents" : "粘贴路径，如 ~/Documents"}" value="${esc(folder || p?.workspace?.root || "")}">
 ${desk || winDesktop ? '<div class="keys"><button type="button" id="browse">浏览文件夹…</button>'+(desk?'<button type="button" id="desktop">桌面</button><button type="button" id="docs">文稿</button>':'')+'</div>' : ""}
 ${p?.workspace ? '<p class="muted">旧位置的文件仍会保留。</p>' : ""}`);
  if (desk) {
    $("#browse").onclick = async () => {
      try {
        const path = await desk.postMessage({ action: "folder" });
        if (path) $("#dir").value = path;
      } catch (e) {
        fail(e);
      }
    };
    $("#desktop").onclick = () => ($("#dir").value = "~/Desktop");
    $("#docs").onclick = () => ($("#dir").value = "~/Documents");
  } else if (winDesktop) {
    $("#browse").onclick = async () => {
      try {
        const r = await api({ action: "pickFolderWin" });
        if (r.path) $("#dir").value = r.path;
      } catch (e) {
        fail(e);
      }
    };
  }
  submit = async () => {
    let path = $("#dir").value.trim();
    if (desk) path = await desk.postMessage({ action: "validate", path });
    if (!isAbsPath(path)) throw Error("请填写有效的本地绝对路径");
    if (p) await send({ action: "folder", folder: path });
    else {
      if (folder !== path) {
        deep = false;
        sources = [];
      }
      folder = path;
      folderLine();
    }
  };
}
function files() {
  $("#attachments").innerHTML = Object.keys(attach)
    .map(
      (k) =>
        '<button style="margin-top:8px" data-do="remove" data-id="' +
        k +
        '">' +
        esc(attach[k].name.slice(0, 40)) +
        "　×</button>",
    )
    .join(" ");
}
async function loadFiles(list) {
  for (const f of list) {
    if (!/\.(txt|md|csv)$/i.test(f.name) || f.size > 160000)
      throw Error("支持 160 KB 以内的 CSV、TXT、Markdown 文件");
    const text = await f.text();
    if (!text.trim() || text.includes("�")) throw Error("文件为空或编码不匹配，请保存为 UTF-8");
    attach[/\.csv$/i.test(f.name) ? "csv" : "notes"] = { name: f.name, text };
  }
  files();
}
function dialog(content) {
  resetDrawer();
  modal.classList.remove("drawer");
  modal.innerHTML =
    '<form id="form">' +
    content +
    '<p class="warn" id="invalid" hidden></p><div class="row"><button type="button" data-do="close" class="flat">取消</button><button class="primary">确认</button></div></form>';
  if(!modal.open) modal.showModal();
}
let submit, drawerSave=null, drawerDirty=null, drawerTimer;
function resetDrawer(){clearTimeout(drawerTimer);drawerSave=null;drawerDirty=null;}
async function about(){
  dialog('<div class="aboutBrand">'+mark+'<h2>Octo</h2><p id="aboutVersion" class="muted">正在读取版本…</p></div><p id="aboutStatus" class="aboutStatus" role="status">检查 GitHub 是否有新版。</p><div class="aboutActions"><button type="button" data-do="checkUpdate">检查更新</button></div>');
  $("#form>.row:last-child").innerHTML='<button type="button" data-do="close">关闭</button>';
  submit=()=>{};
  const target=$("#aboutVersion"), result=await api({action:"version"});
  if(target.isConnected)target.textContent="版本 "+result.current;
}
async function checkUpdate(){
  const button=$('[data-do="checkUpdate"]'), status=$("#aboutStatus");
  if(!button||!status)return;
  button.disabled=true;status.textContent="正在检查更新…";
  try{
    const result=await api({action:"checkUpdate"});if(!status.isConnected)return;
    const english={available:"New public release: "+result.publicLatest+". Download and install directly or visit GitHub.",current:"You have the latest public release ("+result.current+").",development:"Development build "+result.current+"; latest public release "+result.publicLatest+".",unknown:"Unable to read the current version.",restart:"Newer local build "+result.latest+". Reopen Octo.",build:"Newer local source "+result.latest+". Build first.","local-current":"Latest local build ("+result.current+").","no-channel":"Current version: "+result.current+"."};
    status.textContent=prefs.language==="en"?(english[result.status]||result.message)+(result.online?"":" Unable to confirm the latest GitHub release."):result.message;
    status.parentElement.querySelector(".updateActionsRow")?.remove();
    const old=status.parentElement.querySelector('[data-do="openReleases"]');old?.remove();
    const oldInstall=status.parentElement.querySelector('[data-do="installUpdate"]');oldInstall?.remove();
    const actionsRow=document.createElement("div");actionsRow.className="row updateActionsRow";
    if(result.status==="available"&&result.autoUrl){
      const inst=document.createElement("button");
      inst.type="button";inst.dataset.do="installUpdate";inst.className="primary";
      inst.textContent=t("一键下载并安装")+" v"+result.publicLatest;
      actionsRow.append(inst);
    }
    if(result.releasePage){
      const link=document.createElement("button");
      link.type="button";link.dataset.do="openReleases";link.className="flat";
      link.textContent=prefs.language==="en"?"View releases":"查看公开版本";
      actionsRow.append(link);
    }
    if(actionsRow.children.length)status.after(actionsRow);
  }
  catch(err){if(status.isConnected)status.textContent="检查失败："+err.message;}
  finally{button.disabled=false;}
}
// ── Background update checks ────────────────────────────────────────────────
// Long-running installs must still notice new releases, so we check on a timer
// and again whenever the window comes back to the foreground — never a modal.
let updateInfo=null,updateBusy=false,updatePhase="",lastUpdateProbe=0;
const UPDATE_INTERVAL_MS=6*3600*1000,UPDATE_FOCUS_GAP_MS=3600*1000;
function runningLocalCount(){return (localProjects||[]).filter(x=>!x.remote&&["running","queued","pausing"].includes(x.state)).length;}
function renderUpdateBanner(){
  let card=$("#updateCard");
  if(!updateInfo||updateInfo.status!=="available"||prefs.dismissedUpdate===updateInfo.publicLatest||prefs.autoUpdate===false){
    if(card)card.remove();
    return;
  }
  if(!card){
    card=document.createElement("div");
    card.id="updateCard";card.className="updateCard";card.setAttribute("role","status");
    document.body.appendChild(card);
  }
  const ver=updateInfo.publicLatest,running=runningLocalCount();
  const en=prefs.language==="en";
  const canAuto=!!updateInfo.autoUrl;
  let body;
  if(updatePhase){
    body='<p class="updateText">'+esc(updatePhase)+'</p>';
  }else{
    body='<p class="updateText">'+esc(en?"A new version is ready: v"+ver:"发现新版本 v"+ver)+'</p>'+
      (running?'<p class="updateWarn">'+esc(en?running+" project(s) are running. Updating will interrupt them.":"有 "+running+" 个项目正在运行，更新会中断它们。")+'</p>':'')+
      '<div class="updateActions">'+
        (canAuto?'<button type="button" class="primary" data-do="applyUpdateNow"'+(updateBusy?' disabled':'')+'>'+esc(en?"Update now":"一键更新")+'</button>':'<button type="button" class="primary" data-do="openReleases">'+esc(en?"Download":"前往下载")+'</button>')+
        '<button type="button" class="flat" data-do="dismissUpdate"'+(updateBusy?' disabled':'')+'>'+esc(en?"Later":"稍后")+'</button>'+
      '</div>';
  }
  card.innerHTML=body;
}
async function probeUpdate(force=false){
  if(updateBusy||prefs.autoUpdate===false)return;
  const now=Date.now();
  if(!force&&now-lastUpdateProbe<UPDATE_FOCUS_GAP_MS)return;
  lastUpdateProbe=now;
  try{
    const r=await api({action:"checkUpdate"});
    if(r&&r.status==="available"){updateInfo=r;}
    else if(r&&r.online)updateInfo=null;
    renderUpdateBanner();
  }catch{}
}
function scheduleUpdateChecks(){
  // First probe is delayed so it never competes with startup work.
  setTimeout(()=>{void probeUpdate(true);},25000);
  setInterval(()=>{if(!document.hidden)void probeUpdate(true);},UPDATE_INTERVAL_MS);
  // Coming back to the app after a while should surface a release published meanwhile.
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)void probeUpdate(false);});
  window.addEventListener("focus",()=>{void probeUpdate(false);});
}
function settings() {
  let selected = choice === "magpie" ? "magpie" : "direct";
  const lastDirect = direct || list.find((x) => x.base === "https://api.deepseek.com" && x.model);
  dialog(`<h2>旧版原生模式 · API 连接</h2><p class="muted">仅用于 Octo 原生模式或连接 API。项目的 Core、Dispatcher、Chat 和帮手使用的 Agent 与模型，请在项目右上角 ··· 内设置。</p>
 <div class="tabs"><button type="button" id="directTab">直接连接</button><button type="button" id="magTab">Magpie</button><button type="button" id="localTab">本地模式</button></div>
 <div id="directPane">
 <label>服务地址</label><input id="base" value="${esc(lastDirect?.base || "https://api.deepseek.com")}">
 <label>模型名称</label><input id="model" value="${esc(lastDirect?.model || "")}" placeholder="服务商提供的模型名称">
 <label>API Key</label><input id="key" type="password" autocomplete="off" placeholder="${direct ? "相同地址留空保留当前密钥" : "输入密钥，本地服务可留空"}">
 ${desk ? `<label class="tick"><input id="remember" type="checkbox"> 将本次输入的 DeepSeek 密钥存入 Mac 钥匙串</label><div class="keys"><button type="button" data-do="restore">使用已保存的 DeepSeek</button><button type="button" class="flat" data-do="forget">清除已保存密钥</button></div>` : ""}
 <p class="muted">支持兼容 OpenAI 对话格式的服务。默认只保存在本次运行的内存中。</p>
 </div>
 <div id="magPane" hidden><h3>使用 Magpie 中的 Octo 设置</h3><div id="gateInfo"></div>
 <button type="button" id="refreshGateway">重新读取</button>
 <p class="muted">在 Magpie 的 Agent 页面找到 Octo，选择模型或模型组。这里仅读取 Octo 专属配置，不会复制 DeepSeek 密钥。</p></div>
 <div id="localPane" hidden><h3>仅使用本地工具和模板</h3><p>可以进行周报计算、材料查找和论文筹备练习。不会请求大模型。</p></div>
 <p class="muted">设置适用于新项目。已有项目暂停后可单独切换。</p>`);
  const info = () => {
    $("#gateInfo").innerHTML = gateway
      ? '<p class="note">已读取 · ' + esc(gateway.model) + "<br>" + esc(gateway.base) + "</p>"
      : '<p class="warn">未读到 Octo 的接入配置，请先在 Magpie 中打开 Octo 开关并选择模型。</p>';
  };
  function pick(k) {
    selected = k;
    for (const name of ["direct", "mag", "local"]) {
      $("#" + name + "Tab").classList.toggle("on", k === name);
      $("#" + name + "Pane").hidden = k !== name;
    }
    $("#invalid").hidden = true;
  }
  $("#directTab").onclick = () => pick("direct");
  $("#localTab").onclick = () => pick("local");
  $("#magTab").onclick = () => pick("mag");
  $("#refreshGateway").onclick = async () => {
    try {
      gateway = (await api({ action: "get" })).gateway;
      info();
    } catch (e) {
      fail(e);
    }
  };
  info();
  pick(selected === "magpie" ? "mag" : selected);
  submit = () => {
    if (selected === "local") return send({ action: "config" });
    if (selected === "mag") return send({ action: "config", source: "magpie" });
    if (!$("#model").value.trim()) throw Error("请输入模型名称");
    const base = $("#base").value.trim();
    if (
      !$("#key").value.trim() &&
      new URL(base).hostname === "api.deepseek.com" &&
      direct?.base !== base.replace(/\/+$/, "")
    )
      throw Error("请输入 DeepSeek 密钥或使用钥匙串恢复");
    return send({
      action: "config",
      base,
      model: $("#model").value.trim(),
      key: $("#key").value,
      remember: !!$("#remember")?.checked,
      reuse: true,
    });
  };
}
function board(b) {
  const { a, b: current, summary, diff, groups } = metrics(b.rows);
  const max = Math.max(...groups.flatMap((g) => [Math.abs(g.a), Math.abs(g.b)]), 1);
  const bar = (v, c) =>
    '<div class="track"><i style="background:' +
    c +
    ";width:" +
    (Math.abs(v) / max) * 75 +
    '%"></i>' +
    amount(v) +
    "</div>";
  return `<section class="result"><div class="bar"><h2>${esc(b.title)}</h2><div class="row noprint">${btn("edit", "修改周报")}${p.canUndo ? btn("undo", "撤销") : ""}</div></div>
 <p>${summary}</p><div class="row"><small>浅灰 · 上周　彩色 · 本周　单位元</small></div>
 ${groups.map((g) => '<div class="plot">' + esc(g.key) + bar(g.a, "#c9c7db") + bar(g.b, b.color) + "</div>").join("")}
 <details open><summary>金额明细 <small class="noprint">点击金额可修改</small></summary><table><thead><tr><th>周次</th><th>行业</th><th>金额（元）</th></tr></thead><tbody>${b.rows.map((r, i) => "<tr><td>" + esc(r.week) + "</td><td>" + esc(r.sector) + '</td><td><button data-do="cell" data-id="' + i + '">' + amount(r.cents) + "</button></td></tr>").join("")}</tbody></table></details>
 ${b.note ? "<p>" + esc(b.note) + "</p>" : ""}${conflict(b.note, diff) ? '<p class="warn">手写结论与金额方向可能冲突，原文已保留。请核对。</p>' : ""}
 </section>`;
}
function prose(text) {
  const bold = (t) =>
    esc(t)
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`\n]+)`/g, "<code>$1</code>");
  const lines = text.split("\n");
  let block = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\|.+\|\s*$/.test(line) && /^\|[ :|-]+\|\s*$/.test(lines[i + 1] || "")) {
      const tr = (v, k) =>
        "<tr>" +
        v
          .trim()
          .slice(1, -1)
          .split("|")
          .map((s) => "<" + k + ">" + bold(s.trim()) + "</" + k + ">")
          .join("") +
        "</tr>";
      block += '<div class="tablewrap"><table>' + tr(line, "th");
      i++;
      while (/^\|.+\|\s*$/.test(lines[i + 1] || "")) block += tr(lines[++i], "td");
      block += "</table></div>";
    } else if (/^#{1,5} /.test(line)) block += "<h3>" + bold(line.replace(/^#+ /, "")) + "</h3>";
    else if (/^[-*] /.test(line)) block += '<div class="li">' + bold(line.slice(2)) + "</div>";
    else block += line ? "<div>" + bold(line) + "</div>" : '<div class="space"></div>';
  }
  return "<article>" + block + "</article>";
}
function workspacePane() {
  const w = p.workspace;
  return `<section class="storage"><div class="bar"><h3>${folderIcon} 项目文件夹</h3>${btn("choose", w ? "更改位置" : "选择文件夹")}</div>
 ${
   w
     ? `<p class="path">${esc(w.folder)}</p>${w.error ? '<p class="warn">' + esc(w.error) + "</p>" : ""}
 ${desk ? btn("reveal", "在访达中打开 " + arrow, "flat link") : ""}
 <div class="examples">项目材料</div><div class="inputs">${(p.sources || []).map((f) => '<div class="fileitem">' + paper + esc(f.name) + "</div>").join("")}</div>${btn("pickSources", "从文件夹选材料", "selectSources")}
 ${p.outputs?.length ? '<div class="examples">工作目录中的其他文件和文件夹</div>' + p.outputs.map((name) => '<div class="fileitem">' + paper + esc(name) + "</div>").join("") : ""}
 <div class="examples">自动保存的成果</div>${Object.values(w.files)
   .map((f) => '<div class="fileitem">' + paper + esc(f.name) + "</div>")
   .join("")}`
     : "<p>当前进度保存在 Octo 中。选择一个文件夹后，将同步已有成果。</p>"
 }
 <p class="muted">项目记录仍会保存在本机。更换位置不会删除旧目录。外部 Agent 还可以按其自身权限访问工作文件。</p></section>`;
}
function refreshComposer() {
  const field=$("#update");
  if(!field)return;
  field.style.height="auto";field.style.height=Math.min(180,Math.max(34,field.scrollHeight))+"px";
  const sendButton=$('[data-do="chatSend"]');
  if(sendButton)sendButton.disabled=!field.value.trim();
}
function invocationLabel(row) {
  if(!row)return "";
  const en=prefs.language==="en";
  if(row.agent==="relay")return en?"Chat Agent · Core update":"Chat Agent · 同步 Core";
  const model=row.reportedModel?row.reportedModel+(en?" · reported":" · 已报告"):row.requested?row.requested+(en?" · requested":" · 指定"):row.configured?row.configured+(en?" · configured":" · 配置"):row.agent==="local"?(en?"no model":"无模型"):(en?"default model (not reported)":"默认模型未报告");
  return [row.agentName||row.agent,row.role,model,row.effort?effortLabel(row.effort)+" · "+row.effort:""].filter(Boolean).join(" / ");
}
function coreActionBadge(row){
  const ca=row?.coreAction;
  if(!ca?.label)return "";
  const act=ca.action||"steer";
  const kind=act==="pause"||act==="end"?"isWarn":act==="start"||act==="restart"||act==="adopted"?"isGo":"isSteer";
  return '<span class="coreActionBadge '+kind+'" title="'+esc(ca.text||t(ca.label))+'">'+esc(t(ca.label))+'</span>';
}
function dispatchButton(){
  return '<button class="dispatchLaunch" type="button" data-do="dispatchLog" aria-haspopup="dialog">'+
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 11a8.5 8.5 0 1 1 2 7M2 6l2 5 5-2M12 7v5l3 2"/></svg>'+
    t("项目调度记录")+'<span aria-hidden="true">›</span></button>';
}
function refreshDispatch(){
  const dialog=$("#dispatchModal");
  if(!dialog?.open)return;
  if(dialog.dataset.project!==p?.id){dialog.close();return;}
  const box=dialog.querySelector(".dispatchBody");
  if(p.rev!=null&&box.logRev===p.rev)return;
  box.logRev=p.rev;
  const en=prefs.language==="en";
  const tok=tokenSummaryText(p.tokenStats,en);
  const tokenBar=tok?'<div class="dispatchTokenBar">'+esc(tok)+'</div>':(p.invocations?.length?'<div class="dispatchTokenBar isEmpty">'+esc(en?'Token usage not reported by this harness':'本轮工具未上报 Token / 费用信息')+'</div>':'');
  const markup=tokenBar+dispatchMarkup(p,{en,zone:activeTimeZone()||"Asia/Shanghai"});
  if(box.lastMarkup===markup)return;
  const opened=new Set(Array.from(box.querySelectorAll("details[open]"),d=>d.dataset.record));
  const focus=document.activeElement?.closest?.("[data-record]")?.dataset.record;
  const scroll=box.scrollTop;
  const anchor=scroll>0?Array.from(box.querySelectorAll(".logItem")).find(el=>el.getBoundingClientRect().bottom>box.getBoundingClientRect().top):null;
  const top=anchor?.getBoundingClientRect().top;
  box.innerHTML=markup;box.lastMarkup=markup;
  const items=new Map(Array.from(box.querySelectorAll("[data-record]"),d=>[d.dataset.record,d]));
  const older=items.get("older");
  for(const key of opened){
    const item=items.get(key);
    if(item){item.open=true;if(older?.contains(item))older.open=true;}
  }
  items.get(focus)?.querySelector("summary")?.focus({preventScroll:true});
  const next=items.get(anchor?.dataset.record);
  if(next&&older?.contains(next))older.open=true;
  box.scrollTop=next?box.scrollTop+next.getBoundingClientRect().top-top:scroll;
}
function openDispatch(){
  if(!p||p.remote||$("#dispatchModal")?.open)return;
  const dialog=document.createElement("dialog");
  dialog.id="dispatchModal";
  dialog.dataset.project=p.id;
  dialog.setAttribute("aria-labelledby","dispatchTitle");
  dialog.innerHTML='<div class="dispatchTop"><div><strong id="dispatchTitle">'+t("项目调度记录")+'</strong>'+
    '<small data-user-text>'+esc(p.title)+'</small></div><button type="button" aria-label="'+t("关闭")+'">×</button></div>'+
    '<div class="dispatchBody" tabindex="0" data-user-text></div>';
  dialog.querySelector("button").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.addEventListener("click",e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  refreshDispatch();
}
function elapsedText(ms){
  const seconds=Math.max(0,Math.floor(ms/1000));
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60;
  return (hours?hours+"h ":"")+(hours||minutes?minutes+"m ":"")+rest+"s";
}
function activityMarkup(activity, key, opened, pending=false){
  if(!activity||!Number.isFinite(activity.started))return "";
  const events=Array.isArray(activity.events)?activity.events:[];
  const duration=elapsedText((pending?Date.now():activity.finished??activity.started)-activity.started);
  const title=prefs.language==="en"?(pending?"Working":activity.status==="failed"?"Request failed":activity.mode==="local"?"Local reply":"Elapsed time"):(pending?"正在处理":activity.status==="failed"?"请求失败":activity.mode==="local"?"本地回复":"处理耗时");
  const timed=pending?'<span data-elapsed-start="'+activity.started+'">'+duration+'</span>':duration;
  const latest=pending&&events.length?'<small class="activityLatest"> · '+esc(events.at(-1).text)+'</small>':"";
  const items=events.map(e=>'<li><small>'+esc(elapsedText(e.time-activity.started))+'</small><span>'+esc(e.text)+(e.count>1?' · '+e.count+' 次':'')+'</span></li>').join("");
  return '<details class="chatActivity" data-chat-activity="'+esc(key)+'" '+(opened.has(String(key))?"open":"")+'><summary>'+(pending?'<i class="activityPulse"></i>':'')+esc(title)+' '+timed+latest+'<span class="activityChevron">⌄</span></summary><div class="activityDetail">'+(items?'<ul>'+items+'</ul>':'<p class="muted">'+(activity.mode==="local"?"从本地项目记录生成回复。":pending?"等待 Agent 返回可显示的进度。":"此 Agent 没有提供可显示的分步进度。")+'</p>')+'<p class="activityNote">实际请求耗时（含等待与工具执行），不代表模型内部思考时间。</p></div></details>';
}
function messageMarkup(m,i,opened){
  const mine=m.account?m.account===accountState.account?.id:!p?.remote&&m.by==="主持人",ai=m.by==="Octo";
  let activity=m.activity;
  if(!activity&&ai&&Number.isFinite(m.invocation?.time)&&Number.isFinite(m.invocation?.finished))
    activity={started:m.invocation.time,finished:m.invocation.finished,mode:"model",status:m.invocation.status,events:[]};
  const key=activity?.id??m.seq??i;
  const name=mine?"你":m.by;
  const identity=m.invocation?'<small class="senderIdentity">'+esc(invocationLabel(m.invocation))+'</small>'+coreActionBadge(m.invocation):"";
  const ts=Number.isFinite(m.time)&&m.time>0?m.time:(Number.isFinite(activity?.finished)&&activity.finished>0?activity.finished:(Number.isFinite(activity?.started)&&activity.started>0?activity.started:0));
  const timeHtml=ts?'<div class="messageTime" title="'+esc(formatFullTime(ts))+'">'+esc(formatChatTime(ts))+'</div>':"";
  return '<div class="message '+(mine?"mine":ai?"aiReply":"peerReply")+'"><div class="sender">'+esc(name)+identity+'</div>'+(ai?activityMarkup(activity,key,opened):"")+'<div class="bubbleText">'+(mine||!ai?'<div class="userText">'+esc(m.text)+'</div>':prose(m.text))+'</div>'+timeHtml+'</div>';
}
function updateElapsedClocks(){
  document.querySelectorAll("[data-elapsed-start]").forEach(el=>el.textContent=elapsedText(Date.now()-Number(el.dataset.elapsedStart)));
}
setInterval(updateElapsedClocks,250);
function project() {
  if(p.remote&&!p.collaboration.accepted){
    page.dataset.project=p.id;page.innerHTML='<div class="newHome"><div class="newShell"><h1 class="newSlogan">'+esc(p.title)+'</h1><p class="muted">你收到了一个共享项目邀请。</p><div class="row">'+btn("acceptCloudInvite","加入项目","primary")+btn("declineCloudInvite","拒绝邀请")+'</div></div></div>';return;
  }
  const same=page.dataset.project===p.id;
  const old=$("#feed"), prevInput=$("#update");
  if(!same) tab="chat";
  const scroll=same?$(".panel")?.scrollTop||0:0;
  const foldName=d=>d.dataset.fold||d.dataset.card||d.dataset.step||d.querySelector("summary")?.textContent;
  const panelOpen=new Set(same?[...page.querySelectorAll(".panel details[open]")].map(foldName):[]);
  const digestOptions={en:prefs.language==="en",zone:activeTimeZone()||"Asia/Shanghai"};const graphScroll=same?$(".flowViewport")?.scrollLeft||0:0;const previousTab=page.dataset.tab;page.dataset.tab=tab;
  const input=same&&prevInput?prevInput.value:chatDrafts.get(p.id)||"";
  if(same&&prevInput)chatDrafts.set(p.id,prevInput.value);
  const focus=same&&document.activeElement===prevInput;
  const caret=prevInput?.selectionStart??input.length,caretEnd=prevInput?.selectionEnd??caret;
  const keepFeed=same&&old&&old.scrollHeight-old.clientHeight-old.scrollTop>40?old.scrollTop:null;
  page.dataset.project=p.id;
  const running=["running","pausing","queued"].includes(p.state);
  const next=p.steps[p.cursor];
  const messages=p.chat?.length?p.chat:p.goal?[{by:"主持人",text:p.goal,time:p.events?.[0]?.time||p.updated||0}]:[];
  const opened=new Set(same?[...page.querySelectorAll("[data-chat-activity][open]")].map(n=>n.dataset.chatActivity):[]);
  const feed=messages.length?messages.map((m,i)=>messageMarkup(m,i,opened)).join(""):'<p class="muted chatEmpty">'+esc(t("告诉 Octo 你想完成什么，聊清楚后直接说一声「开工吧」即可。"))+'</p>';
  const pending=p.chatting?'<div class="message aiReply pendingReply"><div class="sender">Octo</div>'+(p.chatActivity?activityMarkup(p.chatActivity,p.chatActivity.id,opened,true):'<div class="thinking">Octo 正在回复…</div>')+'</div>':"";
  const projectColor=avatarColors[avatarFor(p).color]||avatarColors.teal;
  const statusText=label[p.state]||p.state;
  const steps=p.steps.map((s,i)=>'<div class="task '+(i===p.cursor?"now":"")+'"><i>'+ (s.warning?"!":s.done?"✓":i+1)+'</i><b>'+esc(s.title)+'</b><small>'+ (s.warning?"需核对":s.done?"已完成":i===p.cursor?statusText:"待开始")+'</small></div>').join("");
  const results=p.steps.map((s,i)=>s.done&&s.result&&!["plan","report"].includes(s.kind)?'<details data-step="'+i+'" '+(s.warning?"open":"")+'><summary><span>'+esc(s.title)+'</span><small>'+esc(s.stale?"待复核":tag[s.kind]||s.kind)+'</small></summary>'+prose(s.result)+(["write","topics","brief","next","outline"].includes(s.kind)?'<div class="row"><button data-do="editText" data-id="'+i+'">编辑</button>'+(s.history?.length?'<button data-do="undoText" data-id="'+i+'">撤销修改</button>':"")+'</div>':"")+'</details>':"").join("");
  const hostDevice=p.collaboration?.devices?.find(d=>d.id===p.collaboration.host);
  const queueHint=p.state==="queued"&&p.queuePosition?"排队中 · 第 "+p.queuePosition+" 位":"";
  const news=p.remote?(hostDevice?.online?(p.lastEvent||"主机在线"):"主机离线，消息将等待主机上线"):p.hostFrozen?"主机已冻结，等待交接":queueHint||p.events.filter(e=>e.type!=="chat"&&e.type!=="user").at(-1)?.text||"等待启动";
  const budgetPill=Number.isFinite(p.calls)&&Number.isFinite(p.limit)?(!p.remote&&p.calls>=p.limit-10?'<button type="button" class="flat budgetPill budgetLow" data-do="increase" title="调用额度将满，点击增加 30 次">'+(p.calls+" / "+p.limit)+" +</button>":'<small class="budgetPill" title="模型调用预算">'+(p.calls+" / "+p.limit)+'</small>'):"";
  const report=p.board?board(p.board):"";
  const nav=[["results","Done"],["chat","Chat"],["plan","Plan"]].map(([k,v])=>'<button data-do="tab" data-id="'+k+'" class="pageTab '+(tab===k?"selected":"")+'"><i></i>'+v+'</button>').join("");
  const controls=p.hostFrozen?"":p.state==="draft"?btn("start","启动","primary"):["running","queued"].includes(p.state)?btn("pause","暂停","flat"):p.state==="pausing"?'<small>正在停止…</small>':next&&p.state!=="ended"?btn("resume",p.state==="waiting"?"确认下一步":"继续","primary"):"";
  const headerDesc=p.description||"";
  const linkedStrip=(!p.remote&&p.linkedRefs?.length)?'<div class="linkedRefsStrip" aria-label="'+esc(t("只读参考资料"))+'">'+p.linkedRefs.map(r=>'<span class="refChip" title="'+esc(r.path)+'"><span class="refChipIcon">'+(r.kind==="dir"?folderIcon:paper)+'</span><span class="refChipName" data-user-text>'+esc(r.name)+'</span><small>只读</small><button type="button" class="refChipRemove" data-do="unlinkRef" data-id="'+esc(r.id)+'" aria-label="'+esc(t("移除"))+'">×</button></span>').join("")+'</div>':"";
  page.innerHTML='<header class="projectHeader"><div class="projectTitle"><b data-user-text>'+esc(p.title)+'</b><span class="projectHeaderDesc'+(headerDesc?"":" isEmpty")+'" data-user-text title="'+esc(headerDesc||t("暂无项目简介"))+'">'+esc(headerDesc||t("暂无项目简介"))+'</span></div><div class="pageTabs">'+nav+'</div>'+btn("details"," ··· ","flat iconbtn")+'</header>'+
    (tab==="chat"?'<div class="chatView" style="--project-color:'+projectColor+'"><div id="feed">'+(p.remote&&p.collaboration.historyCount>messages.length?'<div class="remoteHistory">'+btn("loadRemoteHistory","加载更早的聊天","flat")+'</div>':"")+feed+pending+'</div>'+
    '<div class="activityStrip">'+statusIcon(p.state,false)+'<span>'+esc(news)+'</span>'+budgetPill+controls+'</div>'+
    (!running&&next?.kind==="perform"?'<div class="opReview">'+esc(next.title)+btn("skipControl","跳过")+'</div>':"")+
    (!running&&next?.kind==="papers"?'<label>检索词</label><input id="paperQuery" value="'+esc(next.terms||p.query)+'">':"")+
    '<div class="chatCompose">'+linkedStrip+'<textarea id="update" maxlength="4000" aria-label="消息" placeholder="'+esc(t("与 Octo 对话，询问进展，或直接告诉它开工、暂停或调整方向"))+'" rows="1"></textarea><div class="composeTools"><div class="row"><input type="file" id="projectFiles" hidden multiple>'+(p.remote?"":btn("projectAttach",plus,"flat iconbtn"))+'</div><div class="row"><small class="composeHint">'+(runtimePrefs.sendKey==="mod-enter"?"⌘ / Ctrl ↵ 发送":"Shift ↵ 换行")+'</small><button type="button" data-do="chatSend" class="sendCircle" aria-label="发送" title="发送 (Enter)" disabled>↑</button></div></div></div><div class="dropOverlay" hidden>松开以添加到项目（大文件或文件夹请点左下角 + 零拷贝引用）</div></div>':
    '<div class="panel standalone"><div class="digestPage">'+
    (tab==="results"?doneMarkup(p,{...digestOptions,actionHtml:p.remote?"":dispatchButton()})+'<details data-fold="history" class="workHistory"><summary>'+(digestOptions.en?'Activity and reports':'执行记录与报告')+'</summary>'+report+results+btn("print","打印 / PDF","flat")+'</details>':
    '<section class="planFlowHero"><div class="digestHeadRow"><h2>'+(digestOptions.en?'Plan & Route':'执行路线图')+'</h2><div class="row">'+((!p.remote&&p.workflow)?btn("saveAsPlaybook",t("存为我的模板"),"flat"):"")+(p.corePlanSummary?.time?'<time class="muted" title="'+esc(formatFullTime(p.corePlanSummary.time))+'">'+esc(formatChatTime(p.corePlanSummary.time))+'</time>':'')+'</div></div>'+
    (p.narrating?'<p class="donePending">'+(digestOptions.en?'Rewriting the plan in the new style…':'正在按新风格重写计划说明…')+'</p>':'')+
    (p.corePlanSummary&&!p.corePlanSummary.stale?'<div class="digestLead">'+prose(p.corePlanSummary.text)+'</div>':p.corePlanSummary?.stale?'<p class="donePending">'+(digestOptions.en?'Requirements changed; waiting for Core to update the plan.':'要求已变更，正在等待 Core 更新路线图。')+'</p>':'')+
    workflowMarkup({...p,graphScale:prefs.font/100,lang:prefs.language,agents})+
    '</section>'+
    '<details class="workHistory" data-fold="planNext"><summary>'+(digestOptions.en?'Upcoming task list':'下一步任务清单')+'</summary>'+planGlance(p,digestOptions)+'</details>'+
    '<details class="workHistory" data-fold="route"><summary>'+(digestOptions.en?'Goal, criteria & run history':'项目目标、验收标准与执行记录')+'</summary><p class="projectGoal">'+esc(p.goal)+'</p>'+
    (p.criteria?.length?'<details class="workHistory"><summary>'+(digestOptions.en?'Acceptance criteria':'验收标准')+' <span>'+p.criteria.length+'</span></summary><ul>'+p.criteria.map(c=>'<li>'+esc(c)+'</li>').join("")+'</ul></details>':"")+
    (p.superPlan?.length?'<details class="workHistory"><summary>'+(digestOptions.en?'Execution history':'执行记录')+'</summary>'+steps+'</details>':"")+'</details>')+'</div></div>');
  if($("#feed")) $("#feed").scrollTop=keepFeed??$("#feed").scrollHeight;
  if($(".panel")) {if(previousTab===tab){page.querySelectorAll(".panel details").forEach((d,i)=>{if(panelOpen.has(foldName(d)))d.open=true;});if($(".flowViewport"))$(".flowViewport").scrollLeft=graphScroll;$(".panel").scrollTop=scroll;}}
  if($("#update")) {$("#update").value=input;if(focus){$("#update").focus();$("#update").setSelectionRange(caret,caretEnd);}refreshComposer();}
}
async function send(a) {
  if (busy) throw Error("正在同步进度，请稍后再试");
  busy = true;
  try {
    const remoteId=a.id??p?.id;
    const remoteRow=relayProject(remoteId);
    if(remoteRow&&(!remoteRow.isHost||!remoteRow.localId)){
      if(a.action!=="get"){
        if(!["chat","start","pause","restart","steer","end","resume"].includes(a.action))throw Error("请在主机上修改本地文件或 Agent 配置");
        await api({action:"collabCommand",project:remoteId,commandAction:a.action,text:a.text});
        toast("已发送至主机队列");if($("#update"))$("#update").value="";
      }
      const r=await api({action:"collabCached"});cacheRelay(r);
      const next=relayProject(remoteId);
      if(!next){home();toast("项目已关闭或你已被移除");return;}
      const old=p;p=remoteShape(next);sidebar();
      if(railView==="projects"&&(old?.id!==p.id||old?.rev!==p.rev||old?.chatting!==p.chatting||a.action!=="get"))project();
      if(modal.open&&$("#cloudSettings"))renderCloudSettings();return;
    }
    const prev = p;
    if(railView==="projects"&&p&&$("#update"))chatDrafts.set(p.id,$("#update").value);
    const r = await api({ id: p?.id, rev: p?.rev, ...a });
    if (a.action === "get" && !a.id && prev !== p) return;
    agents = r.agents || [];
    addresses = r.addresses || [];
    localProjects = r.list;cacheRelay(r.collaboration||relayState);
    syncTrayAndNotify(localProjects);
    config = r.config;
    choice = r.choice;
    direct = r.direct;
    gateway = r.gateway;
    p = r.project;
    refreshDispatch();
    sidebar();
    if(railView==="diagnose"||railView==="preferences"||railView==="mobileAccess"||railView==="skills")return;
    if($("#groupSettings")&&modal.open)refreshGroupSettings();
    if($("#cloudSettings")&&modal.open)renderCloudSettings();
    if (!p) {
      if (!$("#goal") || ["config", "restoreKey"].includes(a.action)) {
        const savedAgent = $("#agent")?.value,
          savedRoles = newRoles,
          savedSources = sources,
          savedDeep = deep,
          savedSuggest = $("#suggest")?.checked,
          savedAdaptive = $("#adaptive")?.checked,
          savedDays = $("#days")?.value,
          savedApp = $("#macApp")?.value,
          savedFolder = folder,
          title = $("#titleNew")?.value,
          draft = $("#goal")?.value,
          existing = attach,
          values = ["mode", "keywords", "query", "limit"].map((k) => $("#" + k)?.value);
        home();
        if (draft !== undefined) {
          $("#goal").value = draft;
          attach = existing;
          folder = savedFolder;
          sources = savedSources;
          $("#agent").value = savedAgent || "";
          newRoles=savedRoles;
          agentView();
          deep = !!(config && savedDeep);
          if ($("#suggest")) $("#suggest").checked = !!savedSuggest;
          if ($("#adaptive")) $("#adaptive").checked = !!savedAdaptive;
          if ($("#days")) $("#days").value = savedDays || "0";
          if ($("#macApp")) $("#macApp").value = savedApp || "";
          folderLine();
          $("#titleNew").value = title;
          files();
          ["mode", "keywords", "query", "limit"].forEach((k, i) => ($("#" + k).value = values[i]));
        }
      }
    } else if (a.action !== "get" || prev?.id !== p.id || prev?.rev !== p.rev || prev?.chatting !== p.chatting || JSON.stringify(prev?.chatActivity)!==JSON.stringify(p.chatActivity)) {
      project();
      if (["update","chat"].includes(a.action)&&$("#update")) $("#update").value = "";
    }
  } finally {
    busy = false;
  }
}
function rememberProjectView(){
  if(railView!=="projects")return;
  returnProjectId=p?.id||null;returnTab=tab;
  if(p&&$("#update"))chatDrafts.set(p.id,$("#update").value);
  if(!p&&$("#goal")){homeNodes=document.createDocumentFragment();while(page.firstChild)homeNodes.append(page.firstChild);}
}
async function navigate(view){
  if(view===railView)return;
  while(busy)await new Promise(resolve=>setTimeout(resolve,20));
  if(modal.open){if(drawerDirty?.()){askDiscardDrawer();return;}modal.close();}
  if(view!=="mobileAccess"&&typeof stopMobileAnim==="function")stopMobileAnim();
  if(view==="projects"){
    railView=view;$("#search").value="";delete page.dataset.project;
    if(returnProjectId){
      const id=returnProjectId;await send({action:"get",id});if(!$(".projectHeader"))project();tab=returnTab;project();
    }else if(homeNodes){p=null;page.replaceChildren(homeNodes);homeNodes=null;sidebar();}
    else home();
    return;
  }
  rememberProjectView();
  railView=view;$("#search").value="";delete page.dataset.project;
  if(view==="preferences"){await renderPreferences();return;}
  if(view==="mobileAccess"){sidebar();await mobilePageView();return;}
  if(view==="skills"){
    sidebar();
    page.innerHTML='<header class="utilityHeader"><b>'+esc(t("技能市场"))+'</b></header><div class="utilityPage skillsPage"><p class="muted">正在加载…</p></div>';
    try{const r=await api({action:"skillsList"});skillsCatalog=r.skills||[];skillCategories=r.categories||[];}catch(e){fail(e);}
    if(railView==="skills"){sidebar();renderSkillsPage();}
    return;
  }
  if(view==="diagnose"){
    if(!agents.some(a=>a.id===chosenAgent))chosenAgent=agents.find(a=>a.ready)?.id||agents[0]?.id||"";
    sidebar();diagnosePage();
  }
}
function diagnosePage(){
  const a=agents.find(x=>x.id===chosenAgent);
  page.innerHTML='<header class="utilityHeader"><b>测试本地 Agent</b>'+btn("refreshAgents","刷新","flat")+'</header><div class="utilityPage diagnosePage">'+(a?'<div class="utilityProfile"><span class="agentAvatar">'+harnessIcon(a.id)+'</span><div><h2>'+esc(a.name)+'</h2><p class="muted">'+esc(a.reason||(a.ready?"已检测到本地程序":"未检测到程序"))+'</p>'+(isWinHost&&winDesktop&&a.id==="workbuddy"?btn("pickBuddy","选择 WorkBuddy 安装目录","flat"):"")+'</div></div><section class="utilitySection"><h3>连接测试</h3><div class="testResult" id="probe-'+esc(a.id)+'" role="status">'+esc(probeStates.get(a.id)?.text||"尚未测试")+'</div><button class="primary" type="button" data-do="probe" data-id="'+esc(a.id)+'" '+(a.ready?"":"disabled")+'>运行连接测试</button><p class="muted">发送一个短问题，使用当前 Agent 的账号额度，不发送项目资料。</p></section><section class="utilitySection"><h3>已发现模型</h3>'+((a.models||[]).map(m=>'<div class="utilityRow">'+esc(m)+(a.efforts?.[m]?.length?'<small class="muted">'+esc(a.efforts[m].map(effortLabel).join(" · "))+'</small>':"")+'</div>').join("")||'<p class="muted">未发现单独的模型列表，将使用 Harness 默认模型。</p>')+'</section>':'<p class="muted">未检测到本地 Agent。</p>')+'</div>';
  if(a?.ready)actions.probe(a.id,false).catch(fail);
}
// Group chat belongs to the selected project, never to a separate navigation view.
function refreshGroupSettings(){
  const host=$("#groupSettings");
  if(!host||!p||host.dataset.project!==p.id)return;
  const names=[...new Set((p.chat||[]).filter(m=>m.by?.startsWith("成员 ")).map(m=>m.by.slice(3)))];
  const requests=p.requests||[];
  const signature=JSON.stringify([p.room,addresses,names,requests,p.state]);
  if(host.dataset.signature===signature)return;
  const previousAddress=$("#memberLan")?.value;
  host.dataset.signature=signature;
  const room=p.room,active=!!(room&&(room.url||room.status==="正在开启"));
  const disabled=!active&&!addresses.length;
  const choices=addresses.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
  host.innerHTML='<label class="settingRow switchRow"><span>局域网群聊</span><input class="switch" type="checkbox" id="enableGroupChat" role="switch" aria-label="局域网群聊" '+(active?"checked ":"")+(disabled?"disabled ":"")+'></label>'+
    (!active?'<div class="groupDetails">'+(room?'<p class="warn groupNote" role="status">'+esc(room.status)+'</p>':"")+'<p class="muted groupNote">同一可信局域网内可通过链接加入。连接未加密，不共享旧聊天及项目文件。</p><div '+(addresses.length<=1?"hidden":"")+' class="groupNetwork"><label for="memberLan">局域网地址</label><select id="memberLan" aria-label="局域网地址">'+choices+'</select></div>'+(disabled?'<p class="muted groupNote">未检测到可用的局域网地址。</p>':"")+'</div>':
    '<div class="groupDetails"><p class="muted groupNote" role="status">'+esc(room.status)+'</p>'+
    (room.url?'<label for="memberUrl">邀请链接</label><div class="groupInvite"><input id="memberUrl" readonly data-user-text value="'+esc(room.url)+'">'+btn("copyRoom","复制链接","flat")+'</div>':"")+'</div>')+
    ((active||names.length)?'<div class="groupDetails groupMembers"><h3>成员</h3><div class="groupMember"><span>'+esc(accountState.account?.name||t("你"))+'</span><small>主持人</small></div>'+names.map(n=>'<div class="groupMember"><span data-user-text>'+esc(n)+'</span><small>曾发言</small></div>').join("")+(names.length?'<p class="muted groupNote">名单来自发言记录，并非实时在线状态。</p>':"")+'</div>':"")+
    (requests.length?'<div class="groupDetails groupRequests"><h3>同事请求</h3>'+requests.map((m,i)=>'<div class="groupRequest"><p data-user-text>'+esc(m.by+" · "+m.text)+'</p><div class="row"><button type="button" data-do="acceptRequest" data-id="'+i+'">纳入要求</button><button type="button" data-do="dismissRequest" data-id="'+i+'">忽略</button></div></div>').join("")+'</div>':"");
  if($("#memberLan")&&addresses.includes(previousAddress))$("#memberLan").value=previousAddress;
  const toggle=$("#enableGroupChat");
  toggle.onchange=async()=>{
    const id=p.id,on=toggle.checked,address=$("#memberLan")?.value;
    toggle.disabled=true;
    try{
      if(drawerSave)await drawerSave();
      while(busy)await new Promise(r=>setTimeout(r,20));
      if(p?.id!==id)throw Error("项目已切换");
      await send(on?{action:"share",id,address}:{action:"unshare",id});
    }catch(e){host.dataset.signature="";refreshGroupSettings();fail(e);}
    finally{if(toggle.isConnected)toggle.disabled=disabled;}
  };
  translateUI();
}
function renderCloudSettings(){
 const box=$("#cloudSettings");if(!box||!p)return;
 const c=p.collaboration||relayState.projects.find(x=>x.localId===p.id);
 const previousEmail=$("#cloudEmail")?.value||"";
 const previousHost=$("#cloudHost")?.value;
 const signature=JSON.stringify([c,accountState.account?.id,relayState.online,p.hostFrozen]);
 if(box.dataset.signature===signature)return;box.dataset.signature=signature;
 if(!c){
  box.innerHTML='<label class="settingRow switchRow"><span>跨网络群聊</span><input class="switch" role="switch" type="checkbox" id="enableCloudChat" '+(!accountState.account?"disabled":"")+'></label><p class="muted groupNote">'+esc(accountState.account?"开启后，受邀请的 Octo 账户可读取聊天并向本机发送项目指令。":"请先登录 Octo 账户")+'</p>';
  $("#enableCloudChat").onchange=async()=>{try{if(drawerSave)await drawerSave();const r=await api({action:"collabEnable",local:p.id});p.collaboration=r.project;await updateCloud();}catch(e){box.dataset.signature="";renderCloudSettings();fail(e);}};
  return;
 }
 const host=c.devices.find(d=>d.id===c.host);
 const transferChoices=c.devices.filter(d=>d.id===c.host||d.online);
 box.innerHTML='<label class="settingRow switchRow"><span>跨网络群聊</span><input class="switch" role="switch" type="checkbox" id="enableCloudChat" checked '+(c.isOwner&&!c.target?"":"disabled")+'></label>'+
 '<div class="groupDetails"><div class="settingRow"><span>主机</span><select id="cloudHost" '+(c.isHost&&!c.target?"":"disabled")+'>'+transferChoices.map(d=>'<option value="'+esc(d.id)+'" '+(d.id===c.host?"selected":"")+'>'+esc(d.name+(d.online?"":" · Offline"))+'</option>').join("")+'</select></div>'+
 '<p class="muted groupNote hostStatusLine"><i class="dot '+(host?.online?"done":"draft")+'"></i>'+esc(host?.online?"主机在线":"主机离线，消息将等待主机上线")+'</p>'+
 (c.target||p.hostFrozen?'<p class="muted groupNote">等待同事确认接管</p>'+(c.isHost?btn("cancelCloudTransfer","取消交接"):c.target===c.localDevice?btn("claimCloudTransfer","接管项目","primary"):""):c.isHost?'<div class="groupActionBlock"><p class="muted groupNote">交接仅同步聊天和计划，需在新 Mac 选择本地文件夹及 Agent，原文件需手动迁移。</p><button type="button" data-do="offerCloudTransfer" id="offerCloudHost" disabled>交接主机</button></div>':"")+
 (c.isOwner?'<div class="groupInvite"><input id="cloudEmail" type="email" placeholder="邀请同事邮箱"><button type="button" data-do="inviteCloud">邀请</button></div>':"")+
 '<div class="groupMembers groupDetails"><div class="groupMembersHead"><h3>成员</h3><div class="row groupMembersActions">'+btn("cloudReceipts","查看指令记录","flat")+(!c.isOwner&&!c.isHost?btn("leaveCloudProject","退出共享项目","flat"):"")+'</div></div>'+c.members.map(m=>'<div class="groupMember"><span data-user-text>'+esc(m.name+" · "+m.email)+'</span><small>'+esc(m.id===c.owner?"主持人":m.accepted?"成员":"待接受")+'</small>'+(c.isOwner&&m.id!==c.owner&&m.id!==host?.account?'<button type="button" data-do="removeCloudMember" data-id="'+esc(m.id)+'">移除</button>':"")+'</div>').join("")+'</div></div>';
 if($("#cloudEmail"))$("#cloudEmail").value=previousEmail;
 if(previousHost&&transferChoices.some(d=>d.id===previousHost))$("#cloudHost").value=previousHost;
 if($("#offerCloudHost")){const update=()=>$("#offerCloudHost").disabled=$("#cloudHost").value===c.host||!$("#cloudHost").value;$("#cloudHost").onchange=update;update();}
 $("#enableCloudChat").onchange=async()=>{try{if(drawerSave)await drawerSave();await api({action:"collabDisable",project:c.id,local:p.remote?undefined:p.id});p.collaboration=null;await updateCloud();}catch(e){box.dataset.signature="";renderCloudSettings();fail(e);}};
 translateUI();
}
async function updateCloud(){
 const r=await api({action:"collabCached"});cacheRelay(r);
 if(p?.remote){const row=relayProject(p.id);if(row)p=remoteShape(row);else{modal.close();home();return;}}
 else if(p){const row=relayState.projects.find(x=>x.localId===p.id);p.collaboration=row||null;}
 sidebar();if(modal.open&&$("#cloudSettings"))renderCloudSettings();if(!modal.open&&p)project();
}
function remoteDetails(){
 dialog('<div class="drawerHeading"><h2>项目详情</h2></div><div id="cloudSettings" class="settingSection groupSettings"></div>');
 modal.classList.add("drawer");modal.querySelector("#form>.row:last-child")?.remove();drawerSave=async()=>{};submit=drawerSave;renderCloudSettings();
}
async function cloudAction(action,data={}){
 const c=p?.collaboration;if(!c)throw Error("请先开启跨网络群聊");
 const r=await api({action,project:c.id,local:p.remote?undefined:p.id,...data});
 if(r.project){relayState.projects=relayState.projects.filter(x=>x.id!==r.project.id);relayState.projects.unshift(r.project);p.collaboration=r.project;}
 await updateCloud();return r;
}
let mobileAnimStop=null,mobileSceneIdx=0;
function stopMobileAnim(){if(mobileAnimStop){try{mobileAnimStop();}catch{}mobileAnimStop=null;}}
function startMobileAmbient(canvas){
  if(!canvas||!canvas.getContext)return ()=>{};
  const ctx=canvas.getContext("2d");if(!ctx)return ()=>{};
  const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const alphabet="0123456789abcdef{}[]()<>+-=/:;_|#$*%&~^";
  const cellW=20,cellH=19;
  const randInt=n=>Math.floor(Math.random()*n);
  const randChar=()=>alphabet[randInt(alphabet.length)];
  let w=0,h=0,dpr=1,colCount=0,rowCount=0,grid=[],streams=[],raf=0,alive=true,lastCheck=0,lastTheme="";
  const makeStream=(c,now,initial)=>{
    const trail=8+randInt(11);
    const stepMs=90+randInt(125);
    const activeStart=initial&&Math.random()<0.66;
    const head=activeStart?randInt(Math.max(1,rowCount+trail))-Math.floor(trail/2):-1;
    const pauseTicks=activeStart?0:(2+randInt(9));
    return {
      c,
      head,
      trail,
      stepMs,
      nextTick:now+randInt(stepMs),
      pauseTicks,
      accent:Math.random()<0.22,
    };
  };
  const initGrid=(now)=>{
    colCount=Math.max(1,Math.ceil(w/cellW));
    rowCount=Math.max(1,Math.ceil(h/cellH));
    grid=Array.from({length:colCount},()=>Array.from({length:rowCount},randChar));
    streams=Array.from({length:colCount},(_,c)=>makeStream(c,now,true));
  };
  const resize=()=>{
    const rect=canvas.getBoundingClientRect();
    dpr=Math.min(window.devicePixelRatio||1,2);
    w=Math.max(320,Math.floor(rect.width));
    h=Math.max(320,Math.floor(rect.height));
    canvas.width=Math.floor(w*dpr);
    canvas.height=Math.floor(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    initGrid(performance.now());
  };
  const step=(now)=>{
    let dirty=false;
    for(const s of streams){
      if(now<s.nextTick)continue;
      dirty=true;
      // Clamp nextTick so returning from a background tab never fast-forwards in a burst
      s.nextTick=now-s.nextTick>s.stepMs*2?now+s.stepMs:s.nextTick+s.stepMs;
      if(s.pauseTicks>0){
        s.pauseTicks-=1;
        if(s.pauseTicks===0){
          s.head=0;
          s.trail=7+randInt(11);
          s.stepMs=95+randInt(126);
          s.accent=Math.random()<0.22;
          if(rowCount>0)grid[s.c][0]=randChar();
        }
        continue;
      }
      s.head+=1;
      if(s.head>=0&&s.head<rowCount){
        grid[s.c][s.head]=randChar();
      }
      // Occasional in-place glyph tick inside the active trail for live terminal feel
      if(Math.random()<0.08&&s.trail>1){
        const r=s.head-1-randInt(s.trail);
        if(r>=0&&r<rowCount)grid[s.c][r]=randChar();
      }
      if(s.head-s.trail>rowCount){
        s.pauseTicks=2+randInt(9);
      }
    }
    return dirty;
  };
  const draw=()=>{
    if(!alive)return;
    const isLight=document.documentElement.dataset.theme==="light";
    lastTheme=isLight?"light":"dark";
    ctx.clearRect(0,0,w,h);
    ctx.font="500 12.5px ui-monospace, SFMono-Regular, Menlo, Monaco, monospace";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    // Subtle sparse static code remnants for depth without cluttering the canvas
    ctx.fillStyle=isLight?"rgba(60, 64, 68, 0.045)":"rgba(218, 224, 220, 0.055)";
    for(let c=0;c<colCount;c++){
      const x=c*cellW+cellW/2;
      const col=grid[c];
      for(let r=0;r<rowCount;r++){
        if(((c*13+r*7)&7)===0){
          ctx.fillText(col[r],x,r*cellH+cellH/2);
        }
      }
    }
    // Discrete cell-snapped stepped streams
    for(const s of streams){
      if(s.pauseTicks>0)continue;
      const x=s.c*cellW+cellW/2;
      const col=grid[s.c];
      const top=Math.max(0,s.head-s.trail);
      const bottom=Math.min(rowCount-1,s.head);
      for(let r=top;r<=bottom;r++){
        const d=s.head-r;
        const y=r*cellH+cellH/2;
        if(d===0){
          ctx.fillStyle=isLight
            ?(s.accent?"rgba(58, 96, 78, 0.42)":"rgba(42, 46, 50, 0.36)")
            :(s.accent?"rgba(170, 204, 190, 0.62)":"rgba(238, 240, 238, 0.56)");
        }else if(d===1){
          ctx.fillStyle=isLight
            ?(s.accent?"rgba(64, 100, 82, 0.28)":"rgba(48, 52, 56, 0.24)")
            :(s.accent?"rgba(160, 192, 178, 0.42)":"rgba(218, 222, 220, 0.38)");
        }else{
          const fade=Math.pow(1-d/(s.trail+1),1.4);
          const alpha=fade*(isLight?0.19:0.30);
          ctx.fillStyle=isLight
            ?(s.accent?`rgba(64, 100, 82, ${alpha})`:`rgba(56, 62, 66, ${alpha})`)
            :(s.accent?`rgba(157, 183, 168, ${alpha})`:`rgba(206, 212, 210, ${alpha})`);
        }
        ctx.fillText(col[r],x,y);
      }
    }
  };
  resize();
  draw();
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>{resize();draw();}):null;
  ro?.observe(canvas);
  if(!reduce){
    const loop=(ts)=>{
      if(!alive)return;
      const curTheme=document.documentElement.dataset.theme==="light"?"light":"dark";
      const themeChanged=curTheme!==lastTheme;
      if(themeChanged||ts-lastCheck>=45){
        lastCheck=ts;
        if(step(ts)||themeChanged)draw();
      }
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
  }
  return ()=>{
    alive=false;
    if(raf)cancelAnimationFrame(raf);
    ro?.disconnect();
  };
}
function phoneMockMarkup(){
  return '<div class="phoneMock" aria-label="Octo 手机端效果预览">'+
    '<div class="phoneNotch" aria-hidden="true"><span></span></div>'+
    '<div class="phoneScreen">'+
      '<div class="phoneStatusBar" aria-hidden="true"><span>9:41</span><span class="phoneSignal"><i></i><i></i><i></i></span></div>'+
      '<div class="phoneViewport">'+
        // Scene 0: Project Overview
        '<section class="phoneSlide isActive" data-phone-slide="0">'+
          '<div class="phTop"><span class="phBrand">'+mark+'<b>Octo</b></span><span class="phLive"><i></i>公网已连接</span></div>'+
          '<div class="phProjList">'+
            '<div class="phProjCard isRunning"><span class="phDot teal"></span><div><b>量化因子研究</b><small>运行中 · 回测第 2 轮</small></div><i class="phSpin"></i></div>'+
            '<div class="phProjCard"><span class="phDot blue"></span><div><b>霍格沃茨官网</b><small>已完成 · 2 项交付</small></div><i class="phCheck">✓</i></div>'+
            '<div class="phProjCard"><span class="phDot amber"></span><div><b>毕业论文综述</b><small>等待你的确认</small></div><i class="phWait">!</i></div>'+
          '</div>'+
          '<div class="phFootPill">电脑负责干活 · 手机随时查看</div>'+
        '</section>'+
        // Scene 1: Chat Control
        '<section class="phoneSlide" data-phone-slide="1">'+
          '<div class="phTop"><span class="phBack">‹ 霍格沃茨官网</span><span class="phTabPill">Chat</span></div>'+
          '<div class="phChat">'+
            '<div class="phMsg mine">把首页配色再柔和一点，核心结论精简成 3 条</div>'+
            '<div class="phMsg ai"><span class="phReceipt">已通知 Core 调整方向</span><p>收到，已转达给 Core。本步收尾后会按莫兰迪色系重新排版并精简摘要。</p></div>'+
          '</div>'+
          '<div class="phComposer"><span>继续发消息或指令<i class="phCaret"></i></span><b>↑</b></div>'+
        '</section>'+
        // Scene 2: Done & Plan
        '<section class="phoneSlide" data-phone-slide="2">'+
          '<div class="phTop"><span class="phBack">‹ 量化因子研究</span><span class="phTabPill">Done · Plan</span></div>'+
          '<div class="phDoneCard"><div class="phDoneHead"><b>阶段进展</b><span>86%</span></div><div class="phBar"><i style="width:86%"></i></div><p>已完成样本外回测与报告，无未来数据泄漏。</p><span class="phFile">research-report.md · 已验收</span></div>'+
          '<div class="phFlow">'+
            '<div class="phNode isDone">防泄漏审查</div>'+
            '<span class="phFlowLine"><i class="phPulse"></i></span>'+
            '<div class="phNode isNow">稳健性检验</div>'+
            '<span class="phFlowLine"></span>'+
            '<div class="phNode">交付报告</div>'+
          '</div>'+
        '</section>'+
      '</div>'+
    '</div>'+
  '</div>'+
  '<div class="phoneSceneDots" role="tablist" aria-label="手机端场景预览">'+
    '<button type="button" role="tab" data-phone-tab="0" class="active" aria-selected="true">项目</button>'+
    '<button type="button" role="tab" data-phone-tab="1" aria-selected="false">对话</button>'+
    '<button type="button" role="tab" data-phone-tab="2" aria-selected="false">成果</button>'+
  '</div>';
}
async function mobilePageView(){
  stopMobileAnim();
  const configured=!!accountState.origin,url=configured?accountState.origin+"/mobile":"",local=url.startsWith("http:");
  const signedIn=!!accountState.account;
  const localRows=localProjects.map(x=>{
    const cloud=relayState.projects.find(r=>r.localId===x.id);
    return {id:x.id,title:x.title,state:x.state,cloud};
  });
  const syncedCount=localRows.filter(x=>x.cloud).length;
  const invitedRows=relayState.projects.filter(x=>!x.isHost||!x.localId);
  page.innerHTML='<div class="mobileStudio mobilePageView">'+
    '<canvas id="mobileAmbientCanvas" class="mobileAmbientCanvas" aria-hidden="true"></canvas>'+
    '<div class="mobileAmbientVignette" aria-hidden="true"></div>'+
    '<div class="mobileStage">'+
      '<div class="mobileLeft">'+
        '<div class="mobileHero">'+
          '<span class="mobileEyebrow">OCTO MOBILE</span>'+
          '<h1 class="mobileHeroTitle">'+(signedIn?'用手机随时指挥项目':'三步连上你的手机')+'</h1>'+
          '<p class="mobileHeroSub">'+(signedIn?'已登录 <span data-user-text>'+esc(accountState.account.email)+'</span> · 外出 4G/5G 也能实时查看与指挥':'电脑留在家里干活，手机在任何网络都能看进度、发指令')+'</p>'+
        '</div>'+
        '<div class="mobileSteps">'+
          // Step 1
          '<section class="mobileStepCard'+(signedIn?' isDone':'')+'">'+
            '<div class="mobileStepHead"><span class="mobileStepNum">'+(signedIn?'✓':'1')+'</span><b>在电脑登录 Octo 账号</b>'+(signedIn?'<button type="button" class="flat mobileStepLink" data-do="syncMobile">刷新</button>':'')+'</div>'+
            (signedIn?'<p class="mobileStepHint" data-user-text>已连接 · '+esc(accountState.account.email)+'</p>':
              '<div class="mobileStepAction"><span class="mobileStepHint">登录后即可安全同步你的项目</span>'+btn("signInAccount","登录 Octo 账号","primary")+'</div>')+
          '</section>'+
          // Step 2
          '<section class="mobileStepCard">'+
            '<div class="mobileStepHead"><span class="mobileStepNum">2</span><b>用手机打开并登录同一账号</b></div>'+
            (configured?
              '<div class="mobileStep2Row">'+
                (!local?'<div id="mobileQr" class="mobileQR" hidden></div>':'')+
                '<div class="mobileStep2Body">'+
                  '<div class="mobileUrlRow"><input id="mobileUrl" readonly data-user-text value="'+esc(url)+'" aria-label="手机网址"></div>'+
                  '<div class="mobileStep2Btns">'+btn("copyMobile","复制网址")+btn("openMobile","浏览器打开","primary")+'</div>'+
                  '<p class="mobileStepHint">'+(local?'当前为本机测试地址，正式使用需 HTTPS 网址。':'推荐用手机相机扫码直达浏览器；微信扫码请点右上角在浏览器打开。')+'</p>'+
                '</div>'+
              '</div>':
              '<div class="mobileStepAction"><span class="mobileStepHint">尚未配置账户服务地址</span>'+btn("accountConfigDialog","配置账户服务","primary")+'</div>')+
          '</section>'+
          // Step 3
          '<section class="mobileStepCard">'+
            '<div class="mobileStepHead"><span class="mobileStepNum">3</span><b>选择要同步到手机的项目</b><span class="mobileCountPill">'+syncedCount+' / '+localRows.length+'</span>'+(signedIn?'<div class="mobileBulkLinks">'+btn("enableAllMobile","全开","flat")+btn("disableAllMobile","全关","flat")+'</div>':'')+'</div>'+
            (signedIn?'<label class="mobileAutoRow"><span>新项目自动同步</span><input class="switch" type="checkbox" role="switch" id="mobileAutoSync" '+(relayState.autoSync!==false?'checked ':'')+'aria-label="自动同步我的项目到手机"></label>':'')+
            (localRows.length?'<div class="mobileProjectList">'+localRows.map(x=>'<label class="mobileProjRow"><span class="mobileProjDot" style="background:'+(avatarColors[avatarFor(x).color]||avatarColors.teal)+'"></span><b data-user-text>'+esc(x.title)+'</b><small>'+(x.cloud?'已同步':'未同步')+'</small><input class="switch" type="checkbox" role="switch" data-mobile-toggle="'+esc(x.id)+'" '+(x.cloud?'checked ':'')+(!signedIn?'disabled ':'')+'aria-label="'+esc(x.title)+'"></label>').join("")+'</div>':'<p class="mobileStepHint">还没有项目，新建后会自动出现在这里。</p>')+
            (invitedRows.length?'<p class="mobileStepHint" style="margin-top:8px">另含 '+invitedRows.length+' 个共享项目</p>':'')+
          '</section>'+
        '</div>'+
      '</div>'+
      '<div class="mobileRight">'+phoneMockMarkup()+'</div>'+
    '</div>'+
  '</div>';

  // Wire toggles
  const autoBox=$("#mobileAutoSync");
  if(autoBox){
    autoBox.onchange=async()=>{
      const on=autoBox.checked;autoBox.disabled=true;
      try{cacheRelay(await api({action:"collabAutoSync",enabled:on}));sidebar();await mobilePageView();toast(on?"已开启新项目自动同步":"已暂停自动同步");}
      catch(e){autoBox.checked=!on;fail(e);}
      finally{if(autoBox.isConnected)autoBox.disabled=false;}
    };
  }
  page.querySelectorAll("[data-mobile-toggle]").forEach(el=>{
    el.onchange=async()=>{
      const localId=el.dataset.mobileToggle,on=el.checked;
      el.disabled=true;
      try{
        if(on){await api({action:"collabEnable",local:localId});toast("已同步到手机");}
        else{const cloud=relayState.projects.find(r=>r.localId===localId);if(cloud)await api({action:"collabDisable",project:cloud.id,local:localId});toast("已取消同步");}
        cacheRelay(await api({action:"collabCached"}));sidebar();await mobilePageView();
      }catch(e){el.checked=!on;fail(e);}
      finally{if(el.isConnected)el.disabled=!accountState.account;}
    };
  });

  // Wire animated phone preview scenes
  const slides=[...page.querySelectorAll("[data-phone-slide]")];
  const tabs=[...page.querySelectorAll("[data-phone-tab]")];
  const setScene=idx=>{
    mobileSceneIdx=((idx%slides.length)+slides.length)%slides.length;
    slides.forEach((el,i)=>el.classList.toggle("isActive",i===mobileSceneIdx));
    tabs.forEach((el,i)=>{el.classList.toggle("active",i===mobileSceneIdx);el.setAttribute("aria-selected",String(i===mobileSceneIdx));});
  };
  setScene(mobileSceneIdx);
  tabs.forEach(btnEl=>btnEl.onclick=()=>{setScene(Number(btnEl.dataset.phoneTab));restartCycle();});
  let cycleTimer=0;
  const restartCycle=()=>{
    if(cycleTimer)clearInterval(cycleTimer);
    if(!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){
      cycleTimer=setInterval(()=>setScene(mobileSceneIdx+1),4200);
    }
  };
  restartCycle();

  // Start original digital-ocean ambient canvas
  const stopCanvas=startMobileAmbient($("#mobileAmbientCanvas"));
  mobileAnimStop=()=>{stopCanvas();if(cycleTimer)clearInterval(cycleTimer);};

  // Load native macOS QR code when available
  if(configured&&!local&&desk){
    const box=$("#mobileQr");
    try{
      const data=await desk.postMessage({action:"mobileQR",url});
      if(box?.isConnected&&typeof data==="string"&&/^[A-Za-z0-9+/=]+$/.test(data)){
        const img=document.createElement("img");img.src="data:image/png;base64,"+data;img.alt="手机扫码打开";box.append(img);box.hidden=false;
      }
    }catch{}
  }
}
async function mobileAccess(){
  if(!accountState.origin){try{accountState=await api({action:"accountStatus"});renderAccount();}catch{}}
  await navigate("mobileAccess");
  if(accountState.account){api({action:"collabSync"}).then(r=>{cacheRelay(r);sidebar();if(railView==="mobileAccess")mobilePageView();}).catch(()=>{});}
}
const actions = {
  mobileAccess,
  syncMobile:async()=>{cacheRelay(await api({action:"collabSync"}));sidebar();if(railView==="mobileAccess")await mobilePageView();},
  enableAllMobile:async()=>{cacheRelay(await api({action:"collabEnableAll"}));sidebar();await mobilePageView();toast("已开启全部项目的手机远程");},
  disableAllMobile:async()=>{cacheRelay(await api({action:"collabDisableAll"}));sidebar();await mobilePageView();toast("已关闭全部项目的手机远程");},
  openMobileProject:async id=>{await navigate("projects");await actions.open(id);},
  copyMobile:async()=>{const url=$("#mobileUrl")?.value;if(!url)return;const field=$("#mobileUrl");field.select();try{await navigator.clipboard.writeText(url);toast("已复制链接");}catch{if(document.execCommand("copy"))toast("已复制链接");else toast("链接已选中，按 ⌘C 复制");}},
  openMobile:async()=>{const url=$("#mobileUrl")?.value;if(!url)return;if(desk){if(!await desk.postMessage({action:"openMobile",url}))throw Error("无法打开手机工作台");}else window.open(url,"_blank","noopener,noreferrer");},
  resetFont:async()=>{await savePrefs({font:100});await renderPreferences();},
  about, checkUpdate, userMenu, preferencesPage,
  skills:()=>navigate("skills"),
  setSkillFilter:id=>{skillFilter=id||"curated";skillsSidebar();renderSkillsPage();},
  refreshSkills:async()=>{
    try{const r=await api({action:"skillsList"});skillsCatalog=r.skills||[];skillCategories=r.categories||[];skillsSidebar();renderSkillsPage();toast(prefs.language==="en"?"Refreshed local skills":"已刷新本机技能");}catch(e){fail(e);}
  },
  removeNewSkill:id=>{newSkillIds=newSkillIds.filter(x=>x!==id);refreshNewSkillsStrip();},
  useSkillNew:async id=>{
    if(!id)return;
    newSkillIds=[id];
    if(modal.open)modal.close();
    railView="projects";returnProjectId=null;homeNodes=null;
    home();
    toast(prefs.language==="en"?"Skill mounted to new project":"已挂载到新建项目，填写名称后即可创建");
  },
  viewSkill:id=>{
    const s=skillsCatalog.find(x=>x.id===id);if(!s)return;
    const en=prefs.language==="en",L=(zh,enText)=>en?enText:zh;
    const name=en?(s.nameEn||s.name):s.name;
    const isCustom=["custom","imported"].includes(s.source);
    dialog('<div class="skillDetailHead"><div><h2 data-user-text>'+esc(name)+'</h2><div class="row" style="margin-top:6px"><span class="skillSourceBadge '+(s.source==="curated"?"isCurated":s.source==="local"?"isLocal":"isCustom")+'">'+esc(s.sourceLabel||s.source)+'</span><span class="skillCatTag">'+esc(skillCategoryName(s.category))+'</span></div></div></div>'+
      (s.when?'<div class="skillDetailBlock"><b>'+esc(t("适用时机"))+'</b><p class="muted" data-user-text>'+esc(s.when)+'</p></div>':"")+
      '<div class="skillDetailBlock"><b>'+esc(t("执行规范"))+'</b><div class="skillPreviewBox">'+prose(s.instructions||"")+'</div></div>'+
      (s.criteria?.length?'<div class="skillDetailBlock"><b>'+esc(t("验收标准"))+'</b><ul>'+s.criteria.map(c=>'<li data-user-text>'+esc(c)+'</li>').join("")+'</ul></div>':"")+
      (s.originUrl?'<p class="muted" style="font-size:12px" data-user-text>'+esc(s.originUrl)+'</p>':""));
    const row=modal.querySelector("#form > .row:last-child");
    if(row){
      row.innerHTML=(isCustom?'<button type="button" class="flat danger" data-do="deleteSkill" data-id="'+esc(s.id)+'">'+esc(t("删除"))+'</button><button type="button" data-do="openSkillEditor" data-id="'+esc(s.id)+'">'+esc(L("编辑","Edit"))+'</button>':"")+
        '<button type="button" data-do="useSkillNew" data-id="'+esc(s.id)+'" class="primary">'+esc(t("用此新建项目"))+'</button>'+
        '<button type="button" data-do="close" class="flat">'+esc(t("关闭"))+'</button>';
    }
    submit=()=>{};
  },
  deleteSkill:async id=>{
    if(!confirm(prefs.language==="en"?"Delete this custom skill?":"确定删除这个自定义技能？"))return;
    const r=await api({action:"skillDelete",skillId:id});
    skillsCatalog=r.skills||[];
    newSkillIds=newSkillIds.filter(x=>x!==id);
    modal.close();
    if(railView==="skills"){skillsSidebar();renderSkillsPage();}
    toast(prefs.language==="en"?"Skill deleted":"已删除技能");
  },
  openSkillEditor:id=>{
    const existing=id?skillsCatalog.find(x=>x.id===id&&["custom","imported"].includes(x.source)):null;
    const en=prefs.language==="en",L=(zh,enText)=>en?enText:zh;
    const cats=skillCategories.length?skillCategories:[{id:"research",label:"研究与论文",labelEn:"Research"},{id:"quant",label:"量化与数据",labelEn:"Quant & Data"},{id:"design",label:"网页与设计",labelEn:"Web & Design"},{id:"engineering",label:"软件开发",labelEn:"Engineering"},{id:"writing",label:"写作与汇报",labelEn:"Writing"},{id:"other",label:"通用技能",labelEn:"General"}];
    dialog('<h2>'+esc(existing?L("编辑技能","Edit skill"):t("新建技能"))+'</h2>'+
      '<label for="skName">'+esc(L("技能名称","Name"))+'</label><input id="skName" maxlength="60" value="'+esc(existing?.name||"")+'" placeholder="'+esc(L("例如：周报精简助手","e.g. Concise weekly brief"))+'">'+
      '<label for="skCat">'+esc(L("分类","Category"))+'</label><select id="skCat">'+cats.map(c=>'<option value="'+esc(c.id)+'" '+(existing?.category===c.id?"selected":"")+'>'+esc(en?c.labelEn:c.label)+'</option>').join("")+'</select>'+
      '<label for="skDesc">'+esc(L("一句话简介","Short description"))+'</label><input id="skDesc" maxlength="200" value="'+esc(existing?.desc||"")+'" placeholder="'+esc(L("这个技能能帮你做成什么","What this skill helps accomplish"))+'">'+
      '<label for="skWhen">'+esc(L("适用时机（可选）","When to use (optional)"))+'</label><input id="skWhen" maxlength="200" value="'+esc(existing?.when||"")+'" placeholder="'+esc(L("例如：每周五整理项目进展时","e.g. Writing Friday status updates"))+'">'+
      '<label for="skBody">'+esc(L("执行规范","Instructions"))+'</label><textarea id="skBody" rows="6" maxlength="12000" placeholder="'+esc(L("写下希望 Agent 遵循的步骤、风格和禁忌…","Write steps, style guidelines, and constraints…"))+'">'+esc(existing?.instructions||"")+'</textarea>'+
      '<label for="skCriteria">'+esc(L("验收标准（每行一条，可选）","Acceptance criteria (one per line, optional)"))+'</label><textarea id="skCriteria" rows="3" maxlength="2000">'+esc((existing?.criteria||[]).join("\n"))+'</textarea>');
    submit=async()=>{
      const payload={
        ...(existing?{id:existing.id,source:existing.source}:{}),
        name:$("#skName").value.trim(),
        category:$("#skCat").value,
        desc:$("#skDesc").value.trim(),
        when:$("#skWhen").value.trim(),
        instructions:$("#skBody").value.trim(),
        criteria:$("#skCriteria").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),
      };
      const r=await api({action:"skillSave",skill:payload});
      skillsCatalog=r.skills||skillsCatalog;
      modal.close();
      if(railView==="skills"){skillsSidebar();renderSkillsPage();}
      toast(existing?L("已更新技能","Skill updated"):L("已创建并启用技能","Skill created and enabled"));
    };
  },
  openSkillImport:()=>{
    const en=prefs.language==="en",L=(zh,enText)=>en?enText:zh;
    let mode="github",previewData=null;
    dialog('<h2>'+esc(t("导入 Skill"))+'</h2>'+
      '<div class="importTabs"><button type="button" id="impTabGh" class="active">GitHub 链接</button><button type="button" id="impTabLocal">本地文件 / 文件夹</button></div>'+
      '<div id="impGhPane"><label for="impUrl">GitHub 链接（支持仓库 / blob / tree / raw）</label><input id="impUrl" type="url" placeholder="https://github.com/owner/repo/blob/main/SKILL.md"></div>'+
      '<div id="impLocalPane" hidden><label for="impPath">本地路径（SKILL.md 或包含它的文件夹）</label><div class="groupInvite"><input id="impPath" placeholder="/path/to/skill">'+(desk?'<button type="button" id="impBrowse">选择…</button>':"")+'</div></div>'+
      '<div class="row" style="margin-top:10px"><button type="button" id="impPreviewBtn">'+esc(t("读取并预览"))+'</button></div>'+
      '<div id="impResult" hidden></div>');
    const confirmBtn=modal.querySelector("#form > .row:last-child button.primary");
    if(confirmBtn){confirmBtn.textContent=t("确认安装并启用");confirmBtn.disabled=true;}
    const setTab=k=>{
      mode=k;
      $("#impTabGh").classList.toggle("active",k==="github");
      $("#impTabLocal").classList.toggle("active",k==="local");
      $("#impGhPane").hidden=k!=="github";
      $("#impLocalPane").hidden=k!=="local";
    };
    $("#impTabGh").onclick=()=>setTab("github");
    $("#impTabLocal").onclick=()=>setTab("local");
    if($("#impBrowse"))$("#impBrowse").onclick=async()=>{
      try{const path=await desk.postMessage({action:"pickSkill"});if(path)$("#impPath").value=path;}catch(e){fail(e);}
    };
    $("#impPreviewBtn").onclick=async()=>{
      const btnEl=$("#impPreviewBtn");btnEl.disabled=true;
      try{
        const payload=mode==="github"?{action:"skillImportPreview",url:$("#impUrl").value.trim()}:{action:"skillImportPreview",path:$("#impPath").value.trim()};
        previewData=await api(payload);
        const box=$("#impResult");box.hidden=false;
        const warnHtml=previewData.warnings?.length?'<div class="skillWarnBanner">'+previewData.warnings.map(w=>'<p>'+esc(w)+'</p>').join("")+'</div>':"";
        box.innerHTML=warnHtml+'<div class="skillDetailBlock"><b data-user-text>'+esc(previewData.name)+'</b><p class="muted" data-user-text>'+esc(previewData.desc||"")+'</p><div class="skillPreviewBox">'+prose(previewData.instructions||"")+'</div></div>';
        if(confirmBtn)confirmBtn.disabled=false;
        $("#invalid").hidden=true;
      }catch(e){previewData=null;if(confirmBtn)confirmBtn.disabled=true;fail(e);}
      finally{if(btnEl.isConnected)btnEl.disabled=false;}
    };
    submit=async()=>{
      if(!previewData)throw Error(L("请先点击读取并预览","Please load a preview first"));
      const r=await api({action:"skillSave",skill:{name:previewData.name,category:previewData.category,desc:previewData.desc,when:previewData.when,instructions:previewData.instructions,source:"imported",originUrl:previewData.originUrl||""}});
      skillsCatalog=r.skills||skillsCatalog;
      modal.close();
      skillFilter="mine";
      if(railView==="skills"){skillsSidebar();renderSkillsPage();}
      toast(L("已安装并启用技能","Skill installed and enabled"));
    };
  },
  installUpdate:async()=>{
    const btnEl=document.querySelector('[data-do="installUpdate"]');
    const status=$("#aboutStatus");
    if(btnEl)btnEl.disabled=true;
    if(status)status.textContent=prefs.language==="en"?"Downloading and verifying SHA256…":"正在下载并校验安装包…";
    try{
      const res=await api({action:"installUpdate"});
      if(res.needsNativeApply&&desk){
        if(status)status.textContent=prefs.language==="en"?"Verified! Applying update and restarting…":"校验通过！正在自动安装并重启 Octo…";
        await desk.postMessage({action:"applyUpdate",zipPath:res.filePath});
      }else if(res.restarting){
        if(status)status.textContent=res.message||"已启动安装向导。";
      }else{
        toast(prefs.language==="en"?"Verified update ready at "+res.filePath:"更新包已校验并下载至："+res.filePath);
        if(status)status.textContent="已校验下载："+res.filePath;
      }
    }catch(e){
      if(status)status.textContent=(prefs.language==="en"?"Update failed: ":"更新失败：")+e.message;
      fail(e);
    }finally{if(btnEl?.isConnected)btnEl.disabled=false;}
  },
  openApiSetup:async()=>{settingsTab="agents";await navigate("preferences");},
  dismissUpdate:async()=>{
    if(!updateInfo?.publicLatest)return;
    try{await savePrefs({dismissedUpdate:updateInfo.publicLatest});}catch{}
    renderUpdateBanner();
  },
  applyUpdateNow:async()=>{
    if(updateBusy||!updateInfo?.publicLatest)return;
    const running=runningLocalCount();
    if(running&&!confirm(prefs.language==="en"
      ?running+" project(s) are still running. Updating restarts Octo and interrupts them. Continue?"
      :"还有 "+running+" 个项目正在运行，更新会重启 Octo 并中断它们。确定继续吗？"))return;
    updateBusy=true;
    const en=prefs.language==="en";
    const setPhase=t=>{updatePhase=t;renderUpdateBanner();};
    try{
      setPhase(en?"Downloading and verifying SHA256…":"正在下载并校验安装包…");
      const res=await api({action:"installUpdate"});
      if(res.needsNativeApply&&desk){
        setPhase(en?"Verified. Installing and restarting Octo…":"校验通过，正在安装并重启 Octo…");
        await desk.postMessage({action:"applyUpdate",zipPath:res.filePath});
        setPhase(en?"Restarting…":"正在重启…");
      }else if(res.restarting){
        setPhase(res.message||(en?"Installer started.":"已启动安装向导。"));
      }else{
        updatePhase="";
        updateBusy=false;
        renderUpdateBanner();
        toast(en?"Verified update saved to "+res.filePath:"更新包已校验并下载至："+res.filePath);
      }
    }catch(e){
      updatePhase="";updateBusy=false;renderUpdateBanner();
      toast((en?"Update failed: ":"更新失败：")+e.message);
    }
  },  refreshAgentsHome:async()=>{probeStates.clear();await send({action:"get",refreshAgents:true});home();toast(agents.some(a=>a.ready)?(prefs.language==="en"?"Local AI tools detected!":"已检测到本机 AI 工具！"):(prefs.language==="en"?"No CLI tools found yet. Try configuring an API key.":"暂未检测到本机命令行，可直接配置 API Key。"));},
  quickExample:()=>{
    if($("#titleNew"))$("#titleNew").value=prefs.language==="en"?"Personal portfolio demo":"个人展示网站示例";
    if($("#goal"))$("#goal").value=prefs.language==="en"?"Create a clean, responsive portfolio homepage with dark/light toggle.":"制作一个简洁、有设计感的个人作品集主页，支持深浅色切换和移动端自适应。";
    const sel=$("#playbookSelect");if(sel&&[...sel.options].some(o=>o.value==="web-build"))sel.value="web-build";
    $("#titleNew")?.focus();
    toast(prefs.language==="en"?"Sample project filled. Click Create project!":"已填入示例项目，点击「创建项目」即可体验。");
  },
  editApiProvider:id=>{
    const pr=apiProvidersList.find(x=>x.id===id);if(!pr)return;
    const en=prefs.language==="en";
    dialog('<h2>'+esc(pr.name)+'</h2><p class="muted">'+esc(en?"Stored locally with 0600 permissions. Keys are never sent to cloud or GitHub.":"密钥仅保存在本机（0600 权限），绝不会上传云端或仓库。")+'</p><label for="provBase">'+(en?"Base URL":"接口地址")+'</label><input id="provBase" type="url" value="'+esc(pr.base||"")+'" placeholder="https://api.example.com/v1"><label for="provKey">API Key</label><input id="provKey" type="password" autocomplete="off" placeholder="'+esc(pr.configured?(en?"Leave blank to keep "+pr.keyHint:"留空保留当前密钥 "+pr.keyHint):(en?"Paste your API key":"输入 API Key"))+'"><label for="provModels">'+(en?"Models (comma separated)":"可用模型（逗号分隔，可留空用默认）")+'</label><input id="provModels" value="'+esc((pr.models||[]).join(", "))+'"><label for="provDefault">'+(en?"Default model":"默认模型")+'</label><input id="provDefault" value="'+esc(pr.defaultModel||"")+'">');
    submit=async()=>{
      const models=$("#provModels").value.split(/[,，]/).map(s=>s.trim()).filter(Boolean);
      const r=await api({action:"saveApiProvider",provider:{id,base:$("#provBase").value.trim(),key:$("#provKey").value.trim(),models,defaultModel:$("#provDefault").value.trim()}});
      if(r.agents)agents=r.agents;
      apiProvidersList=r.providers||[];
      modal.close();
      toast(en?"API provider saved":"已保存 API 配置");
      if(railView==="preferences")await renderRuntimeSettings();
    };
  },
  testApiProvider:async id=>{
    toast(prefs.language==="en"?"Testing API connection…":"正在测试 API 连接…");
    const r=await api({action:"testApiProvider",providerId:id});
    toast(r.ok?(prefs.language==="en"?"Connected! ":"连接成功！"+(r.model?" · "+r.model:"")):(r.error||"连接失败"));
  },
  deleteApiProvider:async id=>{
    const r=await api({action:"deleteApiProvider",providerId:id});
    if(r.agents)agents=r.agents;
    toast(prefs.language==="en"?"Provider removed":"已移除该 API 配置");
    if(railView==="preferences")await renderRuntimeSettings();
  },
  openMcpModal:()=>{
    const en=prefs.language==="en";
    dialog('<h2>'+esc(en?"Add MCP Tool":"添加外部工具（MCP）")+'</h2><p class="muted">'+esc(en?"Supports local stdio command or remote HTTP URL. Secret env values are redacted in UI.":"支持本地命令行（stdio）或远程 HTTP 服务。")+'</p><label for="mcpName">'+(en?"Name":"名称")+'</label><input id="mcpName" maxlength="60" placeholder="filesystem / search"><label for="mcpCmd">'+(en?"Command or HTTP URL":"启动命令或 HTTP 地址")+'</label><input id="mcpCmd" placeholder="npx -y @modelcontextprotocol/server-filesystem /path"><label for="mcpArgs">'+(en?"Extra args (space separated, optional)":"额外参数（空格分隔，可选）")+'</label><input id="mcpArgs" placeholder="">');
    submit=async()=>{
      const name=$("#mcpName").value.trim(),raw=$("#mcpCmd").value.trim();
      if(!name||!raw)throw Error(en?"Please fill name and command/URL":"请填写名称和命令或地址");
      const isUrl=/^https?:\/\//i.test(raw);
      const args=$("#mcpArgs").value.trim()?$("#mcpArgs").value.trim().split(/\s+/):[];
      await api({action:"mcpSave",server:isUrl?{name,url:raw}:{name,command:raw,args}});
      modal.close();
      toast(en?"MCP tool added":"已添加 MCP 工具");
      if(railView==="preferences")await renderRuntimeSettings();
    };
  },
  deleteMcp:async id=>{
    await api({action:"mcpDelete",serverId:id});
    toast(prefs.language==="en"?"MCP tool deleted":"已删除 MCP 工具");
    if(railView==="preferences")await renderRuntimeSettings();
  },
  saveAsPlaybook:()=>{
    if(!p?.workflow)return;
    const en=prefs.language==="en";
    dialog('<h2>'+esc(t("存为我的模板"))+'</h2><p class="muted">'+esc(en?"Save this project's workflow, criteria, and guidance for reuse on new projects.":"将当前项目的流程图、验收标准和推进思路保存为可复用模板。")+'</p><label for="pbName">'+(en?"Template name":"模板名称")+'</label><input id="pbName" maxlength="60" value="'+esc(p.title)+'"><label for="pbDesc">'+(en?"Short description":"一句话说明")+'</label><input id="pbDesc" maxlength="160" value="'+esc(p.description||"")+'">');
    submit=async()=>{
      const name=$("#pbName").value.trim();
      if(!name)throw Error(en?"Name required":"请填写模板名称");
      const r=await api({action:"savePlaybook",projectId:p.id,name,desc:$("#pbDesc").value.trim()});
      playbooksList=r.playbooks||playbooksList;
      modal.close();
      toast(en?"Template saved":"已存为我的模板");
    };
  },
  unlinkRef:async refId=>{
    if(!p?.id)return;
    const r=await api({action:"unlinkRef",id:p.id,refId});
    p.linkedRefs=r.linkedRefs||[];
    project();
    toast(prefs.language==="en"?"Reference removed":"已移除只读引用");
  },
  restoreSnapshot:async snapshotId=>{
    if(!p?.id||!snapshotId)return;
    const msg=prefs.language==="en"?"Restore workspace files to before this step? Current files will be backed up first.":"确认恢复到这一版改动之前的文件状态？当前文件会自动先留一份备份。";
    if(!confirm(msg))return;
    const r=await api({action:"restoreSnapshot",id:p.id,snapshotId});
    toast(prefs.language==="en"?"Restored previous version":"已恢复到之前版本（已自动留存备份）");
    await send({action:"get",id:p.id});
    return r;
  },
  previewFile:async filePath=>{
    if(!p?.id||!filePath)return;
    const data=await api({action:"previewFile",id:p.id,path:filePath});
    $("#previewModal")?.remove();
    const en=prefs.language==="en";
    const dlg=document.createElement("dialog");
    dlg.id="previewModal";
    dlg.className="previewModal";
    let bodyHtml="";
    if(data.kind==="html"){
      bodyHtml='<iframe class="previewFrame" sandbox="allow-scripts" title="'+esc(data.name)+'"></iframe>';
    }else if(data.kind==="markdown"){
      bodyHtml='<div class="previewProse">'+prose(data.content||"")+(data.truncated?'<p class="muted">'+esc(en?"File truncated for preview.":"文件较长，已截断显示。")+'</p>':'')+'</div>';
    }else if(data.kind==="csv"){
      const rows=data.rows||[];
      bodyHtml='<div class="previewTableWrap"><table class="previewTable">'+(rows.length?'<thead><tr>'+rows[0].map(c=>'<th>'+esc(c)+'</th>').join("")+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join("")+'</tr>').join("")+'</tbody>':'')+'</table>'+(data.truncated?'<p class="muted">'+esc(en?"Showing first 120 rows.":"仅预览前 120 行。")+'</p>':'')+'</div>';
    }else if(data.kind==="image"){
      bodyHtml='<div class="previewImageWrap"><img src="'+esc(data.dataUrl)+'" alt="'+esc(data.name)+'"></div>';
    }else if(data.kind==="pdf"){
      bodyHtml='<iframe class="previewFrame previewPdf" src="'+esc(data.dataUrl)+'" title="'+esc(data.name)+'"></iframe>';
    }else if(data.kind==="code"){
      bodyHtml='<pre class="previewCode"><code>'+esc(data.content||"")+'</code></pre>'+(data.truncated?'<p class="muted">'+esc(en?"File truncated for preview.":"文件较长，已截断显示。")+'</p>':'');
    }else{
      bodyHtml='<div class="previewBinary"><p>'+esc(en?"This file type can't be previewed inline.":"该文件类型暂不支持直接预览。")+'</p><button type="button" class="primary" data-preview-reveal="1">'+esc(t("在访达中打开"))+'</button></div>';
    }
    dlg.innerHTML='<div class="previewHeader"><div class="previewTitleWrap"><strong data-user-text>'+esc(data.name)+'</strong><small data-user-text>'+esc(data.path)+'</small></div><div class="row"><button type="button" class="flat" data-preview-reveal="1">'+esc(t("在访达中打开"))+'</button><button type="button" class="flat previewCloseBtn" aria-label="'+esc(t("关闭"))+'">×</button></div></div>'+
      '<div class="previewBody" tabindex="0">'+bodyHtml+'</div>'+
      '<div class="previewAnnotBar"><div class="previewSelChip" id="previewSelChip" hidden><span id="previewSelText"></span><button type="button" id="previewSelClear" aria-label="'+esc(t("清除"))+'">×</button></div><div class="previewAnnotRow"><input id="previewAnnotInput" type="text" maxlength="1000" placeholder="'+esc(en?"Leave revision feedback on this deliverable…":"对这份成果留条修改意见…")+'"><button type="button" class="primary" id="previewAnnotSend">'+esc(en?"Send feedback":"发送修改意见")+'</button></div></div>';
    if(data.kind==="html"){
      dlg.querySelector(".previewFrame").srcdoc=data.content||"";
    }
    let selectedQuote="";
    const captureSelection=()=>{
      try{
        const s=window.getSelection()?.toString().trim().replace(/\s+/g," ").slice(0,220)||"";
        if(s&&dlg.contains(window.getSelection().anchorNode)){
          selectedQuote=s;
          dlg.querySelector("#previewSelText").textContent="“"+(s.length>70?s.slice(0,70)+"…":s)+"”";
          dlg.querySelector("#previewSelChip").hidden=false;
        }
      }catch{}
    };
    dlg.querySelector(".previewBody").addEventListener("mouseup",captureSelection);
    dlg.querySelector("#previewSelClear").onclick=()=>{selectedQuote="";dlg.querySelector("#previewSelChip").hidden=true;};
    dlg.querySelector(".previewCloseBtn").onclick=()=>dlg.close();
    dlg.querySelectorAll("[data-preview-reveal]").forEach(el=>el.onclick=()=>actions.fileReveal(data.path));
    const sendAnnot=async()=>{
      const note=dlg.querySelector("#previewAnnotInput").value.trim();
      if(!note&&!selectedQuote){dlg.querySelector("#previewAnnotInput").focus();return;}
      const msg=(en?`Regarding deliverable "${data.name}"`:`针对成果「${data.name}」`)+(selectedQuote?(en?` (excerpt: "${selectedQuote}")`:`（引用：「${selectedQuote}」）：`):"：")+(note||(en?"Please review and refine this section.":"请帮我检查并改进这一处。"));
      dlg.close();
      tab="chat";project();
      await send({action:"chat",text:msg,ask:true});
    };
    dlg.querySelector("#previewAnnotSend").onclick=()=>sendAnnot().catch(fail);
    dlg.querySelector("#previewAnnotInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing&&e.keyCode!==229){e.preventDefault();sendAnnot().catch(fail);}});
    dlg.addEventListener("close",()=>dlg.remove(),{once:true});
    dlg.addEventListener("click",e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();}});
    document.body.append(dlg);
    dlg.showModal();
  },
  openReleases:async()=>{const url="https://github.com/DavideLeee/Octo/releases";if(desk)await desk.postMessage({action:"openReleases"});else window.open(url,"_blank","noopener,noreferrer");},
  openWebsite:async()=>{const url="https://octodesk.cn";if(desk)await desk.postMessage({action:"openWebsite"});else window.open(url,"_blank","noopener,noreferrer");},
  runtimeFolder:async()=>{let path=desk?await desk.postMessage({action:"folder"}):prompt("Absolute folder path");if(path){runtimePrefs=(await api({action:"runtimePreferences",patch:{defaultFolder:path}})).preferences;await renderRuntimeSettings();}},
  clearRuntimeFolder:async()=>{runtimePrefs=(await api({action:"runtimePreferences",patch:{defaultFolder:""}})).preferences;await renderRuntimeSettings();},
  settingsTab:async id=>{settingsTab=id;await renderPreferences();},
  setTheme:async id=>{await savePrefs({theme:id});await renderPreferences();},
  accountConfigDialog,
  accountProfile,
  loadRemoteHistory:async()=>{const id=p.id,before=p.chat[0]?.seq;const r=await api({action:"collabHistory",project:id,before});remoteHistory.set(id,[...(remoteHistory.get(id)||[]),...r.messages]);if(p?.id===id&&p.remote){p=remoteShape(p.collaboration);project();if($("#feed"))$("#feed").scrollTop=0;}},
  cloudReceipts:async()=>{const r=await api({action:"collabReceipts",project:p.collaboration.id});dialog('<h2>指令记录</h2>'+((r.receipts||[]).map(x=>'<p>'+esc(x.action+" · "+x.status+" · "+(x.receipt||""))+'</p>').join("")||'<p class="muted">暂无指令</p>'));},
  acceptCloudInvite:async()=>{await cloudAction("collabAccept");},
  declineCloudInvite:async()=>{await api({action:"collabDecline",project:p.id});home();await updateCloud();},
  leaveCloudProject:async()=>{const id=p.collaboration.id;await api({action:"collabLeave",project:id});remoteHistory.delete(id);modal.close();home();await updateCloud();toast("已退出共享项目");},
  inviteCloud:async()=>{const email=$("#cloudEmail").value.trim();if(!email)throw Error("请输入同事的 Octo 邮箱");await cloudAction("collabInvite",{email});if($("#cloudEmail"))$("#cloudEmail").value="";},
  removeCloudMember:id=>cloudAction("collabRemove",{account:id}),
  offerCloudTransfer:()=>cloudAction("collabOffer",{target:$("#cloudHost").value}),
  cancelCloudTransfer:()=>cloudAction("collabCancelTransfer"),
  claimCloudTransfer:async()=>{
    const cloud=p.collaboration.id;
    if(!desk)throw Error("请在 Mac 桌面应用中接管项目");
    const folder=await desk.postMessage({action:"folder"});if(!folder)return;
    dialog('<h2>接管项目</h2><p class="muted">原主机文件不会自动迁移。请选择本机 Agent，接管后从聊天和计划重新验收。</p>'+picker());
    submit=async()=>{const agent=$("#agent").value;if(!agent)throw Error("请选择本机 Agent");const r=await api({action:"collabClaim",project:cloud,folder,agent});await updateCloud();await send({action:"get",id:r.local});};
  },
  signInAccount:startAccountSignIn,
  signOutAccount,
  reopenSignIn:()=>signInWait?openAccountBrowser(signInWait.url):undefined,
  cancelSignIn:cancelAccountSignIn,
  projectMenu:id=>{const b=[...document.querySelectorAll("#list .projectMore")].find(el=>el.dataset.id===id);if(b){const r=b.getBoundingClientRect();projectMenu(id,r.right,r.bottom);}},
  shareProject:async id=>{hideMenu();if(railView!=="projects")await navigate("projects");await actions.open(id);actions.details();$("#groupSettings")?.scrollIntoView({block:"center"});},
  browserProject:async id=>{hideMenu();const r=await api({action:"browserTranscript",id});if(desk){if(!await desk.postMessage({action:"openTranscript",path:r.path}))throw Error("无法打开浏览器");}else{const url=URL.createObjectURL(new Blob([r.html],{type:"text/html"}));window.open(url,"_blank","noopener");}},
  pinProject:id=>{hideMenu();return metaProject(id,{pin:!list.find(x=>x.id===id)?.pin});},
  unreadProject:id=>{hideMenu();return metaProject(id,{unread:!list.find(x=>x.id===id)?.unread});},
  renameProject:id=>{hideMenu();dialog('<h2>'+esc(t("重命名项目"))+'</h2><input id="name" maxlength="60" required>');$("#name").value=list.find(x=>x.id===id)?.title||"";submit=()=>metaProject(id,{title:$("#name").value});},
  toggleSelectMode:()=>{if(railView!=="projects")return;if(selectMode){exitSelectMode();}else{selectMode=true;selectedIds.clear();lastSelectedId=null;sidebar();}},
  exitSelectMode,
  selectProject:id=>{hideMenu();if(railView!=="projects")return;selectMode=true;selectedIds.clear();const row=list.find(x=>x.id===id);if(canSelectForDelete(row)){selectedIds.add(id);lastSelectedId=id;}sidebar();},
  toggleSelectProject:(id,ev)=>{
    const row=list.find(x=>x.id===id);
    if(!canSelectForDelete(row)){toast(row?.remote?"他人主机项目无法删除":"请先暂停运行中的项目再删除");return;}
    const needle=$("#search").value.trim().toLowerCase();
    const visible=list.filter(x=>x.title.toLowerCase().includes(needle));
    if(ev?.shiftKey&&lastSelectedId&&lastSelectedId!==id){
      const a=visible.findIndex(x=>x.id===lastSelectedId),b=visible.findIndex(x=>x.id===id);
      if(a!==-1&&b!==-1){
        const [from,to]=a<b?[a,b]:[b,a];
        const targetState=!selectedIds.has(id);
        for(let i=from;i<=to;i++){
          if(canSelectForDelete(visible[i])){
            if(targetState)selectedIds.add(visible[i].id);
            else selectedIds.delete(visible[i].id);
          }
        }
        lastSelectedId=id;
        sidebar();
        return;
      }
    }
    if(selectedIds.has(id))selectedIds.delete(id);else selectedIds.add(id);
    lastSelectedId=id;
    sidebar();
  },
  batchSelectAll:()=>{
    const needle=$("#search").value.trim().toLowerCase();
    const deletable=list.filter(x=>x.title.toLowerCase().includes(needle)&&canSelectForDelete(x));
    if(!deletable.length)return;
    const allSelected=deletable.every(x=>selectedIds.has(x.id));
    for(const x of deletable){if(allSelected)selectedIds.delete(x.id);else selectedIds.add(x.id);}
    sidebar();
  },
  batchDelete:()=>{
    const ids=[...selectedIds].filter(id=>canSelectForDelete(list.find(x=>x.id===id)));
    if(!ids.length)return;
    const items=ids.map(id=>list.find(x=>x.id===id)).filter(Boolean);
    const en=prefs.language==="en";
    const preview=items.slice(0,6).map(x=>'<li>'+esc(x.title)+'</li>').join("")+(items.length>6?'<li class="muted">'+(en?`and ${items.length-6} more…`:`以及其余 ${items.length-6} 个项目…`)+'</li>':"");
    dialog('<h2>'+(en?`Delete ${items.length} projects`:`批量删除 ${items.length} 个项目`)+'</h2><ul class="batchPreviewList">'+preview+'</ul><p class="muted">'+esc(en?"Moves these project records to Recently deleted. Workspace files will not be deleted.":"这些项目记录将移入最近删除，可在通用设置恢复。工作目录及成果文件不会删除。")+'</p>');
    submit=async()=>{
      const res=await api({action:"deleteProjects",ids});
      const deleted=res.deleted||[],failed=res.failed||[];
      const deletedSet=new Set(deleted);
      updateCloud().catch(()=>{});
      selectMode=false;selectedIds.clear();lastSelectedId=null;
      if(p?.id&&deletedSet.has(p.id)){p=null;returnProjectId=null;await send({action:"get",id:null});}
      else await refreshProjectList();
      if(failed.length){
        const why=failed.slice(0,2).map(x=>(x.title||x.id)+"（"+x.error+"）").join("；");
        toast(deleted.length?`已删除 ${deleted.length} 个项目，${failed.length} 个未删除：${why}`:`未能删除：${why}`);
      }else if(deleted.length){
        toast(en?`Deleted ${deleted.length} projects`:`已删除 ${deleted.length} 个项目`);
      }
    };
  },
  removeProject:id=>{hideMenu();dialog('<h2>'+esc(t("删除项目"))+'</h2><p>'+esc(list.find(x=>x.id===id)?.title||"")+'</p><p class="muted">'+esc(prefs.language==="en"?"Moves the project record to Recently deleted. Workspace files will not be deleted.":"项目记录将移入最近删除，可在通用设置恢复。工作目录及成果文件不会删除。")+'</p>');submit=async()=>{await api({action:"deleteProject",id});updateCloud().catch(()=>{});if(p?.id===id){p=null;returnProjectId=null;await send({action:"get",id:null});}else await refreshProjectList();};},
  restoreProject:async id=>{await api({action:"projectTrash",restore:id});await refreshProjectList();await renderPreferences();},

  diagnose:()=>navigate("diagnose"),
  selectAgent:id=>{chosenAgent=id;sidebar();diagnosePage();},
  pickBuddy:async()=>{const r=await api({action:"pickBuddyWin"});if(r.path)await actions.refreshAgents();},
  refreshAgents:async()=>{probeStates.clear();await send({action:"get",refreshAgents:true});diagnosePage();},
  probe: async (id, start = true) => {
    while(railView==="diagnose"&&chosenAgent===id){
      const r=await api({action:"checkAgent",agent:id,start});probeStates.set(id,r);
      if(railView!=="diagnose"||chosenAgent!==id)return;
      const target=$("#probe-"+id);if(target)target.textContent=r.text==="未测试"?"尚未测试":r.text;
      const b=page.querySelector('[data-do="probe"]');if(b)b.disabled=!!r.busy;
      if(!r.busy)return;
      start=false;await new Promise(resolve=>setTimeout(resolve,1000));
    }
  },
  home,
  newAgents:selectNewAgents,
  settings,
  projects:()=>navigate("projects"),
  copyRoom:async()=>{const field=$("#memberUrl");field.select();try{await navigator.clipboard.writeText(field.value);toast("已复制邀请链接");}catch{if(document.execCommand("copy"))toast("已复制邀请链接");else toast("链接已选中，按 ⌘C 复制");}},
  fileReveal:path=>desk?desk.postMessage({action:"reveal",path}):winDesktop?api({action:"revealFile",path}):toast(path),
  projectAttach:async()=>{
    if(!p.workspace){chooseFolder();return;}
    if(["running","queued","pausing"].includes(p.state)){toast("请在暂停或完成后添加附件");return;}
    if(desk){
      const picked=await desk.postMessage({action:"pickFilesOrFolders"});
      if(Array.isArray(picked)&&picked.length){
        const r=await api({action:"linkPath",id:p.id,paths:picked});
        p.linkedRefs=r.linkedRefs||p.linkedRefs;
        project();
        toast(prefs.language==="en"?`Linked ${r.added?.length||0} read-only reference(s)`:`已接入 ${r.added?.length||0} 项只读参考资料（零拷贝）`);
      }
      return;
    }
    $("#projectFiles").click();
  },
  start:async()=>{await send({action:"start",fromChat:true});openDispatch();},
  dispatchLog:openDispatch,
  chatSend:async()=>{
    const field=$("#update"),text=field.value.trim();
    if(!text)return;
    field.value="";refreshComposer();
    try{
      await send({action:"chat",text,ask:true});
    }catch(e){if($("#update")){$("#update").value=text;refreshComposer();}throw e;}
  },
  details:()=>{
    if(p.remote){remoteDetails();return;}
    const options=(selected,empty="跟随默认")=>'<option value="">'+empty+'</option>'+agents.filter(a=>a.ready).map(a=>'<option value="'+esc(a.id)+'" '+(a.id===selected?"selected":"")+'>'+esc(a.name)+'</option>').join("");
    const current=p.roles||{core:{agent:p.agent},dispatcher:{agent:p.agent},chat:null,helpers:p.agent?[{agent:p.agent}]:[]};
    const role=(key,label,def)=>'<div class="roleSetting"><div class="roleFieldHead"><span>'+label+'</span></div><button type="button" class="roleTrigger" data-role-trigger="'+key+'" aria-expanded="false"><span class="roleTriggerIcon"></span><span class="roleTriggerText"></span><i class="roleChevron" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></i></button><select hidden id="role-'+key+'">'+options(def?.agent,key==="chat"?"仅本地记录":"请选择 Agent")+'</select><select hidden id="model-'+key+'"></select><select hidden id="'+key+'-effort"></select><div class="rolePicker" data-role-panel="'+key+'" hidden><div class="roleSearchWrap">'+find+'<input class="roleSearch" type="search" placeholder="'+esc(prefs.language==="en"?"Search all models and agents...":"搜索所有模型和智能体...")+'" aria-label="'+esc(prefs.language==="en"?"Search all models and agents":"搜索所有模型和智能体")+'"></div><div class="roleColumns"><div class="harnessList" role="tablist" aria-label="Agent Harness"></div><div class="modelList"></div></div><div class="roleEffortBar" hidden></div></div></div>';
    const helperSelections=new Map();
    for(const a of agents.filter(x=>x.ready)){
      const picked=(current.helpers||[]).filter(h=>h.agent===a.id).map(h=>h.model||"");
      helperSelections.set(a.id,new Set(picked));
    }
    const helperTriggerText=(aId)=>{
      const set=helperSelections.get(aId)||new Set();
      if(!set.size)return t("未启用");
      const arr=[...set];
      if(arr.length===1)return arr[0]?modelDisplay(aId,arr[0]):t("默认模型");
      const first=arr[0]?modelDisplay(aId,arr[0]):t("默认模型");
      return prefs.language==="en"?(first+" +"+(arr.length-1)):(first+" 等 "+arr.length+" 个");
    };
    const checks=agents.filter(a=>a.ready).map(a=>{
      const set=helperSelections.get(a.id)||new Set();
      const isOn=set.size>0;
      const allModels=[...(a.models||[])];
      for(const m of set)if(m&&!allModels.includes(m))allModels.push(m);
      return '<div class="helperItem" data-helper-item="'+esc(a.id)+'">'+
        '<div class="helperRow">'+
          '<label class="helperCheckLabel"><input type="checkbox" data-helper="'+esc(a.id)+'" '+(isOn?"checked":"")+'><span class="helperHarnessIcon">'+harnessIcon(a.id)+'</span><span class="helperHarnessName">'+esc(a.name)+'</span></label>'+
          '<button type="button" class="helperModelTrigger'+(isOn?' isActive':'')+'" data-helper-trigger="'+esc(a.id)+'" aria-expanded="false"><span class="helperTriggerLabel" data-user-text>'+esc(helperTriggerText(a.id))+'</span><i class="roleChevron" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></i></button>'+
        '</div>'+
        '<div class="helperModelMenu" data-helper-menu="'+esc(a.id)+'" hidden>'+
          (allModels.length>6?'<div class="helperSearchWrap">'+find+'<input type="search" class="helperModelSearch" data-helper-search="'+esc(a.id)+'" placeholder="'+esc(t("搜索模型"))+'" aria-label="'+esc(t("搜索模型"))+'"></div>':'')+
          '<div class="helperModelList" data-helper-list="'+esc(a.id)+'"></div>'+
        '</div>'+
      '</div>';
    }).join("");
    let selectedAvatar=avatarFor(p), photoPending=null;
    const styleNow=p.chatStyle||{length:1,tone:1};
    const lengthLabels={1:"简短",2:"适中",3:"详尽"},toneLabels={1:"大白话",2:"中等",3:"专业"};
    const steppedSlider=(id,label,val,labels)=>'<div class="compactSliderControl"><strong id="'+id+'Label" class="sliderValue">'+esc(labels[val]||labels[1])+'</strong><div class="stepSliderWrap" data-step-wrap="'+id+'" data-val="'+esc(val)+'"><div class="stepSliderTrack" aria-hidden="true"><i class="stepDot" data-dot="1"></i><i class="stepDot" data-dot="2"></i><i class="stepDot" data-dot="3"></i><span class="stepThumb"></span></div><input id="'+id+'" class="compactRange" type="range" min="1" max="3" step="1" value="'+esc(val)+'" aria-label="'+esc(label)+'"></div></div>';
    const chatStyleBox='<div class="chatStyleControls"><div class="settingRow sliderRow"><span>汇报篇幅</span>'+steppedSlider("chatLength","汇报篇幅",styleNow.length||1,lengthLabels)+'</div><div class="settingRow sliderRow"><span>专业程度</span>'+steppedSlider("chatTone","专业程度",styleNow.tone||1,toneLabels)+'</div><p class="muted styleSliderHint">同步控制 Chat 对话及 Done / Plan 的汇报口吻（默认最简大白话）</p></div>';
    const setting=(label,control)=>'<div class="settingRow"><span>'+label+'</span>'+control+'</div>';
    const toggle=(id,label,on)=>'<label class="settingRow switchRow"><span>'+label+'</span><input class="switch" type="checkbox" role="switch" id="'+id+'" '+(on?"checked":"")+' aria-label="'+label+'"></label>';
    dialog('<div class="drawerHeading"><h2>项目详情</h2><span id="saveStatus" role="status">未修改</span></div>'+
      '<div class="drawerIdentity">'+
        '<div class="projectProfile"><button type="button" id="editAvatar" aria-label="设置项目头像">'+avatarMarkup(selectedAvatar)+'</button><div class="profileName"><input id="projectName" maxlength="60" aria-label="项目名称" value="'+esc(p.title)+'"></div>'+pencil+'</div>'+
        '<div id="avatarEditor" class="avatarEditor" hidden><div class="avatarChoices"><span>颜色</span><div>'+Object.entries(avatarColors).map(([key,color])=>'<button type="button" class="colorChoice" data-avatar-color="'+key+'" style="--swatch:'+color+'" aria-label="'+key+'"></button>').join("")+'</div></div><div class="avatarChoices"><span>图标</span><div>'+Object.entries(avatarIcons).map(([key,svg])=>'<button type="button" data-avatar-icon="'+key+'" title="'+avatarNames[key]+'" aria-label="'+avatarNames[key]+'">'+svg+'</button>').join("")+'</div></div><input type="file" id="avatarFile" accept="image/*" hidden><button type="button" id="uploadAvatar">上传本地照片</button><button type="button" id="removePhoto" class="flat">使用图标</button></div>'+
        '<div class="projectDescField"><label for="projectDescription">项目简介</label><input id="projectDescription" maxlength="160" placeholder="添加一句项目简介，将显示在左侧列表" aria-label="项目简介" value="'+esc(p.description||"")+'"></div>'+
        '<div class="workspaceCompact"><p class="path compactPath">'+esc(p.workspace?.folder||"尚未选择项目文件夹")+'</p><div class="row profileActions">'+btn("choose","工作位置")+'</div></div>'+
      '</div>'+
      '<section class="drawerGroup settingSection">'+toggle("pin","置顶",p.pin)+toggle("mute","免打扰",p.mute)+setting("推进方式",'<select id="runMode"><option value="auto">连续推进</option><option value="step" '+(p.mode==="step"?"selected":"")+'>逐步确认</option></select>')+'</section>'+
      '<section class="drawerGroup settingSection agentConfigSection"><div class="sectionCaptionRow"><h3 class="settingCaption">Agent 配置</h3>'+(["running","pausing","queued"].includes(p.state)?'<span class="lockedBadge">'+esc(t("运行中不可修改"))+'</span>':'')+'</div>'+role("core","Core Agent",current.core)+role("dispatcher","Dispatcher Agent",current.dispatcher)+role("chat","Chat Agent",current.chat)+chatStyleBox+'</section>'+
      '<section class="drawerGroup settingSection helperSection'+((["running","pausing","queued"].includes(p.state))?' isLockedSection':'')+'"><div class="sectionCaptionRow"><h3 class="settingCaption">Sub Agents · 帮手</h3>'+(["running","pausing","queued"].includes(p.state)?'<span class="lockedBadge">'+esc(t("运行中不可修改"))+'</span>':'')+'</div>'+checks+'</section>'+
      '<section class="drawerGroup settingSection" id="projectSkillsSection"><h3 class="settingCaption">'+esc(t("项目技能"))+'</h3><div class="projectSkillChips" id="projectSkillChips"><small class="muted">正在读取…</small></div></section>'+
      '<section class="drawerGroup settingSection"><h3 class="settingCaption">运行与资源</h3>'+setting("调度偏好",'<select id="preference">'+["质量","速度","成本"].map(k=>'<option '+(current.preference===k?"selected":"")+'>'+k+'</option>').join("")+'</select>')+setting("最大返工次数",'<div class="retryStepper"><button type="button" data-retry-delta="-1" aria-label="减少返工次数">−</button><input id="retries" type="number" min="1" max="5" value="'+(current.retries||3)+'" aria-label="最大返工次数"><button type="button" data-retry-delta="1" aria-label="增加返工次数">+</button></div>')+setting("项目内并行帮手",'<select id="helperParallelism">'+[1,2,3,4].map(v=>'<option value="'+v+'" '+(v===(p.helperParallelism||2)?"selected":"")+'>'+v+'</option>').join("")+'</select>')+setting("运行期限",'<select id="projectDays">'+[[0,"不设期限"],[1,"1 天"],[3,"3 天"],[7,"7 天"]].map(([v,l])=>'<option value="'+v+'" '+(v===(p.days||0)?"selected":"")+'>'+l+'</option>').join("")+'</select>')+
      ((()=>{const extra=(p.calls>=(p.limit||60)-5?btn("increase","增加调用额度"):"")+(p.days?btn("extend","续期 "+p.days+" 天"):"")+(!p.agent?btn("settings","旧版 API 连接"):"");return extra?'<div class="row detailActions">'+extra+'</div>':"";})())+'</section>'+
      '<section id="cloudSettings" class="drawerGroup settingSection groupSettings"></section>'+
      '<section id="groupSettings" class="drawerGroup settingSection groupSettings" data-project="'+esc(p.id)+'"></section>');
    modal.classList.add("drawer");
    modal.tabIndex=-1;
    modal.focus({preventScroll:true});
    for(const fieldId of ["#projectName","#projectDescription"]){
      const el=$(fieldId);
      el?.addEventListener("keydown",e=>{
        if(e.key==="Enter"&&!e.isComposing&&e.keyCode!==229){e.preventDefault();el.blur();}
      });
    }
    refreshGroupSettings();renderCloudSettings();
    const renderProjectSkillChips=()=>{
      const box=$("#projectSkillChips");if(!box||!p)return;
      const mounted=new Set(p.skillIds||[]);
      const items=skillsCatalog.filter(s=>s.enabled||mounted.has(s.id)).slice(0,18);
      if(!items.length){box.innerHTML='<small class="muted">前往左侧「技能市场」开启或导入技能后，可在这里挂载到本项目。</small>';return;}
      box.innerHTML=items.map(s=>'<button type="button" class="projectSkillChip'+(mounted.has(s.id)?" isMounted":"")+'" data-proj-skill="'+esc(s.id)+'">'+esc(prefs.language==="en"?(s.nameEn||s.name):s.name)+'</button>').join("");
      box.querySelectorAll("[data-proj-skill]").forEach(b=>b.onclick=async()=>{
        const id=b.dataset.projSkill;
        const next=new Set(p.skillIds||[]);
        if(next.has(id))next.delete(id);else next.add(id);
        try{
          const r=await api({action:"projectSkills",id:p.id,skillIds:[...next]});
          p.skillIds=r.skillIds||[];
          renderProjectSkillChips();
        }catch(e){fail(e);}
      });
    };
    if(skillsCatalog.length)renderProjectSkillChips();
    api({action:"skillsList"}).then(r=>{skillsCatalog=r.skills||[];skillCategories=r.categories||[];renderProjectSkillChips();}).catch(()=>{});
    const locked=["running","pausing","queued"].includes(p.state);
    for(const k of ["core","dispatcher","chat"]){
      const select=$("#role-"+k),m=$("#model-"+k),effortSel=$("#"+k+"-effort"),trigger=modal.querySelector('[data-role-trigger="'+k+'"]'),panel=modal.querySelector('[data-role-panel="'+k+'"]'),search=panel.querySelector(".roleSearch"),effortBar=panel.querySelector(".roleEffortBar");
      const currentAgent=current[k]?.agent||"",currentModel=current[k]?.model||"",currentEffort=current[k]?.effort||"";
      if(currentAgent&&![...select.options].some(o=>o.value===currentAgent))select.add(new Option(currentAgent+"（未检测到）",currentAgent));
      select.value=currentAgent;
      const setModels=(agent,model,keepEffort)=>{
        const entry=agents.find(a=>a.id===agent);
        m.innerHTML='<option value="">跟随当前设置</option>'+(entry?.models||[]).map(x=>'<option value="'+esc(x)+'">'+esc(modelDisplay(agent,x))+'</option>').join("");
        if(model&&![...m.options].some(o=>o.value===model))m.add(new Option(modelDisplay(agent,model),model));
        m.value=model;
        refreshEffort(k+"-effort",agent,model,keepEffort,locked);
      };
      setModels(currentAgent,currentModel,currentEffort);
      const renderTrigger=()=>{
        const aId=select.value,mId=m.value,eff=effortSel.value;
        const name=agents.find(a=>a.id===aId)?.name||aId||(k==="chat"?t("仅本地记录"):t("请选择 Agent"));
        const mLabel=aId?(mId?modelDisplay(aId,mId):(agents.find(a=>a.id===aId)?.defaultModel?modelDisplay(aId,agents.find(a=>a.id===aId).defaultModel):t("默认"))):"";
        const effTag=eff?'<em class="roleTriggerEffort">· '+esc(effortLabel(eff))+'</em>':"";
        trigger.querySelector(".roleTriggerIcon").innerHTML=harnessIcon(aId);
        trigger.querySelector(".roleTriggerText").innerHTML='<b data-user-text>'+esc(name)+'</b>'+(aId?'<span class="roleTriggerSep"> · </span><small data-user-text>'+esc(mLabel)+'</small>'+effTag:"");
        trigger.title=name+(aId?" · "+(mId||mLabel)+(eff?" · "+effortLabel(eff):""):"");
      };
      renderTrigger();
      let preview=select.value;
      const renderEffortBar=()=>{
        const activeAgent=preview;
        const activeModel=preview===select.value?m.value:"";
        const levels=effortListFor(activeAgent,activeModel);
        if(!levels.length){effortBar.hidden=true;effortBar.innerHTML="";return;}
        const stops=["",...levels];
        const chosenVal=preview===select.value?effortSel.value:"";
        const idx=Math.max(0,stops.indexOf(chosenVal));
        effortBar.hidden=false;
        effortBar.innerHTML=
          '<span class="effortTierLabel">'+esc(effortLabel(stops[idx]))+'</span>'+
          '<div class="orcaEffortPill" role="slider" tabindex="0" aria-label="'+esc(prefs.language==="en"?"Reasoning effort":"思考强度")+'" aria-valuemin="0" aria-valuemax="'+(stops.length-1)+'" aria-valuenow="'+idx+'" aria-valuetext="'+esc(effortLabel(stops[idx]))+'" style="--stops:'+stops.length+';--idx:'+idx+'">'+
            '<span class="orcaEffortThumb" aria-hidden="true"></span>'+
            stops.map((val,i)=>'<button type="button" class="orcaEffortStop'+(i===idx?' isActive':'')+'" data-effort-val="'+esc(val)+'" data-effort-idx="'+i+'" title="'+esc(effortLabel(val))+'" aria-label="'+esc(effortLabel(val))+'"><i></i></button>').join("")+
          '</div>';
        const pill=effortBar.querySelector(".orcaEffortPill");
        const applyStop=nextIdx=>{
          const clamped=Math.max(0,Math.min(stops.length-1,nextIdx));
          const val=stops[clamped];
          if(select.value!==preview){
            select.value=preview;
            setModels(preview,"",val);
          }else{
            refreshEffort(k+"-effort",select.value,m.value,val,locked);
          }
          renderTrigger();
          renderEffortBar();
          effortSel.dispatchEvent(new Event("change",{bubbles:true}));
        };
        const idxFromClientX=clientX=>{
          const rect=pill.getBoundingClientRect();
          const stepW=rect.width/stops.length;
          return Math.max(0,Math.min(stops.length-1,Math.floor((clientX-rect.left)/stepW)));
        };
        let dragging=false;
        pill.addEventListener("pointerdown",ev=>{
          if(locked)return;
          ev.preventDefault();ev.stopPropagation();
          dragging=true;
          pill.setPointerCapture?.(ev.pointerId);
          applyStop(idxFromClientX(ev.clientX));
        });
        pill.addEventListener("pointermove",ev=>{
          if(!dragging||locked)return;
          const next=idxFromClientX(ev.clientX);
          if(next!==Number(pill.getAttribute("aria-valuenow")))applyStop(next);
        });
        const stopDrag=()=>{dragging=false;};
        pill.addEventListener("pointerup",stopDrag);
        pill.addEventListener("pointercancel",stopDrag);
        pill.addEventListener("keydown",ev=>{
          if(locked)return;
          if(ev.key==="ArrowRight"||ev.key==="ArrowUp"){ev.preventDefault();applyStop(idx+1);}
          else if(ev.key==="ArrowLeft"||ev.key==="ArrowDown"){ev.preventDefault();applyStop(idx-1);}
          else if(ev.key==="Home"){ev.preventDefault();applyStop(0);}
          else if(ev.key==="End"){ev.preventDefault();applyStop(stops.length-1);}
        });
      };
      const draw=()=>{
        const available=agents.filter(a=>a.ready);
        const choices=k==="chat"?[{id:"",name:t("仅本地记录")},...available]:available;
        panel.querySelector(".harnessList").innerHTML=choices.map(a=>'<button type="button" data-harness="'+esc(a.id)+'" title="'+esc(a.name)+'" aria-label="'+esc(a.name)+'" aria-selected="'+String(preview===a.id)+'" class="'+(preview===a.id?"chosen":"")+'">'+harnessIcon(a.id)+'</button>').join("");
        const needle=search.value.trim().toLowerCase();
        const listEl=panel.querySelector(".modelList");
        if(needle){
          const matches=[];
          for(const a of available){
            const hMatch=a.name.toLowerCase().includes(needle)||a.id.toLowerCase().includes(needle);
            for(const mid of (a.models||[])){
              const disp=modelDisplay(a.id,mid);
              if(hMatch||disp.toLowerCase().includes(needle)||mid.toLowerCase().includes(needle)){
                matches.push({agent:a.id,agentName:a.name,id:mid,name:disp});
              }
            }
          }
          listEl.innerHTML=matches.map(x=>{
            const sel=select.value===x.agent&&m.value===x.id;
            return '<button type="button" data-model="'+esc(x.id)+'" data-model-harness="'+esc(x.agent)+'" class="'+(sel?"chosen":"")+'"><span class="modelRowLead"><i class="miniHarnessIcon">'+harnessIcon(x.agent)+'</i><span class="modelRowLabel" data-user-text>'+esc(x.name)+'</span></span>'+(sel?checkIcon:"")+'</button>';
          }).join("")||'<p class="muted">'+esc(prefs.language==="en"?"No matching models":"没有匹配的模型")+'</p>';
        }else{
          const entry=available.find(a=>a.id===preview);
          const defHint=entry?.defaultModel?modelDisplay(preview,entry.defaultModel):"";
          const models=preview
            ?[{id:"",name:t("跟随默认模型"),sub:defHint},...(entry?.models||[]).map(x=>({id:x,name:modelDisplay(preview,x),sub:""}))]
            :[{id:"",name:k==="chat"?t("仅本地记录"):t("请选择 Agent"),sub:""}];
          listEl.innerHTML=models.map(x=>{
            const sel=preview===select.value&&x.id===m.value;
            return '<button type="button" data-model="'+esc(x.id)+'" '+(!preview&&k!=="chat"?"disabled":"")+' class="'+(sel?"chosen":"")+'"><span class="modelRowLabel" data-user-text>'+esc(x.name)+(x.sub?'<small> · '+esc(x.sub)+'</small>':"")+'</span>'+(sel?checkIcon:"")+'</button>';
          }).join("")||'<p class="muted">'+esc(prefs.language==="en"?"No matching models":"没有匹配的模型")+'</p>';
        }
        renderEffortBar();
      };
      const close=()=>{panel.hidden=true;trigger.setAttribute("aria-expanded","false");};
      trigger.onclick=()=>{
        const open=panel.hidden;
        modal.querySelectorAll(".rolePicker").forEach(el=>el.hidden=true);
        modal.querySelectorAll(".roleTrigger").forEach(el=>el.setAttribute("aria-expanded","false"));
        if(open){
          preview=select.value||(k==="chat"?"":agents.find(a=>a.ready)?.id||"");
          search.value="";
          draw();
          panel.querySelector(".modelList").scrollTop=0;
          panel.hidden=false;
          trigger.setAttribute("aria-expanded","true");
          const chosenItem=panel.querySelector(".modelList .chosen");
          chosenItem?.scrollIntoView?.({block:"nearest"});
        }
      };
      search.oninput=draw;
      for(const column of panel.querySelectorAll(".harnessList,.modelList")){
        column.addEventListener("wheel",e=>{
          // WebKit may otherwise send trackpad scrolling to the modal itself.
          e.preventDefault();e.stopPropagation();
          const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?column.clientHeight:1);
          column.scrollTop+=delta;
        },{passive:false});
      }
      panel.onclick=e=>{
        e.stopPropagation(); // draw() replaces clicked elements; never let the outside handler see a detached target.
        const h=e.target.closest("[data-harness]"),model=e.target.closest("[data-model]"),stopBtn=e.target.closest("[data-effort-idx]");
        if(stopBtn)return;
        if(h){preview=h.dataset.harness;search.value="";draw();panel.querySelector(".modelList").scrollTop=0;return;}
        if(model&&!model.disabled){
          const targetAgent=model.dataset.modelHarness!==undefined?model.dataset.modelHarness:preview;
          const targetModel=model.dataset.model;
          const alreadySelected=select.value===targetAgent&&m.value===targetModel;
          const keepEff=effortListFor(targetAgent,targetModel).includes(effortSel.value)?effortSel.value:"";
          preview=targetAgent;
          select.value=targetAgent;
          setModels(targetAgent,targetModel,keepEff);
          renderTrigger();
          m.dispatchEvent(new Event("change",{bubbles:true}));
          const hasEfforts=effortListFor(targetAgent,targetModel).length>0;
          if(alreadySelected||!hasEfforts){close();}
          else{draw();}
        }
      };
      effortSel.onchange=()=>{renderTrigger();if(!panel.hidden)renderEffortBar();};
      if(locked)trigger.disabled=true;
    }
    if(locked){
      modal.querySelector(".agentConfigSection")?.classList.add("isRoleLocked");
      for(const el of modal.querySelectorAll("[id^=role-],[id^=model-],[id$=-effort],[data-helper],[data-helper-trigger],[data-helper-search],#retries,#preference,[data-retry-delta]")) el.disabled=true;
    }
    const renderHelperMenu=(aId)=>{
      const item=modal.querySelector('[data-helper-item="'+aId+'"]');
      if(!item)return;
      const entry=agents.find(a=>a.id===aId);
      const set=helperSelections.get(aId)||new Set();
      const needle=(item.querySelector("[data-helper-search]")?.value||"").trim().toLowerCase();
      const listEl=item.querySelector("[data-helper-list]");
      const allModels=[...(entry?.models||[])];
      for(const m of set)if(m&&!allModels.includes(m))allModels.push(m);
      const rows=[{id:"",name:t("跟随默认模型")},...allModels.map(m=>({id:m,name:modelDisplay(aId,m)}))].filter(x=>!needle||x.name.toLowerCase().includes(needle)||x.id.toLowerCase().includes(needle));
      listEl.innerHTML=rows.map(x=>{
        const on=set.has(x.id);
        return '<button type="button" class="helperModelOpt'+(on?' isChecked':'')+'" data-helper-opt="'+esc(x.id)+'" aria-pressed="'+String(on)+'"><span class="helperOptLabel" data-user-text>'+esc(x.name)+'</span><span class="helperOptCheck" aria-hidden="true">'+(on?checkIcon:'')+'</span></button>';
      }).join("")||'<p class="muted">'+esc(prefs.language==="en"?"No matching models":"没有匹配的模型")+'</p>';
      const trig=item.querySelector("[data-helper-trigger]");
      const chk=item.querySelector("[data-helper]");
      if(chk)chk.checked=set.size>0;
      if(trig){
        trig.classList.toggle("isActive",set.size>0);
        trig.querySelector(".helperTriggerLabel").textContent=helperTriggerText(aId);
        trig.title=[...set].map(m=>m?modelDisplay(aId,m):t("默认模型")).join(" · ")||t("未启用");
      }
    };
    for(const item of modal.querySelectorAll("[data-helper-item]")){
      const aId=item.dataset.helperItem;
      const chk=item.querySelector("[data-helper]");
      const trig=item.querySelector("[data-helper-trigger]");
      const menu=item.querySelector("[data-helper-menu]");
      const searchEl=item.querySelector("[data-helper-search]");
      renderHelperMenu(aId);
      chk?.addEventListener("change",()=>{
        if(locked)return;
        const set=helperSelections.get(aId);
        if(chk.checked){if(!set.size)set.add("");}
        else{set.clear();menu.hidden=true;trig.setAttribute("aria-expanded","false");}
        renderHelperMenu(aId);
        syncDirty();
      });
      trig?.addEventListener("click",e=>{
        e.stopPropagation();
        if(locked)return;
        const willOpen=menu.hidden;
        modal.querySelectorAll(".helperModelMenu").forEach(m=>{m.hidden=true;});
        modal.querySelectorAll(".helperModelTrigger").forEach(b=>b.setAttribute("aria-expanded","false"));
        if(willOpen){
          if(searchEl)searchEl.value="";
          renderHelperMenu(aId);
          menu.hidden=false;
          trig.setAttribute("aria-expanded","true");
        }
      });
      searchEl?.addEventListener("input",()=>renderHelperMenu(aId));
      item.querySelector(".helperModelList")?.addEventListener("wheel",e=>{
        e.preventDefault();e.stopPropagation();
        const listEl=e.currentTarget;
        listEl.scrollTop+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?listEl.clientHeight:1);
      },{passive:false});
      menu?.addEventListener("click",e=>{
        e.stopPropagation();
        if(locked)return;
        const opt=e.target.closest("[data-helper-opt]");
        if(!opt)return;
        const val=opt.dataset.helperOpt;
        const set=helperSelections.get(aId);
        if(set.has(val))set.delete(val);
        else set.add(val);
        renderHelperMenu(aId);
        syncDirty();
      });
    }
    modal.querySelector("#form").addEventListener("click",e=>{
      if(!e.composedPath().some(el=>el instanceof Element&&el.classList.contains("roleSetting"))){
        modal.querySelectorAll(".rolePicker").forEach(el=>el.hidden=true);
        modal.querySelectorAll(".roleTrigger").forEach(el=>el.setAttribute("aria-expanded","false"));
      }
      if(!e.composedPath().some(el=>el instanceof Element&&el.classList.contains("helperItem"))){
        modal.querySelectorAll(".helperModelMenu").forEach(el=>el.hidden=true);
        modal.querySelectorAll(".helperModelTrigger").forEach(el=>el.setAttribute("aria-expanded","false"));
      }
    });
    const refreshAvatar=()=>{
      $("#editAvatar").innerHTML=avatarMarkup(selectedAvatar);
      modal.querySelectorAll("[data-avatar-color]").forEach(el=>el.classList.toggle("chosen",el.dataset.avatarColor===selectedAvatar.color&&!selectedAvatar.photo));
      modal.querySelectorAll("[data-avatar-icon]").forEach(el=>el.classList.toggle("chosen",el.dataset.avatarIcon===selectedAvatar.icon&&!selectedAvatar.photo));
    };
    $("#editAvatar").onclick=()=>{$("#avatarEditor").hidden=!$("#avatarEditor").hidden;};
    $("#avatarEditor").onclick=e=>{
      const color=e.target.closest("[data-avatar-color]"),symbol=e.target.closest("[data-avatar-icon]");
      if(color||symbol||e.target.id==="removePhoto"){
        selectedAvatar={...selectedAvatar,photo:"",...(color?{color:color.dataset.avatarColor}:{}),...(symbol?{icon:symbol.dataset.avatarIcon}:{})};
        refreshAvatar();syncDirty();
      }
    };
    $("#uploadAvatar").onclick=()=>$("#avatarFile").click();
    $("#avatarFile").onchange=e=>{
      const file=e.target.files[0];if(!file)return;
      photoPending=avatarPhoto(file).then(photo=>{selectedAvatar={...selectedAvatar,photo};refreshAvatar();syncDirty();}).finally(()=>{photoPending=null;});
    };
    refreshAvatar();
    const footerRow=modal.querySelector("#form > .row:last-child");
    footerRow.classList.add("drawerFooter");
    footerRow.innerHTML='<button type="button" data-do="drawerCancel" class="flat">关闭</button><button type="submit" class="primary" id="drawerSaveBtn" disabled>保存</button>';
    const target=p.id;
    const syncStyleLabels=()=>{
      const lv=String($("#chatLength")?.value||"1"),tv=String($("#chatTone")?.value||"1");
      if($("#chatLengthLabel"))$("#chatLengthLabel").textContent=lengthLabels[lv]||"简短";
      if($("#chatToneLabel"))$("#chatToneLabel").textContent=toneLabels[tv]||"大白话";
      const lw=$('[data-step-wrap="chatLength"]'),tw=$('[data-step-wrap="chatTone"]');
      if(lw)lw.dataset.val=lv;
      if(tw)tw.dataset.val=tv;
    };
    $("#chatLength")?.addEventListener("input",syncStyleLabels);
    $("#chatTone")?.addEventListener("input",syncStyleLabels);
    const read=()=>{
      const title=$("#projectName").value.trim(),description=($("#projectDescription")?.value||"").trim(),pin=$("#pin").checked,mute=$("#mute").checked,mode=$("#runMode").value;
      const get=k=>{const o={agent:$("#role-"+k).value,model:$("#model-"+k).value};const ef=$("#"+k+"-effort")?.value;if(ef)o.effort=ef;return o;};
      const core=get("core"),dispatcher=get("dispatcher"),chat=get("chat");
      const helpers=[];
      for(const [agent,set] of helperSelections.entries()){
        for(const model of set)helpers.push({agent,model});
      }
      const chatStyle={length:Number($("#chatLength")?.value||1),tone:Number($("#chatTone")?.value||1)};
      return {title,description,pin,mute,mode,chatStyle,helperParallelism:Number($("#helperParallelism")?.value||2),days:Number($("#projectDays")?.value||0),avatar:{...selectedAvatar},roles:{core,dispatcher:dispatcher.agent?dispatcher:core,chat:chat.agent?chat:null,helpers,retries:Number($("#retries").value),preference:$("#preference").value}};
    };
    modal.querySelectorAll("[data-retry-delta]").forEach(b=>b.onclick=()=>{const field=$("#retries");field.value=Math.max(1,Math.min(5,(Number(field.value)||3)+Number(b.dataset.retryDelta)));field.dispatchEvent(new Event("change",{bubbles:true}));});
    let saved=read(),inFlight=null;
    const note=text=>{const status=$("#saveStatus");if(status)status.textContent=text;};
    const buildPatch=()=>{
      const next=read(),patch={};
      for(const k of ["title","description","pin","mute","mode","helperParallelism","days"])if(next[k]!==saved[k])patch[k]=next[k];
      if(JSON.stringify(next.chatStyle)!==JSON.stringify(saved.chatStyle))patch.chatStyle=next.chatStyle;
      if(JSON.stringify(next.avatar)!==JSON.stringify(saved.avatar))patch.avatar=next.avatar;
      if(!locked&&JSON.stringify(next.roles)!==JSON.stringify(saved.roles))patch.roles=next.roles;
      return {next,patch};
    };
    const isDirty=()=>{if(photoPending)return true;return Object.keys(buildPatch().patch).length>0;};
    const syncDirty=()=>{
      const dirty=isDirty();
      note(dirty?t("有未保存的修改"):t("未修改"));
      if($("#drawerSaveBtn"))$("#drawerSaveBtn").disabled=!dirty;
    };
    drawerDirty=isDirty;
    const flush=()=>{
      if(inFlight)return inFlight;
      inFlight=(async()=>{
        if(modal.classList.contains("drawer")&&p?.id===target){
          if(photoPending)await photoPending;
          const {next,patch}=buildPatch();
          if(patch.roles){
            if(!next.roles.core.agent)throw Error("请选择主 Agent");
            if(!next.roles.helpers.length)throw Error("请至少选择一位临时帮手");
            if(next.roles.helpers.length>20)throw Error("最多同时选择 20 个帮手模型");
            patch.agent=next.roles.core.agent;
          }
          if(!Object.keys(patch).length){note(t("已保存"));return false;}
          if(!next.title)throw Error("项目名称不能为空");
          note("保存中…");
          while(busy)await new Promise(resolve=>setTimeout(resolve,20));
          if(p?.id!==target)throw Error("项目已切换");
          const styleTouched=!!patch.chatStyle||JSON.stringify(next.roles?.chat||null)!==JSON.stringify(saved.roles?.chat||null);
          await send({action:"projectSettings",...patch});
          saved=next;
          syncDirty();
          $("#invalid").hidden=true;
          note(t("已保存"));
          return {saved:true,styleTouched};
        }
        return false;
      })().catch(e=>{note("未保存");throw e;}).finally(()=>{inFlight=null;});
      return inFlight;
    };
    drawerSave=flush;
    submit=async()=>{
      const res=await flush();
      modal.close();
      if(res?.saved){
        if(p?.narrating)toast("已保存，正在按新风格重写 Done 与 Plan…");
        else if(res.styleTouched&&!p?.roles?.chat&&!config)toast("已保存（Chat Agent 为“仅本地记录”，请为其选择模型以自动重写）");
        else toast("已保存");
      }
    };
    const schedule=e=>{
      if(!e.target.matches("#projectName,#projectDescription,#pin,#mute,#runMode,#chatLength,#chatTone,#helperParallelism,#projectDays,[id^=role-],[id^=model-],[id$=-effort],[data-helper],[data-helper-model],#retries,#preference"))return;
      syncDirty();
    };
    $("#form").addEventListener("input",schedule);$("#form").addEventListener("change",schedule);
    syncDirty();

  },
  toggle: () => document.body.classList.toggle("compact"),
  choose: async()=>{if(!p&&desk){const path=await desk.postMessage({action:"folder"});if(path){if(path!==folder){deep=false;sources=[];}folder=path;folderLine();}return;}if(!p&&winDesktop){const r=await api({action:"pickFolderWin"});if(r.path){if(r.path!==folder){deep=false;sources=[];}folder=r.path;folderLine();}return;}chooseFolder();},
  pickSources,
  acceptRequest: (i) => send({ action: "reviewRequest", index: Number(i), accept: true }),
  dismissRequest: (i) => send({ action: "reviewRequest", index: Number(i) }),
  changeAgent: () => {
    dialog(
      "<h2>更换主 Agent</h2>" +
        picker(p.agent) +
        '<p>已完成的成果和当前文件夹会保留，未完成计划将重新安排。选同一个 Agent 可重建会话。继续推进时才会把目标和历史摘要交给它。</p><p class="warn">本地 Agent 使用自己的账号、模型和文件权限，交办轮数不等于费用上限。</p>',
    );
    submit = () => send({ action: "changeAgent", agent: $("#agent").value });
  },
  chat: async () => {
    await send({ action: "chat", text: $("#update").value });
    $("#update").value = "";
  },
  resume: () =>
    send({
      action: "resume",
      approved: p.steps[p.cursor]?.kind === "perform",
      query: $("#paperQuery")?.value,
    }),
  clearfolder: () => {
    sources = [];
    folder = "";
    folderLine();
  },
  reveal: () => desk ? desk.postMessage({ action: "reveal", path: p.workspace.folder }) : winDesktop ? api({ action: "revealFile", path: p.workspace.folder }) : toast(p.workspace.folder),
  tab: (id) => {tab=id;project();if($(".panel")) $(".panel").scrollTop=0;},
  tabFolder: () => (p.workspace ? actions.details() : chooseFolder()),
  rename: () => {
    dialog('<h2>重命名项目</h2><input id="name" maxlength="60" required>');
    $("#name").value = p.title;
    submit = () => send({ action: "rename", title: $("#name").value });
  },
  editText: (id) => {
    if (p.state === "running") throw Error("请先暂停再编辑");
    dialog(
      '<h2>编辑成果</h2><textarea id="bodyText" rows="16" maxlength="24000" required></textarea>',
    );
    $("#bodyText").value = p.steps[id].result;
    submit = () => send({ action: "editText", index: Number(id), text: $("#bodyText").value });
  },
  undoText: (id) => send({ action: "undoText", index: Number(id) }),
  restore: async () => {
    await send({ action: "restoreKey" });
    modal.close();
    toast("已从钥匙串恢复 DeepSeek");
  },
  forget: async () => {
    await desk.postMessage({ action: "forget" });
    modal.close();
    toast("已清除钥匙串中的保存项。本次连接仍有效。");
  },
  open: async (id) => {while(busy)await new Promise(resolve=>setTimeout(resolve,20));if(list.find(x=>x.id===id)?.unread)await api({action:"projectMeta",id,unread:false});await send({action:"get",id});},
  close: () => modal.close(),
  offline: async () => {
    await send({ action: "config" });
    modal.close();
  },
  attach: () => $("#files").click(),
  remove: (k) => {
    delete attach[k];
    files();
  },
  options: () => ($(".options").hidden = !$(".options").hidden),
  thesis: () => {
    $("#goal").value =
      "我要写一篇金融科技专业的硕士毕业论文，希望达到优秀论文的水平，并争取优秀毕业生。";
    $("#goal").focus();
  },
  week: () => {
    $("#goal").value = "按行业比较两周金额，画张图，写一段周报。";
    attach = { csv: { name: "示例 · 行业周报.csv", text: sample } };
    files();
  },
  check: () => {
    actions.week();
    $("#goal").value = "查找哪份说明更正了科技金额，保留原始数字，供我核对。";
    attach.notes = {
      name: "示例 · 口径说明.txt",
      text: "周一：统计范围不变。\n周二：更正 · 本周科技金额应为 80 元。\n周三：消费行业与原表一致。",
    };
    files();
  },
  create: async () => {
    await send({
      action: "new",
      draft:true,
      playbookId: $("#playbookSelect")?.value || "",
      skillIds: newSkillIds.length ? [...newSkillIds] : undefined,
      agent: $("#agent").value,
      roles:newRoles?.core.agent===$("#agent").value?newRoles:undefined,
      deep: !$("#agent").value && deep,
      autoCalculator: !!$("#autoCalculator")?.checked,
      days: Number($("#days")?.value || 0),
      app: $("#agent").value ? "" : $("#macApp")?.value || "",
      adaptive: !!$("#adaptive")?.checked,
      suggest: !$("#agent").value && !!$("#suggest")?.checked,
      sources,
      folder,
      title: $("#titleNew").value,
      goal: $("#goal").value,
      csv: attach.csv?.text,
      notes: attach.notes?.text,
      mode: $("#mode").value,
      query: $("#query").value,
      keywords: $("#keywords").value,
      limit: $("#limit").value,
    });
    newSkillIds = [];
  },
  print: () => {
    actions.tab("results");
    document.querySelectorAll("details").forEach((el) => (el.open = true));
    if (native) window.webkit.messageHandlers.printDocument.postMessage("print");
    else window.print();
  },
  update: () => {
    if (!$("#update").value.trim()) throw Error("请先输入补充要求");
    return send({ action: "update", text: $("#update").value });
  },
  edit: () => {
    if (p.state === "running") throw Error("请先暂停再编辑");
    dialog(
      '<h2>修改周报</h2><label>标题</label><input id="title" maxlength="80"><label>本周颜色</label><input type="color" id="color"><label>手写结论</label><textarea id="note" rows="4" maxlength="3000"></textarea>',
    );
    for (const k of ["note", "color", "title"]) $("#" + k).value = p.board[k];
    submit = () =>
      send({
        action: "board",
        note: $("#note").value,
        title: $("#title").value,
        color: $("#color").value,
      });
  },
  cell: (i) => {
    if (p.state === "running") throw Error("请先暂停再编辑");
    const r = p.board.rows[i];
    dialog(
      "<h2>" +
        esc(r.week + " · " + r.sector) +
        '</h2><label>金额（元）</label><input id="value" value="' +
        r.cents / 100 +
        '"><p id="preview"></p><small>确认后，表格、图和自动摘要将更新，手写内容保留。原文件不变。</small>',
    );
    const preview = () => {
      try {
        const rows = structuredClone(p.board.rows);
        rows[i].cents = money($("#value").value);
        $("#preview").textContent = metrics(rows).summary;
      } catch (e) {
        $("#preview").textContent = e.message;
      }
    };
    $("#value").oninput = preview;
    preview();
    submit = () => send({ action: "board", index: Number(i), value: $("#value").value });
  },
};
function fail(e) {
  if (modal.open && $("#invalid")) {
    $("#invalid").textContent = e.message || String(e);
    $("#invalid").hidden = false;
  } else toast(e.message || String(e));
}
function getUnsavedModal(){
  let el=$("#unsavedModal");
  if(!el){
    el=document.createElement("dialog");
    el.id="unsavedModal";
    el.className="unsavedModal";
    el.setAttribute("role","alertdialog");
    el.setAttribute("aria-modal","true");
    document.body.append(el);
  }
  if(!el.dataset.bound){
    el.dataset.bound="1";
    el.addEventListener("cancel",e=>{e.preventDefault();closeUnsavedModal();});
  }
  return el;
}
function closeUnsavedModal(){
  const el=$("#unsavedModal");
  if(!el)return;
  if(el.open)el.close();
  el.innerHTML="";
}
function askDiscardDrawer(){
  if(!modal.open)return;
  const el=getUnsavedModal();
  if(el.open)return;
  el.innerHTML='<div class="unsavedCard"><h3>'+esc(t("还有未保存的修改"))+'</h3><p class="muted">'+esc(t("你修改了项目设置，是否保存后再关闭？"))+'</p><div class="row unsavedActions">'+btn("unsavedKeep",t("继续编辑"),"flat")+btn("unsavedDiscard",t("不保存"))+btn("unsavedSave",t("保存"),"primary")+'</div></div>';
  el.showModal();
}
async function closeDrawer(){
  if(drawerDirty?.()){askDiscardDrawer();return;}
  modal.close();
}
Object.assign(actions,{
  drawerCancel:()=>closeDrawer(),
  unsavedKeep:()=>{closeUnsavedModal();},
  unsavedDiscard:()=>{drawerDirty=null;closeUnsavedModal();modal.close();},
  unsavedSave:async()=>{
    closeUnsavedModal();
    if(submit)await submit();
  },
});
modal.addEventListener("cancel",e=>{
  if(!drawerSave)return;
  e.preventDefault();closeDrawer().catch(fail);
});
document.addEventListener("click", async (e) => {
  const um=$("#unsavedModal");
  if(um?.open&&e.target===um){
    const rect=um.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom){
      e.preventDefault();closeUnsavedModal();return;
    }
  }
  if(drawerSave&&e.target===modal){
    const rect=modal.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom){
      e.preventDefault();try{await closeDrawer();}catch(err){fail(err);}return;
    }
  }
  const flowCard = e.target.closest("[data-flow-node]");
  if (flowCard) {
    const id = flowCard.dataset.flowNode;
    const fold = page.querySelector('details[data-fold="flowDetails"]');
    if (fold) fold.open = true;
    const detail = page.querySelector('.flowDetail[data-flow-detail="'+CSS.escape(id)+'"]');
    if (detail) {
      page.querySelectorAll(".flowCard.selectedNode").forEach(el => el.classList.remove("selectedNode"));
      flowCard.classList.add("selectedNode");
      detail.open = true;
      detail.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    }
    return;
  }
  const b = e.target.closest("[data-do]");
  if (!b) return;
  e.preventDefault();
  const k = b.dataset.do;
  try {
    const skipFlush=["dispatchLog","drawerCancel","unsavedKeep","unsavedDiscard","unsavedSave","close"].includes(k);
    if(drawerSave&&modal.contains(b)&&!skipFlush&&drawerDirty?.())await drawerSave();
    await (actions[k] ? actions[k](b.dataset.id, e) : send({ action: k }));
  } catch (e) {
    fail(e);
  }
});
modal.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await submit();
    if(!drawerDirty&&modal.open)modal.close();
  } catch (err) {
    fail(err);
  }
});
modal.addEventListener("close", () => {
  closeUnsavedModal();
  if(!modal.open){if(signInWait&&$("#accountWait")){signInWait.active=false;signInWait=null;api({action:"accountCancel"}).catch(()=>{});}resetDrawer();modal.innerHTML = "";}
});
document.addEventListener("change", (e) => {
  if (e.target.id === "files") loadFiles(e.target.files).catch(fail);
  if(e.target.id==="projectFiles") (async()=>{
    const target=p.id;
    for(const f of [...e.target.files]){
      if(f.size>(native?6*1024*1024:900000))throw Error("文件过大（桌面最大 6 MB）");
      const bytes=new Uint8Array(await f.arrayBuffer());let raw="";
      for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.subarray(i,i+32768));
      if(p?.id!==target)throw Error("项目已切换，请重新添加");
      await send({action:"attachFile",name:f.name,content:btoa(raw)});
    }
    toast("附件已保存到项目文件夹");
  })().catch(fail);
});
let dragDepth=0;
document.addEventListener("dragenter",e=>{
  if(!p||p.remote||tab!=="chat"||!e.dataTransfer?.types?.includes("Files"))return;
  dragDepth++;
  const ov=page.querySelector(".dropOverlay");if(ov)ov.hidden=false;
});
document.addEventListener("dragleave",e=>{
  if(dragDepth>0)dragDepth--;
  if(dragDepth===0){const ov=page.querySelector(".dropOverlay");if(ov)ov.hidden=true;}
});
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", async (e) => {
  e.preventDefault();
  dragDepth=0;
  const ov=page.querySelector(".dropOverlay");if(ov)ov.hidden=true;
  if ($("#goal")) { loadFiles(e.dataTransfer.files).catch(fail); return; }
  if (p && !p.remote && tab==="chat" && e.dataTransfer?.files?.length) {
    if (!p.workspace) { chooseFolder(); return; }
    if (["running","queued","pausing"].includes(p.state)) { toast("请在暂停或完成后添加附件"); return; }
    try {
      const target=p.id;
      let attached=0,large=0;
      for (const f of [...e.dataTransfer.files]) {
        if (!f.size) { large++; continue; }
        if (f.size > (native?6*1024*1024:900000)) { large++; continue; }
        const bytes=new Uint8Array(await f.arrayBuffer());let raw="";
        for (let i=0;i<bytes.length;i+=32768) raw+=String.fromCharCode(...bytes.subarray(i,i+32768));
        if (p?.id!==target) return;
        await send({action:"attachFile",name:f.name,content:btoa(raw)});
        attached++;
      }
      if (attached && large) toast(`已添加 ${attached} 个附件；另有 ${large} 项为大文件/文件夹，请点左下角 + 零拷贝引用`);
      else if (attached) toast(`已添加 ${attached} 个附件到项目文件夹`);
      else if (large) toast("大文件或文件夹请点输入框左下角 + 以零拷贝只读引用");
    } catch (err) { fail(err); }
  }
});
document.addEventListener("input",e=>{if(e.target.id==="update")refreshComposer();});
document.addEventListener("keydown", (e) => {
  if($("#dispatchModal")?.open)return;
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-flow-node]")) {
    e.preventDefault();
    e.target.click();
    return;
  }
  if(e.target.id==="update"&&!modal.open&&!e.isComposing&&e.keyCode!==229){
    if(e.key==="Enter"&&!e.shiftKey&&(runtimePrefs.sendKey==="enter"||e.metaKey||e.ctrlKey)){e.preventDefault();actions.chatSend().catch(fail);return;}
  }
  if(e.isComposing||e.keyCode===229)return;
  if (e.metaKey && e.key === "n" && !modal.open) {
    e.preventDefault();
    home();
  }
  if (e.key === "Enter" && !e.shiftKey && (e.metaKey || e.ctrlKey) && !modal.open && railView==="projects") {
    e.preventDefault();
    Promise.resolve()
      .then(() => (p ? actions.chatSend() : actions.create()))
      .catch(fail);
  }
});
const bootStartedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
let bootDismissed = false;
function dismissBootSplash() {
  if (bootDismissed) return;
  bootDismissed = true;
  const el = document.getElementById("bootSplash");
  if (!el) return;
  const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - bootStartedAt;
  const waitMs = Math.max(0, 360 - elapsed);
  setTimeout(() => {
    el.classList.add("isReady");
    setTimeout(() => el.remove(), 480);
  }, waitMs);
}
setTimeout(dismissBootSplash, 6000);
runtimeReady.then(()=>send({ action: "get" })).catch(fail).finally(dismissBootSplash);
window.__octoBooted = true;
scheduleUpdateChecks();
// Opt-in only: one anonymous daily "opened" ping when the user enabled usage stats.
runtimeReady.then(()=>{if(runtimePrefs?.usageStats)return api({action:"usagePing"});}).catch(()=>{});
setInterval(async()=>{if(!accountState.account&&!relayState.projects.length)return;try{
 const old=JSON.stringify(relayState.projects);cacheRelay(await api({action:"collabCached"}));
 if(JSON.stringify(relayState.projects)!==old){
  if(p?.remote&&!busy){
   const row=relayProject(p.id);if(!row){if(modal.open)modal.close();home();return;}
   const rev=p.rev;p=remoteShape(row);if(p.rev!==rev&&!modal.open)project();if($("#cloudSettings")&&modal.open)renderCloudSettings();
  }else if(p&&!p.remote){const row=relayState.projects.find(x=>x.localId===p.id);p.collaboration=row||null;if($("#cloudSettings")&&modal.open)renderCloudSettings();}
  sidebar();
 }
}catch{}},2400);
setInterval(() => {
  if (!busy && (((!modal.open||$("#dispatchModal")?.open) && (p?.room || p?.chatting || p?.narrating || (!p?.remote&&localProjects.some((x) => x.sharing||x.narrating||["running","pausing","queued"].includes(x.state))))) || (modal.open && $("#groupSettings") && p?.room)))
    send({ action: "get" }).catch(fail);
}, 650);

let swipeAt=0;page.addEventListener("wheel",e=>{if(!e.target.closest?.(".flowViewport")&&railView==="projects"&&p&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Math.abs(e.deltaX)>25&&Date.now()-swipeAt>600){const tabs=["results","chat","plan"];const i=tabs.indexOf(tab);const next=tabs[Math.max(0,Math.min(2,i+Math.sign(e.deltaX)))];if(next!==tab){swipeAt=Date.now();actions.tab(next);}}},{passive:true});
