import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,symlinkSync,realpathSync,readdirSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {normalizeWorkflow,taskNode,checkedArtifacts,invalidateWorkflow,mergeWorkflow} from '../src/workflow.mjs';
import {deliverableView} from '../src/deliverables.mjs';
import {workflowMarkup,workflowLayout} from '../web/workflow-view.js';
import {doneMarkup} from '../web/deliverable-view.js';
import {superStep,roles as normalizeRoles} from '../src/super.mjs';
import {api} from '../src/server.mjs';
const dir=t=>{const p=realpathSync(mkdtempSync(join(tmpdir(),'octo-workflow-')));t.after(()=>rmSync(p,{recursive:true,force:true}));return p};
const node=(id,role,maxRuns=1,kind='task')=>({id,title:id,role,maxRuns,kind,purpose:'工作：'+id,criteria:'真实文件'});
const graph=()=>({nodes:[node('strategist','Strategist',3),node('a','实验员 A',3),node('b','独立审查员',3),node('review','Core',1,'decision'),node('end','Core',1,'milestone')],edges:[{from:'strategist',to:'a',kind:'next'},{from:'strategist',to:'b',kind:'next'},{from:'a',to:'review',kind:'next'},{from:'b',to:'review',kind:'next'},{from:'review',to:'strategist',kind:'loop',label:'未达到阈值',maxRounds:3},{from:'review',to:'end',kind:'branch',label:'通过'}]});
test('structured graph: parallel levels, bounded return, invalid routes and safe text',()=>{
 const f=normalizeWorkflow(graph()),layout=workflowLayout(f);
 assert.equal(layout.positions.get('a').y,layout.positions.get('b').y);
 assert.notEqual(layout.positions.get('a').x,layout.positions.get('b').x);
 const html=workflowMarkup({workflow:f,workflowProgress:[{nodeId:'a',state:'running',agent:'codex',model:'model-x'},{nodeId:'a',state:'accepted'}]});
 assert.match(html,/flowEdge loop/);assert.match(html,/Strategist/);assert.match(html,/model-x/);assert.match(html,/最多 3 轮/);
 assert.throws(()=>normalizeWorkflow({...graph(),edges:[{from:'a',to:'missing'}]}),/不存在/);
 assert.throws(()=>normalizeWorkflow({...graph(),edges:[{from:'a',to:'b'},{from:'b',to:'a'}]}),/形成环/);
 assert.throws(()=>normalizeWorkflow({...graph(),edges:[...graph().edges,{from:'review',to:'end',kind:'loop',maxRounds:2,label:'bad'}]}),/循环入口/);
 assert.throws(()=>taskNode({workflow:f,workflowProgress:[]},'a'),/前置任务/);
 assert.throws(()=>taskNode({workflow:f,workflowProgress:Array.from({length:3},()=>({nodeId:'a',state:'accepted'}))},'a'),/轮上限/);
 const revised={workflow:f,workflowProgress:[{nodeId:'strategist',state:'accepted'}]};invalidateWorkflow(revised);assert.equal(taskNode(revised,'strategist').id,'strategist');assert.throws(()=>taskNode(revised,'a'),/前置任务/);
});
test('real artifacts verified, secondary files folded, no path in shared view',t=>{
 const root=dir(t),paper=join(root,'results.md'),log=join(root,'debug.txt');writeFileSync(paper,'results');writeFileSync(log,'log');
 const outside=dir(t);writeFileSync(join(outside,'hidden.md'),'test');const link=join(root,'link.md');symlinkSync(join(outside,'hidden.md'),link);
 const artifacts=checkedArtifacts([{file:'results.md',title:'最终成果',purpose:'可复核报告',evidence:'已测试',primary:true},{file:'bogus.md',primary:true}],[paper,log,link]);
 assert.equal(artifacts.length,1);
 const p={workspace:{folder:root},doneOverview:{conclusion:'真实结果',verified:['已测试'],gaps:['待补充']},accepted:[{task:'验收',reason:'已核对',files:[paper,log,link],artifacts}]};
 const v=deliverableView(p);assert.equal(v.primary.length,1);assert.equal(v.primary[0].name,'results.md');assert.equal(v.remaining.find(f=>f.name==='link.md').exists,false);
 assert.match(doneMarkup({...p,deliverables:v}),/最终成果/);assert.match(doneMarkup({...p,deliverables:v}),/其他已交付文件/);
 assert.ok(!JSON.stringify(deliverableView(p,{shared:true})).includes(root));
});
test('batch executes independent helpers concurrently, actual outputs accepted and rounds counted',async t=>{
 const root=dir(t),roles={core:{agent:'codex',model:''},dispatcher:{agent:'codex',model:''},helpers:[{agent:'codex',model:''}],retries:3,preference:'质量'};
 let phase=0,active=0,peak=0;
 const e={save(){},runAgent:async args=>{
   if(args.prompt.includes('你是 Octo 唯一项目负责人'))return {text:JSON.stringify(++phase===1?{decision:'task',reason:'独立研究',workflow:{...graph(),edges:graph().edges.filter(x=>x.kind!=="loop"&&x.from!=="strategist")},tasks:[{nodeId:'a',task:'试验'},{nodeId:'b',task:'独立复核'}]}:{decision:'accept',reason:'核对交付',artifacts:[{file:'result-A.md',title:'实验报告',purpose:'核心成果',evidence:'真实文件',primary:true}],doneOverview:{conclusion:'研究完成'}})};
   if(args.prompt.includes('你只负责为指定业务角色'))return {text:JSON.stringify({index:0,reason:'适合',brief:'交付报告'})};
   active++;peak=Math.max(peak,active);await delay(25);writeFileSync(join(args.cwd,args.prompt.includes('实验员 A')?'result-A.md':'result-B.md'),'evidence');active--;return {text:'{"summary":"已交付实际报告"}'};
 }};
 const p={id:'test',goal:'研究',instructions:[],events:[],steps:[{title:'core',kind:'core'}],cursor:0,roles,workspace:{folder:root},calls:0,limit:30,helperParallelism:2,state:'running'};
 const signal=new AbortController().signal;
 const step=await superStep(e,p,p.steps[0],signal);assert.equal(step.insert[0].kind,'batch');
 const batch=await superStep(e,p,step.insert[0],signal);assert.equal(peak,2);assert.equal(p.delivery.failed,false);assert.equal(p.delivery.branches.length,2);
 await superStep(e,p,batch.insert[0],signal);assert.deepEqual(p.accepted[0].nodeIds,['a','b']);assert.equal(p.workflowProgress.filter(x=>x.state==='accepted').length,2);assert.equal(deliverableView(p).primary[0].name,'result-A.md');
 assert.deepEqual(p.invocations[0].tasks.map(x=>x.request),['试验','独立复核']);
 assert.equal(p.invocations.filter(r=>r.selected==='codex').length,2);
 assert.equal(p.invocations.at(-1).decision,'accept');
 const deliveries=p.invocations.filter(r=>r.delivered);
 assert.equal(deliveries.length,2);
 assert.deepEqual(deliveries.map(r=>[r.job.nodeId,r.files[0]]).sort(),[['a','result-A.md'],['b','result-B.md']]);
 assert.ok(deliveries.every(r=>r.files.length===1&&r.summary==='已交付实际报告'));
});
test('global runtime preferences persist and reject invalid values',async t=>{
 const root=dir(t),run=api(root);const r=await run({action:'runtimePreferences',patch:{maxProjects:5,helperParallelism:3,callLimit:300,retries:4,sendKey:'mod-enter',defaultFolder:root,keepAwake:false}});
 assert.equal(r.preferences.maxProjects,5);assert.equal((await api(root)({action:'runtimePreferences'})).preferences.defaultFolder,root);
 await assert.rejects(async()=>run({action:'runtimePreferences',patch:{helperParallelism:9}}),/超出范围/);
});
test('iterative experiment: Core requests another round, accepts both, then hits declared bound',async t=>{
 const root=dir(t),roles={core:{agent:'codex',model:''},dispatcher:{agent:'codex',model:''},helpers:[{agent:'codex',model:''}],retries:2,preference:'质量'};
 const flow={nodes:[node('strategy','Strategist',2),node('review','Core',1,'decision')],edges:[{from:'strategy',to:'review',kind:'next'},{from:'review',to:'strategy',kind:'loop',label:'证据不足',maxRounds:2}]};
 let phase=0;
 const e={save(){},runAgent:async a=>{
  if(a.prompt.includes('你是 Octo 唯一项目负责人')){phase++;return {text:JSON.stringify(phase%2===1?{decision:'task',reason:'继续验证新假设',nodeId:'strategy',task:'本轮试验',...(phase===1?{workflow:flow}:{})}:{decision:'accept',reason:'核对本轮交付'})};}
  if(a.prompt.includes('你只负责选择临时帮手'))return {text:'{"index":0,"reason":"擅长","brief":"执行本轮试验"}'};
  writeFileSync(join(a.cwd,'experiment.txt'),'result');return {text:'{"summary":"本轮实验已交付"}'};
 }};
 const p={goal:'实验迭代',instructions:[],events:[],steps:[{title:'Core',kind:'core'}],cursor:0,roles,workspace:{folder:root},calls:0,limit:30,state:'running'},signal=new AbortController().signal;
 let step=p.steps[0];for(let i=0;i<8;i++){const r=await superStep(e,p,step,signal);step=r.insert[0];}
 assert.equal(p.accepted.length,2);assert.equal(p.workflowProgress.filter(x=>x.state==='accepted').length,2);
 await assert.rejects(()=>superStep(e,p,step,signal),/轮上限/);
});

