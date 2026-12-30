// Only recorded outcomes can describe a handoff. The current step and current
// model settings may have changed since the call, even while it was running.
const logEscape = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const logName = name => ({codex:"Codex",workbuddy:"WorkBuddy",gemini:"Gemini",opencode:"OpenCode",dsh:"DeepSeek Harness",claude:"Claude Code"})[name] || name;
const logRunning = state => ["running","pausing"].includes(state);
const logRoles = ["Core Agent","主 Agent","Dispatcher Agent","Sub Agent"];

function logCall(r,p,tr) {
  const sub=r.role==="Sub Agent", dispatcher=r.role==="Dispatcher Agent";
  const who=sub?(r.agentName||tr("帮手","Helper")):dispatcher?tr("调度员","Dispatcher"):tr("主 Agent","Core");
  const job=r.job?.role, tasks=r.tasks||[];
  const target=job?" · "+job:"";
  const active=r.status==="running" && logRunning(p.state);
  let title, note=r.problem||r.summary||r.job?.request||r.reason, tone="";
  if(active){
    title=dispatcher?tr("调度员正在挑选帮手","Dispatcher is choosing a helper"):sub?who+tr(" 正在处理任务"," is working"):tr("主 Agent 正在判断下一步","Core is reviewing the next step");
    tone="live";
  }else if(r.status==="failed"){
    title=who+tr(" 调用失败"," failed");tone="warning";
  }else if(r.status!=="success"){
    title=who+(r.status==="stopped"?tr(" 已停止"," stopped"):tr(" 执行中断"," interrupted"));tone="warning";
  }else if(r.decision){
    title=({
      task:tasks.length>1?tr("主 Agent 拆出 "+tasks.length+" 项并行任务","Core split the work into "+tasks.length+" tasks"):tr("主 Agent 提出任务","Core requested a task"),
      accept:tr("主 Agent 验收通过","Core approved the delivery"),
      reject:tr("主 Agent 退回修改","Core requested revisions"),
      wait:tr("主 Agent 等待确认","Core needs a decision"),
      done:tr("主 Agent 确认项目完成","Core marked the project complete")
    })[r.decision];
    if(r.decision==="task")note=tasks.map(t=>t.role||t.request).join(" · ")||r.reason;
    if(["reject","wait"].includes(r.decision))tone="warning";
    if(["accept","done"].includes(r.decision))tone="verified";
  }else if(dispatcher&&r.selected){
    title=(r.job?.retry?tr("调度员重新安排 ","Dispatcher reassigned to "):tr("调度员选中 ","Dispatcher selected "))+logName(r.selected);
  }else if(sub&&r.delivered){
    title=who+tr(" 已提交成果"," submitted work");
  }
  title ||= who+tr(" 已返回"," responded");
  return {id:r.id,time:r.delivered||r.finished||r.time,title:title+target,note,tone,r};
}

function logEvents(p,rows,tr){
  const entries=rows.map(r=>logCall(r,p,tr));
  const first=rows.find(r=>r.job||r.decision);
  // Old projects have no task details on individual calls. Prefer their
  // recorded workflow events, without guessing relationships by proximity.
  const old=(p.workflowProgress||[]).filter(v=>!first||v.time<first.time);
  if(old.length){
    const names=new Map((p.workflow?.nodes||[]).map(n=>[n.id,n.title]));
    const actions={assigned:tr("主 Agent 提出任务","Core requested a task"),running:tr("调度员选中帮手","Helper selected"),delivered:tr("帮手已提交成果","Work submitted"),accepted:tr("主 Agent 验收通过","Core approved the delivery"),rejected:tr("主 Agent 退回修改","Core requested revisions"),failed:tr("任务失败","Task failed"),recheck:tr("需要重新核对","Review needed")};
    for(const [i,v] of old.entries()){
      if(!actions[v.state])continue;
      entries.push({id:"flow-"+i,time:v.time,title:[actions[v.state],logName(v.agent),v.role||names.get(v.nodeId)].filter(Boolean).join(" · "),
        tone:v.state==="accepted"?"verified":["rejected","failed","recheck"].includes(v.state)?"warning":"",
        note:v.reason,r:{agentName:v.agent, [v.modelReported?"reportedModel":"configured"]:v.model}});
    }
  }
  for(const [i,e] of (p.events||[]).entries()){
    if(!["note","warning"].includes(e.type))continue;
    if(/^(上次运行中断|已暂停，|所有受管执行已停止|已终止项目|继续项目，|已退出执行队列|已到运行期限)/.test(e.text)){
      entries.push({id:"event-"+i,time:e.time,title:tr(e.text,e.text.startsWith("继续")?"Project resumed":e.text.startsWith("已终止")?"Project ended":"Project stopped"),tone:"",r:{}});
    }
  }
  return entries.filter(e=>e.time&&Number.isFinite(new Date(e.time).getTime()) &&
    !(old.length&&e.r.status==="success"&&!e.r.job&&!e.r.decision&&(!first||e.time<first.time)))
    .reverse().sort((a,b)=>b.time-a.time);
}

