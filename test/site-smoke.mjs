import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const {Window}=await import(process.env.OCTO_DOM_MODULE?pathToFileURL(process.env.OCTO_DOM_MODULE).href:"happy-dom");
const win=new Window({url:"https://octo.example.test/"});
try{
 const read=f=>readFileSync(new URL("../site/"+f,import.meta.url),"utf8");
 const $=q=>win.document.querySelector(q);
 win.document.write(read("index.html").replace(/<script[^>]*><\/script>/g,"").replace(/<link[^>]*>/g,""));
 win.fetch=async()=>new Response(null,{status:503});
 $("#ocean")?.remove(); // Canvas rendering is outside this interaction test.
 win.eval(read("site.js"));
 for(const lang of ["zh-CN","en"]){
  assert.equal(win.document.documentElement.lang,lang);
  for(const i of [0,1,2]){
   const click=(name,n)=>$('[data-'+name+'="'+n+'"]').click();
   click("pick",i);click("view",0);
   assert.equal($(".inside progress").value,4-i);
   assert.equal(win.document.querySelectorAll(".inside time").length,2);
   click("view",2);assert.ok($(".inside details .route"));assert.equal($(".inside details").open,false);
   click("view",1);$("[data-ask]")?.click();assert.equal(win.document.querySelectorAll(".inside .bubble").length,2);
   assert.doesNotMatch($(".inside").textContent,/undefined|NaN/);
  }
  $("[data-toggle-lang]").click();
 }
 assert.match($("[data-download-win]").href,/windows-setup\.exe$/);
 console.log("PASS 3 projects, 3 views, bilingual demo, Windows installer");
}finally{await win.happyDOM.close()}
