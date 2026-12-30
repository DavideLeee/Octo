import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createAuthService} from '../auth/service.mjs';
import {api} from '../src/server.mjs';

test('three accounts, two independent project hosts, private invites, full history, remote commands, durable single-host handoff',async t=>{
 const origin='http://127.0.0.1:8787',mail=new Map();
 const service=createAuthService({origin,secret:'relay-test-secret-not-a-real-key-123456',relayEnabled:true,sendEmail:async({email,code})=>mail.set(email,code)});
 const root=mkdtempSync(join(tmpdir(),'octo-collab-test-'));
 t.after(()=>{service.close();rmSync(root,{recursive:true,force:true});});
 const fetcher=(url,init)=>service.handle(new Request(url,init),'fixture');
 const calls=[];let core=0;
 const runAgent=async r=>{calls.push(r.prompt);
   if(r.prompt.includes('只读项目对话助手'))return {text:'主机真实回答：已了解。',reportedModel:'test-model'};
   if(r.prompt.includes('你只负责选择'))return {text:JSON.stringify({index:0,reason:'测试',brief:'核对交付'})};
   if(r.prompt.includes('你是一次性'))return {text:JSON.stringify({summary:'核对完成，测试值为42'})};
   const reply=++core===1?{decision:'task',reason:'核对',task:'核对测试值',criteria:['返回测试值']}:core===2?{decision:'accept',reason:'验收测试值42'}:{decision:'done',reason:'任务完成',doneSummary:'测试完成',planSummary:'无剩余任务'};
   return {text:JSON.stringify(reply)};
 };
 async function desktop(name,email){
  const dir=join(root,name),d=api(dir,{relayAuto:false,deviceName:name,catalog:[{id:'codex',ready:true,models:[]}],accountOptions:{fetcher},runAgent,wait:1});t.after(()=>d.close());
  await d({action:'accountConfig',origin});const start=await d({action:'accountStart'});
  const page=await service.handle(new Request(start.url)),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(start.url).searchParams.get('session');
  const form=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
  assert.equal((await form('/login/email',{email})).status,200);assert.equal((await form('/login/verify',{code:mail.get(email)})).status,200);
  const logged=await d({action:'accountPoll'});await d({action:'collabSync'});return {d,dir,account:logged.account.id};
 }
 const a=await desktop('Beijing Mac','owner@example.test'),b=await desktop('Shanghai Mac','colleague@example.test'),c=await desktop('Outsider Mac','outsider@example.test');
 const host=a.d({action:'new',title:'Cross-network project',goal:'Original goal',draft:true,agent:'codex',folder:root}).project;
 for(let i=0;i<115;i++)a.d({action:'chat',id:host.id,text:'History '+i,ask:false});
 const shared=(await a.d({action:'collabEnable',local:host.id})).project;
 assert.equal((await a.d({action:'collabEnable',local:host.id})).project.id,shared.id);
 assert.equal(shared.isHost,true);assert.equal(shared.isOwner,true);
 await a.d({action:'collabSync'});
 // The phone uses its own verified same-account session, not a desktop device or bearer exposed to JavaScript.
 const mstart=await service.handle(new Request(origin+'/mobile/start',{method:'POST',headers:{origin}}));
 assert.equal(mstart.status,303);
 const murl=origin+mstart.headers.get('location'),mPage=await service.handle(new Request(murl)),mHtml=await mPage.text(),mBrowser=mPage.headers.get('set-cookie').split(';')[0],mCsrf=mHtml.match(/name="csrf" value="([^"]+)"/)[1],mId=new URL(murl).searchParams.get('session');
 const mForm=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie:mBrowser,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id:mId,csrf:mCsrf,...body})}));
 assert.equal((await mForm('/login/email',{email:'owner@example.test'})).status,200);
 const mVerify=await mForm('/login/verify',{code:mail.get('owner@example.test')});assert.equal(mVerify.status,303);assert.equal(mVerify.headers.get('location'),'/mobile');
 const mSession=mVerify.headers.get('set-cookie');assert.match(mSession,/HttpOnly/);const mCookie=mSession.split(';')[0];
 const mApi=(action,data={},headers={})=>service.handle(new Request(origin+'/v1/mobile/'+action,{method:'POST',headers:{origin,cookie:mCookie,'Content-Type':'application/json',...headers},body:JSON.stringify(data)}));
 const mobileList=await mApi('list'),mobileData=await mobileList.json();assert.equal(mobileList.status,200);assert.equal(mobileData.account.id,a.account);assert.equal(mobileData.projects[0].id,shared.id);assert.equal(mobileData.projects[0].isHost,false);
 assert.ok(mobileData.projects[0].devices.every(x=>x.kind==='desktop'));
 assert.equal((await mApi('list',{}, {origin:'https://wrong.example'})).status,403);
 assert.equal((await mApi('list',{}, {cookie:''})).status,401);
 assert.equal((await mApi('offer',{project:shared.id})).status,403);
 assert.equal((await mApi('command',{project:shared.id,action:'shell',command:'mobile-invalid-01',text:'no'})).status,400);
 assert.equal((await mApi('command',{project:shared.id,action:'chat',command:'mobile-message-01',text:'Phone question'})).status,200);
 await a.d({action:'collabSync'});await wait(100);await a.d({action:'collabSync'});
 assert.ok(a.d({action:'get',id:host.id}).project.chat.some(m=>m.text==='Phone question'&&m.account===a.account));
 assert.equal((await (await mApi('receipts',{project:shared.id})).json()).receipts[0].status,'done');
 const mobileHTML=await (await service.handle(new Request(origin+'/mobile',{headers:{cookie:mCookie}}))).text();assert.match(mobileHTML,/mobile\/app.js/);assert.ok(!mobileHTML.includes(mCookie));
 assert.equal((await mApi('logout')).status,200);assert.equal((await mApi('list')).status,401);
 await assert.rejects(c.d({action:'collabGet',project:shared.id}),/unavailable/i);
 await a.d({action:'collabInvite',project:shared.id,email:'colleague@example.test'});
 const invitations=await b.d({action:'collabSync'}),invite=invitations.projects.find(x=>x.id===shared.id);assert.equal(invite.accepted,false);assert.equal(invite.snapshot,null);
 await assert.rejects(b.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'not accepted'}),/unavailable/i);
 await b.d({action:'collabAccept',project:shared.id});const joined=(await b.d({action:'collabGet',project:shared.id})).project;
 assert.ok(joined.snapshot.chat.some(m=>m.text==='History 114'));assert.equal(joined.historyCount,118);
 assert.equal('workspace' in joined.snapshot,false);assert.equal('roles' in joined.snapshot,false);assert.equal('base' in joined.snapshot,false);
 const h1=await b.d({action:'collabHistory',project:shared.id}),h2=await b.d({action:'collabHistory',project:shared.id,before:h1.messages[0].seq});
 assert.equal(h1.messages.length+h2.messages.length,118);assert.equal(h2.messages[0].text,'Original goal');
 await assert.rejects(b.d({action:'collabCommand',project:shared.id,commandAction:'shell',text:'unsafe'}),/Unsupported/);
 await b.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'Shanghai question',command:'fixed-command-id-01'});
 await b.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'Shanghai question',command:'fixed-command-id-01'});
 await a.d({action:'collabSync'});await wait(100);await a.d({action:'collabSync'});
 const local=a.d({action:'get',id:host.id}).project;assert.equal(local.chat.filter(m=>m.text==='Shanghai question').length,1);assert.ok(local.chat.some(m=>m.text.includes('主机真实回答')));
 const seen=(await b.d({action:'collabGet',project:shared.id})).project;assert.ok(seen.snapshot.chat.some(m=>m.text==='Shanghai question'));assert.ok(seen.snapshot.chat.some(m=>m.text.includes('主机真实回答')));
 assert.equal((await b.d({action:'collabReceipts',project:shared.id})).receipts[0].status,'done');
 await b.d({action:'collabCommand',project:shared.id,commandAction:'start',text:'Mobile start requirement'});await a.d({action:'collabSync'});for(let i=0;i<60&&a.d({action:'get',id:host.id}).project.state==='running';i++)await wait(50);await a.d({action:'collabSync'});
 {const q=a.d({action:'get',id:host.id}).project;assert.equal(q.state,'done',JSON.stringify(q.events.slice(-5)));}
 assert.ok(calls.some(x=>x.includes('你是 Octo 唯一项目负责人')&&x.includes('Phone question')&&x.includes('Shanghai question')&&x.includes('Mobile start requirement')));
 const details=(await a.d({action:'collabGet',project:shared.id})).project,target=details.devices.find(d=>d.account===b.account);assert.ok(target.online);
 await a.d({action:'collabOffer',local:host.id,target:target.id});
 assert.throws(()=>a.d({action:'restart',id:host.id,text:'must not execute'}),/冻结/);
 await assert.rejects(c.d({action:'collabClaim',project:shared.id,folder:root,agent:'codex'}),/unavailable/i);
 const handoff=await b.d({action:'collabClaim',project:shared.id,folder:root,agent:'codex'});
 assert.equal(handoff.project.host,target.id);assert.ok(handoff.project.isHost);
 const imported=b.d({action:'get',id:handoff.local}).project;assert.ok(imported.chat.some(m=>m.text==='Original goal'));assert.ok(imported.chat.some(m=>m.text==='History 0'));assert.equal(imported.state,'draft');assert.notEqual(imported.workspace.folder,host.workspace.folder);
 await a.d({action:'collabSync'});assert.throws(()=>a.d({action:'start',id:host.id}),/冻结/);
 const old=(await a.d({action:'collabGet',project:shared.id})).project;assert.equal(old.host,target.id);assert.equal(old.isHost,false);
 await a.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'Owner after handoff'});await b.d({action:'collabSync'});await wait(100);await b.d({action:'collabSync'});
 assert.ok(b.d({action:'get',id:handoff.local}).project.chat.some(m=>m.text==='Owner after handoff'));
 await a.d({action:'collabDisable',project:shared.id});await b.d({action:'collabSync'});assert.equal((await b.d({action:'collabSync'})).projects.length,0);
 await assert.rejects(b.d({action:'collabGet',project:shared.id}),/unavailable/i);
});

