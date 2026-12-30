import { describeAgent, classifyError } from "./agents.mjs";
import { randomUUID } from "node:crypto";
const roleName={core:"Core Agent",dispatcher:"Dispatcher Agent",sub:"Sub Agent",chat:"Chat Agent",legacy:"主 Agent"};
export function roleIdentity(role, cfg) {
  if(cfg?.agent) return {role:roleName[role]||role,...describeAgent(cfg.agent,cfg.model),...(role==="core"&&cfg.effort?{effort:cfg.effort}:{})};
  if(cfg?.model)return {role:roleName[role]||role,agent:cfg.source==="magpie"?"magpie":"api",agentName:cfg.source==="magpie"?"Magpie":"原生 API",requested:String(cfg.model).slice(0,150),configured:String(cfg.model).slice(0,150),provider:""};
  return {role:roleName[role]||role,agent:"local",agentName:"本地记录",requested:"",configured:"",provider:""};
}
export function beginInvocation(e,p,role,cfg,task) {
  const row={id:randomUUID(),...roleIdentity(role,cfg),status:"running",time:Date.now(),step:p.steps[p.cursor]?.title||""};
  if(task && (role==="sub" || role==="dispatcher")) {
    row.job={retry:!!task.retry,role:String(task.role||"").slice(0,80),request:String(task.request||"").slice(0,400),nodeId:String(task.nodeId||"").slice(0,80)};
  }
  p.invocations=[...(p.invocations||[]).slice(-399),row];
  e.save(p);return row;
}
export function finishInvocation(e,p,row,result,status="success") {
  row.status=status;row.finished=Date.now();
  if(typeof result?.reportedModel==="string" && /^[a-zA-Z0-9][a-zA-Z0-9_:/.-]{0,149}$/.test(result.reportedModel))row.reportedModel=result.reportedModel;
  e.save(p);
}
export async function trackedAgent(e,p,role,cfg,args,task) {
  const row=beginInvocation(e,p,role,cfg,task);
  try {
    const r=await e.runAgent(args);
    args.signal?.throwIfAborted();
    finishInvocation(e,p,row,r);return {...r,invocation:row};
  }catch(error){
    if(!args.signal?.aborted && role!=="chat")row.problem=error.octoError?String(error.message).slice(0,280):classifyError(error.message).message;
    finishInvocation(e,p,row,null,args.signal?.aborted?"stopped":"failed");throw error;
  }
}
export function identitySnapshot(p,chatCfg) {
  const roles=p.roles;
  const configured=roles?[roleIdentity("core",roles.core),roleIdentity("dispatcher",roles.dispatcher),roleIdentity("chat",chatCfg??roles.chat),...roles.helpers.map(h=>roleIdentity("sub",h))]:[roleIdentity("core",p.agent?{agent:p.agent,model:""}:p.model?{source:p.source,model:p.model}:null),roleIdentity("chat",chatCfg)];
  return {configured, recent:(p.invocations||[]).slice(-40).map(({id,time,role,agentName,requested,configured,provider,reportedModel,effort,status,step})=>({id,time,role,agentName,requested,configured,provider,reportedModel,effort,status,step})), note:"requested 是发出请求时选定的模型；configured 是本地配置或请求路由；reportedModel 是 Agent 运行协议实际报告的模型标识。路由组的最终上游模型可能无法确认。历史记录未保存的型号不得用当前配置倒推。"};
}
export function modelLabel(row) {
  if(!row)return "";
  return row.agentName+" · "+(row.reportedModel?row.reportedModel+"（已报告）":row.requested?row.requested+"（指定）":row.configured?row.configured+"（配置）":row.agent==="local"?"无模型":"默认模型 · 未报告");
}