test('AlphaLab-style multi-round quantitative research graph validates, layouts multiple loops without overlap, and renders rework timeline',()=>{
 const alphalab={
  summary:'量化因子研究多轮验证流程：先确保回测无泄漏，再多轮提出假设、并行回测与反证，达标后交付最终报告。',
  nodes:[
   node('data_audit','数据研究员',1),
   node('eval_harness','评价框架工程师',3),
   node('harness_audit','独立审查员',3),
   node('gate_harness','Core',1,'decision'),
   node('strategist','Strategist',6),
   node('exp_backtest','实验员 · 样本内回测',6),
   node('exp_robust','反证审查员 · 样本外稳健性',6),
   node('gate_research','Core',1,'decision'),
   node('final_report','研究报告撰写',1),
   node('done_milestone','Core',1,'milestone'),
  ],
  edges:[
   {from:'data_audit',to:'eval_harness',kind:'next',label:'数据质量通过'},
   {from:'eval_harness',to:'harness_audit',kind:'next',label:'框架提交审查'},
   {from:'harness_audit',to:'gate_harness',kind:'next',label:'审查结论'},
   {from:'gate_harness',to:'eval_harness',kind:'loop',label:'发现未来数据泄漏',maxRounds:3},
   {from:'gate_harness',to:'strategist',kind:'branch',label:'无泄漏 · 允许开跑'},
   {from:'strategist',to:'exp_backtest',kind:'next',label:'因子候选集'},
   {from:'strategist',to:'exp_robust',kind:'next',label:'样本外与过拟合检验'},
   {from:'exp_backtest',to:'gate_research',kind:'next',label:'绩效指标'},
   {from:'exp_robust',to:'gate_research',kind:'next',label:'稳健性结论'},
   {from:'gate_research',to:'strategist',kind:'loop',label:'夏普或稳健性未达标',maxRounds:6},
   {from:'gate_research',to:'final_report',kind:'branch',label:'样本外通过阈值'},
   {from:'final_report',to:'done_milestone',kind:'next',label:'最终审核'},
  ],
 };
 const f=normalizeWorkflow(alphalab);
 const layout=workflowLayout(f);
 // Parallel experiments share the same row level and distinct X positions.
 assert.equal(layout.positions.get('exp_backtest').y,layout.positions.get('exp_robust').y);
 assert.notEqual(layout.positions.get('exp_backtest').x,layout.positions.get('exp_robust').x);
 // Dedicated right gutter accommodates both loops without colliding with node cards.
 assert.ok(layout.width>layout.contentWidth);
 const html=workflowMarkup({
  workflow:f,
  workflowProgress:[
   {nodeId:'data_audit',state:'accepted',agent:'codex',model:'gpt-6'},
   {nodeId:'eval_harness',state:'rejected',agent:'codex',reason:'存在前视偏差'},
   {nodeId:'eval_harness',state:'accepted',agent:'gemini',model:'gemini-pro',reason:'已修复泄漏'},
   {nodeId:'gate_harness',state:'passed',role:'Core',reason:'独立测试通过'},
   {nodeId:'done_milestone',state:'reached',role:'Core',reason:'全部完成'},
  ],
 });
 assert.match(html,/flowArrowLoop/);
 assert.match(html,/flowArrowBranch/);
 assert.match(html,/data-flow-node="strategist"/);
 assert.match(html,/返工 1/);
 assert.match(html,/审核通过/);
 assert.match(html,/已达成/);
 assert.match(html,/执行与返工轨迹/);
});

