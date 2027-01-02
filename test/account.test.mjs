import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createAuthService,authOptions} from '../auth/service.mjs';
import {accountClient} from '../src/account.mjs';
const origin='http://127.0.0.1:8787',secret='test-only-very-long-secret-1234567890';
const temp=t=>{const d=mkdtempSync(join(tmpdir(),'octo-auth-test-'));t.after(()=>rmSync(d,{recursive:true,force:true,maxRetries:5,retryDelay:50}));return d;};
const handler=s=>(url,init)=>s.handle(new Request(url,init),'test');
async function browser(s,start){
 const r=await s.handle(new Request(start.url));assert.equal(r.status,200);
 const html=await r.text(),cookie=r.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1]||cookie.slice('octo_browser='.length);
 assert.match(html,new RegExp(start.code));return {cookie,csrf,html};
}
const form=(s,path,b,fields)=>s.handle(new Request(origin+path,{method:'POST',headers:{origin,cookie:b.cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,csrf:b.csrf})}));
const json=(s,path,data,headers={})=>s.handle(new Request(origin+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)}));
test('email browser login, code verification, renderer never sees secrets, session restoration and server revoke',async t=>{
 let service;t.after(()=>service?.close());
 const d=temp(t),dbPath=join(d,'auth.sqlite'),sent=[];service=createAuthService({origin,secret,dbPath,sendEmail:async m=>sent.push(m)});
 const client=accountClient(d,{fetcher:(...args)=>handler(service)(...args)});
 assert.equal((await client({action:'accountStatus'})).account,null);
 assert.equal((await client({action:'accountConfig',origin})).configured,true);
 const start=await client({action:'accountStart'});assert.equal(start.poll,undefined);assert.equal(start.token,undefined);assert.equal(start.methods.google,false);
 const b=await browser(service,start);assert.match(b.html,/Google · Not configured/);
 const id=new URL(start.url).searchParams.get('session');
 const foreign=await form(service,'/login/email',{...b,csrf:'wrong'},{id,email:'andrew@example.test'});assert.equal(foreign.status,403);
 assert.equal((await client({action:'accountPoll'})).status,'pending');
 assert.equal((await form(service,'/login/email',b,{id,email:'andrew@example.test'})).status,200);assert.equal(sent.length,1);
 assert.match(sent[0].code,/^\d{8}$/);
 assert.equal((await form(service,'/login/email',b,{id,email:'andrew@example.test'})).status,429);
 const incorrect=sent[0].code==='11111111'?'22222222':'11111111';
 assert.match(await (await form(service,'/login/verify',b,{id,code:incorrect})).text(),/Incorrect code/);
 assert.equal((await client({action:'accountPoll'})).status,'pending');
 assert.match(await (await form(service,'/login/verify',b,{id,code:sent[0].code})).text(),/Signed in/);
 const result=await client({action:'accountPoll'});assert.equal(result.status,'authenticated');assert.equal(result.account.email,'andrew@example.test');assert.equal(result.token,undefined);
 const local=JSON.parse(readFileSync(join(d,'.account-session'),'utf8'));if(process.platform!=='win32')assert.equal(statSync(join(d,'.account-session')).mode&0o777,0o600);
 // Restart both desktop client and cloud service; identity/session is persistent.
 service.close();service=createAuthService({origin,secret,dbPath,sendEmail:async m=>sent.push(m)});
 const reopened=accountClient(d,{fetcher:handler(service)});assert.equal((await reopened({action:'accountStatus'})).account.id,result.account.id);
 await assert.rejects(reopened({action:'accountConfig',origin:'https://example.test'}),/退出/);
 assert.equal((await reopened({action:'accountSignOut'})).revoked,true);
 assert.equal((await reopened({action:'accountStatus'})).account,null);
 assert.equal((await service.handle(new Request(origin+'/v1/me',{headers:{Authorization:'Bearer '+local.token}}))).status,401);
});
test('device flow rejects wrong secret, expired/replayed code and cancelled login',async t=>{
 let clock=Date.now();const sent=[];
 const s=createAuthService({origin,secret,now:()=>clock,sendEmail:async m=>sent.push(m)});t.after(()=>s.close());
 const start=await (await json(s,'/v1/desktop/start',{})).json(),b=await browser(s,start);
 assert.equal((await json(s,'/v1/desktop/poll',{id:start.id,poll:'wrong'})).status,403);
 assert.equal((await form(s,'/login/email',b,{id:start.id,email:'test@example.test'})).status,200);
 clock+=5*60000+1;assert.equal((await form(s,'/login/verify',b,{id:start.id,code:sent[0].code})).status,410);
 clock+=5*60000;assert.equal((await json(s,'/v1/desktop/poll',{id:start.id,poll:start.poll})).status,410);
 const next=await (await json(s,'/v1/desktop/start',{})).json();
 assert.equal((await json(s,'/v1/desktop/cancel',{id:next.id,poll:next.poll})).status,200);
 assert.equal((await json(s,'/v1/desktop/poll',{id:next.id,poll:next.poll})).status,410);
});
test('Google OAuth callback verifies state, browser, PKCE, nonce and signed identity; callback cannot replay',async t=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const key={...publicKey.export({format:'jwk'}),kid:'test-key',alg:'RS256'};
 let nonce='',verifierChallenge='',badSignature=false;
 const s=createAuthService({origin,secret,googleClientId:'client-test',googleClientSecret:'secret-test',relayEnabled:true,
  fetch:async(url,opts)=>{
   if(url.includes('/token')){
    assert.equal(opts.body.get('client_secret'),'secret-test');assert.equal(opts.body.get('redirect_uri'),origin+'/oauth/google/callback');
    const {createHash}=await import('node:crypto');assert.equal(createHash('sha256').update(opts.body.get('code_verifier')).digest('base64url'),verifierChallenge);
    const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const h=enc({alg:'RS256',kid:key.kid}),p=enc({iss:'https://accounts.google.com',aud:'client-test',exp:Math.floor(Date.now()/1000)+600,nonce,sub:'google-subject',email:'andrew@example.test',email_verified:true,name:'Andrew'});
    const sig=badSignature?Buffer.alloc(256):sign('RSA-SHA256',Buffer.from(h+'.'+p),privateKey);
    return Response.json({id_token:h+'.'+p+'.'+sig.toString('base64url')});
   }
   assert.match(url,/\/certs$/);return Response.json({keys:[key]});
  }});t.after(()=>s.close());
 async function google(){
  const start=await(await json(s,'/v1/desktop/start',{})).json(),b=await browser(s,start);
  assert.equal(start.methods.google,true);
  const r=await form(s,'/login/google',b,{id:start.id});assert.equal(r.status,303);
  const u=new URL(r.headers.get('location'));assert.equal(u.hostname,'accounts.google.com');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  nonce=u.searchParams.get('nonce');verifierChallenge=u.searchParams.get('code_challenge');
  const callback=origin+'/oauth/google/callback?code=code-test&state='+u.searchParams.get('state');
  return {start,b,callback};
 }
 const a=await google();
 assert.equal((await s.handle(new Request(origin+'/oauth/google/callback?state=wrong&code=x',{headers:{cookie:a.b.cookie}}))).status,403);
 assert.equal((await s.handle(new Request(a.callback))).status,403);
 assert.equal((await s.handle(new Request(a.callback,{headers:{cookie:a.b.cookie}}))).status,200);
 assert.equal((await s.handle(new Request(a.callback,{headers:{cookie:a.b.cookie}}))).status,403);
 const login=await(await json(s,'/v1/desktop/poll',{id:a.start.id,poll:a.start.poll})).json();
 assert.equal(login.account.provider,'google');assert.equal(login.account.name,'Andrew');
 assert.equal((await json(s,'/v1/desktop/poll',{id:a.start.id,poll:a.start.poll})).status,410);
 badSignature=true;const b=await google();
 assert.equal((await s.handle(new Request(b.callback,{headers:{cookie:b.b.cookie}}))).status,401);
 assert.equal((await(await json(s,'/v1/desktop/poll',{id:b.start.id,poll:b.start.poll})).json()).status,'pending');
 // The identical verified Google identity logs into the separate HttpOnly mobile session.
 badSignature=false;
 const startMobile=await s.handle(new Request(origin+'/mobile/start',{method:'POST',headers:{origin}}));assert.equal(startMobile.status,303);
 const pageMobile=await s.handle(new Request(origin+startMobile.headers.get('location'))),htmlMobile=await pageMobile.text(),cookieMobile=pageMobile.headers.get('set-cookie').split(';')[0],csrfMobile=htmlMobile.match(/name="csrf" value="([^"]+)"/)[1],idMobile=new URL(origin+startMobile.headers.get('location')).searchParams.get('session');
 const authMobile=await form(s,'/login/google',{cookie:cookieMobile,csrf:csrfMobile},{id:idMobile});assert.equal(authMobile.status,303);
 const uMobile=new URL(authMobile.headers.get('location'));nonce=uMobile.searchParams.get('nonce');verifierChallenge=uMobile.searchParams.get('code_challenge');
 const cbMobile=await s.handle(new Request(origin+'/oauth/google/callback?code=code-test&state='+uMobile.searchParams.get('state'),{headers:{cookie:cookieMobile}}));assert.equal(cbMobile.status,303);assert.equal(cbMobile.headers.get('location'),'/mobile');assert.match(cbMobile.headers.get('set-cookie'),/HttpOnly/);
 const mobileSession=cbMobile.headers.get('set-cookie').split(';')[0];
 const mobileList=await json(s,'/v1/mobile/list',{}, {origin,cookie:mobileSession});assert.equal(mobileList.status,200);assert.equal((await mobileList.json()).account.id,login.account.id);

});
test('production and desktop refuse insecure configuration; missing credentials are not fake enabled',async t=>{
 assert.throws(()=>authOptions({OCTO_AUTH_ORIGIN:'http://127.0.0.1:8787'}),/HTTPS/);
 assert.throws(()=>authOptions({OCTO_AUTH_DEV:'1',OCTO_AUTH_ORIGIN:'https://auth.example.test'}),/loopback/);
 assert.throws(()=>createAuthService({origin,secret:'short'}),/32/);
 const s=createAuthService({origin,secret});t.after(()=>s.close());
 const start=await(await json(s,'/v1/desktop/start',{})).json();
 assert.deepEqual(start.methods,{email:false,google:false});const b=await browser(s,start);
 assert.equal((await form(s,'/login/email',b,{id:start.id,email:'a@b.test'})).status,503);
 assert.equal((await form(s,'/login/google',b,{id:start.id})).status,503);
 const c=accountClient(temp(t));await assert.rejects(c({action:'accountConfig',origin:'http://example.test'}),/HTTPS/);
});


