export const doneEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const doneText=x=>'<p class="doneText">'+doneEsc(x)+'</p>';
export const PREVIEWABLE_RE=/\.(html?|md|markdown|csv|tsv|png|jpe?g|webp|gif|svg|pdf|js|mjs|cjs|ts|tsx|jsx|py|json|css|txt|ya?ml|r|sql|sh|toml|xml|log)$/i;
export const doneFile=(f,remote=false)=>{const canPreview=!remote&&f.exists&&f.path&&PREVIEWABLE_RE.test(f.name||'');const acts=(canPreview?'<button type="button" data-do="previewFile" data-id="'+doneEsc(f.path)+'">预览</button>':'')+(f.exists&&f.path&&!remote?'<button type="button" class="flat" data-do="fileReveal" data-id="'+doneEsc(f.path)+'">定位 ↗</button>':'<small class="doneFileHint">'+(remote?'主机文件':f.exists===false?'文件已移动或不可访问':'')+'</small>');return '<div class="doneFile'+(f.primary?' isPrimary':'')+'"><div class="doneFileIcon">'+doneEsc((f.name.split('.').at(-1)||'FILE').slice(0,5).toUpperCase())+'</div><div class="doneFileBody"><div class="doneFileHead"><b>'+doneEsc(f.title||f.name)+'</b>'+(f.verified?'<span class="doneBadge verified">已审核</span>':'<span class="doneBadge pending">待审核 / 复核</span>')+'</div>'+(f.title!==f.name?'<small>'+doneEsc(f.name)+'</small>':'')+(f.purpose?doneText(f.purpose):'')+(f.evidence?'<small class="doneEvidence">验收依据：'+doneEsc(f.evidence)+'</small>':'')+'</div><div class="doneFileActions">'+acts+'</div></div>';};
export const doneFold=(label,files,remote)=>files?.length?'<details class="doneFold"><summary>'+doneEsc(label)+' <span>'+files.length+'</span></summary>'+files.map(f=>doneFile(f,remote)).join('')+'</details>':'';
export function detailedDone(p){
 const v=p.deliverables||{},o=v.overview,summary=(!o?.stale&&o?.conclusion)||p.coreSummary?.text||o?.conclusion,remote=!!p.remote;
 const old=(!p.deliverables)?(p.accepted||[]).flatMap(a=>(a.files||[]).map(path=>({name:path.split('/').at(-1),title:path.split('/').at(-1),path,exists:!remote,verified:!a.recheck}))):[];
 const groups=v.groups||[];
 const badge=v.pending?'<span class="doneBadge pending">有新交付待 Core 审核</span>':(v.hasStale||v.recheckCount)?'<span class="doneBadge pending">部分成果待按新要求复核</span>':(v.acceptedCount>0)?'<span class="doneBadge verified">已通过 Core 审核</span>':'<span class="doneBadge">等待首次验收</span>';
 return '<div class="doneView"><section class="doneIntro"><div class="doneMeta"><span>'+badge+'</span><span>'+ (v.acceptedCount||0)+' 项已验收'+(v.recheckCount?' · '+v.recheckCount+' 项待复核':'')+(v.pending?' · 待审核':'')+'</span></div>'+(p.narrating?'<p class="donePending">正在按新风格重写总结…</p>':'')+(summary?'<h3>目前的成果</h3>'+doneText(summary):'<p class="muted">暂时还没有已交付的成果，推进出第一批结果后会用通俗语言总结在这里。</p>')+(o?.attention?'<p class="doneAttention">'+doneEsc(o.attention)+'</p>':'')+((v.hasStale||o?.stale||p.coreSummary?.stale)?'<p class="donePending">项目要求已更新，这份总结等待重新核对。</p>':'')+(o?.verified?.length?'<h4>关键结论</h4><ul>'+o.verified.map(x=>'<li>'+doneEsc(x)+'</li>').join('')+'</ul>':'')+(o?.gaps?.length?'<h4>需注意</h4><ul>'+o.gaps.map(x=>'<li>'+doneEsc(x)+'</li>').join('')+'</ul>':'')+'</section>'+
 ((v.primary||[]).length?'<section class="doneSection"><h3>重点成果</h3>'+(v.inferred?'<small class="muted">按文件类型自动突出；Core 标注重点后将显示详细说明。</small>':'')+v.primary.map(f=>doneFile(f,remote)).join('')+'</section>':'')+
 doneFold('其他已交付文件',[...(v.remaining||[]),...old],remote)+doneFold('其他工作文件（未验收）',v.other,remote)+doneFold('输入资料',v.attachments,remote)+
 (groups.length?'<details class="doneFold"><summary>验收历史 <span>'+groups.length+'</span></summary>'+groups.slice().reverse().map(g=>'<section class="doneReview"><b>'+doneEsc(g.title)+'</b><small class="'+(g.recheck?'donePending':'muted')+'">'+(g.recheck?'待复核':'Core 已审核通过')+'</small>'+doneText(g.reason||'旧记录未保存验收理由')+(g.summary?'<details><summary>帮手交付依据</summary>'+doneText(g.summary)+'</details>':'')+'</section>').join('')+'</details>':'')+'</div>';
}