test('v0.9.38: Chat Agent controls Core via natural language without slash commands and posts action receipts',async t=>{
 const root=dir(t);
 let coreCalls=0;
 const run=api(root,{
  wait:2,
  catalog:[{id:'codex',name:'Codex',ready:true,defaultModel:'gpt-6.3-astra',models:['gpt-6.3-astra','gpt-6.2-astra']}],
  runAgent:async r=>{
   if(r.prompt.includes('你是 Octo 唯一项目负责人')){
    coreCalls++;
    return {text:JSON.stringify({decision:'wait',reason:'已核对并按新要求更新计划',confirmedRequirements:['主色调改成莫兰迪松石绿'],doneSummary:'暂无',planSummary:'按松石绿重新设计'}),reportedModel:'gpt-6.3-astra'};
   }
   if(r.prompt.includes('只读项目对话助手')){
    const q=JSON.parse(r.prompt.slice(r.prompt.lastIndexOf('\n')+1)).question;
    if(q.includes('做到哪了'))return {text:'目前还在立项阶段，还没开工呢。',reportedModel:'gpt-6.3-astra'};
    if(q.includes('开工吧'))return {text:'好的，已经通知 Core Agent 启动项目并制定计划。\n<octo_action>{"action":"start"}</octo_action>',reportedModel:'gpt-6.3-astra'};
    if(q.includes('莫兰迪松石绿'))return {text:'收到，已经把主色调改成莫兰迪松石绿的新要求转达给 Core。\n<octo_action>{"action":"steer","text":"主色调改成莫兰迪松石绿"}</octo_action>',reportedModel:'gpt-6.3-astra'};
    if(q.includes('接着跑'))return {text:'没问题，已经让 Core 结合新要求恢复推进。\n<octo_action>{"action":"restart"}</octo_action>',reportedModel:'gpt-6.3-astra'};
   }
   return {text:'ok'};
  }
 });
 const waitFor=async pred=>{for(let i=0;i<80;i++){const cur=(await run({action:'get',id})).project;if(pred(cur))return cur;await delay(25);}throw Error('timed out waiting for project state');};
 const created=await run({action:'new',title:'自然语言控制测试',goal:'搭建测试页面',folder:root,draft:true,agent:'codex',roles:{core:{agent:'codex',model:'gpt-6.3-astra'},dispatcher:{agent:'codex',model:'gpt-6.3-astra'},chat:{agent:'codex',model:'gpt-6.3-astra'},helpers:[{agent:'codex',model:'gpt-6.3-astra'},{agent:'codex',model:'gpt-6.2-astra'}]}});
 const p0=created.item||created.project;
 const id=p0.id;
 // 1. Ordinary question: Chat answers directly, Core is NOT triggered
 await run({action:'chat',id,text:'现在做到哪了？',ask:true});
 const afterAsk=await waitFor(p=>!p.chatting&&p.chat.some(m=>m.by==='Octo'&&m.text.includes('还在立项阶段')));
 assert.equal(coreCalls,0);
 assert.equal(afterAsk.state,'draft');
 assert.equal(afterAsk.chat.at(-1).invocation?.coreAction,undefined);
 // 2. Natural-language start: Chat strips tag, invokes Core, attaches receipt badge
 await run({action:'chat',id,text:'可以了，开工吧',ask:true});
 const afterStart=await waitFor(p=>coreCalls>=1&&p.state==='waiting'&&!p.chatting&&!p.narrating);
 const startReply=afterStart.chat.find(m=>m.by==='Octo'&&m.invocation?.coreAction?.action==='start');
 assert.ok(startReply);
 assert.doesNotMatch(startReply.text,/octo_action/);
 assert.equal(startReply.invocation.coreAction.label,'已启动 Core');
 // 3. Natural-language steer: Chat relays direction change to Core
 await run({action:'chat',id,text:'把主色调改成莫兰迪松石绿',ask:true});
 const afterSteer=await waitFor(p=>!p.chatting&&p.chat.some(m=>m.by==='Octo'&&m.invocation?.coreAction?.action==='steer'));
 const steerReply=afterSteer.chat.find(m=>m.by==='Octo'&&m.invocation?.coreAction?.action==='steer');
 assert.ok(steerReply);
 assert.doesNotMatch(steerReply.text,/octo_action/);
 assert.equal(steerReply.invocation.coreAction.label,'已通知 Core 调整方向');
 assert.equal(afterSteer.steerRelayPending,'主色调改成莫兰迪松石绿');
 // 4. Natural-language restart: Core adopts steered requirement and posts adoption confirmation
 await run({action:'chat',id,text:'按新方向接着跑吧',ask:true});
 const finalItem=await waitFor(p=>coreCalls>=2&&p.state==='waiting'&&!p.chatting&&!p.narrating);
 assert.ok(coreCalls>=2);
 assert.equal(finalItem.steerRelayPending,undefined);
 assert.ok(finalItem.chat.some(m=>m.by==='Octo'&&m.invocation?.coreAction?.action==='adopted'&&m.text.includes('Core Agent 已收到并采纳你的新要求')));
});

