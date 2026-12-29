(() => {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("octo-site-theme");
  if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;

  const savedLang = localStorage.getItem("octo-site-lang");
  const initialLang = savedLang === "en" || savedLang === "zh" ? savedLang : "zh";
  root.dataset.lang = initialLang;
  root.lang = initialLang === "en" ? "en" : "zh-CN";

  const themeBtn = document.querySelector("[data-toggle-theme]");
  const langBtn = document.querySelector("[data-toggle-lang]");

  function syncButtons() {
    if (themeBtn) {
      const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      themeBtn.textContent = dark ? "☀" : "☾";
      themeBtn.title = dark ? "浅色模式 / Light" : "深色模式 / Dark";
    }
    if (langBtn) {
      langBtn.textContent = root.dataset.lang === "en" ? "中文" : "EN";
    }
  }

  themeBtn?.addEventListener("click", () => {
    const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("octo-site-theme", next);
    syncButtons();
  });

  langBtn?.addEventListener("click", () => {
    const next = root.dataset.lang === "en" ? "zh" : "en";
    root.dataset.lang = next;
    root.lang = next === "en" ? "en" : "zh-CN";
    localStorage.setItem("octo-site-lang", next);
    syncButtons();
  });

  syncButtons();

  // Check latest GitHub release assets without blocking render
  const dlMac = document.querySelectorAll("[data-download-mac]");
  const dlWin = document.querySelectorAll("[data-download-win]");
  const verNodes = document.querySelectorAll("[data-latest-version]");
  if (dlMac.length || dlWin.length) {
    fetch("https://api.github.com/repos/DavideLeee/Octo/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((rel) => {
        if (!rel || rel.draft || rel.prerelease) return;
        const m = /^v(\d+\.\d+\.\d+)$/.exec(rel.tag_name || "");
        if (!m) return;
        const ver = m[1];
        const assets = rel.assets || [];
        const macAsset = assets.find((a) => a.name === `Octo-${ver}-macos-arm64.dmg`) || assets.find((a) => a.name === `Octo-${ver}-macos-arm64.zip`);
        const winAsset = assets.find((a) => a.name === `Octo-${ver}-windows-setup.exe`) || assets.find((a) => a.name === `Octo-${ver}-windows.zip`);
        if (macAsset?.browser_download_url) dlMac.forEach((a) => a.setAttribute("href", macAsset.browser_download_url));
        if (winAsset?.browser_download_url) dlWin.forEach((a) => a.setAttribute("href", winAsset.browser_download_url));
        if (macAsset || winAsset) verNodes.forEach((n) => { n.textContent = "v" + ver; });
      })
      .catch(() => {});
  }
})();