function logDetails({r,note},tr){
  const field=(label,value)=>value?'<div><dt>'+logEscape(label)+'</dt><dd>'+logEscape(value)+'</dd></div>':"";
  const model=r.reportedModel||r.requested||r.configured;
  const label=r.reportedModel?tr("实际报告","Reported model"):r.requested?tr("指定模型","Requested model"):tr("配置模型","Configured model");
  const duration=r.finished>=r.time?Math.max(0,(r.finished-r.time)/1000):null;
  const content=[
    field(tr("调用工具","Agent"),r.agentName),
    field(label,model||(!r.agentName?"":tr("未记录","Not recorded"))),
    field(tr("思考强度","Effort"),r.effort),
    field(tr("调用耗时","Call duration"),duration===null?"":duration<1?"< 1 s":Math.round(duration)+" s"),
    ...(r.tasks||[]).map(t=>field(t.role||tr("任务","Task"),t.request)),
    field(tr("任务","Task"),r.job?.request),
    field(tr("选择理由","Selection"),r.selected&&r.reason),
    field(tr("判断依据","Reason"),!r.selected&&r.reason),
    field(tr("交付","Delivery"),r.summary),
    field(tr("文件","Files"),r.files?.map(name=>name.split(/[\\/]/).pop()).join(" · ")),
    field(tr("失败原因","Error"),r.problem)
  ].join("");
  return content?'<dl>'+content+'</dl>':note?'<p>'+logEscape(note)+'</p>':"";
}

export function dispatchMarkup(p,{en=false,zone="Asia/Shanghai"}={}){
  const tr=(zh,english)=>en?english:zh;
  const rows=(p.invocations||[]).filter(r=>logRoles.includes(r.role));
  const history=logEvents(p,rows,tr);
  const reworks=p.usage?.reworks??[...(p.assignments||[]),p.assignment].flatMap(a=>a?.attempts||[]).filter(x=>x.rejected||x.feedback&&!x.errorKind).length;
  const stats=[
    [tr("总调用","All calls"),p.calls??rows.length],
    [tr("调用帮手","Helper calls"),p.usage?.sub??rows.filter(r=>r.role==="Sub Agent").length],
    [tr("验收通过","Approved"),(p.accepted||[]).filter(a=>!a.recheck).length],
    [tr("退回修改","Revisions"),Math.max(reworks,rows.filter(r=>r.decision==="reject").length)]
  ];
  const state=({running:tr("运行中","Running"),queued:tr("排队中","Queued"),pausing:tr("正在暂停","Pausing"),paused:tr("已暂停","Paused"),done:tr("已完成","Complete"),draft:tr("未启动","Draft"),ended:tr("已终止","Ended"),waiting:tr("等待确认","Waiting"),error:tr("遇到问题","Error")})[p.state]||"";
  const dateFormat=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});
  const timeFormat=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  let day="";
  function line(e){
    const date=dateFormat.format(e.time);
    const divider=date!==day?'<div class="logDate">'+date+'</div>':"";
    day=date;
    const body=logDetails(e,tr);
    const title='<time>'+timeFormat.format(e.time)+'</time><span><strong>'+logEscape(e.title)+'</strong>'+
      (e.note?'<small>'+logEscape(e.note)+'</small>':"")+'</span>';
    const attr=' class="logItem '+e.tone+'" data-record="'+logEscape(e.id)+'"';
    return divider+(body?'<details'+attr+'><summary>'+title+'</summary>'+body+'</details>':'<div'+attr+'><div>'+title+'</div></div>');
  }
  const tip=tr("总调用包含聊天和后台总结，时间线只显示项目工作。","All calls include chat and summaries. The timeline shows project work only.");
  const empty=logRunning(p.state)?tr("项目已启动，正在等待第一项任务。","Waiting for the first task."):tr("还没有派工或验收记录。","No tasks or reviews recorded yet.");
  return '<div class="logCounts" title="'+tip+'">'+stats.map(([key,value])=>'<div><b>'+logEscape(value)+'</b><span>'+key+'</span></div>').join("")+'</div>'+
    '<div class="logHeadline"><b>'+state+'</b><span>'+tr("最新在前","Newest first")+' · '+logEscape(zone==="Asia/Shanghai"?tr("北京时间","Beijing time"):zone)+'</span></div>'+
    (history.length?history.slice(0,6).map(line).join(""):'<p class="logEmpty">'+empty+'</p>')+
    (history.length>6?'<details data-record="older" class="logOlder"><summary>'+tr("更早的记录","Earlier activity")+' · '+(history.length-6)+'</summary>'+history.slice(6).map(line).join("")+'</details>':"");
}