test('v0.9.36: workflowMarkup displays helper Harness and readable model names and folds details',()=>{
 const f=normalizeWorkflow({
  summary:'多模型协作路线',
  nodes:[node('build','前端工程师',2),node('gate','Core',1,'decision'),node('deploy','发布工程师',1)],
  edges:[{from:'build',to:'gate',kind:'next'},{from:'gate',to:'deploy',kind:'branch',label:'验收通过'}]
 });
 const agents=[{id:'codex',name:'Codex',models:['gpt-6.3-astra'],modelNames:{'gpt-6.3-astra':'GPT-6.3-Astra'}}];
 const html=workflowMarkup({
  workflow:f,
  agents,
  roles:{core:{agent:'codex',model:'gpt-6.3-astra'},dispatcher:{agent:'codex',model:'gpt-6.3-astra'},helpers:[{agent:'codex',model:'gpt-6.3-astra'},{agent:'codex',model:'gpt-6.2-astra'}]},
  workflowProgress:[{nodeId:'build',state:'running',agent:'codex',model:'gpt-6.3-astra',modelReported:true}]
 });
 assert.match(html,/flowExecutor isObserved/);
 assert.match(html,/Codex · GPT-6\.3-Astra/);
 assert.match(html,/Core · Codex · GPT-6\.3-Astra/);
 assert.match(html,/待 Dispatcher 分配帮手与模型/);
 assert.match(html,/flowDetailsFold/);
});