// Count distinct current tasks, never attempts, reviews or files.
export function projectGlance(p){
 const history=p.workflowProgress||[], latest=new Map(history.map(x=>[x.nodeId,x]));
 const nodes=p.workflow?.nodes||[];
 const isActionableMilestone=n=>n.kind==='milestone'&&(Boolean(n.purpose)||Boolean(n.criteria)||(n.maxRuns||1)>1||(n.role&&n.role!=='Core'));
 const tasks=nodes.filter(n=>n.kind==='task'||isActionableMilestone(n));
 const isNodeDone=n=>{const st=latest.get(n.id)?.state;return st==='accepted'||(n.kind==='milestone'&&st==='reached');};
 const done=tasks.filter(isNodeDone).length;
 const unreachedMilestones=nodes.filter(n=>n.kind==='milestone'&&!isNodeDone(n)).length;
 const stale=p.deliverables?.hasStale||p.deliverables?.overview?.stale||p.coreSummary?.stale;
 const finished=p.state==='done'&&!stale&&!p.deliverables?.pending&&unreachedMilestones===0;
 let ratio=tasks.length?Math.round(done*100/tasks.length):null;
 if(ratio!==null&&ratio>=100&&!finished)ratio=95;
 return {history,latest,tasks,done,stale,finished,ratio};
}
export function digestText(x,n=92){
 const s=String(x||'').replace(/^[#>*\s-]+/,'').replace(/\*\*|`/g,'').replace(/\s+/g,' ').trim();
 return doneEsc(s.length>n?s.slice(0,n)+'…':s);
}
export function cleanText(x){
 return String(x||'').replace(/^[#>*\s-]+/,'').replace(/\*\*|`/g,'').replace(/\s+/g,' ').trim();
}
export function fullParagraphs(x){
 const lines=String(x||'').replace(/\*\*|`/g,'').trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
 return lines.map(s=>'<p>'+doneEsc(s)+'</p>').join('');
}
export const agentName=id=>({codex:'Codex',workbuddy:'WorkBuddy',gemini:'Gemini',claude:'Claude',opencode:'OpenCode',dsh:'DeepSeek Harness'})[id]||id;
export function digestClock(time,zone,en){
 const d=new Date(time);
 if(!time||!Number.isFinite(+d))return '';
 const options={timeZone:zone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
 const label=d.toLocaleString(en?'en-US':'zh-CN',options);
 return '<time datetime="'+d.toISOString()+'" title="'+doneEsc(d.toLocaleString(en?'en-US':'zh-CN',{...options,year:'numeric'}))+'">'+doneEsc(label)+'</time>';
}
export function renderDigestCard(x,{zone,en,foldKey,L}){
 const rawTitle=cleanText(x.title);
 const rawBody=x.body&&cleanText(x.body)!==rawTitle?cleanText(x.body):'';
 const rawExtra=x.extra&&cleanText(x.extra)!==rawBody?cleanText(x.extra):'';
 const titleClipped=rawTitle.length>56;
 const bodyClipped=rawBody.length>96;
 const expandable=titleClipped||bodyClipped||!!rawExtra||!!x.criteria;
 const meta='<div class="digestMeta"><span>'+doneEsc(x.flag)+'</span>'+digestText(x.who||x.agent,45)+digestClock(x.time,zone,en)+'</div>';
 const loopHtml=x.loop?'<small class="digestLoop">↻ '+doneEsc(x.loop)+'</small>':'';
 if(!expandable){
  return '<article class="digestCard'+(x.warn?' caution':'')+'">'+meta+
   '<strong>'+doneEsc(rawTitle)+'</strong>'+
   (rawBody?'<p>'+doneEsc(rawBody)+'</p>':'')+loopHtml+'</article>';
 }
 const previewTitle=titleClipped?rawTitle.slice(0,56)+'…':rawTitle;
 const previewBody=bodyClipped?rawBody.slice(0,96)+'…':rawBody;
 return '<article class="digestCard isExpandable'+(x.warn?' caution':'')+'">'+
  '<details class="digestExpand" data-card="'+doneEsc(foldKey)+'">'+
  '<summary class="digestCardSummary">'+meta+
  '<div class="digestTitleRow"><strong class="digestShortTitle">'+doneEsc(previewTitle)+'</strong><em class="digestExpandHint">'+L('展开','More')+'</em></div>'+
  (previewBody?'<p class="digestShortBody">'+doneEsc(previewBody)+'</p>':'')+loopHtml+'</summary>'+
  '<div class="digestFull">'+
  (titleClipped?'<strong class="digestFullTitle">'+doneEsc(rawTitle)+'</strong>':'')+
  (rawBody?fullParagraphs(x.body):'')+
  (rawExtra?'<div class="digestExtraBlock"><small>'+L('详细交付说明','Delivery details')+'</small>'+fullParagraphs(x.extra)+'</div>':'')+
  (x.criteria?'<div class="digestExtraBlock"><small>'+L('验收标准','Acceptance criteria')+'</small>'+fullParagraphs(x.criteria)+'</div>':'')+
  '</div></details></article>';
}
export function tokenSummaryText(stats,en=false){
 if(!stats||!stats.reportedCalls)return '';
 const total=(Number(stats.input)||0)+(Number(stats.output)||0);
 const fmt=n=>n>=1_000_000?(n/1_000_000).toFixed(2)+'M':n>=1000?(n/1000).toFixed(1)+'K':String(n);
 const parts=[fmt(total)+' Tokens'];
 if((Number(stats.input)||0)>0 && (Number(stats.cached)||0)>0){
  const rate=Math.min(100,Math.round((Number(stats.cached)||0)*100/(Number(stats.input)||1)));
  parts.push((en?'Cache ':'缓存命中 ')+rate+'%');
 }
 if((Number(stats.costUsd)||0)>0){
  parts.push((en?'Est. $':'估算 $')+Number(stats.costUsd).toFixed(stats.costUsd<0.01?4:2));
 }
 return parts.join(' · ');
}
export function doneMarkup(p,{en=false,zone='Asia/Shanghai',actionHtml=''}={}){
 const L=(zh,eng)=>en?eng:zh,v=p.deliverables||{},g=projectGlance(p),o=v.overview;
 const groups=v.groups||p.accepted||[];
 const events=groups.map((a,i)=>{
  const ref=p.accepted?.find(x=>x.id&&x.id===a.id)||p.accepted?.[i];
  const nodeIds=ref?.nodeIds||a.nodeIds||[];
  const nodeTime=g.history.findLast(x=>nodeIds.includes(x.nodeId)&&x.time)?.time||0;
  const when=a.time||ref?.time||nodeTime||p.updated||0;
  const helpers=nodeIds.map(id=>g.history.findLast(x=>x.nodeId===id&&x.agent&&(!when||x.time<=when))?.agent);
  const agent=[...new Set(helpers.filter(Boolean).map(agentName))].join(' · ');
  return {key:'done-acc-'+(a.id||i),title:a.title||a.task||a.reason,body:a.reason||a.summary,extra:a.summary&&a.reason&&a.summary!==a.reason?a.summary:'',time:when,agent,
   flag:a.recheck?L('待复核','Recheck'):L('已验收','Accepted'),warn:a.recheck};
 });
 for(const [idx,x] of g.history.entries()){
  if(!['failed','rejected'].includes(x.state))continue;
  const node=g.tasks.find(n=>n.id===x.nodeId);
  const agent=x.agent||g.history.findLast(r=>r.nodeId===x.nodeId&&r.agent&&(!x.time||r.time<=x.time))?.agent;
  events.push({key:'done-hist-'+(x.nodeId||idx)+'-'+(x.time||idx),title:node?.title||x.role,body:x.reason,agent:agentName(agent),time:x.time||p.updated||0,
   flag:x.state==='failed'?L('遇到困难','Blocked'):L('退回修改','Returned'),warn:true});
 }
 if(!events.length)for(const [idx,s] of (p.steps||[]).entries()){
  if(s.done&&s.result&&!['plan','report'].includes(s.kind))events.push({key:'done-step-'+idx,title:s.title,body:typeof s.result==='string'?s.result:'',time:s.finishedAt||s.time||p.updated||0,warn:s.warning||s.stale,flag:s.warning||s.stale?L('待复核','Recheck'):L('已完成','Done')});
 }
 const cards=events.reverse().sort((a,b)=>(b.time||0)-(a.time||0)).map((x,i)=>
  renderDigestCard(x,{zone,en,foldKey:x.key||('done-'+i),L}));
 const title=g.finished?L('项目已完成','Project complete'):p.state==='error'?L('已暂停 · 需要处理','Paused · Needs attention'):g.stale?L('成果待复核','Review needed'):v.pending?L('等待验收','Awaiting review'):L('阶段成果','Progress & deliverables');
 const summary=g.stale?L('要求已更新，之前的结果需要重新核对。','Requirements changed. Earlier results need review.'):o?.conclusion||p.coreSummary?.text;
 const files=(v.primary||[]).filter(f=>f.verified&&f.exists!==false).slice(0,2);
 const zoneName=zone==='Asia/Shanghai'?L('北京时间','Beijing time'):zone;
 const tokenLine=tokenSummaryText(p.tokenStats,en);
 const progress=g.ratio!==null?'<div class="digestProgress"><span>'+L('计划任务已验收','Planned tasks accepted')+' '+g.done+' / '+g.tasks.length+(tokenLine?' · <em class="digestTokenInline">'+doneEsc(tokenLine)+'</em>':'')+'</span><b>'+g.ratio+'%</b></div><progress max="100" value="'+g.ratio+'" aria-label="'+L('任务验收','Task acceptance')+'"></progress>':(tokenLine?'<p class="digestTokenLine">'+doneEsc(tokenLine)+'</p>':'');
 const canUndo=!p.remote&&!['running','pausing','queued'].includes(p.state)&&Array.isArray(p.snapshots)&&p.snapshots.length>0;
 const snapFold=canUndo?'<details class="doneFold snapshotFold" data-fold="snapshots"><summary>'+L('版本记录（随时可撤回）','Version history')+' <span>'+p.snapshots.length+'</span></summary>'+p.snapshots.slice().reverse().map(s=>'<div class="snapshotRow"><div><b>'+doneEsc(s.title)+'</b><small>'+L('改动了 '+s.fileCount+' 个文件',s.fileCount+' file'+(s.fileCount===1?'':'s'))+(s.time?' · '+digestClock(s.time,zone,en):'')+'</small></div><button type="button" class="flat" data-do="restoreSnapshot" data-id="'+doneEsc(s.id)+'">'+L('恢复到这一版之前','Undo this step')+'</button></div>').join('')+'</details>':'';
 return '<section class="digest"><div class="digestHeadRow"><h2>'+title+'</h2>'+(actionHtml||'')+'</div>'+progress+
  (summary?'<div class="digestLead">'+fullParagraphs(summary)+'</div>':'')+
  (o?.attention&&!g.stale?'<p class="digestNotice">'+doneEsc(cleanText(o.attention))+'</p>':'')+
  (files.length?'<div class="digestFiles">'+files.map(f=>f.path&&!p.remote?'<button type="button" data-do="previewFile" data-id="'+doneEsc(f.path)+'" title="'+doneEsc(f.name)+'">'+digestText(f.title||f.name,42)+' · 预览</button>':'<span>'+digestText(f.title||f.name,42)+'</span>').join('')+'</div>':'')+
  (cards.length?'<div class="digestCaption">'+L('最近进展','Recent activity')+'<small>'+doneEsc(zoneName)+'</small></div>'+cards.slice(0,3).join('')+
  (cards.length>3?'<details data-fold="older"><summary>'+L('更早的进展','Earlier activity')+' · '+(cards.length-3)+'</summary>'+cards.slice(3).join('')+'</details>':''):
  (!summary?'<p>'+L('还没有交付记录。','No deliveries yet.')+'</p>':''))+
  snapFold+
  '<details data-fold="archive"><summary>'+L('全部成果与文件','All results and files')+'</summary>'+detailedDone(p)+'</details></section>';
}

export function planGlance(p,{en=false,zone='Asia/Shanghai'}={}){
 const L=(zh,eng)=>en?eng:zh,g=projectGlance(p);
 const edges=p.workflow?.edges||[],nodes=p.workflow?.nodes||[];
 // Rank by dependencies even if the model listed nodes out of order.
 const levels=new Map(nodes.map(n=>[n.id,0]));
 for(let i=0;i<nodes.length;i++){
  let changed=false;
  for(const e of edges)if(e.kind!=='loop'&&levels.get(e.from)>=levels.get(e.to)){
   levels.set(e.to,levels.get(e.from)+1);changed=true;
  }
  if(!changed)break;
 }
 const active=['running','assigned','delivered','rejected','failed'];
 const fallbackTime=p.corePlanSummary?.time||p.updated||0;
 const work=g.tasks.filter(n=>!['accepted','reached'].includes(g.latest.get(n.id)?.state)).map((n,i)=>{
  const x=g.latest.get(n.id),state=x?.state;
  const branch=edges.find(e=>e.kind==='branch'&&e.to===n.id);
  const loop=edges.find(e=>e.kind==='loop'&&e.to===n.id);
  const status={running:L('执行中','Running'),assigned:L('已分派','Assigned'),delivered:L('待验收','In review'),failed:L('遇到困难','Blocked'),rejected:L('待修改','Needs revision'),recheck:L('待复核','Recheck')}[state];
  const body=['failed','rejected'].includes(state)?x.reason:(branch?.label&&n.purpose?branch.label+' · '+n.purpose:(branch?.label||n.purpose));
  return {key:'plan-'+(n.id||i),rank:active.includes(state)?-1:levels.get(n.id),title:n.title,
    flag:state==='running'&&!['running','pausing'].includes(p.state)?L('未完成','Unfinished'):status||(branch?L('视情况执行','Conditional'):L('待执行','Planned')),
    warn:['failed','rejected'].includes(state),
    who:[n.role,agentName(x?.agent)].filter(Boolean).join(' · '),
    body,
    criteria:n.criteria||'',
    time:x?.time||fallbackTime,
    loop:loop?loop.label+' · '+L('最多 '+loop.maxRounds+' 轮','Up to '+loop.maxRounds+' rounds'):''};
 }).sort((a,b)=>a.rank-b.rank);
 if(!g.tasks.length&&!work.length){
  const list=p.superPlan?.length?p.superPlan:(p.steps||[]).filter(x=>!x.done&&!['report','plan'].includes(x.kind)).map(x=>x.title);
  for(const [i,title] of list.entries())work.push({key:'plan-step-'+i,title,flag:L('待执行','Planned'),time:fallbackTime});
 }
 const narrative=p.corePlanSummary;
 const lead=g.finished?L('已完成，没有待办。','Complete. No work left.'):narrative?.stale?L('要求已变更，等待负责人更新安排。','Waiting for an updated plan.'):narrative?.text||
   (!work.length?(g.tasks.length?L('计划中的任务已验收，等待负责人确认。','Tasks accepted. Awaiting final review.'):L('还没有计划。启动后，负责人会先安排工作。','Start the project to prepare a plan.')):'');
 const visible=g.finished||narrative?.stale?[]:work.slice(0,3);
 return '<section class="digest"><div class="digestHeadRow"><h2>'+L('接下来','Up next')+'</h2>'+digestClock(fallbackTime,zone,en)+'</div>'+
  (lead?'<div class="digestLead">'+fullParagraphs(lead)+'</div>':'')+
  visible.map((x,i)=>renderDigestCard(x,{zone,en,foldKey:x.key||('plan-'+i),L})).join('')+
  (visible.length&&work.length>3?'<small>'+L('另有 '+(work.length-3)+' 项，见完整路线。',(work.length-3)+' more in the full plan.')+'</small>':'')+'</section>';
}
