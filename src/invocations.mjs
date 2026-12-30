import { describeAgent, classifyError } from "./agents.mjs";
import { randomUUID } from "node:crypto";
const roleName={core:"Core Agent",dispatcher:"Dispatcher Agent",sub:"Sub Agent",chat:"Chat Agent",legacy:"主 Agent"};
export function roleIdentity(role, cfg) {
  if(cfg?.agent) return {role:roleName[role]||role,...describeAgent(cfg.agent,cfg.model),...(cfg.effort?{effort:cfg.effort}:{})};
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
// Conservative per-1M-token USD pricing table for common model families.
// Returns null for unrecognized models so Octo never guesses blindly.
const PRICING_PER_M = [
  [/gpt-5\.4|gpt-6/i, { in: 2.5, out: 10, cached: 0.25 }],
  [/gpt-5|gpt-4\.1-mini/i, { in: 0.4, out: 1.6, cached: 0.1 }],
  [/gpt-4\.1|o3/i, { in: 2.0, out: 8.0, cached: 0.5 }],
  [/claude-opus/i, { in: 5.0, out: 25.0, cached: 0.5 }],
  [/claude-sonnet/i, { in: 3.0, out: 15.0, cached: 0.3 }],
  [/claude-haiku/i, { in: 0.8, out: 4.0, cached: 0.08 }],
  [/gemini.*pro/i, { in: 1.25, out: 10.0, cached: 0.31 }],
  [/gemini.*flash/i, { in: 0.3, out: 2.5, cached: 0.075 }],
  [/deepseek-r1|deepseek-reasoner/i, { in: 0.55, out: 2.19, cached: 0.14 }],
  [/deepseek/i, { in: 0.27, out: 1.1, cached: 0.07 }],
  [/minimax/i, { in: 0.3, out: 1.2, cached: 0.06 }],
];
export function estimateCostUsd(modelName, usage) {
  if (!usage || (!usage.input && !usage.output)) return null;
  const target = String(modelName || "");
  const matched = PRICING_PER_M.find(([re]) => re.test(target));
  if (!matched) return null;
  const p = matched[1];
  const cached = Math.min(Math.max(0, Number(usage.cached) || 0), Math.max(0, Number(usage.input) || 0));
  const freshIn = Math.max(0, (Number(usage.input) || 0) - cached);
  const out = Math.max(0, Number(usage.output) || 0);
  const usd = (freshIn * p.in + cached * p.cached + out * p.out) / 1_000_000;
  return Number(usd.toFixed(6));
}
export function finishInvocation(e,p,row,result,status="success") {
  row.status=status;row.finished=Date.now();
  if(typeof result?.reportedModel==="string" && /^[a-zA-Z0-9][a-zA-Z0-9_:/.-]{0,149}$/.test(result.reportedModel))row.reportedModel=result.reportedModel;
  const u=result?.usage;
  if(u && typeof u==="object" && ((Number(u.input)||0)>0 || (Number(u.output)||0)>0)){
    const tokens={input:Math.max(0,Math.round(Number(u.input)||0)),output:Math.max(0,Math.round(Number(u.output)||0)),cached:Math.max(0,Math.round(Number(u.cached)||0))};
    row.tokens=tokens;
    const cost=estimateCostUsd(row.reportedModel||row.requested||row.configured,tokens);
    if(cost!==null)row.costUsd=cost;
    p.tokenStats??={input:0,output:0,cached:0,costUsd:0,reportedCalls:0};
    p.tokenStats.input+=tokens.input;
    p.tokenStats.output+=tokens.output;
    p.tokenStats.cached+=tokens.cached;
    p.tokenStats.reportedCalls=(p.tokenStats.reportedCalls||0)+1;
    if(cost!==null)p.tokenStats.costUsd=Number(((p.tokenStats.costUsd||0)+cost).toFixed(6));
  }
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
