// Display graph geometry independent of the rendering engine. No model-generated HTML.
export const flowEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function workflowLayout(flow,scale=1){
 scale=Math.min(1.55,Math.max(.75,Number(scale)||1));
 const nodes=Array.isArray(flow?.nodes)?flow.nodes:[],ids=new Set(nodes.map(n=>n.id)),edges=(flow?.edges||[]).filter(e=>ids.has(e.from)&&ids.has(e.to));
 const forward=edges.filter(e=>e.kind!=='loop'),levels=new Map(nodes.map(n=>[n.id,0]));
 for(let pass=0;pass<nodes.length;pass++){let changed=false;for(const e of forward){const next=Math.min(nodes.length-1,levels.get(e.from)+1);if(next>levels.get(e.to)){levels.set(e.to,next);changed=true}}if(!changed)break;}
 const rows=[];for(const n of nodes)(rows[levels.get(n.id)]??=[]).push(n);
 const nw=248*scale,nh=114*scale,gapX=34*scale,gapY=78*scale,pad=38*scale,loopCount=edges.filter(e=>e.kind==='loop').length;
 const loopGutter=loopCount?(132+Math.min(loopCount,6)*34)*scale:0;
 const cols=Math.max(1,...rows.filter(Boolean).map(r=>r.length));
 const contentWidth=Math.max(320*scale,cols*(nw+gapX)-gapX+pad*2);
 const width=contentWidth+loopGutter;
 const positions=new Map(),height=Math.max(1,rows.length)*(nh+gapY)-gapY+pad*2;
 rows.forEach((r,i)=>r.forEach((n,j)=>positions.set(n.id,{x:(contentWidth-r.length*nw-(r.length-1)*gapX)/2+j*(nw+gapX),y:pad+i*(nh+gapY),w:nw,h:nh,n})));
 return {width,height,contentWidth,positions,edges};
}
export function fallbackFlow(project){
 const en=project?.lang==='en';
 const rows=project.superPlan?.length?project.superPlan:project.steps?.filter(x=>!x.done&&x.title).map(x=>x.title)||[];
 if(project.state==='done'||!rows.length)return null;
 return {nodes:rows.slice(0,20).map((title,i)=>({id:'legacy-'+i,title,kind:'milestone',role:en?'Unassigned':'尚未指定',purpose:en?'Legacy stage record; no roles or dependencies yet.':'旧版阶段记录；尚无具体角色与依赖。',criteria:'',maxRuns:1})),edges:rows.slice(1,20).map((_,i)=>({from:'legacy-'+i,to:'legacy-'+(i+1),kind:'next',label:''})),legacy:true};
}
export function workflowMarkup(project){
 const en=project?.lang==='en',L=(zh,e)=>en?e:zh;
 const flow=project.workflow?.nodes?.length?project.workflow:fallbackFlow(project);
 if(!flow)return '<div class="flowEmpty">'+(project.state==='done'?L('项目已完成，没有待执行的计划。','Project complete. Nothing left to run.'):L('等待 Core 制定详细工作路线。启动项目后，计划会在这里更新。','Waiting for Core to draft the route. Start the project and the plan will appear here.'))+'</div>';
 const scale=Math.min(1.55,Math.max(.75,Number(project.graphScale)||1)),layout=workflowLayout(flow,scale),{positions,width,height,contentWidth}=layout,history=project.workflowProgress||[];
 const stateLabels=en?{planned:'Planned',assigned:'Queued',running:'Running',delivered:'In review',accepted:'Accepted',rejected:'Returned',failed:'Failed',recheck:'Recheck',passed:'Passed',returned:'Sent back',reached:'Reached'}:{planned:'计划中',assigned:'待调度',running:'执行中',delivered:'待验收',accepted:'已验收',rejected:'已退回',failed:'执行失败',recheck:'待复核',passed:'审核通过',returned:'退回返工',reached:'已达成'};
 const rounds=n=>en?' round'+(n===1?'':'s'):'轮';
 const state=id=>{
  const rows=history.filter(x=>x.nodeId===id),recent=rows.at(-1),actual=rows.findLast(x=>x.agent),last=recent?{...actual,...recent}:null;
  const activeSlice=rows.slice(rows.findLastIndex(x=>x.state==='recheck')+1);
  const accepted=activeSlice.filter(x=>x.state==='accepted').length;
  const reworks=activeSlice.filter(x=>x.state==='rejected'||x.state==='failed'||x.state==='returned').length;
  return {rows,last,accepted,reworks};
 };
 let loopIndex=0;
 const connectors=layout.edges.map(e=>{
  const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return '';
  const loop=e.kind==='loop',branch=e.kind==='branch';
  const x=a.x+a.w/2,y=a.y+a.h,X=b.x+b.w/2,Y=b.y;
  const lane=contentWidth+14*scale+(loopIndex%6)*34*scale;
  if(loop)loopIndex++;
  const exitY=Math.min(height-12*scale,y+24*scale),enterY=Math.max(12*scale,Y-24*scale);
  const path=loop
   ?'M '+x+' '+y+' V '+exitY+' H '+lane+' V '+enterY+' H '+X+' V '+(Y-4)
   :'M '+x+' '+y+' C '+x+' '+(y+38*scale)+', '+X+' '+(Y-38*scale)+', '+X+' '+(Y-4);
  const marker=loop?'url(#flowArrowLoop)':branch?'url(#flowArrowBranch)':'url(#flowArrow)';
  const labelText=e.label?(e.label.length>22?e.label.slice(0,21)+'…':e.label)+(loop?' · ≤'+e.maxRounds+rounds(e.maxRounds):''):(loop?L('循环 ≤','Loop ≤')+e.maxRounds+rounds(e.maxRounds):'');
  const label=labelText?'<text class="flowEdgeLabel'+(loop?' loop':'')+'" x="'+(loop?lane+8*scale:(x+X)/2)+'" y="'+(loop?(a.y+b.y+a.h)/2:(y+Y)/2-7*scale)+'" text-anchor="'+(loop?'start':'middle')+'">'+flowEsc(labelText)+'</text>':'';
  return '<path class="flowEdge '+(loop?'loop':branch?'branch':'')+'" d="'+path+'" marker-end="'+marker+'"/>'+label;
 }).join('');
 const configured=project.roles;
 const roleText=r=>r?.agent?flowEsc(r.agent+(r.model?' / '+r.model:L(' / 默认模型',' / default model'))):L('未配置','Not set');
 const allocation=configured?'<div class="flowAllocation"><span>Core · '+roleText(configured.core)+'</span><span>Dispatcher · '+roleText(configured.dispatcher)+'</span><span>'+(en?(configured.helpers||[]).length+' candidate helpers · assigned by role':'候选帮手 '+(configured.helpers||[]).length+' 位 · 按业务角色动态调度')+'</span></div>':'';
 const nodes=[...positions.values()].map(({x,y,w,h,n})=>{
  const {last,accepted,reworks}=state(n.id),status=last?.state||'planned';
  const kindTag=n.kind==='task'?'Dispatcher → '+n.role:n.kind==='decision'?L('Core 审核决策','Core review'):L('里程碑 · ','Milestone · ')+n.role;
  const round=n.maxRuns>1?' · '+accepted+'/'+n.maxRuns+rounds(n.maxRuns):'';
  const reworkBadge=reworks?'<span class="flowRework">'+L('返工 ','Rework ')+reworks+'</span>':'';
  return '<div class="flowCard kind-'+flowEsc(n.kind)+' '+flowEsc(status)+'" data-flow-node="'+flowEsc(n.id)+'" role="button" tabindex="0" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px"><small>'+flowEsc(kindTag)+'</small><strong title="'+flowEsc(n.title)+'">'+flowEsc(n.title)+'</strong><div class="flowCardBottom"><i></i><span>'+flowEsc(stateLabels[status]||stateLabels.planned)+round+'</span>'+reworkBadge+(last?.agent?'<span class="flowObserved" title="'+flowEsc(last.model||'')+'">'+flowEsc(last.agent)+'</span>':'')+'</div></div>';
 }).join('');
 const details=flow.nodes.map(n=>{
  const {rows,last,accepted,reworks}=state(n.id),out=flow.edges.filter(e=>e.from===n.id);
  const status=last?.state||'planned';
  const timeline=rows.slice(-8).map(r=>'<li><span>'+flowEsc(stateLabels[r.state]||r.state)+'</span>'+(r.agent?' · '+flowEsc(r.agent+(r.model?' / '+r.model:'')):'')+(r.reason?' · '+flowEsc(r.reason):'')+'</li>').join('');
  return '<details class="flowDetail" data-flow-detail="'+flowEsc(n.id)+'"><summary><b>'+flowEsc(n.title)+'</b><small>'+flowEsc(n.role)+' · '+flowEsc(stateLabels[status]||stateLabels.planned)+(n.maxRuns>1?' · '+accepted+'/'+n.maxRuns+' '+rounds(n.maxRuns).trim():'')+(reworks?L(' · 返工 '+reworks+' 次',' · reworked '+reworks+'×'):'')+'</small></summary>'+(n.purpose?'<p><b>'+L('工作与交付：','Work & deliverable: ')+'</b>'+flowEsc(n.purpose)+'</p>':'')+(n.criteria?'<p><b>'+L('验收条件：','Acceptance criteria: ')+'</b>'+flowEsc(n.criteria)+'</p>':'')+(last?.agent?'<p><b>'+L('最近实际调用：','Last actual run: ')+'</b>'+flowEsc(last.agent+(last.model?' · '+last.model+(last.modelReported?L('（已报告）',' (reported)'):L('（配置/请求）',' (configured)')):L(' · 实际模型未报告',' · model not reported')))+'</p>':'')+(last?.reason?'<p><b>'+L('最近状态说明：','Latest note: ')+'</b>'+flowEsc(last.reason)+'</p>':'')+(timeline?'<div class="flowTimeline"><b>'+L('执行与返工轨迹','Run & rework history')+'</b><ul>'+timeline+'</ul></div>':'')+out.map(e=>'<p class="flowTransition">'+flowEsc(e.kind==='loop'?L('↶ 循环（最多 '+e.maxRounds+' 轮）','↶ Loop (up to '+e.maxRounds+' rounds)'):e.kind==='branch'?L('↳ 分支','↳ Branch'):'→')+' '+flowEsc(flow.nodes.find(x=>x.id===e.to)?.title||e.to)+(e.label?' · '+flowEsc(e.label):'')+'</p>').join('')+'</details>';
 }).join('');
 const legend='<div class="flowLegend"><span><i class="legLine next"></i>'+L('依赖','Depends on')+'</span><span><i class="legLine branch"></i>'+L('条件分支','Conditional')+'</span><span><i class="legLine loop"></i>'+L('限轮迭代','Bounded loop')+'</span><span class="muted">'+L('点击节点查看详情','Click a node for details')+'</span></div>';
 return (project.state==='done'?'<p class="muted">'+L('项目已经完成，以下为保留的执行路线及实际记录。','Project complete. The route and actual records are kept below.')+'</p>':'')+(project.workflowNotice?'<p class="donePending">'+flowEsc(project.workflowNotice)+'</p>':"") + (flow.legacy?'<p class="muted">'+L('旧版阶段记录，尚未生成结构化路线；下次 Core 规划时可升级。','Legacy stage record. Core will upgrade it to a structured route next time it plans.')+'</p>':'<p class="muted flowCaption">'+L('Core 动态工作路线 · 呈现角色分工、并行分支、审核关口与限轮迭代，节点状态来自真实交付与验收记录。','Core’s live route · roles, parallel branches, review gates and bounded loops. Node states come from real deliveries and reviews.')+'</p>')+
 allocation+(flow.summary?'<p class="flowSummary">'+flowEsc(flow.summary)+'</p>':'')+legend+
 '<div class="flowViewport" tabindex="0" aria-label="'+L('流程图（可横向滚动）','Workflow graph (scrolls horizontally)')+'"><div class="flowCanvas" style="--flow-scale:'+scale+';width:'+width+'px;height:'+height+'px"><svg aria-hidden="true" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><defs><marker id="flowArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7" fill="currentColor"/></marker><marker id="flowArrowBranch" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7" fill="var(--octo-accent, var(--accent, #6f9482))"/></marker><marker id="flowArrowLoop" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7" fill="var(--octo-warn, #c39a5d)"/></marker></defs>'+connectors+'</svg>'+nodes+'</div></div><h3>'+L('角色、交付与验收条件','Roles, deliverables & acceptance criteria')+'</h3><div class="flowDetails">'+details+'</div>';
}
