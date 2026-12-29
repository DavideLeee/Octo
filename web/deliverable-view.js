export const doneEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const doneText=x=>'<p class="doneText">'+doneEsc(x)+'</p>';
export const doneFile=(f,remote=false)=>'<div class="doneFile'+(f.primary?' isPrimary':'')+'"><div class="doneFileIcon">'+doneEsc((f.name.split('.').at(-1)||'FILE').slice(0,5).toUpperCase())+'</div><div class="doneFileBody"><div class="doneFileHead"><b>'+doneEsc(f.title||f.name)+'</b>'+(f.verified?'<span class="doneBadge verified">已审核</span>':'<span class="doneBadge pending">待审核 / 复核</span>')+'</div>'+(f.title!==f.name?'<small>'+doneEsc(f.name)+'</small>':'')+(f.purpose?doneText(f.purpose):'')+(f.evidence?'<small class="doneEvidence">验收依据：'+doneEsc(f.evidence)+'</small>':'')+'</div>'+(f.exists&&f.path&&!remote?'<button data-do="fileReveal" data-id="'+doneEsc(f.path)+'">定位 ↗</button>':'<small class="doneFileHint">'+ (remote?'主机文件':f.exists===false?'文件已移动或不可访问':'')+'</small>')+'</div>';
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
 const tasks=(p.workflow?.nodes||[]).filter(n=>n.kind==='task');
 const done=tasks.filter(n=>latest.get(n.id)?.state==='accepted').length;
 const stale=p.deliverables?.hasStale||p.deliverables?.overview?.stale||p.coreSummary?.stale;
 const finished=p.state==='done'&&!stale&&!p.deliverables?.pending;
 const ratio=tasks.length?Math.round(done*100/tasks.length):null;
 return {history,latest,tasks,done,stale,finished,ratio};
}
export function digestText(x,n=92){
 const s=String(x||'').replace(/^[#>*\s-]+/,'').replace(/\*\*|`/g,'').replace(/\s+/g,' ').trim();
 return doneEsc(s.length>n?s.slice(0,n)+'…':s);
}
export const agentName=id=>({codex:'Codex',workbuddy:'WorkBuddy',gemini:'Gemini',claude:'Claude',opencode:'OpenCode',dsh:'DeepSeek Harness'})[id]||id;
export function digestClock(time,zone,en){
 const d=new Date(time);
 if(!time||!Number.isFinite(+d))return '';
 const options={timeZone:zone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
 const label=d.toLocaleString(en?'en-US':'zh-CN',options);
 return '<time datetime="'+d.toISOString()+'" title="'+doneEsc(d.toLocaleString(en?'en-US':'zh-CN',{...options,year:'numeric'}))+'">'+doneEsc(label)+'</time>';
}
export function doneMarkup(p,{en=false,zone='Asia/Shanghai'}={}){
 const L=(zh,eng)=>en?eng:zh,v=p.deliverables||{},g=projectGlance(p),o=v.overview;
 const groups=v.groups||p.accepted||[];
 const events=groups.map((a,i)=>{
  const ref=p.accepted?.find(x=>x.id&&x.id===a.id)||p.accepted?.[i];
  const helpers=(ref?.nodeIds||a.nodeIds||[]).map(id=>g.history.findLast(x=>x.nodeId===id&&x.agent&&x.time<=a.time)?.agent);
  const agent=[...new Set(helpers.filter(Boolean).map(agentName))].join(' · ');
  return {title:a.title||a.task||a.reason,body:a.reason||a.summary,time:a.time,agent,
   flag:a.recheck?L('待复核','Recheck'):L('已验收','Accepted'),warn:a.recheck};
 });
 for(const x of g.history){
  if(!['failed','rejected'].includes(x.state))continue;
  const node=g.tasks.find(n=>n.id===x.nodeId);
  const agent=x.agent||g.history.findLast(r=>r.nodeId===x.nodeId&&r.agent&&r.time<=x.time)?.agent;
  events.push({title:node?.title||x.role,body:x.reason,agent:agentName(agent),time:x.time,
   flag:x.state==='failed'?L('遇到困难','Blocked'):L('退回修改','Returned'),warn:true});
 }
 if(!events.length)for(const s of p.steps||[]){
  if(s.done&&s.result&&!['plan','report'].includes(s.kind))events.push({title:s.title,body:typeof s.result==='string'?s.result:'',time:s.finishedAt||s.time,warn:s.warning||s.stale,flag:s.warning||s.stale?L('待复核','Recheck'):L('已完成','Done')});
 }
 const cards=events.reverse().sort((a,b)=>(b.time||0)-(a.time||0)).map(x=>
  '<article class="digestCard'+(x.warn?' caution':'')+'"><div class="digestMeta"><span>'+x.flag+'</span>'+digestText(x.agent,45)+digestClock(x.time,zone,en)+'</div><strong>'+digestText(x.title,55)+'</strong>'+
  (x.body&&x.body!==x.title?'<p>'+digestText(x.body)+'</p>':'')+'</article>');
 const title=g.finished?L('项目已完成','Project complete'):g.stale?L('成果待复核','Review needed'):v.pending?L('等待验收','Awaiting review'):L('已完成','Done');
 const summary=g.stale?L('要求已更新，之前的结果需要重新核对。','Requirements changed. Earlier results need review.'):o?.conclusion||p.coreSummary?.text;
 const files=(v.primary||[]).filter(f=>f.verified&&f.exists!==false).slice(0,2);
 const zoneName=zone==='Asia/Shanghai'?L('北京时间','Beijing time'):zone;
 const progress=g.ratio!==null?'<div class="digestProgress"><span>'+L('计划任务已验收','Planned tasks accepted')+' '+g.done+' / '+g.tasks.length+'</span><b>'+g.ratio+'%</b></div><progress max="100" value="'+g.ratio+'" aria-label="'+L('任务验收','Task acceptance')+'"></progress>':'';
 return '<section class="digest"><h2>'+title+'</h2>'+progress+
  (summary?'<p class="digestLead">'+digestText(summary,120)+'</p>':'')+
  (o?.attention&&!g.stale?'<p class="digestNotice">'+digestText(o.attention,76)+'</p>':'')+
  (files.length?'<div class="digestFiles">'+files.map(f=>f.path&&!p.remote?'<button data-do="fileReveal" data-id="'+doneEsc(f.path)+'" title="'+doneEsc(f.name)+'">'+digestText(f.title||f.name,32)+' ↗</button>':'<span>'+digestText(f.title||f.name,32)+'</span>').join('')+'</div>':'')+
  (cards.length?'<div class="digestCaption">'+L('最近进展','Recent activity')+'<small>'+doneEsc(zoneName)+'</small></div>'+cards.slice(0,3).join('')+
  (cards.length>3?'<details data-fold="older"><summary>'+L('更早的进展','Earlier activity')+' · '+(cards.length-3)+'</summary>'+cards.slice(3).join('')+'</details>':''):
  (!summary?'<p>'+L('还没有交付记录。','No deliveries yet.')+'</p>':''))+
  '<details data-fold="archive"><summary>'+L('全部成果与文件','All results and files')+'</summary>'+detailedDone(p)+'</details></section>';
}

export function planGlance(p,{en=false}={}){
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
 const work=g.tasks.filter(n=>g.latest.get(n.id)?.state!=='accepted').map(n=>{
  const x=g.latest.get(n.id),state=x?.state;
  const branch=edges.find(e=>e.kind==='branch'&&e.to===n.id);
  const loop=edges.find(e=>e.kind==='loop'&&e.to===n.id);
  const status={running:L('执行中','Running'),assigned:L('已分派','Assigned'),delivered:L('待验收','In review'),failed:L('遇到困难','Blocked'),rejected:L('待修改','Needs revision'),recheck:L('待复核','Recheck')}[state];
  return {rank:active.includes(state)?-1:levels.get(n.id),title:n.title,
    label:state==='running'&&!['running','pausing'].includes(p.state)?L('未完成','Unfinished'):status||(branch?L('视情况执行','Conditional'):L('待执行','Planned')),
    who:[n.role,agentName(x?.agent)].filter(Boolean).join(' · '),
    body:['failed','rejected'].includes(state)?x.reason:(branch?.label||n.purpose),
    loop:loop?loop.label+' · '+L('最多 '+loop.maxRounds+' 轮','Up to '+loop.maxRounds+' rounds'):''};
 }).sort((a,b)=>a.rank-b.rank);
 if(!g.tasks.length&&!work.length){
  const list=p.superPlan?.length?p.superPlan:(p.steps||[]).filter(x=>!x.done&&!['report','plan'].includes(x.kind)).map(x=>x.title);
  for(const title of list)work.push({title,label:L('待执行','Planned')});
 }
 const narrative=p.corePlanSummary;
 const lead=g.finished?L('已完成，没有待办。','Complete. No work left.'):narrative?.stale?L('要求已变更，等待负责人更新安排。','Waiting for an updated plan.'):narrative?.text||
   (!work.length?(g.tasks.length?L('计划中的任务已验收，等待负责人确认。','Tasks accepted. Awaiting final review.'):L('还没有计划。启动后，负责人会先安排工作。','Start the project to prepare a plan.')):'');
 const visible=g.finished||narrative?.stale?[]:work.slice(0,3);
 return '<section class="digest"><h2>'+L('接下来','Up next')+'</h2>'+
  (lead?'<p class="digestLead">'+digestText(lead,110)+'</p>':'')+
  visible.map(x=>'<article class="digestCard"><div class="digestMeta"><span>'+x.label+'</span>'+digestText(x.who,50)+'</div><strong>'+digestText(x.title,66)+'</strong>'+
    (x.body&&x.body!==x.title?'<p>'+digestText(x.body)+'</p>':'')+(x.loop?'<small>↻ '+digestText(x.loop)+'</small>':'')+'</article>').join('')+
  (visible.length&&work.length>3?'<small>'+L('另有 '+(work.length-3)+' 项，见完整路线。',(work.length-3)+' more in the full plan.')+'</small>':'')+'</section>';
}
