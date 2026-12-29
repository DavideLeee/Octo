// Explicit live TCP smoke test. Does not send email or call Google.
import {createAuthService,listenAuth} from '../auth/service.mjs';
import {accountClient} from '../src/account.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=mkdtempSync(join(tmpdir(),'octo-auth-http-'));
const port=Number(process.env.OCTO_TEST_AUTH_PORT||49000+Math.floor(Math.random()*10000)),origin='http://127.0.0.1:'+port;
let mail;const service=createAuthService({origin,secret:'actual-http-test-12345678901234567890',sendEmail:async a=>{mail=a;}});let server;
try{
 server=await listenAuth(service,{port});
 const app=accountClient(root);await app({action:'accountConfig',origin});
 const flow=await app({action:'accountStart'}),page=await fetch(flow.url),html=await page.text(),cookie=page.headers.get('set-cookie').split(';')[0],csrf=html.match(/name="csrf" value="([^"]+)"/)[1],id=new URL(flow.url).searchParams.get('session');
 assert.match(html,new RegExp(flow.code));
 const submit=(path,data)=>fetch(origin+path,{method:'POST',headers:{origin,cookie,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id,csrf,...data})});
 assert.equal((await submit('/login/email',{email:'andrew@example.test'})).status,200);
 assert.equal((await submit('/login/verify',{code:mail.code})).status,200);
 assert.equal((await app({action:'accountPoll'})).account.email,'andrew@example.test');
 assert.equal((await app({action:'accountSignOut'})).revoked,true);
 console.log('PASS real loopback HTTP browser flow and desktop login/logout');
}finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}service.close();rmSync(root,{recursive:true,force:true});}