test('member self-leave and owner removal immediately revoke access and reject pending commands; safe model/budget metadata syncs without leaking paths',async t=>{
 const origin='http://127.0.0.1:8787',mail=new Map();
 const service=createAuthService({origin,secret:'relay-leave-secret-not-a-real-key-12345',relayEnabled:true,sendEmail:async({email,code})=>mail.set(email,code)});
 const root=mkdtempSync(join(tmpdir(),'octo-leave-test-'));
 t.after(()=>{service.close();rmSync(root,{recursive:true,force:true});});
 const fetcher=(url,init)=>service.handle(new Request(url,init),'fixture');
 const runAgent=async r=>{
  if(r.prompt.includes('只读项目对话助手'))return {text:'已收到问题。',reportedModel:'verified-chat-v1'};
  return {text:JSON.stringify({decision:'wait',reason:'待确认'})};
 };
 async function desktop(name,email){
  const dir=join(root,name),d=api(dir,{relayAuto:false,deviceName:name,catalog:[{id:'codex',ready:true,models:[]}],accountOptions:{fetcher},runAgent,wait:1});t.after(()=>d.close());
  await d({action:'accountConfig',origin});const start=await d({action:'accountStart'});
  const page=await service.handle(new Request(start.url)),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(start.url).searchParams.get('session');
  const form=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
  assert.equal((await form('/login/email',{email})).status,200);assert.equal((await form('/login/verify',{code:mail.get(email)})).status,200);
  const logged=await d({action:'accountPoll'});await d({action:'collabSync'});return {d,account:logged.account.id};
 }
 const owner=await desktop('Owner Mac','owner2@example.test'),m1=await desktop('Peer 1 Mac','peer1@example.test'),m2=await desktop('Peer 2 Mac','peer2@example.test');
 const proj=owner.d({action:'new',title:'权限测试项目',goal:'测试成员退出与移除',draft:true,agent:'codex',folder:root,limit:80}).project;
 owner.d({action:'chat',id:proj.id,text:'请问当前模型',ask:true});await wait(120);
 const shared=(await owner.d({action:'collabEnable',local:proj.id})).project;
 await owner.d({action:'collabSync'});
 await owner.d({action:'collabInvite',project:shared.id,email:'peer1@example.test'});
 await owner.d({action:'collabInvite',project:shared.id,email:'peer2@example.test'});
 await m1.d({action:'collabAccept',project:shared.id});
 await m2.d({action:'collabAccept',project:shared.id});
 const snap=(await m1.d({action:'collabGet',project:shared.id})).project.snapshot;
 assert.equal(snap.limit,80);
 assert.ok(snap.chat.some(m=>m.invocation?.reportedModel==='verified-chat-v1'));
 assert.ok(!JSON.stringify(snap).includes(root));
 // Owner cannot leave their own project
 await assert.rejects(owner.d({action:'collabLeave',project:shared.id}),/disable sharing/i);
 // Peer 1 queues a command then voluntarily leaves -> immediately loses access & command rejected
 await m1.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'离开前排队消息'});
 await m1.d({action:'collabLeave',project:shared.id});
 await assert.rejects(m1.d({action:'collabGet',project:shared.id}),/unavailable/i);
 await assert.rejects(m1.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'离开后不能发送'}),/unavailable/i);
 await assert.rejects(m1.d({action:'collabHistory',project:shared.id}),/unavailable/i);
 await assert.rejects(m1.d({action:'collabReceipts',project:shared.id}),/unavailable/i);
 // Peer 2 queues a command then gets removed by owner -> immediately loses access & command not delivered to host
 await m2.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'被移除前排队消息'});
 await owner.d({action:'collabRemove',project:shared.id,account:m2.account});
 await assert.rejects(m2.d({action:'collabGet',project:shared.id}),/unavailable/i);
 await assert.rejects(m2.d({action:'collabCommand',project:shared.id,commandAction:'chat',text:'被移除后不能发送'}),/unavailable/i);
 await owner.d({action:'collabSync'});
 const ownerChat=owner.d({action:'get',id:proj.id}).project.chat;
 assert.ok(!ownerChat.some(m=>m.text==='离开前排队消息'));
 assert.ok(!ownerChat.some(m=>m.text==='被移除前排队消息'));
});

