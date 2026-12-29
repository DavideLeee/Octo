// Run on the installed Windows package without the developer's accounts or a paid model.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const root=realpathSync(mkdtempSync(join(tmpdir(),'Octo 用户 ')));
try{
 const installed=process.argv[2], win=process.platform==='win32';
 process.env.LOCALAPPDATA=root;
 delete process.env.OCTO_WORKBUDDY_DIR;
 const base=win?join(root,'Programs','WorkBuddy','app-5.12.0','resources'):join(root,'WorkBuddy.app','Contents','Resources');
 if(!win)process.env.OCTO_WORKBUDDY_DIR=join(root,'WorkBuddy.app');
 const cli=join(base,'app.asar.unpacked','cli','dist');
 mkdirSync(cli,{recursive:true});
 writeFileSync(join(cli,'codebuddy-lite-wb.mjs'),`
 let input='';
 for await(const c of process.stdin)input+=c;
 if(!process.argv.includes('stream-json')||input.trim()!=='OCTO_TEST')process.exit(2);
 console.log(JSON.stringify({type:'result',result:'OCTO_RESPONSE'}));`);
 const {catalog,runAgent}=await import(pathToFileURL(join(installed,'src','agents.mjs')));
 assert.equal(catalog().find(x=>x.id==='workbuddy').ready,true);
 const response=await runAgent({id:'workbuddy',cwd:root,prompt:'OCTO_TEST',signal:AbortSignal.timeout(10000)});
 assert.equal(response.text,'OCTO_RESPONSE');
 console.log('PASS installed Octo, versioned WorkBuddy fixture, unicode path, request and response');
}finally{rmSync(root,{recursive:true,force:true})}
