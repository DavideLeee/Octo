import test from "node:test";
import assert from "node:assert/strict";
import {locateBuddy} from "../src/discovery.mjs";
import {win32} from "node:path";
const root="C:\\Users\\测试 用户\\AppData\\Local", installed=win32.join(root,"Programs","WorkBuddy");
const cli=dir=>win32.join(dir,"resources","app.asar.unpacked","cli","dist","codebuddy-lite-wb.mjs");
function lookup(files,options={}){return locateBuddy({platform:"win32",env:{LOCALAPPDATA:root},has:p=>files.includes(p),list:()=>[],registryRoots:()=>[],...options})}
test("Windows WorkBuddy default, versioned and custom installs",()=>{
 assert.equal(lookup([cli(installed)]).entry,cli(installed));
 const versions=["app-5.9.2","app-5.12.0","logs"];
 const paths=versions.map(v=>cli(win32.join(installed,v)));
 assert.equal(lookup(paths,{list:()=>versions}).entry,paths[1]);
 const custom="D:\\Program Files\\WorkBuddy";
 assert.equal(lookup([cli(custom)],{registryRoots:()=>[custom]}).entry,cli(custom));
 assert.equal(lookup([cli(custom)],{extra:custom}).entry,cli(custom));
});
test("desktop alone is not a runnable WorkBuddy CLI",()=>{
 assert.deepEqual(lookup([win32.join(installed,"WorkBuddy.exe")]),{desktop:true});
 assert.deepEqual(lookup([]),{desktop:false});
});
import {codexOptions,effortArgs,command} from "../src/agents.mjs";
import {roles} from "../src/super.mjs";
const cap={id:"codex",ready:true,...codexOptions({models:[{slug:"a",supported_reasoning_levels:[{effort:"low"},{effort:"high"},"high","bad value"]},{slug:"b",supported_reasoning_levels:["low"]},{slug:"hidden",visibility:"hide"}]},"a")};
test("Codex effort is scoped to the chosen model and checked again on invocation",()=>{
 assert.deepEqual(cap.models,["a","b"]);
 assert.deepEqual(cap.efforts.a,["low","high"]);
 assert.deepEqual(effortArgs("codex","","high",cap),["-c","model_reasoning_effort=high"]);
 assert.throws(()=>effortArgs("codex","b","high",cap));
 assert.throws(()=>effortArgs("workbuddy","a","high",cap));
 assert.deepEqual(effortArgs("codex","a","",cap),[]);
 const r=roles({core:{agent:"codex",model:"a",effort:"high"}},"codex",[cap]);
 assert.equal(r.core.effort,"high");assert.equal(r.helpers[0].effort,undefined);
 assert.throws(()=>roles({core:{agent:"codex",model:"b",effort:"high"}},"codex",[cap]));
});
test("WorkBuddy launches the exact discovered Windows entry before CLI flags",()=>{
 const args=command("workbuddy",null,cli(installed));
 assert.equal(args[0],cli(installed));assert.ok(args.includes("stream-json"));
});

import {resolveLaunchSpec} from '../src/agents.mjs';
import {onlineVersionInfo} from '../src/version.mjs';
test('Windows cmd keeps spaced path and each argument quoted',()=>{
 const file='D:\\Test User (work)\\codex.cmd';
 const spec=resolveLaunchSpec(file,['exec','--json'],'win32',{});
 assert.equal(spec.windowsVerbatimArguments,true);
 assert.equal(spec.args.at(-1),'""'+file+'" "exec" "--json""');
 assert.throws(()=>resolveLaunchSpec(file,['"'],'win32',{}));
});
test('Windows prefers the installer with checksum over portable or Mac files',async()=>{
 const url='https://github.com/DavideLeee/Octo/releases/download/v0.9.22/';
 const assets=['macos-arm64.zip','windows.zip','windows-setup.exe'].flatMap(s=>{
  const name='Octo-0.9.22-'+s;
  return [{name,browser_download_url:url+name},{name:name+'.sha256'}];
 });
 const check=await onlineVersionInfo({platform:'win32',fetcher:async()=>Response.json({tag_name:'v0.9.22',assets})});
 assert.equal(check.downloadUrl,url+'Octo-0.9.22-windows-setup.exe');
});