test('autoSync automatically syncs owned local projects to own account/mobile, stays private from outsiders, and respects per-project opt-out',async t=>{
 const origin='http://127.0.0.1:8787',mail=new Map();
 const service=createAuthService({origin,secret:'relay-autosync-secret-not-a-real-key-12',relayEnabled:true,sendEmail:async({email,code})=>mail.set(email,code)});
 const root=mkdtempSync(join(tmpdir(),'octo-autosync-test-'));
 t.after(()=>{service.close();rmSync(root,{recursive:true,force:true});});
 const fetcher=(url,init)=>service.handle(new Request(url,init),'fixture');
 async function desktop(name,email,relayAuto=true){
  const dir=join(root,name),d=api(dir,{relayAuto,deviceName:name,catalog:[{id:'codex',ready:true,models:[]}],accountOptions:{fetcher},wait:1});t.after(()=>d.close());
  await d({action:'accountConfig',origin});const start=await d({action:'accountStart'});
  const page=await service.handle(new Request(start.url)),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(start.url).searchParams.get('session');
  const form=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
  assert.equal((await form('/login/email',{email})).status,200);assert.equal((await form('/login/verify',{code:mail.get(email)})).status,200);
  await d({action:'accountPoll'});return d;
 }
 const owner=await desktop('Owner Mac','owner@example.test',true);
 const outsider=await desktop('Outsider Mac','outsider@example.test',false);
 const p1=owner({action:'new',title:'Auto One',goal:'First goal',draft:true,agent:'codex',folder:root}).project;
 const p2=owner({action:'new',title:'Auto Two',goal:'Second goal',draft:true,agent:'codex',folder:root}).project;
 const synced=await owner({action:'collabSync'});
 assert.equal(synced.autoSync,true);
 assert.equal(synced.projects.length,2);
 assert.equal((await outsider({action:'collabSync'})).projects.length,0);
 // Mobile session under same email sees both projects immediately
 const mstart=await service.handle(new Request(origin+'/mobile/start',{method:'POST',headers:{origin}}));
 const murl=origin+mstart.headers.get('location'),mPage=await service.handle(new Request(murl)),mHtml=await mPage.text(),mBrowser=mPage.headers.get('set-cookie').split(';')[0],mCsrf=mHtml.match(/name="csrf" value="([^"]+)"/)[1],mId=new URL(murl).searchParams.get('session');
 const mForm=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie:mBrowser,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id:mId,csrf:mCsrf,...body})}));
 await mForm('/login/email',{email:'owner@example.test'});
 const mVerify=await mForm('/login/verify',{code:mail.get('owner@example.test')});const mCookie=mVerify.headers.get('set-cookie').split(';')[0];
 const mRes=await (await service.handle(new Request(origin+'/v1/mobile/list',{method:'POST',headers:{origin,cookie:mCookie,'Content-Type':'application/json'},body:'{}'}))).json();
 assert.equal(mRes.projects.length,2);
 // Disabling p2 opts out p2 without re-enabling on next sync
 const c2=synced.projects.find(x=>x.localId===p2.id);
 await owner({action:'collabDisable',project:c2.id,local:p2.id});
 const afterOptOut=await owner({action:'collabSync'});
 assert.equal(afterOptOut.projects.length,1);
 assert.equal(afterOptOut.projects[0].localId,p1.id);
 // DisableAll turns off autoSync and removes remaining synced projects; EnableAll restores all
 await owner({action:'collabDisableAll'});
 const afterDisableAll=await owner({action:'collabSync'});
 assert.equal(afterDisableAll.autoSync,false);
 assert.equal(afterDisableAll.projects.length,0);
 const afterEnableAll=await owner({action:'collabEnableAll'});
 assert.equal(afterEnableAll.autoSync,true);
 assert.equal(afterEnableAll.projects.length,2);
});

