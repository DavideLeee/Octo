import fs from 'node:fs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
const {Window}=await import(process.env.OCTO_DOM_MODULE ? pathToFileURL(process.env.OCTO_DOM_MODULE).href : 'happy-dom')
const {api}=await import(pathToFileURL(process.cwd()+'/src/server.mjs'))
const root=fs.mkdtempSync('/tmp/octo-v08-')
const {createAuthService}=await import('../auth/service.mjs');const accountOrigin='http://127.0.0.1:8787';let delivered;const authService=createAuthService({origin:accountOrigin,secret:'ui-test-secret-12345678901234567890123',relayEnabled:true,sendEmail:async x=>{delivered=x;}});
let core=0,requests=[],roomStops=0,roomSequence=0,roomPost=null;
const dispatch=api(root,{versionFetcher:async()=>{throw Error("offline test")},wait:2,accountOptions:{initialOrigin:'',fetcher:(url,init)=>authService.handle(new Request(url,init))},roomAddresses:()=>["192.168.1.2","192.168.1.3"],roomFactory:(address,read,post,change)=>{
 const room={status:"正在开启",stop(){roomStops++;}};roomPost=post;
 setTimeout(()=>{if(address==="192.168.1.2"){room.status="无法开启，请检查本地网络权限";}else{room.status="分享中";room.url="http://"+address+":12345/#test-"+(++roomSequence);}change();},30);
 return room;
},runAgent:async r=>{
 if(r.prompt.includes('只读项目对话助手，依据给定项目记录')){const q=JSON.parse(r.prompt.slice(r.prompt.lastIndexOf('\n')+1)).question;if(q==='解释下计划'){r.progress('正在执行本地命令');await wait(1300);r.progress('已执行本地命令');}if(q==='按最新讨论继续')return {text:'已通知 Core 结合最新讨论恢复推进。\n<octo_action>{"action":"restart"}</octo_action>',reportedModel:'mock-chat-model'};if(q==='请把新材料纳入计划')return {text:'已转达给 Core 调整方向。\n<octo_action>{"action":"steer","text":"请把新材料纳入计划"}</octo_action>',reportedModel:'mock-chat-model'};return {text:'已了解需求，不会修改项目。',reportedModel:'mock-chat-model'}}
 if(r.prompt.includes('你是 Octo 唯一项目负责人')&&core===3){assert.match(r.prompt,/改用新版样式/);assert.match(r.prompt,/按最新讨论继续/);core++;return {text:JSON.stringify({decision:'wait',reason:'新需求已交接，等待确认',confirmedRequirements:'改用新版样式',doneSummary:'已核对前期产出',planSummary:'调整新版样式'})}}
 if(r.prompt.includes('你是 Octo 唯一项目负责人'))return {text:JSON.stringify(++core===1?{decision:'task',reason:'制定计划',task:'写入测试文件',nodeId:'write',workflow:{nodes:[{id:'write',title:'创建测试交付',role:'实施帮手',kind:'task',purpose:'真实文件',criteria:'文件存在',maxRuns:1},{id:'review',title:'检查成果',role:'Core',kind:'decision'}],edges:[{from:'write',to:'review',kind:'next'}]},plan:['准备','验收'],criteria:['文件存在'],doneSummary:'暂无已验收成果',planSummary:'先创建测试文件'} : core===2?{decision:'accept',reason:'已经验收',artifacts:[{file:'hello.txt',title:'核心测试成果',purpose:'用于验收的真实文件',evidence:'已核对存在',primary:true}],doneSummary:'Core 验收了测试文件',planSummary:'确认最终交付'}:{decision:'done',reason:'目标达成',doneSummary:'Core 完成全部工作',planSummary:'无剩余项目'})}
 if(r.prompt.includes('你只负责选择临时帮手'))return {text:'{"index":0,"reason":"有写入能力","brief":"创建 hello.txt"}'}
 if(r.prompt.includes('你是一次性临时帮手'))await wait(950);
 fs.writeFileSync(r.cwd+'/hello.txt','hello');return {text:'{"summary":"文件已写入"}'}
}})
const html=fs.readFileSync('Octo.app/Contents/Resources/web/desktop.html','utf8')
const w=new Window({url:'http://localhost'})
w.document.write(html.split('<script')[0]+'</body></html>')
w.webkit={messageHandlers:{octo:{postMessage:async s=>{const req=JSON.parse(s);let data;requests.push(req.data);try{data=await dispatch(req.data)}catch(e){data={error:e.message}}queueMicrotask(()=>w.octoReceive(Buffer.from(JSON.stringify({nonce:req.nonce,data})).toString('base64')))}}}}
w.eval(html.split('<script type="module">')[1].split('</script>')[0])
const $=s=>w.document.querySelector(s)
const type=text=>{const field=$('#update');field.focus();field.value=text;field.setSelectionRange(text.length,text.length);field.dispatchEvent(new w.Event('input',{bubbles:true}));};
const key=(key,opts={})=>{const event=new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...opts});$('#update').dispatchEvent(event);return event;};
const click=a=>$('[data-do="'+a+'"]').click()
const confirm=async()=>{$('#form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait(150)}
try{
 await wait(200);assert.ok($('#railBrand .octoMark'));assert.ok($('.octoEyes'));assert.ok($('.newSlogan'));assert.equal($('#newCompat').hidden,true);assert.equal($('.cards'),null);
 let openedUrl;w.open=url=>{openedUrl=url;};
 click('userMenu');click('signInAccount');$('#accountOrigin').value=accountOrigin;await confirm();assert.equal($('.accountInitial'),null);
 click('userMenu');click('signInAccount');await wait(250);assert.ok($('#accountWait'));assert.ok(openedUrl);
 const browserResponse=await authService.handle(new Request(openedUrl)),browserHtml=await browserResponse.text(),cookie=browserResponse.headers.get('set-cookie').split(';')[0],csrf=browserHtml.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(openedUrl).searchParams.get('session');
 assert.match(browserHtml,new RegExp($('.accountPair').textContent));const webForm=(path,body)=>authService.handle(new Request(accountOrigin+path,{method:'POST',headers:{origin:accountOrigin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...body})}));
 assert.equal((await webForm('/login/email',{email:'andrew@example.test'})).status,200);assert.equal((await webForm('/login/verify',{code:delivered.code})).status,200);
 await wait(1500);assert.equal($('.accountInitial').textContent,'A');assert.equal($('#modal').open,false);click('mobileAccess');await wait(120);assert.equal($('#modal').open,false);assert.ok($('.mobilePageView'));assert.ok($('#rail [data-do=mobileAccess]').classList.contains('railActive'));assert.equal($('#mobileUrl').value,accountOrigin+'/mobile');assert.ok($('[data-do=openMobile]'));click('projects');await wait(100);
 click('userMenu');assert.match($('.userMenuProfile').textContent,/andrew@example.test/);click('signOutAccount');await wait(200);assert.equal($('.accountInitial'),null);assert.ok($('[data-do=userMenu] svg'));
 
 const split=$('#projectDivider');
 const initial=Number(split.getAttribute('aria-valuenow'));
 split.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
 await wait(100);assert.equal(dispatch({action:'layout'}).width,initial+12);
 split.dispatchEvent(new w.PointerEvent('pointerdown',{pointerId:1,button:0,clientX:200,bubbles:true}));
 w.dispatchEvent(new w.PointerEvent('pointermove',{pointerId:1,clientX:240,bubbles:true}));
 w.dispatchEvent(new w.PointerEvent('pointerup',{pointerId:1,clientX:240,bubbles:true}));
 await wait(100);assert.equal(dispatch({action:'layout'}).width,initial+52);
 split.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true}));await wait(100);
 assert.equal(dispatch({action:'layout'}).width,null);
 click('userMenu');click('preferencesPage');await wait(200);assert.match($('#aboutVersion').textContent,/0\.9\.\d+/);assert.equal($('[data-do=accountConfigDialog]'),null);assert.equal($('[data-do=settingsTab][data-id=workspace]'),null);assert.equal($('[data-do=settingsTab][data-id=collaboration]'),null);click('checkUpdate');await wait(100);assert.match($('#aboutStatus').textContent,/本地开发目录最新版本/);$('[data-do=settingsTab][data-id=appearance]').click();await wait(120);assert.equal($('.fontPreview'),null);$('#prefLang').value='en';$('#prefLang').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(150);assert.equal(w.document.documentElement.lang,'en');assert.match($('.preferencesPage h2').textContent,/Appearance/);$('[data-do=setTheme][data-id=light]').click();await wait(150);assert.equal(w.document.documentElement.dataset.theme,'light');$('#prefFont').value='120';$('#prefFont').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);assert.equal(w.document.documentElement.style.getPropertyValue('--font-scale'),'1.2');assert.equal($('#prefFont').options.length,17);$('#prefFont').value='155';$('#prefFont').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);assert.equal(w.document.documentElement.style.getPropertyValue('--font-scale'),'1.55');$('#prefLang').value='zh';$('#prefLang').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(150);$('[data-do=setTheme][data-id=dark]').click();await wait(100);$('#prefFont').value='100';$('#prefFont').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);$('[data-do=settingsTab][data-id=execution]').click();await wait(140);assert.ok($('[data-runtime=maxProjects]'));assert.equal($('[data-runtime=helperParallelism]'),null);assert.equal($('[data-runtime=callLimit]'),null);$('[data-do=settingsTab][data-id=agents]').click();await wait(140);assert.ok($('[data-runtime=defaultModel]'));assert.equal($('[data-runtime=preference]'),null);assert.equal($('[data-runtime=retries]'),null);click('projects');await wait(100);$('#goal').value='未创建的项目需求';$('[data-do=diagnose]').click();await wait(150);assert.ok($('.diagnosePage'));$('[data-do=projects]').click();await wait(150);assert.equal($('#goal').value,'未创建的项目需求');$('#goal').value='开发测试';$('#titleNew').value='测试项目';click('newAgents');$('#new-role-core').value='opencode';$('#new-role-core').dispatchEvent(new w.Event('change',{bubbles:true}));const newModel=$('#new-model-core').options[1]?.value||'';$('#new-model-core').value=newModel;await confirm();assert.equal($('#modal').open,false);assert.match($('#newAgentSummary').textContent,/OpenCode/);
 click('choose');$('#dir').value=root;await confirm();
 click('create');await wait(200);assert.match($('.projectTitle').textContent,/未启动/);assert.ok(requests.some(r=>r.action==='new'&&r.roles?.core.agent==='opencode'&&r.roles.core.model===newModel));
 const row=$('#list [data-do=open]');row.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:100}));assert.equal($('#contextMenu').hidden,false);assert.equal($('#contextMenu [data-do=browserProject]')!==null,true);$('#contextMenu [data-do=unreadProject]').click();await wait(150);assert.ok($('#list .unreadDot'));const rowId=$('#list [data-do=open]').dataset.id;$('#list [data-do=open]').click();await wait(150);assert.equal($('#list .unreadDot'),null);click('details');assert.ok($('#role-dispatcher'));assert.ok($("#model-core").options.length>=1);assert.ok($('#drawerSaveBtn'));assert.equal($('#drawerSaveBtn').disabled,true);assert.equal($('[data-do=drawerCancel]')!==null,true);
 // Reproduce the exact reported bug: OpenCode -> Codex, left click must not close or save.
 assert.equal($('#role-core').value,'opencode');$('[data-role-trigger=core]').click();
 const beforeSelection=requests.filter(r=>r.action==='projectSettings').length;
 $('[data-role-panel=core] [data-harness=codex]').click();
 assert.equal($('[data-role-panel=core]').hidden,false);assert.equal($('#role-core').value,'opencode');
 assert.ok($('[data-role-panel=core] [data-harness=codex]').classList.contains('chosen'));
 assert.equal(requests.filter(r=>r.action==='projectSettings').length,beforeSelection);
 const modelScroll=$('[data-role-panel=core] .modelList');const beforeDrawer=$('#modal').scrollTop;
 const wheel=new w.WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:125});modelScroll.dispatchEvent(wheel);
 assert.equal(wheel.defaultPrevented,true);assert.equal($('#modal').scrollTop,beforeDrawer);assert.ok(modelScroll.scrollTop>0);

 const coreChoices=[...w.document.querySelectorAll('[data-role-panel=core] [data-model]:not([data-model=""])')];
 const coreChoice=coreChoices.find(b=>b.dataset.model==='gpt-6.2-sol')||coreChoices.at(-1);assert.ok(coreChoice);
 const coreModel=coreChoice.dataset.model;coreChoice.click();await wait(120);
 const effort=$('#core-effort'),configuredEffort=effort.options[1]?.value;
 if(configuredEffort){
  assert.equal($('[data-role-panel=core] .roleEffortBar').hidden,false);
  assert.equal($('[data-role-panel=core] .orcaEffortPill').querySelectorAll('.orcaEffortStop').length,effort.options.length);
  effort.value=configuredEffort;effort.dispatchEvent(new w.Event('change',{bubbles:true}));
  $('[data-role-trigger=core]').click();
 }
 assert.equal($('[data-role-panel=core]').hidden,true);assert.equal($('#role-core').value,'codex');assert.equal($('#drawerSaveBtn').disabled,false);
 $('[data-role-trigger=dispatcher]').click();for(const id of ['gemini','dsh','opencode']){const harness=$('[data-role-panel=dispatcher] [data-harness='+id+']');if(harness){harness.click();assert.equal($('[data-role-panel=dispatcher]').hidden,false);assert.ok(w.document.querySelectorAll('[data-role-panel=dispatcher] [data-model]').length>1);}}$('[data-role-panel=dispatcher] [data-harness=codex]').click();
 assert.equal($('[data-role-panel=dispatcher]').hidden,false);$('[data-role-panel=dispatcher] [data-model=""]').click();await wait(120);
 assert.equal($('#role-dispatcher').value,'codex');
 $('[data-retry-delta="1"]').click();await wait(80);assert.equal($('#retries').value,'4');
 $('[data-retry-delta="-1"]').click();await wait(80);assert.equal($('#retries').value,'3');
 assert.equal($('#pin').getAttribute('role'),'switch');assert.ok($('#editAvatar svg'));$('#editAvatar').click();assert.equal($('#avatarEditor').hidden,false);
 $('[data-avatar-color=blue]').click();await wait(80);$('[data-avatar-icon=book]').click();await wait(80);
 $('[data-role-trigger=chat]').click();assert.equal($('[data-role-panel=chat]').hidden,false);
 $('[data-role-panel=chat] [data-harness=codex]').click();assert.ok($('[data-role-panel=chat] .modelList button'));assert.equal($('[data-role-panel=chat]').hidden,false);
 const modelChoice=$('[data-role-panel=chat] .modelList button[data-model]:not([data-model=""])');assert.ok(modelChoice);const chosenModel=modelChoice.dataset.model;modelChoice.click();await wait(120);if(!$('[data-role-panel=chat]').hidden)$('[data-role-trigger=chat]').click();assert.equal($('[data-role-panel=chat]').hidden,true);
 $('#chatLength').value='2';$('#chatLength').dispatchEvent(new w.Event('input',{bubbles:true}));
 $('#projectName').value='自动保存后的项目';$('#projectName').dispatchEvent(new w.Event('input',{bubbles:true}));$('#pin').checked=true;$('#pin').dispatchEvent(new w.Event('change',{bubbles:true}));
 $('#mute').checked=true;$('#mute').dispatchEvent(new w.Event('change',{bubbles:true}));
 assert.match($('#saveStatus').textContent,/有未保存/);
 const savesBeforeLog=requests.filter(r=>r.action==='projectSettings').length;
 click('dispatchLog');await wait(70);
 assert.ok($('#dispatchModal')?.open);assert.match($('#dispatchTitle').textContent,/项目调度记录/);
 assert.equal(requests.filter(r=>r.action==='projectSettings').length,savesBeforeLog);
 assert.equal(requests.some(r=>r.action==='start'),false);
 $('#dispatchModal button').click();await wait(80);assert.ok($('#modal').open);assert.equal($('#projectName').value,'自动保存后的项目');
 // Clicking outside with unsaved changes pops up the unsaved confirmation dialog.
 $('#modal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(100);
 assert.ok($('#unsavedModal')?.open&&$('.unsavedCard'));assert.equal($('#modal').open,true);
 $('[data-do=unsavedSave]').click();await wait(300);
 assert.equal($('#modal').open,false);assert.ok(requests.some(r=>r.action==='projectSettings'&&r.mute&&r.chatStyle?.length===2));assert.equal($('[data-do=voice]'),null);
 for(const action of ['remote','settings','members'])assert.equal($('#rail [data-do='+action+']'),null);
 for(const action of ['projects','skills','diagnose'])assert.ok($('#rail [data-do='+action+'] svg'));
 click('details');assert.equal($('#projectName').value,'自动保存后的项目');assert.equal($('#mute').checked,true);assert.equal($('#pin').checked,true);assert.ok($('#list .active .pinMarker svg'));assert.equal($('#role-core').value,'codex');assert.equal($('#model-core').value,coreModel);if(configuredEffort)assert.equal($('#core-effort').value,configuredEffort);assert.equal($('[data-role-trigger=chat]').title.includes(chosenModel),true);assert.equal($('#chatLength').value,'2');$('#editAvatar').click();assert.ok($('[data-avatar-icon=book]').classList.contains('chosen'));$('#modal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(100);assert.equal($('#modal').open,false);
 assert.equal($('[data-do=chatModel]'),null);type('解释下计划');assert.equal(key('Enter',{shiftKey:true}).defaultPrevented,false);assert.equal(key('Enter',{isComposing:true}).defaultPrevented,false);key('Enter');await wait(750);assert.ok($('.pendingReply [data-elapsed-start]'));assert.match($('.chatView').getAttribute('style'),/#8196ae/);assert.equal([...w.document.querySelectorAll('.message.mine .userText')].at(-1).textContent,'解释下计划');$('.pendingReply .chatActivity').open=true;assert.match($('.pendingReply .activityDetail').textContent,/正在执行本地命令/);await wait(1200);assert.match($('#feed').textContent,/已了解需求/);assert.match($('#feed').textContent,/mock-chat-model/);assert.ok($('.aiReply article'));assert.match($('.aiReply .chatActivity summary').textContent,/处理耗时/);assert.equal($('.aiReply .chatActivity').open,true);assert.match($('.aiReply .activityDetail').textContent,/已执行本地命令/);
 assert.equal($('#commands'),null);assert.equal($('.slashButton'),null);
 click('start');
 for(let i=0;i<40&&!$('#dispatchModal .logItem');i++)await wait(50);
 assert.ok($('#dispatchModal')?.open);
 const activeLog=$('#dispatchModal .logItem');assert.ok(activeLog);activeLog.open=true;
 const activeKey=activeLog.dataset.record;
 for(let i=0;i<100&&!$('.activityStrip .statusIcon')?.classList.contains('done');i++)await wait(50);
 assert.ok($('.activityStrip .statusIcon.done'));assert.ok($('.projectHeaderDesc'));
 assert.equal($('#dispatchModal [data-record="'+activeKey+'"]').open,true);
 assert.ok($('#dispatchModal')?.open);assert.match($('.dispatchBody').textContent,/主 Agent 验收通过/);
 assert.match($('.dispatchBody').textContent,/调度员选中/);assert.match($('.dispatchBody').textContent,/hello.txt/);
 assert.doesNotMatch($('.dispatchBody').textContent,/Chat Agent|mock-chat-model/);
 $('#dispatchModal .logItem').open=true;
 $('#dispatchModal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(80);
 assert.ok(!$('#dispatchModal')?.open);
 $('[data-id="results"]').click();assert.match($('.standalone').textContent,/hello.txt/);assert.match($('.standalone').textContent,/核心测试成果/);assert.ok($('.doneFile'));assert.equal($('[data-fold=archive]').open,false);assert.match($('.digestCard').textContent,/验收/);assert.equal($('.digest progress').value,100);assert.match($('.standalone').textContent,/Core 完成全部工作/)
 $('[data-id="plan"]').click();assert.match($('.standalone').textContent,/无剩余项目/);assert.equal($('[data-fold=route]').open,false);$('[data-fold=route]').open=true;assert.ok($('.flowCanvas'));assert.match($('.flowCanvas').textContent,/实施帮手/)
 $('[data-id="chat"]').click();type('改用新版样式');key('Enter');await wait(900);type('按最新讨论继续');key('Enter');await wait(1400);assert.equal(core,4);assert.match($('.activityStrip .statusIcon')?.getAttribute('aria-label')||'',/等待|暂停/);
 type('请把新材料纳入计划');key('Enter');await wait(450);assert.ok($('.coreActionBadge'));assert.match($('#feed').textContent,/已转达给 Core 调整方向/);
 type('未发送的草稿');$('[data-do=diagnose]').click();await wait(300);assert.ok($('.diagnosePage'));assert.equal($('#modal').open,false);assert.ok($('#rail [data-do=diagnose]').classList.contains('railActive'));assert.ok($('#list [data-do=selectAgent]'));assert.equal(requests.some(r=>r.action==='checkAgent'&&r.start),false);
 $('[data-do=projects]').click();await wait(350);assert.ok($('#update'));assert.equal($('#update').value,'未发送的草稿');assert.equal($('#modal').open,false);assert.ok($('#rail [data-do=projects]').classList.contains('railActive'));
 click('details');assert.ok($('#groupSettings'));assert.equal($('#groupSettings').dataset.project,rowId);assert.equal($('#enableCloudChat').disabled,true);assert.equal($('#enableGroupChat').checked,false);
 const switchGroup=async(on)=>{$('#enableGroupChat').checked=on;$('#enableGroupChat').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(850);};
 $('#memberLan').value='192.168.1.3';await switchGroup(true);assert.equal($('#modal').open,true);assert.equal($('#enableGroupChat').checked,true);assert.match($('#memberUrl').value,/192\.168\.1\.3/);assert.ok(requests.some(r=>r.action==='share'&&r.id===rowId&&r.address==='192.168.1.3'));assert.equal($('#list .active').dataset.id,rowId);
 let copied="";Object.defineProperty(w.navigator,"clipboard",{configurable:true,value:{writeText:async value=>{copied=value;}}});click('copyRoom');await wait(100);assert.equal(copied,$('#memberUrl').value);
 await wait(40);roomPost('同事A','请核对材料',false);roomPost('同事B','建议补充验证',true);await wait(800);assert.match($('.groupMembers').textContent,/同事A/);assert.match($('.groupRequests').textContent,/建议补充验证/);
 click('dismissRequest');await wait(250);assert.equal($('.groupRequests'),null);assert.equal(dispatch({action:'get',id:rowId}).project.requests.length,0);
 $('#modal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(100);assert.equal($('#modal').open,false);assert.equal($('#update').value,'未发送的草稿');assert.match($('#feed').textContent,/请核对材料/);
 // Opening another project must not inherit the selected project's room.
 const other=dispatch({action:'new',title:'独立项目',draft:true,agent:'codex',folder:root}).project;
 await wait(750);$('#list [data-do=open][data-id="'+other.id+'"]').click();await wait(200);click('details');assert.equal($('#enableGroupChat').checked,false);assert.equal($('#memberUrl'),null);
 $('#modal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(100);
 // Context-menu share targets the existing project's details, not a separate tab.
 $('#list [data-do=open][data-id="'+rowId+'"]').dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:100}));$('#contextMenu [data-do=shareProject]').click();await wait(250);assert.equal($('#modal').open,true);assert.equal($('#enableGroupChat').checked,true);assert.match($('#memberUrl').value,/test-1/);
 await switchGroup(false);assert.equal($('#enableGroupChat').checked,false);assert.equal($('#memberUrl'),null);assert.equal(roomStops,1);assert.equal(dispatch({action:'get',id:rowId}).project.room,null);assert.throws(()=>roomPost('同事A','关闭后尝试发言',false),/群聊已关闭/);
 $('#memberLan').value='192.168.1.2';await switchGroup(true);assert.equal($('#enableGroupChat').checked,false);assert.equal($('#memberUrl'),null);assert.match($('#groupSettings [role=status]').textContent,/无法开启/);
 $('#memberLan').value='192.168.1.3';await switchGroup(true);assert.equal($('#enableGroupChat').checked,true);assert.match($('#memberUrl').value,/test-2/);await switchGroup(false);assert.equal(roomStops,3);
 assert.equal($('#rail [data-do=members]'),null);assert.equal($('.membersPage'),null);assert.ok($('#rail [data-do=projects]').classList.contains('railActive'));
 // Browser-authenticated cloud sharing uses the same project details, not a separate tab.
 $('#modal').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:-1,clientY:10}));await wait(100);
 click('userMenu');click('signInAccount');await wait(250);
 const bp=await authService.handle(new Request(openedUrl)),bh=await bp.text(),ck=bp.headers.get('set-cookie').split(';')[0],cs=bh.match(/name="csrf" value="([^"]+)"/)[1],sid=new URL(openedUrl).searchParams.get('session');
 const wf=(path,body)=>authService.handle(new Request(accountOrigin+path,{method:'POST',headers:{origin:accountOrigin,cookie:ck,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id:sid,csrf:cs,...body})}));
 assert.equal((await wf('/login/email',{email:'andrew@example.test'})).status,200);assert.equal((await wf('/login/verify',{code:delivered.code})).status,200);
 await wait(1500);assert.equal($('.accountInitial').textContent,'A');
 click('details');assert.equal($('#enableCloudChat').disabled,false);$('#enableCloudChat').checked=true;$('#enableCloudChat').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(600);
 assert.equal($('#enableCloudChat').checked,true);assert.ok($('#cloudHost'));assert.ok($('#cloudEmail'));
 assert.ok((await dispatch({action:'collabSync'})).projects.some(x=>x.localId===rowId));
 $('#enableCloudChat').checked=false;$('#enableCloudChat').dispatchEvent(new w.Event('change',{bubbles:true}));await wait(600);assert.equal($('#enableCloudChat').checked,false);
 console.log('PASS cross-harness selection / independent navigation / retry stepper / autosave / backdrop close / steer / restart handoff / desktop draft / details / chat / start / done / plan / actual artifact / project-local group chat / authenticated cross-network sharing')
}catch(e){console.error(e);process.exitCode=1}finally{authService.close();await w.happyDOM.close();fs.rmSync(root,{recursive:true,force:true});process.exit(process.exitCode||0)}
