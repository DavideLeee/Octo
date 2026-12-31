import test from 'node:test';
import assert from 'node:assert/strict';
import {doneMarkup,planGlance,projectGlance} from '../web/deliverable-view.js';

const time=Date.UTC(2026,11,30,17,9);
function example(){
 return {state:'running',workflow:{nodes:[
   {id:'b',kind:'task',title:'打包网站',role:'发布帮手'},
   {id:'a',kind:'task',title:'手机排版',role:'设计帮手'},
   {id:'c',kind:'decision',title:'审核'}],
   edges:[{from:'a',to:'c',kind:'next'},{from:'c',to:'b',kind:'branch',label:'验收通过'},{from:'c',to:'a',kind:'loop',label:'仍有遮挡',maxRounds:3}]},
   workflowProgress:[{nodeId:'a',time:time-3000,state:'running',agent:'workbuddy'},{nodeId:'a',time:time-2000,state:'rejected',reason:'遮住了标题'},{nodeId:'a',time:time-1000,state:'delivered',agent:'codex'},{nodeId:'a',state:'accepted',time}],
   accepted:[{id:'first',nodeIds:['a'],task:'修复窄屏布局',reason:'手机标题不再重叠',time}]};
}
test('Done uses acceptance, not files, retries, decisions or stale work',()=>{
 const p=example();
 assert.equal(projectGlance(p).ratio,50);
 p.workflowProgress.push({nodeId:'a',state:'accepted',time});
 assert.equal(projectGlance(p).ratio,50);
 p.workflowProgress.push({nodeId:'a',state:'recheck',time});
 assert.equal(projectGlance(p).ratio,0);
 assert.equal(projectGlance({state:'draft'}).ratio,null);
 assert.doesNotMatch(doneMarkup({state:'draft'}),/<progress|NaN/);
});
test('Done has Beijing time, actual helpers, latest first and unopened files',()=>{
 const html=doneMarkup(example()).split('data-fold="archive"')[0];
 assert.match(html,/Codex.*01:09.*修复窄屏布局.*退回修改.*WorkBuddy.*遮住了标题/);
 assert.match(html,/北京时间/);
 assert.doesNotMatch(html,/未验收|详细执行/);
 assert.match(doneMarkup(example(),{zone:'UTC',en:true}),/17:09/);
});
test('only three events above fold, no raw HTML, remote view has no local buttons',()=>{
 const p=example();p.remote=true;
 p.deliverables={groups:Array.from({length:6},(_,i)=>({title:'<img onerror=x>'+i,time:time+i})),primary:[{name:'d.pdf',verified:true,path:'/private/x',exists:true}]};
 const html=doneMarkup(p);
 assert.equal(html.split('data-fold="older"')[0].match(/<article/g).length,3);
 assert.doesNotMatch(html,/<img|fileReveal|\/private|<details open/);
});
test('Plan respects dependencies, review, conditional branches, limits and completion',()=>{
 const p=example();
 assert.doesNotMatch(planGlance(p),/手机排版/);
 assert.match(planGlance(p),/视情况执行.*打包网站.*验收通过/);
 p.workflowProgress.length=1;
 assert.match(planGlance(p),/执行中.*WorkBuddy.*手机排版.*最多 3 轮.*打包网站/);
 p.state='done';assert.doesNotMatch(planGlance(p),/打包网站/);
 p.state='paused';p.corePlanSummary={text:'过期的承诺',stale:true};assert.doesNotMatch(planGlance(p),/过期的承诺|打包网站/);
});
test('unreached deliverable milestone and non-done error state never show 100% or 已完成',()=>{
 const p={
  state:'error',
  workflow:{
   nodes:[
    {id:'t1',kind:'task',title:'数据核查',role:'研究员'},
    {id:'t2',kind:'task',title:'框架评审',role:'评价工程师'},
    {id:'m1',kind:'milestone',title:'汇总交付00-09成果+《给Codex的交接.md》',role:'独立审查员/编辑',purpose:'汇总所有成果并写交接',maxRuns:2},
   ],
   edges:[{from:'t1',to:'t2',kind:'next'},{from:'t2',to:'m1',kind:'next'}],
  },
  workflowProgress:[
   {nodeId:'t1',state:'accepted',time},
   {nodeId:'t2',state:'accepted',time},
  ],
  accepted:[{id:'a1',nodeIds:['t1','t2'],task:'完成前两步',reason:'已核验',time}],
 };
 const g=projectGlance(p);
 assert.equal(g.done,2);
 assert.equal(g.tasks.length,3);
 assert.equal(g.ratio,67);
 assert.equal(g.finished,false);
 const html=doneMarkup(p);
 assert.doesNotMatch(html,/100%/);
 assert.match(html,/已暂停 · 需要处理/);
 assert.match(planGlance(p),/汇总交付00-09成果/);
 // Even when all actionable nodes are accepted, non-done project caps ratio at 95%
 p.workflowProgress.push({nodeId:'m1',state:'reached',time});
 assert.equal(projectGlance(p).ratio,95);
 assert.equal(projectGlance(p).finished,false);
 // Once project state is actually done, it reaches 100% and 项目已完成
 p.state='done';
 assert.equal(projectGlance(p).ratio,100);
 assert.equal(projectGlance(p).finished,true);
 assert.match(doneMarkup(p),/项目已完成/);
});
