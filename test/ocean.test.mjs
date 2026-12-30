import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../site/site.js',import.meta.url),'utf8');
const noop=()=>{};
function scene(reduced=false){
 const listeners={},frames=new Set(),window={addEventListener:(k,f)=>listeners[k]=f,innerWidth:1280,innerHeight:800};
 const edges=[],dots=[];
 const footer={appendChild:noop};
 const brush=new Proxy({lineTo(x,y){edges.push(x,y)},arc(x,y,r){dots.push([x,y,r])},createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop});
 const canvas={getContext:()=>brush,classList:{toggle:noop,remove:noop},setAttribute:noop,
   getBoundingClientRect:()=>({left:0,top:0,width:600,height:490}),addEventListener:(k,v)=>listeners[k]=v};
 const document={documentElement:{dataset:{},lang:"zh"},body:{prepend:noop},querySelector:q=>q==="footer.site-footer"?footer:canvas,querySelectorAll:()=>[],createElement:()=>({...canvas,clientWidth:1280,clientHeight:284,getBoundingClientRect:()=>({top:2716-(window.scrollY||0)})}),addEventListener:noop};
 runInNewContext(source.slice(source.indexOf('// Eight circular')),{
  document,window,matchMedia:()=>({matches:reduced,addEventListener:noop}),getComputedStyle:()=>({getPropertyValue:()=>"#c96442"}),
  IntersectionObserver:class{observe(){}},performance:{now:()=>1000},
  requestAnimationFrame:f=>{frames.add(f);return f},cancelAnimationFrame:f=>frames.delete(f)
 });
 return {listeners,edges,dots,bottom(){document.documentElement.scrollHeight=3000;window.scrollY=2200;listeners.resize()},frame(ms){edges.length=dots.length=0;const pending=[...frames];frames.clear();pending.forEach(fn=>fn(ms));return window.__octoDebug().arms;}};
}
test('tentacles ease across entry, stationary hover, fast passes and exit',()=>{
 for(const fps of [60,120]){
  const {frame,listeners,edges}=scene();
  let prev=frame(1),max=0,outline=edges.slice(),peak=0;
  for(let n=1;n<=fps*4;n++){
   if(n===1)listeners.pointermove({clientX:492,clientY:202});
   if(n>fps&&n<fps*2)listeners.pointermove({clientX:300+200*Math.cos(n*10/fps),clientY:245+140*Math.sin(n*10/fps)});
   if(n===2*fps)listeners.pointerleave();
   const arms=frame(1+n*1000/fps);
   for(const [i,a] of arms.entries()){
    for(const k of ['tip','mid'])max=Math.max(max,Math.hypot(a[k+'X']-prev[i][k+'X'],a[k+'Y']-prev[i][k+'Y']));
   }
   // Each arm draws 113 outline segments and 43 highlight segments.
   for(let j=0;j<8*156*2;j+=2){
    peak=Math.max(peak,Math.hypot(edges[j]-outline[j],edges[j+1]-outline[j+1]));
   }
   outline=edges.slice();prev=arms;
  }
  console.log(fps+'Hz peak step: '+max.toFixed(3));
  console.log('outline peak:',peak.toFixed(3));
  assert.ok(max<1.2*60/fps && peak<1.3*60/fps);
  listeners.pointerdown({clientX:300,clientY:210});frame(4050);
 }
});
test('reduced motion leaves the illustration still',()=>{
 const {frame,listeners}=scene(true);const still=frame(1);
 listeners.pointermove({clientX:108,clientY:206});assert.deepEqual(frame(1200),still);
});

test('bubbles rise serenely and the reef seabed renders at the bottom',()=>{
 const {frame,dots,edges,bottom}=scene();
 frame(1);
 const before=dots.filter(d=>d[2]===2.1).at(-1)[1];
 const topEdges=edges.length;
 frame(51);
 const after=dots.filter(d=>d[2]===2.1).at(-1)[1];
 assert.ok(Math.abs(before-after-800*0.0000052*50)<1e-6);
 bottom();frame(101);
 assert.ok(edges.length>topEdges,'footer reef seabed contours should draw at bottom');
});
