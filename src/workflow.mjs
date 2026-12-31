// Structured, bounded plans. Core decides the next work; the graph records proposed
// dependencies, branches and loop bounds. Actual progress is derived only from deliveries.
const clip=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const ident=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(v);
const validInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function normalizeWorkflow(raw){
 if(!raw||!Array.isArray(raw.nodes)||!Array.isArray(raw.edges)||raw.nodes.length<1||raw.nodes.length>24||raw.edges.length>64)throw Error('流程图必须包含 1–24 个节点和最多 64 条连接');
 const seen=new Set(),nodes=raw.nodes.map(n=>{
  if(!n||!ident(n.id)||seen.has(n.id)||!clip(n.title,100))throw Error('流程节点缺少唯一标识或标题');
  seen.add(n.id);const kind=['task','decision','milestone'].includes(n.kind)?n.kind:'task';
  if(n.maxRuns!==undefined&&!validInt(n.maxRuns,1,50))throw Error('节点最大执行轮数需为 1–50');
  return {id:n.id,title:clip(n.title,100),kind,role:clip(n.role,60)||(kind==='task'?'临时帮手':'Core'),purpose:clip(n.purpose,600),criteria:clip(n.criteria,500),maxRuns:n.maxRuns||1};
 });
 const edges=[],unique=new Set();
 for(const x of raw.edges){
  if(!x||!seen.has(x.from)||!seen.has(x.to))throw Error('流程图连接指向不存在的节点');
  const kind=['next','branch','loop'].includes(x.kind)?x.kind:'next',key=x.from+'|'+x.to+'|'+kind;
  if(unique.has(key))throw Error('重复流程连接');unique.add(key);
  const label=clip(x.label,140);
  if(kind==='loop'&&(!validInt(x.maxRounds,2,50)||!label))throw Error('循环必须给出退出/重复条件及 2–50 轮上限');
  if(kind==='loop'&&(nodes.find(n=>n.id===x.to).kind!=='task'||nodes.find(n=>n.id===x.to).maxRuns<x.maxRounds))throw Error('循环入口任务的最大轮数不得小于循环上限');
  if(x.from===x.to&&kind!=='loop')throw Error('自循环必须显式声明为 loop');
  edges.push({from:x.from,to:x.to,kind,label,...(kind==='loop'?{maxRounds:x.maxRounds}:{})});
 }
 const forward=edges.filter(e=>e.kind!=='loop'),incoming=new Map(nodes.map(n=>[n.id,0]));
 forward.forEach(e=>incoming.set(e.to,incoming.get(e.to)+1));
 const q=nodes.filter(n=>!incoming.get(n.id)).map(n=>n.id);let count=0;
 for(let i=0;i<q.length;i++){count++;for(const e of forward.filter(e=>e.from===q[i])){incoming.set(e.to,incoming.get(e.to)-1);if(!incoming.get(e.to))q.push(e.to)}}
 if(count!==nodes.length)throw Error('非循环连接不得形成环；请显式声明 loop');
 const reaches=(from,to)=>{const visited=new Set(),stack=[from];while(stack.length){const x=stack.pop();if(x===to)return true;if(visited.has(x))continue;visited.add(x);stack.push(...forward.filter(e=>e.from===x).map(e=>e.to))}return false};
 for(const e of edges.filter(e=>e.kind==='loop'))if(!reaches(e.to,e.from))throw Error('循环必须返回自身或前序节点');
 return {nodes,edges,summary:clip(raw.summary,800)};
}
export function normalizeOverview(raw){
 if(!raw||typeof raw!=='object')return null;
 const lines=v=>Array.isArray(v)?v.filter(x=>typeof x==='string').map(x=>clip(x,350)).filter(Boolean).slice(0,8):[];
 const result={conclusion:clip(raw.conclusion,1200),verified:lines(raw.verified),gaps:lines(raw.gaps)};
 if(typeof raw.attention==='string'&&raw.attention.trim())result.attention=clip(raw.attention,160);
 return result.conclusion||result.verified.length||result.gaps.length?result:null;
}
export function checkedArtifacts(raw,files){
 const available=(files||[]).filter(x=>typeof x==='string'),out=[];
 if(!Array.isArray(raw))return out;
 for(const f of raw.slice(0,40)){
  if(!f||typeof f.file!=='string')continue;
  const matches=available.filter(x=>x===f.file||x.endsWith('/'+f.file)||x.endsWith('\\'+f.file));
  if(matches.length!==1||out.some(x=>x.path===matches[0]))continue;
  out.push({path:matches[0],title:clip(f.title,100),purpose:clip(f.purpose,500),evidence:clip(f.evidence,500),primary:f.primary===true});
 }
 return out;
}
export function taskNode(p,id){
 if(!p.workflow)return null;
 const node=p.workflow.nodes.find(n=>n.id===id);
 if(!node)throw Object.assign(Error('请为实际交办指定流程图中的有效节点（nodeId）'),{octoError:'core_validation'});
 const history=(p.workflowProgress||[]).filter(x=>x.nodeId===id);
 const done=history.slice(history.findLastIndex(x=>x.state==='recheck')+1).filter(x=>x.state==='accepted').length;
 const maxRuns=Math.max(1,node.maxRuns||1);
 if(done>=maxRuns)throw Object.assign(Error('流程节点「'+node.title+'」已达 '+maxRuns+' 轮上限，请由 Core 评估并结束或明确重规划'),{octoError:'core_validation'});
 // A task directly dependent on an earlier task must have that delivery accepted.
 const prerequisites=p.workflow.edges.filter(e=>e.to===id&&e.kind==='next').map(e=>p.workflow.nodes.find(n=>n.id===e.from)).filter(n=>n?.kind==='task');
 for(const n of prerequisites)if(!currentAccepted(p,n.id))throw Object.assign(Error('前置任务「'+n.title+'」尚未验收'),{octoError:'core_validation'});
 return node;
}
export function actionableNodes(p){
 if(!p.workflow?.nodes?.length)return [];
 return p.workflow.nodes.map(n=>{
  const history=(p.workflowProgress||[]).filter(x=>x.nodeId===n.id);
  const doneRuns=history.slice(history.findLastIndex(x=>x.state==='recheck')+1).filter(x=>x.state==='accepted').length;
  const maxRuns=Math.max(1,n.maxRuns||1);
  const blockedBy=p.workflow.edges.filter(e=>e.to===n.id&&e.kind==='next').map(e=>p.workflow.nodes.find(x=>x.id===e.from)).filter(x=>x?.kind==='task'&&!currentAccepted(p,x.id)).map(x=>x.title);
  return {id:n.id,title:n.title,kind:n.kind,role:n.role,doneRuns,maxRuns,remainingRuns:Math.max(0,maxRuns-doneRuns),blockedBy};
 });
}
// Keep the full execution route when Core re-plans: completed stages stay visible,
// and new nodes/edges are appended instead of replacing the whole flowchart.
export function mergeWorkflow(oldWf,nextWf){
 if(!oldWf?.nodes?.length)return nextWf;
 if(!nextWf?.nodes?.length)return oldWf;
 const byId=new Map(oldWf.nodes.map(n=>[n.id,n]));
 const nodes=[...oldWf.nodes];
 for(const n of nextWf.nodes)if(!byId.has(n.id))nodes.push(n);
 const seen=new Set(oldWf.edges.map(e=>e.from+'|'+e.to));
 const edges=[...oldWf.edges];
 for(const e of nextWf.edges){const k=e.from+'|'+e.to;if(!seen.has(k)){edges.push(e);seen.add(k);}}
 try{return normalizeWorkflow({nodes,edges,summary:nextWf.summary||oldWf.summary});}
 catch{return nextWf;}
}
export function progress(p,nodeId,data){
 if(!nodeId)return;
 (p.workflowProgress??=[]).push({nodeId,time:Date.now(),...data});
}

function currentAccepted(p,id){const rows=(p.workflowProgress||[]).filter(x=>x.nodeId===id);return rows.slice(rows.findLastIndex(x=>x.state==='recheck')+1).some(x=>x.state==='accepted');}
export function invalidateWorkflow(p){
 if(p.doneOverview)p.doneOverview.stale=true;
 for(const n of p.workflow?.nodes||[]){const last=(p.workflowProgress||[]).findLast(x=>x.nodeId===n.id);if(last&&last.state!=='recheck')progress(p,n.id,{state:'recheck',reason:'用户已更新要求，历史成果等待 Core 重新核对。'});}
}
