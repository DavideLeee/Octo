import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {mobilePage,mobileScript} from '../auth/mobile.mjs';
const {Window}=await import(process.env.OCTO_DOM_MODULE?pathToFileURL(process.env.OCTO_DOM_MODULE).href:'happy-dom');
const w=new Window({url:'https://octo.example.test/mobile',width:390,height:844});
const calls=[],p={id:'project-test-01',title:'手机金融研究',accepted:true,owner:'owner',isOwner:true,version:1,host:'host',target:null,devices:[{id:'host',name:'MacBook Air',online:true}],historyCount:3,snapshot:{state:'running',chat:[{by:'Octo',text:'开始处理',seq:2},{by:'主持人',account:'owner',text:'你好',seq:3}],done:'核对数据',future:'下一步研究',plan:['读取文件','验收'],chatting:false}};
p.snapshot.workflow={nodes:[{id:"read",title:"读取文件",kind:"task",role:"数据研究员",purpose:"核对数据",criteria:"数据完整",maxRuns:3},{id:"review",title:"复核",kind:"decision",role:"Core",maxRuns:1}],edges:[{from:"read",to:"review",kind:"next"},{from:"review",to:"read",kind:"loop",label:"未通过",maxRounds:3}]};
p.snapshot.deliverables={overview:{conclusion:"核对数据",verified:["文件存在"],gaps:[]},primary:[{name:"data.csv",title:"主要数据",purpose:"清洗结果",verified:true}],remaining:[{name:"log.txt",title:"日志",verified:true}],groups:[],acceptedCount:1};
w.document.write(mobilePage(true).replace(/<script[^>]*><\/script>/,''));
w.fetch=async(url,opts)=>{const action=url.split('/').at(-1),data=JSON.parse(opts.body);calls.push({action,data});
 const body=action==='list'?{account:{id:'owner',email:'owner@example.test'},projects:[p]}:action==='history'?{messages:[{by:'主持人',text:'更早的聊天',seq:1}]}:action==='receipts'?{receipts:[]}:{ok:true};return new Response(JSON.stringify(body),{status:200});};
w.eval(mobileScript);
const $=s=>w.document.querySelector(s),click=(a,id)=>{const q='[data-act="'+a+'"]'+(id?'[data-id="'+id+'"]':'');assert.ok($(q),q);$(q).click();};
const type=s=>{$('#draft').value=s;$('#draft').dispatchEvent(new w.Event('input',{bubbles:true}))};
try{
 await wait(100);assert.match($('.project').textContent,/手机金融研究/);click('open',p.id);assert.match($('#feed').textContent,/开始处理/);assert.ok($('.message.mine'));assert.match($('.status').textContent,/MacBook Air/);
 click('tab','done');assert.match($('.body').textContent,/核对数据/);assert.match($('.body').textContent,/主要数据/);assert.ok($('.doneFold'));click('tab','plan');assert.match($('.body').textContent,/读取文件/);assert.ok($('.flowCanvas'));assert.ok($('.flowEdge.loop'));click('tab','chat');click('history');await wait(100);assert.match($('#feed').textContent,/更早的聊天/);
 type('手机端提问');click('send');await wait(150);assert.ok(calls.some(c=>c.action==='command'&&c.data.action==='chat'&&c.data.text==='手机端提问'));
 type('先暂停一下');click('send');await wait(150);assert.ok(calls.some(c=>c.action==='command'&&c.data.action==='chat'&&c.data.text==='先暂停一下'));
 click('command','pause');await wait(150);assert.ok(calls.some(c=>c.action==='command'&&c.data.action==='pause'));
 type('新增约束');click('command','steer');await wait(150);assert.ok(calls.some(c=>c.action==='command'&&c.data.action==='steer'&&c.data.text==='新增约束'));
 click('back');click('settings');assert.equal($('#font').options.length,17);$('#font').value='155';$('#font').dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(w.document.documentElement.style.getPropertyValue('--scale'),'1.55');
 $('#theme').value='dark';$('#theme').dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(w.document.documentElement.dataset.theme,'dark');
 console.log('PASS mobile viewport / projects / Done Chat Plan / history / chat / slash-stop / steer / settings / 17 font sizes');
}catch(e){console.error(e);process.exitCode=1}finally{await w.happyDOM.close();process.exit(process.exitCode||0)}