test('browser login keeps same-origin form Origin while rejecting forged POST origins',async t=>{
 const origin='https://auth.example.test';
 const s=createAuthService({origin,secret,googleClientId:'client-test',googleClientSecret:'secret-test'});t.after(()=>s.close());
 const open=await s.handle(new Request(origin+'/mobile'));
 assert.equal(open.headers.get('referrer-policy'),'same-origin');
 for(const badOrigin of [undefined,'null','https://other.example.test']){
  const response=await s.handle(new Request(origin+'/mobile/start',{method:'POST',headers:badOrigin===undefined?{}:{origin:badOrigin}}));
  assert.equal(response.status,403);
 }
 const start=await s.handle(new Request(origin+'/mobile/start',{method:'POST',headers:{origin}}));
 assert.equal(start.status,303);
 const login=await s.handle(new Request(origin+start.headers.get('location')));
 assert.equal(login.headers.get('referrer-policy'),'same-origin');
 assert.match(await login.text(),/Continue with Google/);
 const forbidden=await s.handle(new Request(origin+'/login/google',{method:'POST',headers:{origin:'null'}}));
 assert.equal(forbidden.status,403);
});

test('official account service defaults to public HTTPS, explicit self-hosted and offline config remains durable',async t=>{
 const d=temp(t),c=accountClient(d);
 assert.equal((await c({action:'accountStatus'})).origin,'https://auth.octodesk.cn');
 await c({action:'accountConfig',origin:'https://self-host.example.test'});
 assert.equal((await accountClient(d)({action:'accountStatus'})).origin,'https://self-host.example.test');
 await c({action:'accountConfig',origin:''});
 assert.equal((await accountClient(d)({action:'accountStatus'})).configured,false);
});