test('v0.9.36: roles() supports multiple distinct models under the same Sub Agent Harness',()=>{
 const catalog=[
  {id:'codex',ready:true,models:['gpt-6.3-astra','gpt-6.2-astra']},
  {id:'gemini',ready:true,models:['gemini-2.5-pro']}
 ];
 const cfg=normalizeRoles({
  core:{agent:'codex',model:'gpt-6.3-astra'},
  dispatcher:{agent:'codex',model:'gpt-6.3-astra'},
  helpers:[
   {agent:'codex',model:'gpt-6.3-astra'},
   {agent:'codex',model:'gpt-6.2-astra'},
   {agent:'codex',model:'gpt-6.3-astra'},
   {agent:'gemini',model:'gemini-2.5-pro'}
  ]
 },'codex',catalog);
 assert.equal(cfg.helpers.length,3);
 assert.deepEqual(cfg.helpers.filter(h=>h.agent==='codex').map(h=>h.model),['gpt-6.3-astra','gpt-6.2-astra']);
});

test('v0.9.50: taskNode allows deliverable milestone/decision nodes and superStep auto-corrects invalid nodeId once',async t=>{
 const root=dir(t),roles={core:{agent:'codex',model:''},dispatcher:{agent:'codex',model:''},helpers:[{agent:'codex',model:''}],retries:2,preference:'质量'};
 const wf=normalizeWorkflow({
  nodes:[
   {id:'research',kind:'task',title:'调研',role:'研究员',purpose:'输出调研稿',criteria:'文件存在',maxRuns:1},
   {id:'adv_review',kind:'decision',title:'独立反方审阅',role:'独立审查员',purpose:'核查反例',criteria:'审阅报告',maxRuns:1},
   {id:'final_pkg',kind:'milestone',title:'汇总交付与交接',role:'编辑',purpose:'汇总00-09',criteria:'交接文档',maxRuns:2},
  ],
  edges:[
   {from:'research',to:'adv_review',kind:'next'},
   {from:'adv_review',to:'final_pkg',kind:'next'},
  ]
 });
 // Milestone and decision nodes are accepted once prerequisite task is accepted
 const progressDone=[{nodeId:'research',state:'accepted',time:Date.now()}];
 assert.equal(taskNode({workflow:wf,workflowProgress:progressDone},'adv_review').id,'adv_review');
 assert.equal(taskNode({workflow:wf,workflowProgress:progressDone},'final_pkg').id,'final_pkg');
 // Prerequisite task still enforced
 assert.throws(()=>taskNode({workflow:wf,workflowProgress:[]},'adv_review'),/前置任务/);
 // Core returning bad nodeId auto-retries ONCE with validationFeedback + actionableNodes without crashing or mutating state
 let coreCall=0,sawFeedback=false;
 const e={save(){},runAgent:async args=>{
  coreCall++;
  if(coreCall===1){
   return {text:JSON.stringify({decision:'task',reason:'派反方审阅',nodeId:'missing-node',task:'执行独立反方审阅',doneSummary:'不应写入'})};
  }
  if(args.prompt.includes('validationFeedback')&&args.prompt.includes('actionableNodes')&&args.prompt.includes('adv_review'))sawFeedback=true;
  return {text:JSON.stringify({decision:'task',reason:'修正节点后派审阅',nodeId:'adv_review',task:'执行独立反方审阅',doneSummary:'已派反方审阅'})};
 }};
 const p={goal:'调研',instructions:[],events:[],steps:[{title:'Core',kind:'core'}],cursor:0,roles,workspace:{folder:root},workflow:wf,workflowProgress:progressDone,calls:0,limit:30,state:'running'};
 const step=await superStep(e,p,p.steps[0],new AbortController().signal);
 assert.equal(coreCall,2);
 assert.equal(sawFeedback,true);
 assert.equal(p.assignment.nodeId,'adv_review');
 assert.equal(p.coreSummary.text,'已派反方审阅');
 assert.equal(step.insert[0].kind,'dispatch');
});

