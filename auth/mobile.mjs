import {HARNESS_NAMES,formatModelName,formatExecutor,workflowMarkup,workflowLayout,flowEsc,fallbackFlow} from "../web/workflow-view.js";
import {PREVIEWABLE_RE,cleanText,fullParagraphs,renderDigestCard,tokenSummaryText,detailedDone,digestClock,digestText,agentName,projectGlance,planGlance,doneMarkup,doneEsc,doneText,doneFile,doneFold} from "../web/deliverable-view.js";
// Mobile web workspace & installable PWA. It never exposes local desktop RPCs, device secrets or account tokens.
export const mobileManifest={id:'/mobile',name:'Octo',short_name:'Octo',description:'One Creator. Thousandfold Output. 远程查看与指挥电脑上的 Octo 项目。',start_url:'/mobile',scope:'/mobile',display:'standalone',background_color:'#1f1f1f',theme_color:'#1f1f1f',icons:[{src:'/mobile/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]};
export const mobileIcon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="44" fill="#272727"/><path fill="#ececec" d="M96 35c-38 0-59 28-59 59 0 15-4 27-14 36-6 7-1 17 8 17 11 0 21-7 27-16 0 15 11 23 21 22 9-1 14-7 17-15 3 8 8 14 17 15 10 1 21-7 21-22 6 9 16 16 27 16 9 0 14-10 8-17-10-9-14-21-14-36 0-31-21-59-59-59z"/><circle cx="78" cy="89" r="7" fill="#272727"/><circle cx="114" cy="89" r="7" fill="#272727"/></svg>';
export const mobileWorker=`const CACHE='octo-mobile-v2';
const SHELL=['/mobile','/mobile/app.js','/mobile/icon.svg','/mobile/manifest.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>clients.claim()));});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/v1/'))return;
 if(SHELL.includes(url.pathname)){
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request)));
 }
});`;

const css=`
:root{
  color-scheme:light dark;
  --bg:#fafafa;--header-bg:rgba(250,250,250,.84);--surface:#ffffff;--surface-2:#f2f2f4;
  --ink:#1f1f1f;--dim:#6e7178;--line:#e4e5e8;--accent:#4d6e5e;--warn:#a86b24;--danger:#c64343;
  --bubble:#e6eee9;--bubble-ink:#1d2621;--seg-bg:#ededf0;--seg-active:#ffffff;
  --octo-surface:#ffffff;--octo-line:#e4e5e8;--octo-muted:#6e7178;--octo-ink:#1f1f1f;
  --octo-accent:#4d6e5e;--octo-warn:#a86b24;--octo-canvas:#f3f3f5;--scale:1;
  font:calc(15px * var(--scale)) -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB",system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;
}
@media(prefers-color-scheme:dark){
  :root{
    --bg:#1f1f1f;--header-bg:rgba(31,31,31,.84);--surface:#272727;--surface-2:#2f2f2f;
    --ink:#ececec;--dim:#989898;--line:#363636;--accent:#8fb3a2;--warn:#d4a36a;--danger:#e06c6c;
    --bubble:#35463f;--bubble-ink:#f2f5f3;--seg-bg:#2a2a2a;--seg-active:#3a3a3a;
    --octo-surface:#272727;--octo-line:#3a3a3a;--octo-muted:#989898;--octo-ink:#ececec;
    --octo-accent:#8fb3a2;--octo-warn:#d4a36a;--octo-canvas:#191919;
  }
}
:root[data-theme=light]{
  color-scheme:light;
  --bg:#fafafa;--header-bg:rgba(250,250,250,.84);--surface:#ffffff;--surface-2:#f2f2f4;
  --ink:#1f1f1f;--dim:#6e7178;--line:#e4e5e8;--accent:#4d6e5e;--warn:#a86b24;--danger:#c64343;
  --bubble:#e6eee9;--bubble-ink:#1d2621;--seg-bg:#ededf0;--seg-active:#ffffff;
  --octo-surface:#ffffff;--octo-line:#e4e5e8;--octo-muted:#6e7178;--octo-ink:#1f1f1f;
  --octo-accent:#4d6e5e;--octo-warn:#a86b24;--octo-canvas:#f3f3f5;
}
:root[data-theme=dark]{
  color-scheme:dark;
  --bg:#1f1f1f;--header-bg:rgba(31,31,31,.84);--surface:#272727;--surface-2:#2f2f2f;
  --ink:#ececec;--dim:#989898;--line:#363636;--accent:#8fb3a2;--warn:#d4a36a;--danger:#e06c6c;
  --bubble:#35463f;--bubble-ink:#f2f5f3;--seg-bg:#2a2a2a;--seg-active:#3a3a3a;
  --octo-surface:#272727;--octo-line:#3a3a3a;--octo-muted:#989898;--octo-ink:#ececec;
  --octo-accent:#8fb3a2;--octo-warn:#d4a36a;--octo-canvas:#191919;
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;min-height:100%;background:var(--bg);color:var(--ink)}
body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
button,input,textarea,select{font:inherit;color:inherit}
button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;border:1px solid var(--line);border-radius:11px;background:var(--surface);padding:0 13px;transition:background .14s,opacity .14s,transform .1s}
button:active:not(:disabled){opacity:.75;transform:scale(.98)}
button:disabled{opacity:.42;cursor:not-allowed}
button.primary{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:560}
button.flat{border-color:transparent;background:transparent}
button.iconBtn{width:36px;height:36px;min-height:36px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--ink);flex:none}
button.iconBtn:active:not(:disabled){background:var(--surface-2)}
button:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
/* Zero green rectangular focus outline inside text fields & rounded composer */
textarea:focus,textarea:focus-visible,input:focus,input:focus-visible,select:focus,select:focus-visible{outline:none;box-shadow:none}
h1,h2,h3,p{margin:0}
h2{font-size:.98rem;font-weight:600;letter-spacing:-.01em}
p{line-height:1.62}
small,.muted{color:var(--dim);font-size:.82rem}
svg{flex-shrink:0;display:block}
#shell{width:min(100%,680px);margin:0 auto;min-height:100svh;display:flex;flex-direction:column}

/* Sticky frosted navigation headers */
.appHeader{position:sticky;top:0;z-index:10;background:var(--header-bg);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);border-bottom:1px solid var(--line);padding:calc(env(safe-area-inset-top) + 8px) 16px 10px}
.listTop{display:flex;align-items:center;justify-content:space-between;gap:10px;height:44px}
.brandRow{display:flex;align-items:center;gap:9px;min-width:0}
.brandRow img{width:28px;height:28px;border-radius:8px;flex:none}
.brandRow h1{font-size:19px;font-weight:650;letter-spacing:-.03em}
.topRight{display:flex;align-items:center;gap:6px}
.connPill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11.5px;color:var(--dim);background:var(--surface-2);border:1px solid transparent;white-space:nowrap}
.connPill i{width:6px;height:6px;border-radius:50%;background:var(--warn)}
.connPill.isOn i{background:#4ead6f}
.connPill.isOff{color:var(--warn);border-color:color-mix(in srgb,var(--warn) 35%,transparent)}

/* Balanced 3-column iOS project nav bar */
.projHeader{padding:calc(env(safe-area-inset-top) + 4px) 10px 10px}
.navBar{display:grid;grid-template-columns:58px minmax(0,1fr) 58px;align-items:center;height:44px;gap:4px}
.navBar>:first-child{justify-self:start}
.navBar>:last-child{justify-self:end}
.navCenter{text-align:center;min-width:0;display:grid;gap:1px;justify-items:center}
.navCenter h1{font-size:15.5px;font-weight:620;letter-spacing:-.02em;line-height:1.25;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.navSub{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--dim);line-height:1.2;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.saveBtn{min-height:32px;padding:0 12px;border-radius:999px;font-size:13.5px;font-weight:600;border:0;background:transparent;color:var(--accent);width:auto;white-space:nowrap}
.saveBtn:disabled{color:var(--dim);opacity:.45;background:transparent}
.saveBtn.isDirty{background:var(--accent);color:#141a17}

/* Sleek segmented pill control */
.segControl{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin:8px 6px 0;padding:3px;height:34px;border-radius:10px;background:var(--seg-bg)}
.segControl button{min-height:0;height:100%;border:0;border-radius:8px;background:transparent;color:var(--dim);font-size:13px;font-weight:500;padding:0 6px;box-shadow:none}
.segControl button.active{background:var(--seg-active);color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.14)}

/* Search pill */
.searchBox{display:flex;align-items:center;gap:8px;height:38px;margin-top:8px;padding:0 12px;border-radius:12px;background:var(--surface-2);border:1px solid transparent;transition:border-color .15s,background .15s}
.searchBox:focus-within{border-color:var(--line);background:var(--surface)}
.searchBox svg{color:var(--dim)}
.searchBox input{flex:1;min-width:0;height:100%;border:0;background:transparent;padding:0;font-size:15px;color:var(--ink)}
.searchBox input::placeholder{color:var(--dim)}

/* Project list */
.list{padding:4px 0 28px}
.projItem{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:13px 16px;min-height:70px;border:0;border-radius:0;background:transparent;position:relative}
.projItem::after{content:"";position:absolute;left:68px;right:0;bottom:0;height:1px;background:var(--line);opacity:.7}
.projItem:last-child::after{display:none}
.projItem:active{background:var(--surface-2)}
.avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:none;font-size:16px;font-weight:600;color:#fff;letter-spacing:-.02em}
.copy{flex:1;min-width:0;display:grid;gap:3px}
.copy b{font-size:15.5px;font-weight:560;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink)}
.copy small{font-size:13px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.projRight{display:grid;justify-items:end;gap:6px;flex:none;align-self:center}
.projRight time{font-size:11.5px;color:var(--dim);font-variant-numeric:tabular-nums}

/* Status icons */
.stIcon{display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;flex:none}
.stIcon.sm{width:12px;height:12px}
.stSpin{width:12px;height:12px;border-radius:50%;border:1.8px solid color-mix(in srgb,var(--accent) 26%,transparent);border-top-color:var(--accent);animation:octoSpin .95s linear infinite}
.stIcon.sm .stSpin{width:10px;height:10px;border-width:1.5px}
@keyframes octoSpin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.stSpin{animation:none}}

/* Chat stream */
.body{flex:1;padding:16px 16px 24px;display:flex;flex-direction:column}
.chatFeed{gap:18px;padding-bottom:16px}
.loadMore{align-self:center;min-height:32px;padding:0 14px;font-size:12.5px;color:var(--dim);border-radius:999px;background:var(--surface-2);border:0}
.msg{display:flex;flex-direction:column;gap:5px;overflow-wrap:anywhere}
.msg.mine{align-items:flex-end;padding-left:14%}
.msgBubble{max-width:100%;padding:10px 14px;border-radius:18px 18px 5px 18px;background:var(--bubble);color:var(--bubble-ink);font-size:15.5px;line-height:1.58;white-space:pre-wrap}
.msgTime{font-size:11px;color:var(--dim);opacity:.78;font-variant-numeric:tabular-nums;padding:0 2px}
.msgHead{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--dim)}
.msgHead strong{font-weight:600;color:var(--ink);font-size:12.5px}
.msgModel{font-size:11.5px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;max-width:100%}
.msgBadge{display:inline-flex;align-items:center;padding:1.5px 7px;border-radius:999px;font-size:10.5px;color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent);font-weight:550}
.msgProse{font-size:15.5px;line-height:1.72;color:var(--ink)}
.msgProse p{margin:0 0 10px}
.msgProse p:last-child{margin-bottom:0}
.msgProse ul{margin:6px 0 10px;padding-left:18px;display:grid;gap:4px}
.msgProse code{font:13.5px ui-monospace,SFMono-Regular,Menlo,monospace;padding:1px 5px;border-radius:5px;background:var(--surface-2);color:var(--ink)}
.msgFoot{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dim);opacity:.78;font-variant-numeric:tabular-nums}
.typingRow{display:inline-flex;align-items:center;gap:7px;font-size:13px;color:var(--dim);padding:4px 0}
.typingDots{display:inline-flex;gap:3px}
.typingDots i{width:5px;height:5px;border-radius:50%;background:var(--accent);opacity:.4;animation:dotPulse 1.2s ease-in-out infinite}
.typingDots i:nth-child(2){animation-delay:.18s}
.typingDots i:nth-child(3){animation-delay:.36s}
@keyframes dotPulse{0%,100%{opacity:.3}50%{opacity:1}}

/* Floating capsule composer */
.composeWrap{position:sticky;bottom:0;z-index:8;padding:6px 12px max(12px,env(safe-area-inset-bottom));background:linear-gradient(to top,var(--bg) 78%,transparent)}
.quickRow{display:flex;align-items:center;gap:6px;overflow-x:auto;padding:0 2px 8px;scrollbar-width:none}
.quickRow::-webkit-scrollbar{display:none}
.chip{flex:none;min-height:29px;height:29px;padding:0 12px;border-radius:999px;font-size:12.5px;font-weight:500;background:var(--surface);border:1px solid var(--line);color:var(--ink)}
.chip.accent{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 42%,transparent)}
.chip.warn{color:var(--warn);border-color:color-mix(in srgb,var(--warn) 42%,transparent);background:color-mix(in srgb,var(--warn) 8%,var(--surface))}
.composerBox{display:flex;align-items:flex-end;gap:8px;padding:6px 6px 6px 15px;border-radius:24px;background:var(--surface);border:1px solid var(--line);box-shadow:0 4px 18px rgba(0,0,0,.08);transition:border-color .16s}
.composerBox:focus-within{border-color:color-mix(in srgb,var(--ink) 32%,var(--line))}
.composerBox textarea{flex:1;min-width:0;min-height:24px;max-height:132px;padding:5px 0;margin:0;border:0;background:transparent;resize:none;font-size:16px;line-height:1.45;color:var(--ink);overflow-y:auto}
.composerBox textarea::placeholder{color:var(--dim)}
.sendBtn{width:34px;height:34px;min-height:34px;border-radius:50%;padding:0;border:0;background:var(--ink);color:var(--bg);flex:none}
.sendBtn:disabled{background:var(--surface-2);color:var(--dim);opacity:.75}

/* Project Details & Settings iOS grouped sheets */
.sheet{padding:16px 16px 36px;display:grid;gap:18px}
.groupLabel{font-size:12px;font-weight:550;color:var(--dim);padding:0 12px 6px;display:block}
.groupCard{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.groupRow{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:10px 14px;border-bottom:1px solid var(--line);font-size:14.5px}
.groupRow:last-child{border-bottom:0}
.groupRow.stack{display:grid;gap:8px;align-items:stretch}
.groupRowLabel{color:var(--ink);flex:none;white-space:nowrap}
.groupRowVal{color:var(--dim);font-size:13.5px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.fieldInput{flex:1;min-width:0;border:0;background:transparent;text-align:right;font-size:14.5px;color:var(--ink);padding:2px 0}
.fieldInput::placeholder{color:var(--dim);opacity:.7}
.pillSeg{display:grid;gap:2px;padding:3px;border-radius:9px;background:var(--seg-bg)}
.pillSeg.cols2{grid-template-columns:repeat(2,1fr)}
.pillSeg.cols3{grid-template-columns:repeat(3,1fr)}
.pillSeg button{min-height:30px;height:30px;border:0;border-radius:7px;background:transparent;color:var(--dim);font-size:12.5px;font-weight:500;padding:0 8px}
.pillSeg button.active{background:var(--seg-active);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.14)}
.groupNote{font-size:12px;color:var(--dim);padding:6px 12px 0;line-height:1.5}
.sheetFold{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.sheetFold summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;padding:13px 14px;font-size:14.5px;font-weight:520}
.sheetFold summary::-webkit-details-marker{display:none}
.sheetFoldBody{border-top:1px solid var(--line)}
.dangerBtn{width:100%;min-height:46px;border-radius:14px;background:var(--surface);border:1px solid var(--line);color:var(--danger);font-size:15px;font-weight:550}
.dangerBtn:active{background:color-mix(in srgb,var(--danger) 10%,var(--surface))}
.selectClean{border:0;background:transparent;color:var(--dim);font-size:14.5px;text-align:right;text-align-last:right;padding:4px 0}

/* Empty / Error / Login */
.empty{padding:54px 24px;text-align:center;color:var(--dim);display:grid;gap:10px;justify-items:center}
.empty h2{color:var(--ink);font-size:16.5px}
.notice{padding:11px 14px;background:var(--surface);border:1px solid var(--line);border-radius:12px;margin:12px 16px 4px;font-size:13px;color:var(--warn);overflow-wrap:anywhere}
.login{margin:auto;width:min(100%,380px);text-align:center;padding:34px 24px;display:grid;gap:14px;justify-items:center}
.login img{width:62px;height:62px;border-radius:16px}
.login h1{font-size:27px;font-weight:650;letter-spacing:-.035em;line-height:1.2}
.login p{color:var(--dim);font-size:14.5px;line-height:1.6}
.login button{width:100%;min-height:48px;border-radius:13px;font-size:15.5px}
.wxBanner{width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--accent) 36%,transparent);background:color-mix(in srgb,var(--accent) 10%,var(--surface));font-size:13px;line-height:1.55;color:var(--ink)}
.wxBanner b{display:flex;align-items:center;justify-content:space-between;font-size:13.5px;margin-bottom:3px;color:var(--accent)}

/* Done & Plan polished views */
.digest{overflow-wrap:anywhere}.digest h2{margin:0 0 10px;font-size:15.5px}.digest progress{accent-color:var(--accent);width:100%;height:5px;display:block;margin:6px 0 14px;border-radius:99px}
.digestProgress,.digestCaption,.digestMeta{display:flex;gap:8px;align-items:center;font-size:12.5px;flex-wrap:wrap;color:var(--dim);font-variant-numeric:tabular-nums}
.digestProgress b,.digestCaption small,.digestMeta time{margin-left:auto}.digestCaption{margin-top:18px}
.digestCard{background:var(--surface);border:1px solid var(--line);padding:13px 14px;border-radius:13px;margin:8px 0}
.digestMeta{margin-bottom:6px}.digestMeta span{color:var(--accent)}.caution .digestMeta span,.digestNotice{color:var(--warn)}
.digestCard p,.digestCard small{font-size:13.5px;line-height:1.58;color:var(--dim);margin:4px 0 0;display:block}
.digestLead{line-height:1.65;color:var(--ink);font-size:14.5px;margin-bottom:10px}
.digestFiles{display:flex;gap:7px;flex-wrap:wrap}.digestFiles span{background:var(--surface-2);border-radius:8px;padding:5px 10px;font-size:12.5px}
details[data-fold]{border-top:1px solid var(--line);margin:14px 0}details[data-fold]>summary{padding:13px 0;color:var(--dim);font-size:13.5px;cursor:pointer}
.doneView{display:grid;gap:14px}.doneMeta{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;font-size:12px;color:var(--dim)}
.doneText{white-space:pre-wrap;line-height:1.7;overflow-wrap:anywhere;margin:4px 0;font-size:14.5px}
.doneIntro h3,.doneSection h3{margin:12px 0 8px;font-size:15px}.doneIntro h4{margin:14px 0 6px;font-size:13.5px}
.donePending{color:var(--warn)}.doneAttention{display:inline-block;margin:6px 0 2px;padding:4px 10px;border-radius:9px;border:1px solid var(--line);background:var(--surface);font-size:12.5px}
.doneFile{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid var(--line)}
.doneFile.isPrimary{padding:13px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);margin:6px 0}
.doneFileHead{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.doneBadge{display:inline-flex;align-items:center;padding:1.5px 8px;border-radius:99px;font-size:11px;border:1px solid var(--line);color:var(--dim)}
.doneBadge.verified{border-color:var(--accent);color:var(--accent)}.doneBadge.pending{border-color:var(--warn);color:var(--warn)}
.doneFileIcon{border:1px solid var(--line);border-radius:8px;padding:7px 6px;font-size:10.5px;color:var(--dim);min-width:42px;text-align:center;background:var(--surface-2)}
.doneFileBody{flex:1;min-width:150px;overflow-wrap:anywhere}.doneFileBody small{display:block;color:var(--dim);margin:3px 0}.doneEvidence{color:var(--accent)!important}
.doneFold,.flowDetail{border:1px solid var(--line);border-radius:12px;padding:11px 13px;margin:7px 0;background:var(--surface)}
.doneFold summary,.flowDetail summary{cursor:pointer;font-size:13.5px}.doneFold summary span,.flowDetail summary small{margin-left:7px;color:var(--dim)}
.doneReview{padding:10px 0;border-top:1px solid var(--line)}.doneReview small{margin-left:8px}
.digestExpand>summary{list-style:none;cursor:pointer}.digestExpand>summary::-webkit-details-marker{display:none}
.digestTitleRow{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.digestExpandHint{font-style:normal;font-size:11.5px;color:var(--accent);flex:none}
.digestExpand[open] .digestShortTitle,.digestExpand[open] .digestShortBody,.digestExpand[open] .digestExpandHint{display:none}
.digestFull{display:grid;gap:6px;margin-top:4px}.digestExtraBlock{margin-top:6px;padding-top:6px;border-top:1px dashed var(--line)}
.offlineBadge{display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:11px;border:1px solid var(--warn);color:var(--warn)}

/* Workflow flowchart */
.flowLegend{display:flex;flex-wrap:wrap;gap:10px;font-size:11.5px;color:var(--dim);margin:8px 0 4px}
.flowLegend span{display:inline-flex;align-items:center;gap:5px}
.legLine{display:inline-block;width:15px;border-top:2px solid var(--dim)}.legLine.branch{border-top-color:var(--accent)}.legLine.loop{border-top-color:var(--warn);border-top-style:dashed}
.flowViewport{overflow:auto;border:1px solid var(--line);border-radius:14px;margin:10px 0 16px;background:var(--octo-canvas);-webkit-overflow-scrolling:touch}
.flowCanvas{position:relative;color:var(--dim)}.flowCanvas>svg{position:absolute;inset:0;pointer-events:none}
.flowEdge{fill:none;stroke:var(--dim);stroke-width:1.35}.flowEdge.loop{stroke:var(--warn);stroke-dasharray:6 4}.flowEdge.branch{stroke:var(--accent)}
.flowEdgeLabel{font-size:10px;fill:var(--ink);paint-order:stroke;stroke:var(--octo-canvas);stroke-width:4px}.flowEdgeLabel.loop{fill:var(--warn)}
.flowCard{position:absolute;padding:10px 12px;background:var(--surface);border:1px solid var(--line);border-radius:11px;display:flex;flex-direction:column;gap:4px;overflow:hidden;cursor:pointer}
.flowCard.kind-decision{border-style:dashed}.flowCard.kind-milestone{border-radius:16px}
.flowCard small{font-size:calc(11px * var(--flow-scale,1));color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.flowCard strong{font-size:calc(13.5px * var(--flow-scale,1));line-height:1.35;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.flowCardBottom{display:flex;gap:6px;align-items:center;margin-top:auto;font-size:calc(10px * var(--flow-scale,1));color:var(--dim)}
.flowCardBottom i{width:7px;height:7px;background:var(--dim);border-radius:50%}
.flowCard.accepted,.flowCard.passed,.flowCard.reached{border-color:var(--accent)}
.flowCard.accepted i,.flowCard.passed i,.flowCard.reached i{background:var(--accent)}
.flowCard.running i,.flowCard.delivered i,.flowCard.rejected i,.flowCard.returned i{background:var(--warn)}
.flowRework{padding:1px 5px;border-radius:99px;border:1px solid var(--warn);color:var(--warn)}
.flowTimeline{margin:8px 0;padding:8px 10px;border-radius:9px;background:var(--bg);border:1px solid var(--line)}
.flowTimeline ul{margin:5px 0 0;padding-left:16px;font-size:12.5px;line-height:1.6}
.flowDetail p{font-size:13px;line-height:1.6;margin:6px 0}.flowTransition{color:var(--accent)}

/* Toast pill */
#alert{position:fixed;left:50%;transform:translateX(-50%);bottom:max(22px,env(safe-area-inset-bottom));max-width:calc(100% - 32px);background:var(--ink);color:var(--bg);padding:9px 16px;border-radius:999px;font-size:13px;font-weight:520;z-index:30;box-shadow:0 8px 24px rgba(0,0,0,.22);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#alert:empty{display:none}
`;

export function mobilePage(signedIn,opts={}){
 const wx=opts.wechat?'<div class="wxBanner"><b><span>建议在默认浏览器打开（Safari / Chrome）</span><span>↗</span></b>微信内置浏览器无法读取手机已保存的 Google 账号。请点右上角「···」→「在默认浏览器打开」，即可一键登录 Google 并添加到主屏幕。</div>':'';
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Octo"><meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#1f1f1f" media="(prefers-color-scheme: dark)"><link rel="manifest" href="/mobile/manifest.json"><link rel="apple-touch-icon" href="/mobile/icon.svg"><title>Octo</title><style>'+css+'</style></head><body><main id="shell">'+(signedIn?'<header class="appHeader"><div class="listTop"><div class="brandRow"><img src="/mobile/icon.svg" alt=""><h1>Octo</h1></div></div></header><section class="empty"><span class="stSpin" aria-hidden="true"></span><p>正在连接工作台…</p></section>':'<section class="login">'+wx+'<img src="/mobile/icon.svg" alt=""><h1>One Creator.<br>Thousandfold Output.</h1><p>在手机上随时远程查看进展并指挥项目（无需同一 Wi-Fi），计算与文件始终保存在你的电脑上。</p><form method="post" action="/mobile/start" style="width:100%"><button class="primary">登录 Octo</button></form><small style="margin-top:8px">iPhone 点 Safari「分享 → 添加到主屏幕」即可当 App 使用</small><a href="https://octodesk.cn" style="color:var(--dim);font-size:12.5px;text-decoration:none;margin-top:8px">octodesk.cn</a></section>')+'</main><div id="alert" role="status" aria-live="polite"></div>'+(signedIn?'<script type="module" src="/mobile/app.js"></script>':'')+'</body></html>';
}

export const mobileScript=
 "const PREVIEWABLE_RE="+PREVIEWABLE_RE.toString()+";\n"+
 "const HARNESS_NAMES="+JSON.stringify(HARNESS_NAMES)+";\n"+
 [flowEsc,formatModelName,formatExecutor,doneEsc,doneText,doneFile,doneFold,agentName].map((f,i)=>"const "+["flowEsc","formatModelName","formatExecutor","doneEsc","doneText","doneFile","doneFold","agentName"][i]+"="+f.toString()+";").join("\n")+"\n"+
 [cleanText,fullParagraphs,renderDigestCard,tokenSummaryText,workflowLayout,fallbackFlow,workflowMarkup,detailedDone,digestClock,digestText,projectGlance,planGlance,doneMarkup].map(f=>f.toString()).join("\n")+"\n"+
 String.raw`
const $=s=>document.querySelector(s),shell=$('#shell');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const CACHE_KEY='octo-mobile-cache-v1';
const MORANDI=['#6f8a82','#788aa3','#9b8678','#857c94','#8f9174','#9e7c7e','#6e8694','#8a837a'];
let account,projects=[],current=null,tab='chat',older=[],draft='',query='',settings=false,infoSheet=false,receiptRows=[],err='',busy=false,refreshing=false,alertTimer,connected=false,pendingRender=false,uncertain=null,installEvt=null,fromCache=false,detailDraft=null,detailBase='';
try{const snap=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');if(Array.isArray(snap?.projects)){projects=snap.projects;account=snap.account||null;fromCache=true;}}catch{}
const prevStates=new Map();
const isStandalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(settings||!current)render();});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/mobile/sw.js',{scope:'/mobile'}).catch(()=>{});

const states={draft:'未启动',running:'运行中',queued:'排队中',pausing:'暂停中',paused:'已暂停',waiting:'待确认',done:'已完成',error:'异常',ended:'已终止'};
const ICONS={
  back:'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  more:'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  settings:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74 0-1.25.4-1.51 1z"/></svg>',
  search:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>',
  send:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  chevDown:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  status(st,sm){
    const cls='stIcon'+(sm?' sm':'');
    if(['running','queued','pausing'].includes(st))return '<span class="'+cls+'" aria-hidden="true"><i class="stSpin"></i></span>';
    if(st==='done')return '<span class="'+cls+'" style="color:#4ead6f" aria-hidden="true"><svg width="'+(sm?11:14)+'" height="'+(sm?11:14)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></span>';
    if(st==='error')return '<span class="'+cls+'" style="color:#e06c6c" aria-hidden="true"><svg width="'+(sm?11:14)+'" height="'+(sm?11:14)+'" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/><rect x="11" y="6.5" width="2" height="7" rx="1" fill="#fff"/><circle cx="12" cy="16.8" r="1.25" fill="#fff"/></svg></span>';
    if(st==='waiting')return '<span class="'+cls+'" style="color:#d4a36a" aria-hidden="true"><svg width="'+(sm?11:14)+'" height="'+(sm?11:14)+'" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/><rect x="11" y="6.5" width="2" height="7" rx="1" fill="#1f1f1f"/><circle cx="12" cy="16.8" r="1.25" fill="#1f1f1f"/></svg></span>';
    if(st==='paused')return '<span class="'+cls+'" style="color:var(--dim)" aria-hidden="true"><svg width="'+(sm?10:12)+'" height="'+(sm?10:12)+'" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg></span>';
    return '<span class="'+cls+'" style="color:var(--dim)" aria-hidden="true"><svg width="'+(sm?8:9)+'" height="'+(sm?8:9)+'" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4" fill="currentColor" opacity=".45"/></svg></span>';
  }
};
const avatarBg=t=>{let h=0;const s=String(t||'O');for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return MORANDI[h%MORANDI.length];};
function fmtClock(ts,withDate=false){
  if(!Number.isFinite(ts)||ts<=0)return '';
  const d=new Date(ts),now=new Date();
  const hh=String(d.getHours()).padStart(2,'0'),mm=String(d.getMinutes()).padStart(2,'0');
  const sameDay=d.toDateString()===now.toDateString();
  if(sameDay)return hh+':'+mm;
  const dm=(d.getMonth()+1)+'/'+d.getDate();
  return withDate?dm+' '+hh+':'+mm:dm;
}
function renderMd(raw){
  const safe=esc(raw);
  const inline=s=>s.replace(/\x60([^\x60\n]+)\x60/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>');
  const blocks=safe.split(/\n{2,}/);
  return blocks.map(blk=>{
    const lines=blk.split('\n');
    if(lines.every(l=>/^\s*[-•*]\s+/.test(l))){
      return '<ul>'+lines.map(l=>'<li>'+inline(l.replace(/^\s*[-•*]\s+/,''))+'</li>').join('')+'</ul>';
    }
    return '<p>'+lines.map(inline).join('<br>')+'</p>';
  }).join('');
}
function pref(){try{return JSON.parse(localStorage.getItem('octo-mobile-prefs'))||{}}catch{return {}}}
function apply(){const p=pref();document.documentElement.dataset.theme=p.theme||'auto';document.documentElement.style.setProperty('--scale',String(p.font||100)/100)}
function notify(s){$('#alert').textContent=s;clearTimeout(alertTimer);alertTimer=setTimeout(()=>$('#alert').textContent='',3200)}
async function request(action,data={}){const r=await fetch('/v1/mobile/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store',credentials:'same-origin'});if(r.status===401){location.replace('/mobile');throw Error('登录已过期')}const x=await r.json();if(!r.ok)throw Error(x.error||'无法连接');return x}
const btn=(act,text,cls='',extra='')=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+extra+'>'+text+'</button>';
function saveDraft(){if($('#draft'))draft=$('#draft').value}
function autoSize(el){if(!el)return;el.style.height='auto';el.style.height=Math.min(132,Math.max(24,el.scrollHeight))+'px';}
function initDetailDraft(p){
  const s=p?.snapshot||{};
  detailDraft={
    title:String(p?.title||s.title||''),
    description:String(s.description||''),
    mode:s.mode==='step'?'step':'auto',
    length:[1,2,3].includes(Number(s.chatStyle?.length))?Number(s.chatStyle.length):1,
    tone:[1,2,3].includes(Number(s.chatStyle?.tone))?Number(s.chatStyle.tone):1,
  };
  detailBase=JSON.stringify(detailDraft);
}
const detailDirty=()=>!!detailDraft&&JSON.stringify(detailDraft)!==detailBase;
function updateSaveBtn(){
  const b=$('[data-act="saveDetails"]');
  if(!b)return;
  const dirty=detailDirty();
  b.disabled=!dirty||busy;
  b.classList.toggle('isDirty',dirty);
}
function msgModelLabel(m){
  const inv=m.invocation;if(!inv)return '';
  if(inv.agent==='relay')return 'Chat Agent';
  const model=inv.reportedModel||inv.requested||inv.configured||'';
  return [inv.agentName,model].filter(Boolean).join(' · ');
}
function roleLabel(r){return r?.agent?formatExecutor(r.agent,r.model,null,false):'未设置';}

function render(){
  const focus=document.activeElement?.id;
  const selection=focus==='draft'&&$('#draft')?[$('#draft').selectionStart,$('#draft').selectionEnd]:null;
  const scroll=window.scrollY;
  const nearBottom=document.documentElement.scrollHeight-window.innerHeight-scroll<140;
  saveDraft();
  const p=current&&projects.find(x=>x.id===current),s=p?.snapshot;

  if(settings){
    const f=pref();
    const notifOn=f.notify!==false&&typeof Notification!=='undefined'&&Notification.permission==='granted';
    shell.innerHTML=
      '<header class="appHeader projHeader"><div class="navBar">'+
        btn('back',ICONS.back,'iconBtn','aria-label="返回"')+
        '<div class="navCenter"><h1>设置</h1></div>'+
        '<span></span>'+
      '</div></header>'+
      '<section class="sheet">'+
        '<div><span class="groupLabel">账号与显示</span><div class="groupCard">'+
          '<div class="groupRow"><span class="groupRowLabel">当前账号</span><span class="groupRowVal">'+esc(account?.email||'—')+'</span></div>'+
          '<div class="groupRow"><span class="groupRowLabel">外观主题</span><select id="theme" class="selectClean"><option value="auto">跟随系统</option><option value="dark">深色</option><option value="light">浅色</option></select></div>'+
          '<div class="groupRow"><span class="groupRowLabel">字号比例</span><select id="font" class="selectClean">'+Array.from({length:17},(_,i)=>75+i*5).map(n=>'<option value="'+n+'">'+n+'%</option>').join('')+'</select></div>'+
          '<div class="groupRow"><span class="groupRowLabel">进展通知</span><select id="notifyPref" class="selectClean"><option value="on">开启</option><option value="off">关闭</option></select></div>'+
        '</div></div>'+
        (!isStandalone()?'<div><span class="groupLabel">安装为手机应用</span><div class="groupCard"><div class="groupRow stack"><p class="muted" style="font-size:13.5px;line-height:1.55">'+(installEvt?'点击下方按钮直接安装到手机桌面，全屏独立运行。':'iPhone Safari 点底部「分享 → 添加到主屏幕」；Android Chrome/Edge 点菜单「安装应用」。')+'</p>'+(installEvt?btn('installApp','安装 Octo 到桌面','primary'):'')+'</div></div></div>':'')+
        '<div><button type="button" data-act="logout" class="dangerBtn">退出登录</button></div>'+
      '</section>';
    $('#theme').value=f.theme||'auto';$('#font').value=f.font||100;$('#notifyPref').value=notifOn?'on':'off';
    return;
  }

  if(!p){
    current=null;infoSheet=false;detailDraft=null;
    const rows=projects.filter(x=>x.title.toLowerCase().includes(query.toLowerCase()));
    const connCls=connected?'isOn':(fromCache?'isOff':'');
    const connTxt=connected?'已连接':(fromCache?'离线':'连接中');
    shell.innerHTML=
      '<header class="appHeader">'+
        '<div class="listTop">'+
          '<div class="brandRow"><img src="/mobile/icon.svg" alt=""><h1>Octo</h1></div>'+
          '<div class="topRight">'+
            '<span class="connPill '+connCls+'"><i></i>'+connTxt+'</span>'+
            (installEvt&&!isStandalone()?btn('installApp','安装','chip'):'')+
            btn('settings',ICONS.settings,'iconBtn','aria-label="设置"')+
          '</div>'+
        '</div>'+
        '<div class="searchBox">'+ICONS.search+'<input id="search" placeholder="搜索项目" value="'+esc(query)+'"></div>'+
      '</header>'+
      (err?'<div class="notice">'+esc(err)+'</div>':'')+
      '<div class="list">'+(rows.length?rows.map(x=>{
        const st=x.snapshot?.state||'draft';
        const sub=x.accepted?(x.snapshot?.description||(states[st]||'')+(x.snapshot?.lastEvent?' · '+x.snapshot.lastEvent:'')):'收到共享邀请';
        const t=fmtClock(x.updated||x.snapshot?.chat?.at(-1)?.time||0,false);
        return '<button class="projItem" data-act="open" data-id="'+esc(x.id)+'">'+
          '<span class="avatar" style="background:'+avatarBg(x.title)+'">'+esc(Array.from(x.title||'O')[0])+'</span>'+
          '<span class="copy"><b>'+esc(x.title)+'</b><small>'+esc(sub)+'</small></span>'+
          '<span class="projRight">'+(t?'<time>'+esc(t)+'</time>':'')+ICONS.status(st,false)+'</span>'+
        '</button>';
      }).join(''):'<section class="empty"><h2>没有远程项目</h2><p>在电脑端 Octo 的「手机远程控制」中打开项目开关，并使用同一账号登录手机，即可随时查看与指挥。</p></section>')+'</div>';
    if(focus==='search'&&$('#search')){$('#search').focus();$('#search').setSelectionRange(query.length,query.length);}
    return;
  }

  if(!p.accepted){
    shell.innerHTML=
      '<header class="appHeader projHeader"><div class="navBar">'+
        btn('back',ICONS.back,'iconBtn','aria-label="返回"')+
        '<div class="navCenter"><h1>'+esc(p.title)+'</h1></div>'+
        '<span></span>'+
      '</div></header>'+
      '<section class="empty"><h2>项目邀请</h2><p>加入后可以查看聊天、成果、计划并协同指挥。</p><div style="display:flex;gap:10px;margin-top:10px">'+btn('accept','接受邀请','primary')+btn('decline','拒绝')+'</div></section>';
    return;
  }

  const host=p.devices.find(x=>x.id===p.host);
  const hostOnline=!!host?.online;

  if(infoSheet){
    if(!detailDraft)initDetailDraft(p);
    const dd=detailDraft;
    const ag=s.agentsSummary||{};
    const statusMap={pending:'排队中',claimed:'主机已接收',done:'已执行',rejected:'被拒绝'};
    const cmdNames={chat:'发送消息',start:'启动',pause:'暂停',restart:'继续项目',steer:'调整方向',resume:'确认下一步',end:'终止',settings:'更新设置'};
    const canSave=detailDirty()&&!busy&&!p.target;
    shell.innerHTML=
      '<header class="appHeader projHeader"><div class="navBar">'+
        btn('back',ICONS.back,'iconBtn','aria-label="返回"')+
        '<div class="navCenter"><h1>项目详情</h1></div>'+
        btn('saveDetails','保存','saveBtn'+(canSave?' isDirty':''),canSave?'':'disabled')+
      '</div></header>'+
      '<section class="sheet">'+
        '<div><span class="groupLabel">基本信息</span><div class="groupCard">'+
          '<div class="groupRow"><span class="groupRowLabel">项目名称</span><input id="detailTitle" class="fieldInput" maxlength="60" value="'+esc(dd.title)+'" placeholder="输入项目名称"></div>'+
          '<div class="groupRow"><span class="groupRowLabel">项目简介</span><input id="detailDesc" class="fieldInput" maxlength="160" value="'+esc(dd.description)+'" placeholder="简短描述这个项目"></div>'+
        '</div></div>'+
        '<div><span class="groupLabel">运行与汇报风格</span><div class="groupCard">'+
          '<div class="groupRow stack"><span class="groupRowLabel">推进方式</span><div class="pillSeg cols2">'+
            '<button type="button" data-detail-set="mode" data-val="auto" class="'+(dd.mode==='auto'?'active':'')+'">连续推进</button>'+
            '<button type="button" data-detail-set="mode" data-val="step" class="'+(dd.mode==='step'?'active':'')+'">分步确认</button>'+
          '</div></div>'+
          '<div class="groupRow stack"><span class="groupRowLabel">汇报篇幅</span><div class="pillSeg cols3">'+
            ['简短','适中','详细'].map((lbl,i)=>'<button type="button" data-detail-set="length" data-val="'+(i+1)+'" class="'+(dd.length===i+1?'active':'')+'">'+lbl+'</button>').join('')+
          '</div></div>'+
          '<div class="groupRow stack"><span class="groupRowLabel">专业程度</span><div class="pillSeg cols3">'+
            ['大白话','中等','专业'].map((lbl,i)=>'<button type="button" data-detail-set="tone" data-val="'+(i+1)+'" class="'+(dd.tone===i+1?'active':'')+'">'+lbl+'</button>').join('')+
          '</div></div>'+
        '</div><p class="groupNote">修改后点右上角「保存」同步到电脑端；调整风格后会自动重写 Done 与 Plan。</p></div>'+
        '<div><span class="groupLabel">Agent 配置（电脑端）</span><div class="groupCard">'+
          '<div class="groupRow"><span class="groupRowLabel">Core Agent</span><span class="groupRowVal">'+esc(roleLabel(ag.core))+'</span></div>'+
          '<div class="groupRow"><span class="groupRowLabel">Dispatcher</span><span class="groupRowVal">'+esc(roleLabel(ag.dispatcher))+'</span></div>'+
          '<div class="groupRow"><span class="groupRowLabel">Chat Agent</span><span class="groupRowVal">'+esc(roleLabel(ag.chat))+'</span></div>'+
          '<div class="groupRow"><span class="groupRowLabel">Sub Agents</span><span class="groupRowVal">'+esc(ag.subs?.length?ag.subs.length+' 个已配置':'自动调度')+'</span></div>'+
        '</div><p class="groupNote">本地 Agent 模型与工作文件夹需在电脑端修改。</p></div>'+
        '<div><span class="groupLabel">执行主机与成员</span><div class="groupCard">'+
          '<div class="groupRow"><span class="groupRowLabel">执行主机</span><span class="groupRowVal">'+esc((host?.name||'未知')+' · '+(hostOnline?'在线':'离线'))+'</span></div>'+
          (s.limit?'<div class="groupRow"><span class="groupRowLabel">调用次数</span><span class="groupRowVal">'+esc((s.calls||0)+' / '+s.limit)+'</span></div>':'')+
          '<div class="groupRow"><span class="groupRowLabel">成员（'+p.members.length+'）</span><span class="groupRowVal">'+esc(p.members.map(m=>m.name||m.email).join('、'))+'</span></div>'+
        '</div></div>'+
        '<details class="sheetFold"><summary><span>最近指令回执</span>'+ICONS.chevDown+'</summary><div class="sheetFoldBody">'+
          (receiptRows.length?receiptRows.map(r=>'<div class="groupRow"><span class="groupRowLabel">'+esc(cmdNames[r.action]||r.action)+'</span><span class="groupRowVal">'+esc((statusMap[r.status]||r.status)+(r.receipt&&r.receipt!=='Executed on host'?' · '+r.receipt:''))+'</span></div>').join(''):'<div class="groupRow"><span class="muted">暂无记录</span></div>')+
        '</div></details>'+
        '<div style="display:grid;gap:10px">'+
          (s.state!=='ended'?btn('endProject','终止项目','dangerBtn',p.target?'disabled':''):'')+
          (!p.isOwner?btn('leave','退出共享项目','dangerBtn'):'')+
        '</div>'+
      '</section>';
    return;
  }

  const header=
    '<header class="appHeader projHeader">'+
      '<div class="navBar">'+
        btn('back',ICONS.back,'iconBtn','aria-label="返回项目列表"')+
        '<div class="navCenter"><h1>'+esc(p.title)+'</h1><span class="navSub">'+ICONS.status(s.state,true)+'<span>'+esc((states[s.state]||s.state)+(hostOnline?'':' · 主机离线'))+'</span></span></div>'+
        btn('details',ICONS.more,'iconBtn','aria-label="项目详情"')+
      '</div>'+
      '<nav class="segControl" aria-label="项目视图">'+
        ['done','chat','plan'].map(t=>'<button type="button" data-act="tab" data-id="'+t+'" class="'+(tab===t?'active':'')+'" aria-pressed="'+(tab===t)+'">'+(t==='done'?'Done':t==='chat'?'Chat':'Plan')+'</button>').join('')+
      '</nav>'+
    '</header>';

  if(tab!=='chat'){
    const project={remote:true,state:s.state,deliverables:s.deliverables,workflow:s.workflow,workflowProgress:s.workflowProgress,superPlan:s.plan,coreSummary:s.done?{text:s.done}:null,corePlanSummary:s.future?{text:s.future}:null};
    const content=tab==='done'
      ?doneMarkup(project)
      :'<section class="digest"><h2>执行路线图</h2>'+(s.future?'<div class="digestLead"><p>'+esc(s.future)+'</p></div>':'')+workflowMarkup({workflow:s.workflow,workflowProgress:s.workflowProgress,superPlan:s.plan,state:s.state,chatStyle:s.chatStyle,graphScale:(pref().font||100)/100})+'</section><details data-fold="next"><summary>接下来待办</summary>'+planGlance(project)+'</details>'+(s.criteria?.length?'<details data-fold="criteria"><summary>验收标准 <small>'+s.criteria.length+'</small></summary><ol style="margin:8px 0 0;padding-left:20px;line-height:1.65">'+s.criteria.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ol></details>':'');
    shell.innerHTML=header+'<article class="body">'+content+'</article>';
    return;
  }

  const messages=[...new Map([...older,...s.chat].map(x=>[x.seq,x])).values()].sort((a,b)=>a.seq-b.seq);
  const quick=[];
  if(!hostOnline)quick.push('<span class="chip warn">主机离线 · 指令将排队</span>');
  if(s.state==='draft')quick.push(btn('command','开始项目','chip accent','data-id="start"'+(p.target?' disabled':'')));
  else if(['running','queued','pausing'].includes(s.state))quick.push(btn('command','暂停','chip','data-id="pause"'+(p.target?' disabled':'')));
  else if(s.state==='waiting'){quick.push(btn('command','确认继续','chip accent','data-id="resume"'+(p.target?' disabled':'')));quick.push(btn('command','重新评估','chip','data-id="restart"'+(p.target?' disabled':'')));}
  else if(s.state!=='ended')quick.push(btn('command','继续项目','chip accent','data-id="restart"'+(p.target?' disabled':'')));

  shell.innerHTML=header+
    '<article id="feed" class="body chatFeed">'+
      (p.historyCount>messages.length?btn('history','加载更早消息','loadMore'):'')+
      (messages.map(m=>{
        const mine=m.by!=='Octo'&&(m.account===account?.id||(!m.account&&m.by==='主持人'&&p.isOwner));
        const ts=fmtClock(m.time,true);
        if(mine){
          return '<div class="msg mine"><div class="msgBubble">'+esc(m.text)+'</div>'+(ts?'<time class="msgTime">'+esc(ts)+'</time>':'')+'</div>';
        }
        if(m.by==='Octo'){
          const model=msgModelLabel(m);
          const dur=m.activity&&Number.isFinite(m.activity.started)&&Number.isFinite(m.activity.finished)?Math.max(0,Math.round((m.activity.finished-m.activity.started)/1000))+'s':'';
          const badge=m.invocation?.coreAction?.label?'<span class="msgBadge">'+esc(m.invocation.coreAction.label)+'</span>':'';
          return '<div class="msg ai">'+
            '<div class="msgHead"><strong>Octo</strong>'+badge+(model?'<span class="msgModel">'+esc(model)+'</span>':'')+'</div>'+
            '<div class="msgProse">'+renderMd(m.text)+'</div>'+
            ((ts||dur)?'<div class="msgFoot">'+(ts?'<time>'+esc(ts)+'</time>':'')+(dur?'<span>'+esc(dur)+'</span>':'')+'</div>':'')+
          '</div>';
        }
        return '<div class="msg"><div class="msgHead"><strong>'+esc(m.by)+'</strong></div><div class="msgProse">'+renderMd(m.text)+'</div>'+(ts?'<div class="msgFoot"><time>'+esc(ts)+'</time></div>':'')+'</div>';
      }).join('')||'<section class="empty" style="padding:36px 12px"><h2>开始对话</h2><p>可以随时询问进展，或直接告诉 Octo 开工、暂停和调整方向。</p></section>')+
      (s.chatting?'<div class="typingRow"><span class="typingDots"><i></i><i></i><i></i></span><span>Octo 正在回复…</span></div>':'')+
    '</article>'+
    '<div class="composeWrap">'+
      (quick.length?'<div class="quickRow">'+quick.join('')+'</div>':'')+
      '<div class="composerBox">'+
        '<textarea id="draft" rows="1" maxlength="4000" placeholder="给 Octo 发消息…">'+esc(draft)+'</textarea>'+
        btn('send',ICONS.send,'sendBtn','aria-label="发送"'+(!draft.trim()||busy||p.target?' disabled':''))+
      '</div>'+
    '</div>';

  autoSize($('#draft'));
  if(focus==='draft'&&$('#draft')){$('#draft').focus({preventScroll:true});if(selection)$('#draft').setSelectionRange(...selection);}
  if(nearBottom&&focus!=='draft')window.scrollTo(0,document.documentElement.scrollHeight);else window.scrollTo(0,scroll);
}

function checkMobileNotices(next){
  const f=pref();
  if(f.notify===false||typeof Notification==='undefined'||Notification.permission!=='granted')return;
  const hasBase=prevStates.size>0;
  for(const x of next){
    const st=x.snapshot?.state||'';
    const prev=prevStates.get(x.id);
    if(hasBase&&prev&&prev!==st&&['running','queued'].includes(prev)&&['done','waiting','error'].includes(st)){
      const msg=st==='done'?'项目已完成，点击查看成果':st==='waiting'?'正在等待你的确认':'运行遇到问题，请查看';
      try{new Notification('Octo · '+x.title,{body:msg});}catch{}
    }
    prevStates.set(x.id,st);
  }
}
async function refresh(force=false){
  if(refreshing)return;refreshing=true;
  try{
    const data=await request('list');const next=data.projects||[];
    const fp=v=>JSON.stringify(v,(k,v)=>k==='seen'?undefined:v);
    const changed=fp(projects)!==fp(next)||!connected||err;
    checkMobileNotices(next);projects=next;account=data.account;connected=true;fromCache=false;err='';
    try{localStorage.setItem(CACHE_KEY,JSON.stringify({projects:next,account:data.account,savedAt:Date.now()}));}catch{}
    if(force||changed){
      if(!force&&(document.activeElement?.id==='draft'||infoSheet))pendingRender=true;
      else{pendingRender=false;render();}
    }
  }catch(e){
    connected=false;err=fromCache?'当前离线，已显示缓存快照':e.message;
    if(force||!current)render();else notify('连接中断，正在重连');
  }finally{refreshing=false;}
}
async function submit(action,text,toastMsg='已发送给主机'){
  if(busy)return;busy=true;
  try{
    const key=JSON.stringify([current,action,text]);
    const id=uncertain?.key===key?uncertain.id:crypto.randomUUID();
    uncertain={key,id};
    await request('command',{project:current,command:id,action,text});
    uncertain=null;
    if(action==='chat'){draft='';if($('#draft')){$('#draft').value='';autoSize($('#draft'));}}
    notify(toastMsg);
    await refresh(true);
  }catch(e){notify(e.message);}finally{busy=false;render();}
}
document.addEventListener('click',async e=>{
  const nodeCard=e.target.closest('[data-flow-node]');
  if(nodeCard){const d=document.querySelector('.flowDetail[data-flow-detail="'+nodeCard.dataset.flowNode+'"]');if(d){d.open=true;d.scrollIntoView?.({behavior:'smooth',block:'nearest'});}return;}
  const seg=e.target.closest('[data-detail-set]');
  if(seg&&detailDraft){
    const k=seg.dataset.detailSet,v=k==='mode'?seg.dataset.val:Number(seg.dataset.val);
    detailDraft[k]=v;
    seg.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b===seg));
    updateSaveBtn();
    return;
  }
  const b=e.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id;
  try{switch(a){
    case 'open':current=id;tab='chat';infoSheet=false;detailDraft=null;older=[];draft='';render();window.scrollTo(0,document.documentElement.scrollHeight);break;
    case 'back':
      saveDraft();
      if(settings)settings=false;
      else if(infoSheet){
        if(detailDirty()&&!confirm('还有未保存的修改，确定返回吗？'))return;
        infoSheet=false;detailDraft=null;pendingRender=false;
      }else{current=null;draft='';older=[];}
      render();window.scrollTo(0,0);break;
    case 'settings':settings=true;render();break;
    case 'tab':saveDraft();tab=id;render();window.scrollTo(0,tab==='chat'?document.documentElement.scrollHeight:0);break;
    case 'accept':case 'decline':await request(a,{project:current});await refresh(true);break;
    case 'leave':if(!confirm('确定退出此共享项目？退出后将立即失去访问权限。'))return;await request('leave',{project:current});current=null;infoSheet=false;detailDraft=null;older=[];await refresh(true);notify('已退出共享项目');break;
    case 'endProject':if(!confirm('确定终止本项目？已验收成果和聊天记录会保留。'))return;infoSheet=false;detailDraft=null;await submit('end','','已通知主机终止项目');break;
    case 'send':saveDraft();if(!draft.trim())return;await submit('chat',draft,'已发送');break;
    case 'command':saveDraft();await submit(id,['steer','restart','start'].includes(id)?draft:'','指令已送达');break;
    case 'history':{const p=projects.find(x=>x.id===current),before=Math.min(...[...older,...p.snapshot.chat].map(x=>x.seq));const h=await request('history',{project:current,before});older.push(...h.messages);render();window.scrollTo(0,0);break;}
    case 'details':
    case 'receipts':{
      const p=projects.find(x=>x.id===current);
      if(p)initDetailDraft(p);
      infoSheet=true;receiptRows=[];render();window.scrollTo(0,0);
      request('receipts',{project:current}).then(x=>{receiptRows=x.receipts||[];if(infoSheet&&!detailDirty())render();}).catch(()=>{});
      break;
    }
    case 'saveDetails':{
      if(!detailDraft||!detailDirty())return;
      const p=projects.find(x=>x.id===current);
      const patch={title:detailDraft.title.trim()||p?.title||'未命名项目',description:detailDraft.description,mode:detailDraft.mode,chatStyle:{length:detailDraft.length,tone:detailDraft.tone}};
      await submit('settings',JSON.stringify(patch),'已保存并同步到电脑端');
      if(p?.snapshot){p.title=patch.title;p.snapshot.title=patch.title;p.snapshot.description=patch.description;p.snapshot.mode=patch.mode;p.snapshot.chatStyle=patch.chatStyle;}
      detailBase=JSON.stringify(detailDraft);updateSaveBtn();
      break;
    }
    case 'installApp':if(installEvt){installEvt.prompt();await installEvt.userChoice.catch(()=>{});installEvt=null;render();}break;
    case 'logout':await request('logout');location.replace('/mobile');break;
  }}catch(e){notify(e.message);}
});
document.addEventListener('focusout',e=>{if(e.target.id==='draft'&&pendingRender){setTimeout(()=>{if(document.activeElement?.id!=='draft'&&!busy&&!infoSheet&&pendingRender){pendingRender=false;render();}},100);}});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){query=e.target.value;render();}
  if(e.target.id==='draft'){
    draft=e.target.value;autoSize(e.target);
    const sb=$('[data-act="send"]');if(sb)sb.disabled=!draft.trim()||busy;
  }
  if(e.target.id==='detailTitle'&&detailDraft){detailDraft.title=e.target.value;updateSaveBtn();}
  if(e.target.id==='detailDesc'&&detailDraft){detailDraft.description=e.target.value;updateSaveBtn();}
});
document.addEventListener('change',async e=>{
  if(['theme','font'].includes(e.target.id)){const p=pref();p[e.target.id]=e.target.id==='font'?Number(e.target.value):e.target.value;localStorage.setItem('octo-mobile-prefs',JSON.stringify(p));apply();}
  if(e.target.id==='notifyPref'){const p=pref();if(e.target.value==='on'){if(typeof Notification==='undefined'){notify('当前浏览器不支持系统通知');e.target.value='off';return;}const res=await Notification.requestPermission();p.notify=res==='granted';if(res!=='granted'){notify('请在系统设置中允许通知权限');e.target.value='off';}}else{p.notify=false;}localStorage.setItem('octo-mobile-prefs',JSON.stringify(p));}
});
apply();refresh(true);setInterval(()=>{if(!document.hidden)refresh();},2500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true);});
`;