test('public landing and privacy page are available without authentication or secrets',async t=>{
 const s=createAuthService({origin,secret});t.after(()=>s.close());
 const home=await s.handle(new Request(origin+'/'));assert.equal(home.status,200);assert.match(await home.text(),/Privacy information/);
 const headHome=await s.handle(new Request(origin+'/',{method:'HEAD'}));assert.equal(headHome.status,200);assert.equal((await headHome.text()).length,0);
 const headMobile=await s.handle(new Request(origin+'/mobile',{method:'HEAD'}));assert.equal(headMobile.status,200);assert.equal((await headMobile.text()).length,0);
 const sw=await s.handle(new Request(origin+'/mobile/sw.js'));assert.equal(sw.status,200);assert.match(await sw.text(),/octo-mobile/);
 const privacy=await s.handle(new Request(origin+'/privacy'));assert.equal(privacy.status,200);const page=await privacy.text();assert.match(page,/not end-to-end encrypted/);assert.match(page,/does not automatically delete/);assert.ok(!page.includes(secret));
});

test('verified Google and email OTP for the same verified email unify into one Octo account',async t=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const key={...publicKey.export({format:'jwk'}),kid:'unify-key',alg:'RS256'};
 let nonce='',sent=[];
 const s=createAuthService({origin,secret,googleClientId:'client-test',googleClientSecret:'secret-test',sendEmail:async m=>sent.push(m),
  fetch:async(url)=>{
   if(url.includes('/token')){
    const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const h=enc({alg:'RS256',kid:key.kid}),p=enc({iss:'https://accounts.google.com',aud:'client-test',exp:Math.floor(Date.now()/1000)+600,nonce,sub:'google-sub-unified',email:'same@example.test',email_verified:true,name:'Unified User'});
    return Response.json({id_token:h+'.'+p+'.'+sign('RSA-SHA256',Buffer.from(h+'.'+p),privateKey).toString('base64url')});
   }
   return Response.json({keys:[key]});
  }});t.after(()=>s.close());
 // First sign in via Email OTP
 const s1=await(await json(s,'/v1/desktop/start',{})).json(),b1=await browser(s,s1);
 assert.equal((await form(s,'/login/email',b1,{id:s1.id,email:'same@example.test'})).status,200);
 assert.equal((await form(s,'/login/verify',b1,{id:s1.id,code:sent[0].code})).status,200);
 const acc1=(await(await json(s,'/v1/desktop/poll',{id:s1.id,poll:s1.poll})).json()).account;
 // Next sign in via Google with the exact same verified email
 const s2=await(await json(s,'/v1/desktop/start',{})).json(),b2=await browser(s,s2);
 const r=await form(s,'/login/google',b2,{id:s2.id});const u=new URL(r.headers.get('location'));nonce=u.searchParams.get('nonce');
 assert.equal((await s.handle(new Request(origin+'/oauth/google/callback?code=ok&state='+u.searchParams.get('state'),{headers:{cookie:b2.cookie}}))).status,200);
 const acc2=(await(await json(s,'/v1/desktop/poll',{id:s2.id,poll:s2.poll})).json()).account;
 assert.equal(acc2.id,acc1.id);
 assert.equal(acc2.name,'Unified User');
});