test('v0.9.51: accepted primary deliverables stage into 成果/ and scratch stays hidden in .octo-work/',async t=>{
 const root=dir(t),roles={core:{agent:'codex',model:''},dispatcher:{agent:'codex',model:''},helpers:[{agent:'codex',model:''}],retries:2,preference:'质量'};
 const flow={nodes:[node('research','研究员',1)],edges:[]};
 let phase=0;
 const e={save(){},runAgent:async args=>{
  if(args.prompt.includes('你是 Octo 唯一项目负责人')){
   phase++;
   return {text:JSON.stringify(phase===1
    ?{decision:'task',reason:'派研究',nodeId:'research',task:'写研究报告',workflow:flow}
    :{decision:'accept',reason:'核验报告',artifacts:[{file:'final-report.md',title:'最终报告',purpose:'核心结论',evidence:'已核对',primary:true}],doneOverview:{conclusion:'研究完成'}})};
  }
  if(args.prompt.includes('你只负责选择临时帮手'))return {text:'{"index":0,"reason":"合适","brief":"写报告"}'};
  writeFileSync(join(args.cwd,'final-report.md'),'# 最终报告\n结论');return {text:'{"summary":"已交付报告"}'};
 }};
 const p={id:'stage',goal:'研究',instructions:[],events:[],steps:[{title:'Core',kind:'core'}],cursor:0,roles,workspace:{folder:root},calls:0,limit:30,state:'running'};
 const signal=new AbortController().signal;
 let step=p.steps[0];
 step=(await superStep(e,p,step,signal)).insert[0]; // core → dispatch
 step=(await superStep(e,p,step,signal)).insert[0]; // dispatch → sub
 step=(await superStep(e,p,step,signal)).insert[0]; // sub → core(accept)
 await superStep(e,p,step,signal);                  // core accept → stageResults
 // scratch dirs live under hidden .octo-work/, not scattered at root
 assert.ok(existsSync(join(root,'.octo-work')));
 const topLevel=readdirSync(root).filter(x=>!x.startsWith('.'));
 assert.ok(!topLevel.some(x=>x.startsWith('交付-')||x.startsWith('调度-')));
 // 成果/ holds the staged primary deliverable + a README manifest
 const outDir=join(root,'成果');
 assert.ok(existsSync(join(outDir,'final-report.md')));
 assert.ok(existsSync(join(outDir,'README.md')));
 const md=readFileSync(join(outDir,'README.md'),'utf8');
 assert.match(md,/最终报告/);
 assert.match(md,/final-report.md/);
 assert.match(md,/研究完成/);
 assert.match(md,/成果总览/);
});

