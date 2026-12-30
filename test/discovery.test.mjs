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
import {codexOptions,dshOptions,dshSelectedOverlay,workbuddyOptions,opencodeOptions,geminiOptions,parseAgyModels,classifyError,effortArgs,command} from "../src/agents.mjs";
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
test("Multi-harness options parse per-model display names and dynamic effort tiers cleanly",()=>{
 const dshYml=`- id: llm-pi-ai
  config:
    providers:
      magpie:
        models:
          - id: deepseek/deepseek-flash
            name: DeepSeek V4.1 Flash · DeepSeek
            reasoningEfforts:
              "off": none
              low: low
              high: high
              max: max
          - id: minimax/MiniMax-M4
            name: MiniMax-M4 · 杜老师的MiniMax
            reasoningEfforts:
              low: low
              medium: medium
              high: high
              xhigh: xhigh
              max: max
          - id: minimax/MiniMax-M3
            name: MiniMax-M3 · 杜老师的MiniMax
`;
 const dsh=dshOptions(dshYml,"magpie/minimax/MiniMax-M4");
 assert.equal(dsh.modelNames["magpie/minimax/MiniMax-M4"],"MiniMax-M4 · 杜老师的MiniMax");
 assert.deepEqual(dsh.efforts["magpie/deepseek/deepseek-flash"],["off","low","high","max"]);
 assert.deepEqual(dsh.efforts["magpie/minimax/MiniMax-M4"],["low","medium","high","xhigh","max"]);
 assert.equal(dsh.efforts["magpie/minimax/MiniMax-M3"],undefined);
 const dshEntry={id:"dsh",ready:true,...dsh};
 assert.deepEqual(effortArgs("dsh","magpie/minimax/MiniMax-M4","xhigh",dshEntry),[]);
 assert.throws(()=>effortArgs("dsh","magpie/minimax/MiniMax-M3","low",dshEntry));
 const overlay=dshSelectedOverlay("magpie/minimax/MiniMax-M4",dsh.models,"high");
 assert.match(overlay,/reasoningEffort: high/);

 const wb=workbuddyOptions([{id:"group/group",name:"码农组",reasoning:{supportedEfforts:["max","low","high"]}}]);
 assert.deepEqual(wb.efforts["custom-local:group/group"],["low","high","max"]);
 assert.deepEqual(effortArgs("workbuddy","custom-local:group/group","high",{id:"workbuddy",...wb}),["--effort","high"]);

 const oc=opencodeOptions({model:"magpie/m1",providers:{magpie:{}}},"const M = " + JSON.stringify({v2:[{id:"m1",entry:{name:"Model One",variants:[{id:"max"},{id:"low"},{id:"none"}]}}]}) + ";");
 assert.equal(oc.modelNames["magpie/m1"],"Model One");
 assert.deepEqual(oc.efforts["magpie/m1"],["none","low","max"]);

 const gm=geminiOptions({model:"magpie/x",customModelsConfig:{customModels:{"magpie/x":{},"magpie/x:high":{thinkingLevel:"high"},"magpie/x:low":{thinkingLevel:"low"}}}});
 assert.deepEqual(gm.models,["magpie/x"]);
 assert.deepEqual(gm.efforts["magpie/x"],["low","high"]);

 const r2=roles({core:{agent:"dsh",model:"magpie/minimax/MiniMax-M4",effort:"xhigh"},dispatcher:{agent:"dsh",model:"magpie/deepseek/deepseek-flash",effort:"off"}},"dsh",[dshEntry]);
 assert.equal(r2.core.effort,"xhigh");
 assert.equal(r2.dispatcher.effort,"off");

 const agy=parseAgyModels("gemini-4-neon-high\tGemini Neon (High)\ngemini-4-neon-low\tGemini Neon (Low)\ngemini-4-neon-xhigh\tGemini Neon (XHigh)\ngemini-pro-orchestrator-neon\tOrchestrator (Neon)\n");
 assert.deepEqual(agy.models,["gemini-4-neon","gemini-pro-orchestrator-neon"]);
 assert.equal(agy.modelNames["gemini-4-neon"],"Gemini Neon");
 assert.deepEqual(agy.efforts["gemini-4-neon"],["low","high","xhigh"]);
 assert.equal(agy.variantModels["gemini-4-neon"].xhigh,"gemini-4-neon-xhigh");
 assert.equal(agy.defaultVariant["gemini-4-neon"],"gemini-4-neon-high");
 assert.match(classifyError('modelProvider is set to "gemini" in settings.json, but the GEMINI_API_KEY environment variable is not set.').message,/GEMINI_API_KEY/);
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