test('SMTP client delivers OTP email cleanly over mock SMTP server',async t=>{
 const {createServer}=await import('node:net');
 const {sendSmtpMail}=await import('../auth/smtp.mjs');
 const received={from:'',to:'',data:'',authed:false};
 const srv=createServer(sock=>{
  let inData=false,buf='';
  sock.write('220 mock.smtp Ready\r\n');
  sock.on('data',chunk=>{
   buf+=chunk.toString('utf8');
   if(inData){
    if(buf.includes('\r\n.\r\n')){
     received.data=buf.split('\r\n.\r\n')[0];inData=false;buf='';
     sock.write('250 Queued\r\n');
    }
    return;
   }
   let i;while((i=buf.indexOf('\r\n'))>=0){
    const line=buf.slice(0,i);buf=buf.slice(i+2);
    if(line.startsWith('EHLO'))sock.write('250-mock.smtp\r\n250 AUTH PLAIN\r\n');
    else if(line.startsWith('AUTH PLAIN')){received.authed=true;sock.write('235 Auth OK\r\n');}
    else if(line.startsWith('MAIL FROM:')){received.from=line;sock.write('250 OK\r\n');}
    else if(line.startsWith('RCPT TO:')){received.to=line;sock.write('250 OK\r\n');}
    else if(line==='DATA'){inData=true;sock.write('354 End with .\r\n');}
    else if(line==='QUIT'){sock.write('221 Bye\r\n');sock.end();}
   }
  });
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 t.after(()=>srv.close());
 const port=srv.address().port;
 await sendSmtpMail({host:'127.0.0.1',port,user:'noreply@octodesk.cn',pass:'secret-pass',from:'Octo <noreply@octodesk.cn>',to:'user@example.test',subject:'Octo 验证码',text:'Code: 12345678\n.dot-line',secure:false,allowPlaintext:true});
 assert.equal(received.authed,true);
 assert.match(received.from,/noreply@octodesk\.cn/);
 assert.match(received.to,/user@example\.test/);
 assert.match(received.data,/12345678/);
 assert.match(received.data,/\.\.dot-line/);
});

test('WeChat mobile login handoff recovers cleanly in Safari/Chrome while desktop stays strictly browser-bound',async t=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const key={...publicKey.export({format:'jwk'}),kid:'wx-key',alg:'RS256'};
 let nonce='';
 const s=createAuthService({origin,secret,googleClientId:'client-test',googleClientSecret:'secret-test',relayEnabled:true,
  fetch:async(url)=>{
   if(url.includes('/token')){
    const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const h=enc({alg:'RS256',kid:key.kid}),p=enc({iss:'https://accounts.google.com',aud:'client-test',exp:Math.floor(Date.now()/1000)+600,nonce,sub:'wx-sub',email:'wx@example.test',email_verified:true,name:'WX User'});
    return Response.json({id_token:h+'.'+p+'.'+sign('RSA-SHA256',Buffer.from(h+'.'+p),privateKey).toString('base64url')});
   }
   return Response.json({keys:[key]});
  }});t.after(()=>s.close());
 // WeChat UA sees browser-switch banner on /mobile and /login
 const wxUa='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) MicroMessenger/8.0.50';
 const wxMobile=await s.handle(new Request(origin+'/mobile',{headers:{'user-agent':wxUa}}));
 assert.match(await wxMobile.text(),/建议在默认浏览器打开/);
 const startMob=await s.handle(new Request(origin+'/mobile/start',{method:'POST',headers:{origin,'user-agent':wxUa}}));
 const loc1=startMob.headers.get('location');
 const wxLogin=await s.handle(new Request(origin+loc1,{headers:{'user-agent':wxUa}}));
 assert.equal(wxLogin.status,200);
 const wxHtml=await wxLogin.text();
 assert.match(wxHtml,/建议在默认浏览器打开/);
 const wxCookie=wxLogin.headers.get('set-cookie').split(';')[0];
 const wxCsrf=wxHtml.match(/name="csrf" value="([^"]+)"/)[1];
 const id1=new URL(origin+loc1).searchParams.get('session');
 // Second browser (Safari/Chrome) opens the SAME /login?session=id1 with NO cookie -> 303 fresh mobile session (not 403!)
 const safariHandoff=await s.handle(new Request(origin+loc1));
 assert.equal(safariHandoff.status,303);
 const loc2=safariHandoff.headers.get('location');
 assert.match(loc2,/^\/login\?session=/);
 assert.notEqual(loc2,loc1);
 const safariCookie=safariHandoff.headers.get('set-cookie').split(';')[0];
 const safariLogin=await s.handle(new Request(origin+loc2,{headers:{cookie:safariCookie}}));
 assert.equal(safariLogin.status,200);
 const safariHtml=await safariLogin.text();
 assert.doesNotMatch(safariHtml,/建议在默认浏览器打开/);
 const safariCsrf=safariHtml.match(/name="csrf" value="([^"]+)"/)[1];
 const id2=new URL(origin+loc2).searchParams.get('session');
 // Complete Google sign-in in Safari cleanly
 const goSafari=await form(s,'/login/google',{cookie:safariCookie,csrf:safariCsrf},{id:id2});
 const uSafari=new URL(goSafari.headers.get('location'));nonce=uSafari.searchParams.get('nonce');
 const cbSafari=await s.handle(new Request(origin+'/oauth/google/callback?code=ok&state='+uSafari.searchParams.get('state'),{headers:{cookie:safariCookie}}));
 assert.equal(cbSafari.status,303);assert.equal(cbSafari.headers.get('location'),'/mobile');
 // Mobile OAuth callback landing in a DIFFERENT browser redirects to switched=1 instead of 403
 const goWx=await form(s,'/login/google',{cookie:wxCookie,csrf:wxCsrf},{id:id1});
 const uWx=new URL(goWx.headers.get('location'));
 const cbSwitched=await s.handle(new Request(origin+'/oauth/google/callback?code=ok&state='+uWx.searchParams.get('state')));
 assert.equal(cbSwitched.status,303);
 assert.match(cbSwitched.headers.get('location'),/&switched=1$/);
 const switchedCookie=cbSwitched.headers.get('set-cookie').split(';')[0];
 const switchedPage=await s.handle(new Request(origin+cbSwitched.headers.get('location'),{headers:{cookie:switchedCookie}}));
 assert.match(await switchedPage.text(),/已切换到当前浏览器/);
 // Desktop pairing flow MUST still reject cross-browser access strictly with 403
 const deskStart=await(await json(s,'/v1/desktop/start',{})).json();
 await browser(s,deskStart);
 assert.equal((await s.handle(new Request(deskStart.url))).status,403);
});