(()=>{
 const desk=document.querySelector('#desk');
 if(!desk)return;
 const projects=[
 ['销售周报|Sales report','已验收|Reviewed','各区合计已对上总表|Totals reconciled','帮我做一页周报，告诉我哪个地区销售额掉得最多。|Make a one-page report. Which region fell most?',
 '初稿漏掉了线上订单。我让帮手重新汇总，再把各区合计和总表核了一遍。华东降幅最大，销售额从 50 万降到 44 万，下降 12%。|I sent the draft back for missing online orders. The totals now match. East fell most, down 12% from 500k to 440k.',
 '为什么退回了初稿？|Why did you reject the draft?', '各区加起来只有 181 万，总表是 200 万。重新查到 19 万线上订单后，两边就对上了。你不用逐行翻原表。|The regions added up to 1.81m against 2m overall. The missing 190k came from online orders.',
 '本周销售额 200 万。华东少了 6 万，是降幅最大的地区。|Sales reached 2m. East had the steepest drop at 60k.',
 '销售周报.pdf|Weekly report.pdf','地区明细.xlsx|Regions.xlsx','核对两周统计口径|Align reporting periods','按地区汇总|Group by region','单独核对线上订单|Check online orders','合计不符就退回重算|Recount if totals differ','交付周报和明细|Deliver report and sheets','本轮已完成，等待你的新要求。|Complete. Ready for your next request.'],
 ['摄影作品集|Portfolio','进行中|Running','正在检查手机布局|Checking mobile layout','把旅行照片做成一个作品集网站。希望朋友在手机上也能舒服地看。|Build a travel portfolio that reads well on a phone.',
 '首页已经做好了。我在检查手机布局时发现，横版标题挡住了竖版照片的人脸。已经退回修改，原图都保留着。|The homepage is ready. The mobile title covered faces in portraits, so I sent it back. Originals are untouched.',
 '现在做到哪了？|How far along are we?','新版已把标题移到照片下方。正在复查窄屏排版，你可以先看已完成的首页和相册。|Captions now sit below the photos. Narrow screens are being checked. The homepage and gallery are ready to preview.',
 '已完成首页和三个主题相册。手机版还在复查，网站尚未发布。|Homepage and three galleries ready. Mobile review pending. Site unpublished.',
 '首页预览.html|Homepage.html','相册目录.md|Gallery.md','整理照片，保留原图|Sort and preserve originals','搭建相册页面|Build galleries','生成小尺寸预览图|Make thumbnails','检查窄屏遮挡，有问题就改版|Check for overlap and revise','交付整站文件|Deliver site files','下一步复查手机布局，通过后打包。|Next, review mobile layouts before packaging.'],
 ['论文图表复现|Paper charts','等你决定|Decision needed','最后一个月有偏差|Last month differs','用这份数据复现论文图 2，有对不上的地方单独标出来。|Reproduce Figure 2 and flag discrepancies.',
 '我让两位帮手分别重算曲线、核对样本。调整起始月份后，前 35 个月都对上了。最后一个月缺两条记录，需要你确认有没有更新的数据。|Two helpers computed the curve and checked the sample. After aligning dates, 35 months match. Two records are missing in the last month. Do you have newer data?',
 '能先给我看结果吗？|Can I see the results?', '可以。Done 里有对照图和差异说明。最后一个月用虚线标出，暂时没有把它算作复现成功。|Yes. Done has the comparison and notes. The last month is dashed and remains unverified.',
 '已核对前 35 个月。第 36 个月缺两条记录，保留差异，等待补充。|35 months verified. Month 36 is missing two records and remains open.',
 '图2对照.png|Figure2.png','差异说明.md|Discrepancies.md','读取图注和样本条件|Read sample criteria','独立计算曲线|Compute curve','核对样本与日期|Audit sample dates','对照原图，偏差超限则复算|Compare and recalculate discrepancies','补齐数据后交付复现脚本|Deliver script after data arrives','等你补充数据，或决定保留缺口。|Waiting for data or your decision to keep the gap.']
 ];
 let project=0,tab=1;
 const asked=new Set();
 function render(){
  const en=document.documentElement.lang==='en';
  const tr=s=>s.split('|')[+en];
  const p=projects[project].map(tr);
  const button=(key,i,label,active)=>'<button data-'+key+'="'+i+'" aria-pressed="'+active+'">'+label+'</button>';
  const tabs=['Done','Chat','Plan'];
  const status='<small class="state s'+project+'">'+p[1]+'</small>';
  const summary='<div class="reply"><b>Octo</b><p>'+p[4]+'</p></div>';
  const chat='<div class="bubble">'+p[3]+'</div>'+summary+(asked.has(project)?'<div class="bubble">'+p[5]+'</div><p>'+p[6]+'</p>':'<button class="ask" data-ask>'+p[5]+' ↗</button>');
  const done='<h3>'+tr('已经交付|Delivered')+'</h3><p>'+p[7]+'</p><div class="files">'+p.slice(8,10).map(x=>'<span>▤　'+x+'</span>').join('')+'</div><details><summary>'+tr('查看负责人复核记录|Review notes')+'</summary>'+summary+'</details>';
  const plan='<p>'+p[15]+'</p><div class="route"><div>Core · '+p[10]+'</div>↓<small>'+tr('调度助手分派两项并行工作|Dispatcher assigns two parallel tasks')+'</small><section><div>'+p[11]+'</div><div>'+p[12]+'</div></section>↓<div>↺ Core · '+p[13]+'</div>↓<div>'+p[14]+'</div></div>';
  desk.innerHTML='<div class="inbox"><strong>Octo</strong>'+projects.map((item,i)=>button('pick',i,'<i class="av a'+i+'">'+['▥','◩','∿'][i]+'</i><span>'+tr(item[0])+'<small>'+tr(item[2])+'</small></span>',i===project)).join('')+'</div><div class="work"><div class="toolbar"><strong>'+p[0]+'</strong>'+status+'</div><div class="views">'+tabs.map((x,i)=>button('view',i,x+' · '+tr(['成果|Results','对话|Updates','计划|Next'][i]),tab===i)).join('')+'</div><div class="inside" aria-live="polite">'+[done,chat,plan][tab]+'</div></div>';
 }
 desk.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-pick'))project=+b.dataset.pick;
  if(b.hasAttribute('data-view'))tab=+b.dataset.view;
  if(b.hasAttribute('data-ask'))asked.add(project);
  const key=b.getAttributeNames().find(k=>k.startsWith('data-'));
  render();
  desk.querySelector('['+key+'="'+b.getAttribute(key)+'"]')?.focus({preventScroll:true});
 });
 document.querySelector('[data-toggle-lang]').addEventListener('click',render);
 render();
})();

