import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchMarkup} from '../web/dispatch-view.js';
const at=Date.parse("2026-12-28T17:00:00Z");
const row=(id,extra={})=>({id,time:at+id*1000,role:"Core Agent",status:"success",...extra});

test("dispatch timeline uses factual handoffs, dispositions, local time and escaped filenames",()=>{
  const invocations=[
    row(1,{decision:"task",tasks:[{role:"研究",request:"核算"},{role:"复核",request:"验证"}],effort:"high"}),
    row(2,{role:"Dispatcher Agent",job:{role:"研究",request:"核算"},selected:"codex",reason:"支持计算"}),
    row(3,{role:"Sub Agent",agentName:"Codex",reportedModel:"real",configured:"route",finished:at+5000,delivered:at+5100,summary:"已计算",files:["C:\\private\\<img>.md"]}),
    row(6,{decision:"reject",reason:"金额缺失"}),
    row(7,{role:"Dispatcher Agent",job:{retry:true,role:"研究"},selected:"workbuddy"}),
    row(8,{decision:"accept",reason:"核对通过"}),
    row(9,{role:"Chat Agent",step:"Dispatcher · 并行调度",agentName:"hidden"})
  ];
  const html=dispatchMarkup({state:"done",calls:7,accepted:[{}, {recheck:true}],invocations});
  for(const text of ["01:00:05","主 Agent 拆出 2 项并行任务","调度员选中 Codex","调度员重新安排 WorkBuddy","金额缺失","实际报告","real","high","2 s","&lt;img&gt;.md","<b>1</b><span>验收通过","<b>1</b><span>退回修改"])assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/private|<img|route|hidden|Chat Agent|并行调度/);
  assert.ok(html.indexOf("核对通过")<html.indexOf("金额缺失"));
});
test("legacy data never invents calls, current configuration, or a running worker",()=>{
  const p={state:"paused",identity:{configured:[{agentName:"later"}]},invocations:[row(1,{status:"running"}),row(2,{role:"Chat Agent",step:"stale"})],
    workflowProgress:[{time:at,nodeId:"a",role:"校对",state:"running",agent:"codex"}],
    events:[{time:at+2000,type:"note",text:"已暂停，继续时从未完成的步骤开始。"}]};
  const html=dispatchMarkup(p);
  assert.match(html,/执行中断/);assert.match(html,/调度员选中帮手 · Codex · 校对/);assert.match(html,/已暂停/);
  assert.doesNotMatch(html,/运行中|正在判断|stale|later/);
});
test("long histories show six items first and distinguish errors from review decisions",()=>{
  const invocations=Array.from({length:9},(_,i)=>row(i,{role:"Sub Agent",status:"failed",problem:"超时"}));
  const html=dispatchMarkup({invocations,state:"error",usage:{reworks:0}});
  const [head,rest]=html.split('data-record="older"');
  assert.equal(head.match(/class="logItem /g).length,6);
  assert.equal(rest.match(/class="logItem /g).length,3);
  assert.match(head,/超时/);assert.match(head,/<b>0<\/b><span>退回修改/);
  assert.match(dispatchMarkup({state:"queued"},{en:true}),/Queued/);
});