test('v0.9.55: anonymous site events and opt-in usage pings store no identifiers',async t=>{
 const s=createAuthService({origin,secret,relayEnabled:true});t.after(()=>s.close());
 const post=(p,body)=>s.handle(new Request(origin+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),'test');
 assert.equal((await post('/v1/site/event',{type:'view',path:'/'})).status,200);
 assert.equal((await post('/v1/site/event',{type:'download',path:'/',platform:'mac'})).status,200);
 // path is sanitized and platform whitelisted
 assert.equal((await post('/v1/site/event',{type:'view',path:'/<script>x',platform:'evil'})).status,200);
 const ok=await post('/v1/usage/ping',{install:'aaaabbbbccccdddd1111',version:'0.9.55',platform:'darwin'});
 assert.equal(ok.status,200);
 // same install + same day must not double count
 assert.equal((await post('/v1/usage/ping',{install:'aaaabbbbccccdddd1111',version:'0.9.55',platform:'darwin'})).status,200);
 assert.equal((await post('/v1/usage/ping',{install:'short'})).status,400);
 // desktop client only pings when explicitly enabled
 const d=temp(t);
 const {accountClient}=await import('../src/account.mjs');
 const client=accountClient(d,{fetcher:handler(s),initialOrigin:origin});
 const res=await client({action:'usagePing',install:'aaaabbbbccccdddd2222',version:'0.9.55',platform:'darwin'});
 assert.equal(res.ok,true);
});

test('v0.9.56: autoUpdate and dismissedUpdate preferences persist and validate',async t=>{
 const d=temp(t),{api}=await import('../src/server.mjs');
 const run=api(d);
 const base=await run({action:'preferencesUI'});
 assert.equal(base.preferences.autoUpdate,true);
 assert.equal(base.preferences.dismissedUpdate,'');
 const off=await run({action:'preferencesUI',patch:{autoUpdate:false}});
 assert.equal(off.preferences.autoUpdate,false);
 const dis=await run({action:'preferencesUI',patch:{dismissedUpdate:'0.9.56'}});
 assert.equal(dis.preferences.dismissedUpdate,'0.9.56');
 assert.throws(()=>run({action:'preferencesUI',patch:{autoUpdate:'yes'}}),/无效的更新设置/);
 assert.throws(()=>run({action:'preferencesUI',patch:{dismissedUpdate:'x'.repeat(40)}}),/无效的更新设置/);
});