test('v0.9.52: helper returning a non-string summary is rejected cleanly without [object Object]',async t=>{
 const root=dir(t),roles={core:{agent:'codex',model:''},dispatcher:{agent:'codex',model:''},helpers:[{agent:'codex',model:''}],retries:1,preference:'质量'};
 const flow={nodes:[node('research','研究员',1)],edges:[]};
 let coreCall=0;
 const e={save(){},runAgent:async args=>{
  if(args.prompt.includes('你是 Octo 唯一项目负责人')){
   coreCall++;
   return {text:JSON.stringify(coreCall===1?{decision:'task',reason:'派研究',nodeId:'research',task:'写报告',workflow:flow}:{decision:'reject',reason:'摘要异常，退回重做'})};
  }
  if(args.prompt.includes('你只负责选择临时帮手'))return {text:'{"index":0,"reason":"合适","brief":"写报告"}'};
  return {text:'{"summary":{"nested":"bad"}}'}; // object summary must be rejected
 }};
 const p={id:'obj-summary',goal:'研究',instructions:[],events:[],steps:[{title:'Core',kind:'core'}],cursor:0,roles,workspace:{folder:root},calls:0,limit:30,state:'running'};
 const signal=new AbortController().signal;
 let step=p.steps[0];
 step=(await superStep(e,p,step,signal)).insert[0]; // core → dispatch
 step=(await superStep(e,p,step,signal)).insert[0]; // dispatch → sub
 const subRes=await superStep(e,p,step,signal);      // sub → reject object summary
 assert.equal(subRes.warning,true);
 assert.match(subRes.result,/帮手未交付/);
 assert.doesNotMatch(JSON.stringify(subRes),/\[object Object\]/);
 assert.equal(p.workflowProgress.at(-1).state,'failed');
});

test('v0.9.53: mergeWorkflow keeps completed stages and plain mode rewrites flowchart text',()=>{
 const wf1=normalizeWorkflow({nodes:[node('a','研究员',1),node('b','评价工程师',1)],edges:[{from:'a',to:'b',kind:'next'}]});
 const next=normalizeWorkflow({nodes:[node('c','编辑',1)],edges:[]});
 const merged=mergeWorkflow(wf1,next);
 assert.equal(merged.nodes.length,3);
 assert.deepEqual(merged.nodes.map(n=>n.id).sort(),['a','b','c']);
 assert.equal(merged.edges.length,1);
 // plain-language flowchart when tone=1
 const plainFlow={nodes:[{id:'d',kind:'decision',title:'裁决关口',role:'Core',purpose:'',criteria:''}],edges:[]};
 const plainHtml=workflowMarkup({workflow:plainFlow,workflowProgress:[],chatStyle:{length:1,tone:1}});
 assert.match(plainHtml,/检查确认/);
 assert.doesNotMatch(plainHtml,/裁决关口/);
 const proHtml=workflowMarkup({workflow:plainFlow,workflowProgress:[],chatStyle:{length:1,tone:3}});
 assert.match(proHtml,/裁决关口/);
});