// Eight circular project avatars orbit a sculpted, responsive octopus.
(()=>{
 const canvas=document.querySelector('#ocean');
 if(!canvas)return;
 const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const arms=[
  {x:172,y:86,cx:148,cy:182,zh:'论文复现',en:'Research',color:'#7c78a6',icon:'book',labelTop:true},
  {x:428,y:86,cx:452,cy:182,zh:'产品设计',en:'Design',color:'#c98756',icon:'pen',labelTop:true},
  {x:92,y:192,cx:158,cy:262,zh:'销售周报',en:'Sales',color:'#5b8f7d',icon:'chart'},
  {x:508,y:192,cx:442,cy:262,zh:'摄影网站',en:'Portfolio',color:'#b0725f',icon:'camera'},
  {x:108,y:334,cx:182,cy:338,zh:'访谈整理',en:'Interviews',color:'#a47c5d',icon:'mic'},
  {x:492,y:334,cx:418,cy:338,zh:'市场调研',en:'Market',color:'#6f88a8',icon:'globe'},
  {x:216,y:416,cx:276,cy:348,zh:'数据分析',en:'Analytics',color:'#628794',icon:'spark'},
  {x:384,y:416,cx:324,cy:348,zh:'课程笔记',en:'Notes',color:'#96748c',icon:'note'}
 ].map((a,i)=>({...a,phase:i*0.83,ox:0,oy:0,vx:0,vy:0,hoverMix:0,scale:1}));

 ctx.setTransform(2,0,0,2,0,0);

 let mx=300,my=224,inside=false,last=-100,frame,shown=true;
 let bodyOffX=0,bodyOffY=0,bodyVX=0,bodyVY=0,bodyTilt=0,bodyVT=0;
 let bodyRipple=0,pulse=0,nextBlink=3200,blinkStart=0,bodyHovered=false;

 const hexToRgb=hex=>{
  const n=parseInt(hex.slice(1),16);
  return [(n>>16)&255,(n>>8)&255,n&255];
 };
 const mixRgb=(a,b,t)=>`rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`;
 const oval=(x,y,rx,ry,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();};

 function drawOrbIcon(kind){
  ctx.save();
  ctx.strokeStyle='rgba(255,253,250,0.94)';
  ctx.fillStyle='rgba(255,253,250,0.94)';
  ctx.lineWidth=1.75;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  if(kind==='book'){
   ctx.moveTo(-8,-6);ctx.lineTo(-1,-4);ctx.lineTo(-1,7);ctx.lineTo(-8,5);ctx.closePath();
   ctx.moveTo(8,-6);ctx.lineTo(1,-4);ctx.lineTo(1,7);ctx.lineTo(8,5);ctx.closePath();
   ctx.stroke();
  }else if(kind==='pen'){
   ctx.moveTo(-6,6);ctx.lineTo(4,-6);ctx.lineTo(7,-3);ctx.lineTo(-3,9);ctx.closePath();ctx.stroke();
   ctx.beginPath();ctx.moveTo(-6,6);ctx.lineTo(-8,9);ctx.lineTo(-3,9);ctx.stroke();
  }else if(kind==='chart'){
   ctx.moveTo(-8,7);ctx.lineTo(8,7);
   ctx.moveTo(-5,7);ctx.lineTo(-5,1);
   ctx.moveTo(0,7);ctx.lineTo(0,-6);
   ctx.moveTo(5,7);ctx.lineTo(5,-2);
   ctx.stroke();
  }else if(kind==='camera'){
   ctx.roundRect(-8,-4,16,11,2.5);ctx.stroke();
   ctx.beginPath();ctx.arc(0,1.5,3,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-4,-4);ctx.lineTo(-2,-7);ctx.lineTo(2,-7);ctx.lineTo(4,-4);ctx.stroke();
  }else if(kind==='mic'){
   ctx.roundRect(-3.2,-8,6.4,10,3.2);ctx.stroke();
   ctx.beginPath();ctx.arc(0,-1,6,0.2,Math.PI-0.2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(0,8.5);ctx.moveTo(-3.5,8.5);ctx.lineTo(3.5,8.5);ctx.stroke();
  }else if(kind==='globe'){
   ctx.arc(0,0,7.5,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.ellipse(0,0,3.2,7.5,0,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-7.2,0);ctx.lineTo(7.2,0);ctx.stroke();
  }else if(kind==='spark'){
   ctx.moveTo(0,-8);ctx.quadraticCurveTo(1.5,-1.5,8,0);
   ctx.quadraticCurveTo(1.5,1.5,0,8);ctx.quadraticCurveTo(-1.5,1.5,-8,0);
   ctx.quadraticCurveTo(-1.5,-1.5,0,-8);ctx.closePath();ctx.fill();
  }else{
   ctx.roundRect(-6.5,-8,13,16,2.2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-3.5,-3);ctx.lineTo(3.5,-3);ctx.moveTo(-3.5,1);ctx.lineTo(3.5,1);ctx.moveTo(-3.5,5);ctx.lineTo(1.5,5);ctx.stroke();
  }
  ctx.restore();
 }

 function paint(ms){
  if(!shown)return;
  if(ms-last<16){frame=requestAnimationFrame(paint);return;}
  last=ms;
  const reduced=motion.matches;
  const t=reduced?0:ms/1150;
  const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const style=getComputedStyle(document.body);
  const ink=style.color;
  const accentHex=style.getPropertyValue('--accent').trim()||'#c96442';
  const accentRgb=hexToRgb(accentHex.startsWith('#')&&accentHex.length===7?accentHex:'#c96442');
  const lightTone=mixRgb(accentRgb,[255,222,196],dark?0.26:0.34);
  const midTone=mixRgb(accentRgb,[200,90,60],0.12);
  const deepTone=mixRgb(accentRgb,[72,30,22],dark?0.45:0.32);
  const tipTone=mixRgb(accentRgb,[240,175,140],dark?0.24:0.32);
  const en=document.documentElement.lang==='en';

  const bodyDist=Math.hypot(mx-300,my-220);
  bodyHovered=inside&&bodyDist<96;
  const targetRipple=bodyHovered&&!reduced?1:0;
  bodyRipple+=(targetRipple-bodyRipple)*0.09;
  pulse*=0.91;

  // Body leans gently toward pointer with spring inertia.
  const btx=inside&&!reduced?Math.max(-12,Math.min(12,(mx-300)*0.055)):0;
  const bty=inside&&!reduced?Math.max(-10,Math.min(10,(my-220)*0.055)):0;
  const btTilt=inside&&!reduced?Math.max(-0.08,Math.min(0.08,(mx-300)*0.00038)):0;
  bodyVX=(bodyVX+(btx-bodyOffX)*0.11)*0.76;
  bodyVY=(bodyVY+(bty-bodyOffY)*0.11)*0.76;
  bodyVT=(bodyVT+(btTilt-bodyTilt)*0.11)*0.74;
  bodyOffX+=bodyVX;bodyOffY+=bodyVY;bodyTilt+=bodyVT;

  const bob=Math.sin(t*1.15)*2.6+bodyOffY;
  const headX=300+bodyOffX;
  const headY=212+bob;

  ctx.clearRect(0,0,600,490);

  // Soft ambient shadow beneath the floating octopus
  const shadow=ctx.createRadialGradient(headX,298,10,headX,298,125);
  shadow.addColorStop(0,dark?'rgba(0,0,0,0.42)':'rgba(46,28,16,0.12)');
  shadow.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=shadow;
  ctx.beginPath();ctx.ellipse(headX,298,120,26,0,0,Math.PI*2);ctx.fill();

  const orbStates=[];
  let anyHover=bodyHovered;

  arms.forEach((a,i)=>{
   const side=Math.sign(a.x-300);
   const row=i>>1;
   const dist=Math.hypot(mx-a.x,my-a.y);
   const hovered=inside&&dist<54;
   if(hovered)anyHover=true;
   const influence=inside&&!reduced?Math.max(0,1-dist/115):0;
   const pullX=influence*(mx-a.x)*0.24+(bodyRipple*Math.sin(t*3.6+a.phase)*10*side);
   const pullY=influence*(my-a.y)*0.24+(bodyRipple*Math.cos(t*3.2+a.phase)*7)+(pulse*Math.sign(a.y-230)*18);
   const swayX=reduced?0:Math.sin(t*1.25+a.phase)*(3.2+bodyRipple*5.5);
   const swayY=reduced?0:Math.cos(t*1.55+a.phase)*(4.0+bodyRipple*4.8);

   a.vx=(a.vx+(pullX-a.ox)*0.14)*0.76;
   a.vy=(a.vy+(pullY-a.oy)*0.14)*0.76;
   a.ox+=a.vx;a.oy+=a.vy;
   a.hoverMix+=((hovered?1:0)-a.hoverMix)*0.16;

   const endX=a.x+swayX+a.ox;
   const endY=a.y+swayY+a.oy;

   const sx=headX+side*[36,33,22,8][row];
   const sy=headY+30+[4,12,20,24][row]*0.65;
   const waveAmt=bodyRipple*14+pulse*12;
   const c1x=headX+side*[96,86,54,8][row]+Math.sin(t*2.4+a.phase)*waveAmt;
   const c1y=headY+[2,64,96,94][row]+Math.cos(t*2.1+a.phase)*(waveAmt*0.5);
   const c2x=a.cx+bodyOffX*0.3+Math.cos(t*1.9+a.phase)*(7+waveAmt*0.85)+a.ox*0.45;
   const c2y=a.cy+bodyOffY*0.3+Math.sin(t*2.2+a.phase)*(6+waveAmt*0.6)+a.oy*0.45;

   const curve=k=>{
    const u=1-k;
    return [
     sx*u*u*u+3*c1x*k*u*u+3*c2x*k*k*u+endX*k*k*k,
     sy*u*u*u+3*c1y*k*u*u+3*c2y*k*k*u+endY*k*k*k
    ];
   };

   const steps=48,leftPts=[],rightPts=[],suckers=[];
   for(let j=0;j<=steps;j++){
    const u=j/steps;
    const [px,py]=curve(u);
    const [nx,ny]=curve(Math.min(1,u+0.004));
    const ang=Math.atan2(ny-py,nx-px);
    const width=2.2+11.5*(1-u)**1.65;
    const dx=Math.sin(ang)*width,dy=Math.cos(ang)*width;
    leftPts.push([px-dx,py+dy]);
    rightPts.push([px+dx,py-dy]);
    if(j>8&&j<steps-7&&j%7===0){
     suckers.push([px-side*dx*0.38,py+side*dy*0.38,Math.max(1.2,width*0.26)]);
    }
   }

   const grad=ctx.createLinearGradient(sx,sy,endX,endY);
   grad.addColorStop(0,deepTone);
   grad.addColorStop(0.35,midTone);
   grad.addColorStop(0.82,accentHex);
   grad.addColorStop(1,tipTone);

   ctx.save();
   ctx.fillStyle=grad;
   ctx.beginPath();
   leftPts.forEach((pt,idx)=>idx?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));
   for(let j=rightPts.length-1;j>=0;j--)ctx.lineTo(rightPts[j][0],rightPts[j][1]);
   ctx.closePath();
   ctx.fill();

   // Subtle top highlight sheen along each arm
   ctx.strokeStyle='rgba(255,238,220,0.22)';
   ctx.lineWidth=1.4;
   ctx.beginPath();
   for(let j=2;j<steps-10;j++){
    const u=j/steps,[px,py]=curve(u);
    if(j===2)ctx.moveTo(px,py-1.2);else ctx.lineTo(px,py-1.2);
   }
   ctx.stroke();

   // Delicate organic suction dots
   ctx.fillStyle=dark?'rgba(255,214,188,0.24)':'rgba(255,244,232,0.52)';
   for(const [sx0,sy0,sr] of suckers){
    ctx.beginPath();ctx.arc(sx0,sy0,sr,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();

   orbStates.push({a,endX,endY,hoverMix:a.hoverMix});
  });

  canvas.classList.toggle('is-interactive',anyHover);

  // Sculpted, smaller tactile octopus mantle
  ctx.save();
  ctx.translate(headX,headY);
  ctx.rotate(bodyTilt);
  const squish=1+pulse*0.07+Math.sin(t*1.15)*0.015;
  ctx.scale(1/Math.sqrt(squish),squish);

  ctx.beginPath();
  ctx.moveTo(-54,28);
  ctx.bezierCurveTo(-55,-18,-62,-72,0,-72);
  ctx.bezierCurveTo(62,-72,55,-18,54,28);
  ctx.bezierCurveTo(54,66,-54,66,-54,28);
  ctx.closePath();

  const mantleGrad=ctx.createRadialGradient(-20,-34,6,0,-2,78);
  mantleGrad.addColorStop(0,lightTone);
  mantleGrad.addColorStop(0.46,accentHex);
  mantleGrad.addColorStop(1,deepTone);
  ctx.shadowColor=dark?'rgba(0,0,0,0.45)':'rgba(92,38,20,0.24)';
  ctx.shadowBlur=22;
  ctx.shadowOffsetY=10;
  ctx.fillStyle=mantleGrad;
  ctx.fill();

  // Subtle rim light and crown specular
  ctx.shadowColor='transparent';
  ctx.strokeStyle='rgba(255,235,216,0.28)';
  ctx.lineWidth=1.2;
  ctx.stroke();

  ctx.save();
  ctx.fillStyle='rgba(255,244,232,0.26)';
  ctx.beginPath();
  ctx.ellipse(-18,-36,15,9,-0.45,0,Math.PI*2);
  ctx.fill();
  ctx.restore();

  // Cute subtle cheek warmth
  oval(-29,18,7,4,'rgba(255,210,192,0.22)');
  oval(29,18,7,4,'rgba(255,210,192,0.22)');

  // Periodic natural blink
  if(!reduced&&ms>nextBlink){
   blinkStart=ms;
   nextBlink=ms+3600+Math.random()*2800;
  }
  const blinkElapsed=ms-blinkStart;
  const blinkScale=(!reduced&&blinkElapsed>=0&&blinkElapsed<165)?Math.max(0.12,Math.abs(1-blinkElapsed/82.5)):1;
  const gazeX=(mx-headX)/Math.max(95,Math.hypot(mx-headX,my-headY));
  const gazeY=(my-headY)/Math.max(95,Math.hypot(mx-headX,my-headY));

  for(const side of [-1,1]){
   const ex=side*18,ey=4;
   ctx.save();
   ctx.translate(ex,ey);
   ctx.scale(1,blinkScale);
   oval(0,0,8.2,11.2,'#fff7ec');
   const px=gazeX*3.1,py=gazeY*4.2+0.6;
   oval(px,py,4.1,5.8,'#2c201b');
   oval(px-1.4,py-2,1.5,1.8,'rgba(255,255,255,0.92)');
   ctx.restore();
  }
  ctx.restore();

  // Circular Morandi project avatar orbs + box-free floating labels
  for(const {a,endX,endY,hoverMix} of orbStates){
   const r=23+hoverMix*4.5;
   const orbRgb=hexToRgb(a.color);
   ctx.save();
   ctx.translate(endX,endY);

   // Hover halo
   if(hoverMix>0.02){
    ctx.beginPath();
    ctx.arc(0,0,r+6,0,Math.PI*2);
    ctx.fillStyle=`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${0.2*hoverMix})`;
    ctx.fill();
   }

   // Circular avatar disc
   const orbGrad=ctx.createRadialGradient(-r*0.3,-r*0.35,2,0,0,r);
   orbGrad.addColorStop(0,mixRgb(orbRgb,[255,255,255],0.24));
   orbGrad.addColorStop(1,mixRgb(orbRgb,[28,24,22],0.12));
   ctx.shadowColor=dark?'rgba(0,0,0,0.48)':'rgba(25,18,12,0.18)';
   ctx.shadowBlur=14+hoverMix*8;
   ctx.shadowOffsetY=5+hoverMix*2;
   ctx.beginPath();
   ctx.arc(0,0,r,0,Math.PI*2);
   ctx.fillStyle=orbGrad;
   ctx.fill();

   ctx.shadowColor='transparent';
   ctx.lineWidth=1.5+hoverMix*0.8;
   ctx.strokeStyle=dark?`rgba(255,250,242,${0.26+hoverMix*0.42})`:`rgba(255,255,255,${0.72+hoverMix*0.25})`;
   ctx.stroke();

   drawOrbIcon(a.icon);

   // Floating label positioned cleanly away from the tentacle stem (no box/frame)
   const text=en?a.en:a.zh;
   ctx.font=`${hoverMix>0.35?600:500} ${en?12.5:13.5}px -apple-system, "PingFang SC", sans-serif`;
   ctx.textAlign='center';
   ctx.fillStyle=hoverMix>0.25?ink:(dark?'rgba(244,240,232,0.84)':'rgba(40,36,32,0.8)');
   if(a.labelTop){
    ctx.textBaseline='bottom';
    ctx.fillText(text,0,-r-9);
   }else{
    ctx.textBaseline='top';
    ctx.fillText(text,0,r+8);
   }
   ctx.restore();
  }

  if(!reduced)frame=requestAnimationFrame(paint);
 }

 function start(){cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(paint);}
 function track(e){
  const r=canvas.getBoundingClientRect();
  mx=(e.clientX-r.left)*600/r.width;
  my=(e.clientY-r.top)*490/r.height;
  inside=true;
  if(motion.matches)start();
 }
 canvas.addEventListener('pointermove',track);
 canvas.addEventListener('pointerdown',e=>{
  track(e);
  if(!motion.matches){
   pulse=1;
   blinkStart=performance.now();
   arms.forEach(a=>{a.vx+=(Math.sign(a.x-300))*5;a.vy+=Math.sign(a.y-230)*4.5;});
  }
 });
 canvas.addEventListener('pointerleave',()=>{inside=false;mx=300;my=224;canvas.classList.remove('is-interactive');start();});
 new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;start();}).observe(canvas);
 motion.addEventListener('change',start);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',start));
 start();
})();
