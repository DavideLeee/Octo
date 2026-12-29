// Display graph geometry independent of the rendering engine. No model-generated HTML.
export const flowEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function workflowLayout(flow,scale=1){
 scale=Math.min(1.55,Math.max(.75,Number(scale)||1));
 const nodes=Array.isArray(flow?.nodes)?flow.nodes:[],ids=new Set(nodes.map(n=>n.id)),edges=(flow?.edges||[]).filter(e=>ids.has(e.from)&&ids.has(e.to));
 const forward=edges.filter(e=>e.kind!=='loop'),levels=new Map(nodes.map(n=>[n.id,0]));
 for(let pass=0;pass<nodes.length;pass++){let changed=false;for(const e of forward){const next=Math.min(nodes.length-1,levels.get(e.from)+1);if(next>levels.get(e.to)){levels.set(e.to,next);changed=true}}if(!changed)break;}
 const rows=[];for(const n of nodes)(rows[levels.get(n.id)]??=[]).push(n);
 const nw=242*scale,nh=108*scale,gapX=30*scale,gapY=74*scale,pad=36*scale,loopCount=edges.filter(e=>e.kind==='loop').length;
 const cols=Math.max(1,...rows.filter(Boolean).map(r=>r.length)),width=Math.max(314*scale,cols*(nw+gapX)-gapX+pad*2+Math.min(loopCount,4)*24);
 const positions=new Map(),height=Math.max(1,rows.length)*(nh+gapY)-gapY+pad*2;
 rows.forEach((r,i)=>r.forEach((n,j)=>positions.set(n.id,{x:(width-Math.min(loopCount,4)*24-r.length*nw-(r.length-1)*gapX)/2+j*(nw+gapX),y:pad+i*(nh+gapY),w:nw,h:nh,n})));
 return {width,height,positions,edges};
}
export function fallbackFlow(project){
 const rows=project.superPlan?.length?project.superPlan:project.steps?.filter(x=>!x.done&&x.title).map(x=>x.title)||[];
 if(project.state==='done'||!rows.length)return null;
 return {nodes:rows.slice(0,20).map((title,i)=>({id:'legacy-'+i,title,kind:'milestone',role:'尚未指定',purpose:'旧版阶段记录；尚无具体角色与依赖。',criteria:'',maxRuns:1})),edges:rows.slice(1,20).map((_,i)=>({from:'legacy-'+i,to:'legacy-'+(i+1),kind:'next',label:''})),legacy:true};
}
export function workflowMarkup(project){
 const flow=project.workflow?.nodes?.length?project.workflow:fallbackFlow(project);
 if(!flow)return '<div class="flowEmpty">'+(project.state==='done'?'项目已完成，没有待执行的计划。':'等待 Core 制定详细工作路线。启动项目后，计划会在这里更新。')+'</div>';
 const scale=Math.min(1.55,Math.max(.75,Number(project.graphScale)||1)),layout=workflowLayout(flow,scale),{positions,width,height}=layout,history=project.workflowProgress||[];
 const state=id=>{const rows=history.filter(x=>x.nodeId===id),recent=rows.at(-1),actual=rows.findLast(x=>x.agent),last=recent?{...actual,...recent}:null;return {rows,last,accepted:rows.slice(rows.findLastIndex(x=>x.state==='recheck')+1).filter(x=>x.state==='accepted').length}};
 let loopIndex=0;
 const connectors=layout.edges.map(e=>{
  const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return '';
  const loop=e.kind==='loop',x=a.x+a.w/2,y=a.y+a.h,X=b.x+b.w/2,Y=b.y,side=width-14-(loop?(loopIndex++%4)*16:0);
  const path=loop?'M '+x+' '+y+' V '+(y+25)+' H '+side+' V '+(Y-25)+' H '+X+' V '+(Y-3):'M '+x+' '+y+' C '+x+' '+(y+38)+', '+X+' '+(Y-38)+', '+X+' '+(Y-3);
  const label=e.label?'<text class="flowEdgeLabel" x="'+(loop?side-6:(x+X)/2)+'" y="'+(loop?(a.y+b.y+a.h)/2:(y+Y)/2-7)+'" text-anchor="'+(loop?'end':'middle')+'">'+flowEsc((e.label.length>20?e.label.slice(0,19)+'…':e.label)+(loop?' · ≤'+e.maxRounds+'轮':''))+'</text>':'';
  return '<path class="flowEdge '+(loop?'loop':e.kind==='branch'?'branch':'')+'" d="'+path+'" marker-end="url(#flowArrow)"/>'+label;
 }).join('');
 const configured=project.roles;
 const roleText=r=>r?.agent?flowEsc(r.agent+(r.model?' / '+r.model:' / 默认模型')):'未配置';
 const allocation=configured?'<div class="flowAllocation"><span>Core · '+roleText(configured.core)+'</span><span>Dispatcher · '+roleText(configured.dispatcher)+'</span><span>候选帮手 '+(configured.helpers||[]).length+' 位 · 由 Dispatcher 按业务角色选派</span></div>':'';
 const nodes=[...positions.values()].map(({x,y,w,h,n})=>{
  const {last,accepted}=state(n.id),status=last?.state||'planned',labels={planned:'计划中',assigned:'待调度',running:'执行中',delivered:'待验收',accepted:'已验收',rejected:'已退回',failed:'执行失败',recheck:'待复核'};
  const label=n.kind==='task'?'Dispatcher → '+n.role:n.kind==='decision'?'Core · 决策':'阶段 · '+n.role;
  const round=n.maxRuns>1?' · '+accepted+'/'+n.maxRuns+'轮':'';
  return '<div class="flowCard '+flowEsc(status)+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px"><small>'+flowEsc(label)+'</small><strong title="'+flowEsc(n.title)+'">'+flowEsc(n.title)+'</strong><div class="flowCardBottom"><i></i><span>'+flowEsc(labels[status]||'计划中')+round+'</span>'+(last?.agent?'<span class="flowObserved" title="'+flowEsc(last.model||'')+'">'+flowEsc(last.agent)+'</span>':'')+'</div></div>';
 }).join('');
 const details=flow.nodes.map(n=>{const {last,accepted}=state(n.id),out=flow.edges.filter(e=>e.from===n.id);return '<details class="flowDetail"><summary><b>'+flowEsc(n.title)+'</b><small>'+flowEsc(n.role)+(n.maxRuns>1?' · '+accepted+'/'+n.maxRuns+' 轮':'')+'</small></summary>'+(n.purpose?'<p><b>工作与交付：</b>'+flowEsc(n.purpose)+'</p>':'')+(n.criteria?'<p><b>验收：</b>'+flowEsc(n.criteria)+'</p>':'')+(last?.agent?'<p><b>最近实际调用：</b>'+flowEsc(last.agent+(last.model?' · '+last.model+(last.modelReported?'（已报告）':'（配置/请求）'):' · 实际模型未报告'))+'</p>':'')+(last?.reason?'<p>'+flowEsc(last.reason)+'</p>':'')+out.map(e=>'<p class="flowTransition">'+flowEsc(e.kind==='loop'?'↶ 循环（最多 '+e.maxRounds+' 轮）':'→')+' '+flowEsc(flow.nodes.find(x=>x.id===e.to)?.title||e.to)+(e.label?' · '+flowEsc(e.label):'')+'</p>').join('')+'</details>'}).join('');
 return (project.state==='done'?'<p class="muted">项目已经完成，以下为保留的执行路线及实际记录。</p>':'')+(project.workflowNotice?'<p class="donePending">'+flowEsc(project.workflowNotice)+'</p>':"") + (flow.legacy?'<p class="muted">旧版阶段记录，尚未生成结构化路线；下次 Core 规划时可升级。</p>':'<p class="muted flowCaption">Core 的工作路线 · 实线为依赖，分支标注条件，虚线为限轮迭代。实际工作状态来自交付记录。</p>')+
 allocation+(flow.summary?'<p class="flowSummary">'+flowEsc(flow.summary)+'</p>':'')+
 '<div class="flowViewport" tabindex="0" aria-label="流程图（可横向滚动）"><div class="flowCanvas" style="--flow-scale:'+scale+';width:'+width+'px;height:'+height+'px"><svg aria-hidden="true" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><defs><marker id="flowArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7" fill="currentColor"/></marker></defs>'+connectors+'</svg>'+nodes+'</div></div><h3>角色、交付与验收条件</h3><div class="flowDetails">'+details+'</div>';
}