test('deleting autoSync-linked projects unlinks cloud online/offline, supports trash restore re-sync, and keeps handoff protection',async t=>{
 const {writeFileSync,existsSync}=await import('node:fs');
 const origin='http://127.0.0.1:8787',mail=new Map();
 const service=createAuthService({origin,secret:'relay-delete-secret-not-a-real-key-1234',relayEnabled:true,sendEmail:async({email,code})=>mail.set(email,code)});
 const root=mkdtempSync(join(tmpdir(),'octo-delete-test-'));
 t.after(()=>{service.close();rmSync(root,{recursive:true,force:true});});
 let offline=false;
 const fetcher=(url,init)=>{if(offline&&String(url).includes('/v1/relay/'))return Promise.reject(Object.assign(new Error('network down'),{status:0}));return service.handle(new Request(url,init),'fixture');};
 async function desktop(name,email){
  const dir=join(root,name),d=api(dir,{relayAuto:true,deviceName:name,catalog:[{id:'codex',ready:true,models:[]}],accountOptions:{fetcher},wait:1});t.after(()=>d.close());
  await d({action:'accountConfig',origin});const start=await d({action:'accountStart'});
  const page=await service.handle(new Request(start.url)),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(start.url).searchParams.get('session');
  const form=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
  assert.equal((await form('/login/email',{email})).status,200);assert.equal((await form('/login/verify',{code:mail.get(email)})).status,200);
  await d({action:'accountPoll'});await d({action:'collabSync'});return d;
 }
 const owner=await desktop('Owner Mac','del-owner@example.test');
 const peer=await desktop('Peer Mac','del-peer@example.test');
 const p1=owner({action:'new',title:'Delete Online',goal:'First',draft:true,agent:'codex',folder:root}).project;
 const p2=owner({action:'new',title:'Delete Offline',goal:'Second',draft:true,agent:'codex',folder:root}).project;
 const p3=owner({action:'new',title:'Handoff Guard',goal:'Third',draft:true,agent:'codex',folder:root}).project;
 const marker=join(p1.workspace.folder,'keep.txt');writeFileSync(marker,'safe');
 let synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.length,3);

 // 1. Online delete removes local + cloud record and preserves workspace files
 await owner({action:'deleteProject',id:p1.id});
 assert.equal(owner({action:'get',id:p1.id}).project,null);
 assert.equal(existsSync(marker),true);
 synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.some(x=>x.localId===p1.id),false);

 // 2. Restore from Trash re-enables project and auto-syncs again
 await owner({action:'projectTrash',restore:p1.id});
 assert.equal(owner({action:'get',id:p1.id}).project.id,p1.id);
 synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.some(x=>x.localId===p1.id),true);

 // 3. Offline delete succeeds locally, records pendingDisable, and unlinks relay once back online
 offline=true;
 await owner({action:'deleteProject',id:p2.id});
 assert.equal(owner({action:'get',id:p2.id}).project,null);
 offline=false;
 synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.some(x=>x.localId===p2.id),false);
 assert.equal(synced.projects.filter(x=>x.title==='Delete Offline').length,0);

 // 4. Offering / retired handoff state still blocks deletion
 const c3=synced.projects.find(x=>x.localId===p3.id);
 await owner({action:'collabInvite',project:c3.id,email:'del-peer@example.test'});
 await peer({action:'collabAccept',project:c3.id});
 const details=(await owner({action:'collabGet',project:c3.id})).project;
 const peerDev=details.devices.find(d=>d.name==='Peer Mac');
 await owner({action:'collabOffer',local:p3.id,target:peerDev.id});
 await assert.rejects(()=>Promise.resolve().then(()=>owner({action:'deleteProject',id:p3.id})),/正在交接主机/);
 await peer({action:'collabClaim',project:c3.id,folder:root,agent:'codex'});
 await owner({action:'collabSync'});
 await assert.rejects(()=>Promise.resolve().then(()=>owner({action:'deleteProject',id:p3.id})),/已交接至其他主机|已冻结或转移/);
});

test('batch deleteProjects deletes multiple synced projects, unlinks cloud, preserves files, and reports partial failures cleanly',async t=>{
 const {writeFileSync,existsSync}=await import('node:fs');
 const origin='http://127.0.0.1:8787',mail=new Map();
 const service=createAuthService({origin,secret:'relay-batch-secret-not-a-real-key-12345',relayEnabled:true,sendEmail:async({email,code})=>mail.set(email,code)});
 const root=mkdtempSync(join(tmpdir(),'octo-batch-del-test-'));
 t.after(()=>{service.close();rmSync(root,{recursive:true,force:true});});
 const fetcher=(url,init)=>service.handle(new Request(url,init),'fixture');
 async function desktop(name,email){
  const dir=join(root,name),d=api(dir,{relayAuto:true,deviceName:name,catalog:[{id:'codex',ready:true,models:[]}],accountOptions:{fetcher},wait:1});t.after(()=>d.close());
  await d({action:'accountConfig',origin});const start=await d({action:'accountStart'});
  const page=await service.handle(new Request(start.url)),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(start.url).searchParams.get('session');
  const form=(path,body)=>service.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
  assert.equal((await form('/login/email',{email})).status,200);assert.equal((await form('/login/verify',{code:mail.get(email)})).status,200);
  await d({action:'accountPoll'});await d({action:'collabSync'});return d;
 }
 const owner=await desktop('Owner Mac','batch-owner@example.test');
 const peer=await desktop('Peer Mac','batch-peer@example.test');
 const p1=owner({action:'new',title:'Batch One',goal:'G1',draft:true,agent:'codex',folder:root}).project;
 const p2=owner({action:'new',title:'Batch Two',goal:'G2',draft:true,agent:'codex',folder:root}).project;
 const p3=owner({action:'new',title:'Batch Handoff',goal:'G3',draft:true,agent:'codex',folder:root}).project;
 const p4=owner({action:'new',title:'Batch Keep',goal:'G4',draft:true,agent:'codex',folder:root}).project;
 const keepFile=join(p1.workspace.folder,'artifact.txt');writeFileSync(keepFile,'ok');
 let synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.length,4);

 // Put p3 into offering state so it cannot be deleted
 const c3=synced.projects.find(x=>x.localId===p3.id);
 await owner({action:'collabInvite',project:c3.id,email:'batch-peer@example.test'});
 await peer({action:'collabAccept',project:c3.id});
 const details=(await owner({action:'collabGet',project:c3.id})).project;
 const peerDev=details.devices.find(d=>d.name==='Peer Mac');
 await owner({action:'collabOffer',local:p3.id,target:peerDev.id});

 // Batch delete p1, p2, p3 (duplicate p1 ignored) -> p1 & p2 deleted, p3 fails cleanly, p4 untouched
 const res=await owner({action:'deleteProjects',ids:[p1.id,p2.id,p1.id,p3.id]});
 assert.deepEqual(res.deleted,[p1.id,p2.id]);
 assert.equal(res.failed.length,1);
 assert.equal(res.failed[0].id,p3.id);
 assert.match(res.failed[0].error,/正在交接主机/);
 assert.equal(owner({action:'get',id:p1.id}).project,null);
 assert.equal(owner({action:'get',id:p2.id}).project,null);
 assert.equal(owner({action:'get',id:p3.id}).project.id,p3.id);
 assert.equal(owner({action:'get',id:p4.id}).project.id,p4.id);
 assert.equal(existsSync(keepFile),true);

 synced=await owner({action:'collabSync'});
 assert.equal(synced.projects.some(x=>x.localId===p1.id||x.localId===p2.id),false);
 assert.equal(synced.projects.some(x=>x.localId===p4.id),true);

 // Trash contains both deleted projects and restoring p2 succeeds
 const trash=owner({action:'projectTrash'}).items;
 assert.ok(trash.some(x=>x.id===p1.id));
 assert.ok(trash.some(x=>x.id===p2.id));
 owner({action:'projectTrash',restore:p2.id});
 assert.equal(owner({action:'get',id:p2.id}).project.id,p2.id);
});
