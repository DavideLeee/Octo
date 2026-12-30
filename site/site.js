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
        const winAsset = assets.find((a) => a.name === `Octo-${ver}-windows-setup.exe`);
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
  const sample=[
   {count:4,events:[
    ['16:42','已验收|Accepted','核对帮手|Reviewer','各区合计 200 万，和总表一致。|Regional totals now match the 2m overall.'],
    ['16:21','退回修改|Returned','汇总帮手|Analyst','少算了 19 万线上订单，已要求重算。|190k in online orders missing. Recount requested.']
   ],next:[]},
   {count:3,events:[
    ['14:26','退回修改|Returned','排版帮手|Designer','手机上标题挡住了人脸，改放到照片下方。|Move captions below portraits to keep faces visible.'],
    ['13:50','已验收|Accepted','建站帮手|Developer','首页和三个相册可以预览了。|Homepage and three galleries ready for preview.']
   ],next:[['执行中|Running','在窄屏上复查每一张竖版照片。|Check every portrait on a narrow screen.'],['通过后|If approved','打包整站文件，保留原图。|Package the site and keep the originals.']]},
   {count:2,events:[
    ['10:18','需要你决定|Decision needed','核对帮手|Reviewer','最后一个月缺两条记录。|Two records missing for the last month.'],
    ['09:54','已验收|Accepted','研究帮手|Researcher','统一起始月份后，前 35 个月的曲线与原图一致。|The first 35 months match after aligning start dates.']
   ],next:[['补齐数据后|If data arrives','重算最后一个月，并与原图对照。|Recalculate the last month and compare it with the paper.'],['如果没有新数据|Without new data','保留虚线和差异说明，等你确认后交付。|Keep the dashed line and discrepancy note for approval.']]}
  ][project];
  const card=(tag,body,meta='',time='')=>'<article class="sampleCard"><div><b>'+tr(tag)+'</b> '+(meta?tr(meta):'')+(time?'<time>'+time+'</time>':'')+'</div>'+tr(body)+'</article>';
  const done='<div class="sampleProgress"><span>'+tr('计划任务已验收|Planned tasks accepted')+' '+sample.count+' / 4</span><strong>'+sample.count*25+'%</strong></div><progress value="'+sample.count+'" max="4"></progress><p>'+p[7]+'</p><div class="files">'+p.slice(8,10).map(x=>'<span>▤　'+x+'</span>').join('')+'</div><small>'+tr('最近进展 · 北京时间|Recent activity · Beijing time')+'</small>'+sample.events.map(([time,tag,meta,body])=>card(tag,body,meta,time)).join('')+'<details><summary>'+tr('查看负责人复核记录|Review notes')+'</summary>'+summary+'</details>';
  const plan='<h3>'+tr('接下来|Up next')+'</h3><p>'+p[15]+'</p>'+sample.next.map(([tag,body])=>card(tag,body)).join('')+'<details><summary>'+tr('完整路线与验收标准|Full plan and review criteria')+'</summary><div class="route"><div>Core · '+p[10]+'</div>↓<small>'+tr('调度助手分派两项并行工作|Dispatcher assigns two parallel tasks')+'</small><section><div>'+p[11]+'</div><div>'+p[12]+'</div></section>↓<div>↺ Core · '+p[13]+'</div>↓<div>'+p[14]+'</div></div></details>';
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

// Eight circular project avatars orbit a sculpted, velvety, responsive octopus.
(()=>{
 const canvas=document.querySelector('#ocean');
 if(!canvas)return;
 const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const W=600,H=490;
 const arms=[
  {x:176,y:106,c1:[-98,6],   c2:[-10,76], zh:'论文复现',en:'Research',  color:'#7f8db0',icon:'book',  layer:'back', labelTop:true, status:'review',  subZh:'第 3 轮验证', subEn:'Round 3'},
  {x:424,y:104,c1:[100,2],   c2:[10,74],  zh:'产品设计',en:'Design',    color:'#b88464',icon:'pen',   layer:'back', labelTop:true, status:'running', subZh:'进行中',     subEn:'Running'},
  {x:108,y:206,c1:[-94,64],  c2:[56,-34], zh:'销售周报',en:'Sales',     color:'#6f8e82',icon:'chart', layer:'back', status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:492,y:202,c1:[94,62],   c2:[-56,-32],zh:'摄影网站',en:'Portfolio', color:'#b8786e',icon:'camera',layer:'back', status:'running', subZh:'进行中',     subEn:'Running'},
  {x:124,y:326,c1:[-84,74],  c2:[52,-44], zh:'访谈整理',en:'Interviews',color:'#a4845e',icon:'mic',   layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:476,y:324,c1:[86,78],   c2:[-52,-46],zh:'市场调研',en:'Market',    color:'#6d8a96',icon:'globe', layer:'front',status:'running', subZh:'进行中',     subEn:'Running'},
  {x:218,y:396,c1:[-60,92],  c2:[48,-48], zh:'数据分析',en:'Analytics', color:'#7c8e74',icon:'spark', layer:'front',status:'review',  subZh:'待确认',     subEn:'Needs review'},
  {x:382,y:396,c1:[64,90],   c2:[-48,-48],zh:'课程笔记',en:'Notes',     color:'#927ea8',icon:'note',  layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'}
 ].map((a,i)=>({...a,phase:i*0.85,ox:0,oy:0,vx:0,vy:0,midOX:0,midOY:0,midVX:0,midVY:0,hoverMix:0,bounce:0,scale:1,tipX:a.x,tipY:a.y,midX:a.x,midY:a.y}));

 // Subtle organic freckles nestled on the round upper dome
 const freckles=[
  [-21,-36,2.1],[-12,-44,1.4],[17,-38,1.9],[25,-28,1.3],[-30,-19,1.5],[29,-18,1.4],[-6,-47,1.1],[10,-45,1.2]
 ];

 ctx.setTransform(2,0,0,2,0,0);

 let mx=300,my=218,eyeMX=300,eyeMY=218,targetX=300,targetY=218,contact=0,eyeContact=0,inside=false,last=-100,frame,shown=true;
 let bodyRipple=0,pulse=0,squint=0,nextBlink=3400,blinkStart=-999,bodyHovered=false;
 let headX=300,headY=212,hoveredArm=-1;
 const sparks=[];
 function spawnBubbles(x,y,color,count=5){
  for(let k=0;k<count;k++){
   sparks.push({
    x:x+(Math.random()-0.5)*24,
    y:y-6+(Math.random()-0.5)*14,
    vx:(Math.random()-0.5)*0.9,
    vy:-0.75-Math.random()*1.15,
    r:2.2+Math.random()*3.4,
    life:1,
    color,
    wob:Math.random()*Math.PI*2,
   });
  }
 }

 const hexToRgb=hex=>{
  const n=parseInt(hex.slice(1),16);
  return [(n>>16)&255,(n>>8)&255,n&255];
 };
 const mixRgb=(a,b,t)=>`rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`;
 const oval=(x,y,rx,ry,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();};

 function drawOrbIcon(kind){
  ctx.save();
  ctx.strokeStyle='rgba(255,253,250,0.95)';
  ctx.fillStyle='rgba(255,253,250,0.95)';
  ctx.lineWidth=1.7;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  if(kind==='book'){
   ctx.moveTo(-7.5,-5.5);ctx.lineTo(-1,-3.6);ctx.lineTo(-1,6.5);ctx.lineTo(-7.5,4.6);ctx.closePath();
   ctx.moveTo(7.5,-5.5);ctx.lineTo(1,-3.6);ctx.lineTo(1,6.5);ctx.lineTo(7.5,4.6);ctx.closePath();
   ctx.stroke();
  }else if(kind==='pen'){
   ctx.moveTo(-5.5,5.5);ctx.lineTo(3.6,-5.5);ctx.lineTo(6.5,-2.6);ctx.lineTo(-2.6,8.4);ctx.closePath();ctx.stroke();
   ctx.beginPath();ctx.moveTo(-5.5,5.5);ctx.lineTo(-7.5,8.4);ctx.lineTo(-2.6,8.4);ctx.stroke();
  }else if(kind==='chart'){
   ctx.moveTo(-7.5,6.5);ctx.lineTo(7.5,6.5);
   ctx.moveTo(-4.5,6.5);ctx.lineTo(-4.5,1);
   ctx.moveTo(0,6.5);ctx.lineTo(0,-5.5);
   ctx.moveTo(4.5,6.5);ctx.lineTo(4.5,-2);
   ctx.stroke();
  }else if(kind==='camera'){
   ctx.roundRect(-7.5,-3.6,15,10,2.2);ctx.stroke();
   ctx.beginPath();ctx.arc(0,1.4,2.8,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-3.6,-3.6);ctx.lineTo(-1.8,-6.4);ctx.lineTo(1.8,-6.4);ctx.lineTo(3.6,-3.6);ctx.stroke();
  }else if(kind==='mic'){
   ctx.roundRect(-3,-7.5,6,9.5,3);ctx.stroke();
   ctx.beginPath();ctx.arc(0,-1,5.6,0.2,Math.PI-0.2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(0,4.6);ctx.lineTo(0,8);ctx.moveTo(-3.2,8);ctx.lineTo(3.2,8);ctx.stroke();
  }else if(kind==='globe'){
   ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.ellipse(0,0,3,7,0,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-6.8,0);ctx.lineTo(6.8,0);ctx.stroke();
  }else if(kind==='spark'){
   ctx.moveTo(0,-7.5);ctx.quadraticCurveTo(1.4,-1.4,7.5,0);
   ctx.quadraticCurveTo(1.4,1.4,0,7.5);ctx.quadraticCurveTo(-1.4,1.4,-7.5,0);
   ctx.quadraticCurveTo(-1.4,-1.4,0,-7.5);ctx.closePath();ctx.fill();
  }else{
   ctx.roundRect(-6,-7.5,12,15,2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-3.2,-2.8);ctx.lineTo(3.2,-2.8);ctx.moveTo(-3.2,1);ctx.lineTo(3.2,1);ctx.moveTo(-3.2,4.8);ctx.lineTo(1.4,4.8);ctx.stroke();
  }
  ctx.restore();
 }

 function drawMantle(dark,accentHex,accentRgb,ms,reduced){
  const lightTone=mixRgb(accentRgb,[246,204,176],dark?0.24:0.28);
  const midTone=mixRgb(accentRgb,[188,88,60],0.06);
  const shadeTone=mixRgb(accentRgb,[92,38,28],dark?0.46:0.30);

  ctx.save();
  ctx.translate(headX,headY);
  // Serene gentle breathing pulse only — head stays calm and centered, never yanked by cursor
  const squish=1+pulse*0.045+(reduced?0:Math.sin(ms/1580)*0.011);
  ctx.scale(1/Math.sqrt(squish),squish);

  // Soft, round, organic bulbous octopus dome tapering smoothly into a curved lower collar
  ctx.beginPath();
  ctx.moveTo(0,-58);
  ctx.bezierCurveTo(30,-58,51,-38,50,-8);
  ctx.bezierCurveTo(49,21,37,46,0,47);
  ctx.bezierCurveTo(-37,46,-49,21,-50,-8);
  ctx.bezierCurveTo(-51,-38,-30,-58,0,-58);
  ctx.closePath();

  // Velvety matte-terracotta editorial shading (no plastic shine)
  const mantleGrad=ctx.createRadialGradient(-17,-26,8,4,8,68);
  mantleGrad.addColorStop(0,lightTone);
  mantleGrad.addColorStop(0.56,midTone);
  mantleGrad.addColorStop(1,shadeTone);
  ctx.shadowColor=dark?'rgba(0,0,0,0.42)':'rgba(78,34,18,0.16)';
  ctx.shadowBlur=18;
  ctx.shadowOffsetY=8;
  ctx.fillStyle=mantleGrad;
  ctx.fill();

  // Soft diffused top-left rim highlight (very subtle, matte feel)
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.clip();
  const warmTop=ctx.createRadialGradient(-18,-36,2,-15,-30,42);
  warmTop.addColorStop(0,dark?'rgba(255,228,208,0.22)':'rgba(255,244,230,0.28)');
  warmTop.addColorStop(1,'rgba(255,244,230,0)');
  ctx.fillStyle=warmTop;
  ctx.fillRect(-58,-64,116,86);

  // Subtle organic crown freckles
  ctx.fillStyle=dark?'rgba(72,28,18,0.22)':'rgba(128,50,30,0.15)';
  for(const [fx,fy,fr] of freckles){
   ctx.beginPath();ctx.arc(fx,fy,fr,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();

  // Very gentle matte contour
  ctx.strokeStyle=dark?'rgba(255,224,198,0.14)':'rgba(110,44,26,0.11)';
  ctx.lineWidth=1;
  ctx.stroke();

  // Soft warm cheeks
  oval(-23,14,6.4,3.4,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');
  oval(23,14,6.4,3.4,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');

  // Expressive eyes: warm cream sclera, brow shadow, espresso iris + deep pupil, twin catchlights, happy squint on click
  if(!reduced&&ms>nextBlink){
   blinkStart=ms;
   nextBlink=ms+3600+Math.random()*2800;
  }
  const blinkElapsed=ms-blinkStart;
  const blinkScale=(!reduced&&blinkElapsed>=0&&blinkElapsed<160)?Math.max(0.1,Math.abs(1-blinkElapsed/80)):1;
  const gazeDist=Math.max(58,Math.hypot(eyeMX-headX,eyeMY-headY));
  const gazeX=eyeContact*(eyeMX-headX)/gazeDist;
  const gazeY=eyeContact*(eyeMY-headY)/gazeDist;

  for(const side of [-1,1]){
   const ex=side*15.8,ey=2;
   ctx.save();
   ctx.translate(ex,ey);
   if(squint>0.28&&!reduced){
    // Happy curved-squint eye during click/pat
    ctx.strokeStyle='#2b1d18';
    ctx.lineWidth=2.6;
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.arc(0,3.5,6.6,Math.PI*1.12,Math.PI*1.88);
    ctx.stroke();
   }else{
    ctx.scale(1,blinkScale);
    // Warm cream sclera
    oval(0,0,7.8,10.2,'#fbf2e6');
    // Subtle top brow shadow arc
    ctx.save();
    ctx.beginPath();ctx.ellipse(0,0,7.8,10.2,0,0,Math.PI*2);ctx.clip();
    oval(0,-8.5,9,5.5,'rgba(110,68,52,0.16)');
    // Espresso iris & deep pupil — crisp, expressive tracking
    const px=gazeX*3.6,py=gazeY*4.1+0.5;
    oval(px,py,4.4,5.9,'#4a2f24');
    oval(px,py+0.3,2.9,4.0,'#221612');
    // Twin crisp catchlights
    oval(px-1.3,py-1.9,1.35,1.55,'rgba(255,253,248,0.92)');
    oval(px+1.2,py+1.7,0.65,0.7,'rgba(255,253,248,0.65)');
    ctx.restore();
   }
   ctx.restore();
  }
  ctx.restore();
 }

 function drawArm(info,dark,accentHex,accentRgb){
  const {curve,endX,endY,sx,sy,side,isBack}=info;
  const deepTone=mixRgb(accentRgb,[66,26,18],dark?(isBack?0.58:0.42):(isBack?0.40:0.24));
  const midTone=mixRgb(accentRgb,[188,88,60],isBack?-0.08:0.06);
  const tipTone=mixRgb(accentRgb,[238,176,144],dark?(isBack?0.10:0.22):(isBack?0.18:0.30));
  const underTone=dark?'rgba(255,212,186,0.22)':'rgba(255,240,224,0.38)';
  const steps=56,leftPts=[],rightPts=[],centerPts=[],suckers=[];
  for(let j=0;j<=steps;j++){
   const u=j/steps;
   const [bx,by]=curve(u);
   const [nx,ny]=curve(Math.min(1,u+0.012));
   const [px0,py0]=curve(Math.max(0,u-0.012));
   const ang=Math.atan2(ny-py0,nx-px0);
   const px=bx,py=by;
   const width=(isBack?2.0:2.3)+(isBack?10.5:13.2)*(1-u)**1.45;
   const dx=Math.sin(ang)*width,dy=Math.cos(ang)*width;
   const sign=side;
   leftPts.push([px-dx,py+dy]);
   rightPts.push([px+dx,py-dy]);
   centerPts.push([px+sign*dx*0.42,py-sign*dy*0.42]);
   if(j>9&&j<steps-10&&j%6===0){
    const fade=Math.sin((j-8)/(steps-16)*Math.PI);
    const padRx=Math.max(1.0,width*0.24*(0.65+0.35*fade));
    const padRy=Math.max(0.75,padRx*0.64);
    suckers.push([px+sign*dx*0.28,py-sign*dy*0.28,padRx,padRy,ang,fade]);
   }
  }

  const grad=ctx.createLinearGradient(sx,sy,endX,endY);
  grad.addColorStop(0,deepTone);
  grad.addColorStop(0.32,isBack?deepTone:midTone);
  grad.addColorStop(0.75,isBack?midTone:accentHex);
  grad.addColorStop(1,tipTone);

  ctx.save();
  ctx.fillStyle=grad;
  ctx.beginPath();
  leftPts.forEach((pt,idx)=>idx?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));
  for(let j=rightPts.length-1;j>=0;j--)ctx.lineTo(rightPts[j][0],rightPts[j][1]);
  ctx.closePath();
  ctx.fill();

  // Soft two-tone warm underside ribbon along inner edge
  ctx.strokeStyle=isBack?'rgba(255,212,186,0.10)':underTone;
  ctx.lineWidth=isBack?1.5:2.2;
  ctx.lineCap='round';
  ctx.beginPath();
  for(let j=6;j<steps-6;j++){
   const [ux,uy]=centerPts[j];
   if(j===6)ctx.moveTo(ux,uy);else ctx.lineTo(ux,uy);
  }
  ctx.stroke();

  // Delicate graduated oval suction pads along inner curve
  if(!isBack){
   for(const [sx0,sy0,rx,ry,ang,fade] of suckers){
    ctx.save();
    ctx.translate(sx0,sy0);
    ctx.rotate(ang);
    ctx.fillStyle=dark?`rgba(255,220,196,${0.18+0.14*fade})`:`rgba(255,248,238,${0.42+0.24*fade})`;
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
  ctx.restore();
 }

 function drawOrb(info,dark,ink,en,ms,reduced){
  const {a,endX,endY,hoverMix}=info;
  const r=23.5+hoverMix*5.0+a.bounce*5.6;
  a.scale=r/23.5;
  const orbRgb=hexToRgb(a.color);
  // Lively, silky liquid-bubble membrane breathing
  const bt=reduced?0:ms/760;
  const wobAmp=reduced?0:(0.022+hoverMix*0.026+a.bounce*0.068);
  const sx=1+Math.sin(bt+a.phase*1.7)*wobAmp;
  const sy=1/sx;
  const shimmerAng=reduced?0:ms/1800+a.phase;

  ctx.save();
  ctx.translate(endX,endY);

  // Soft underwater luminescent halo
  const haloR=r+10+hoverMix*8;
  const halo=ctx.createRadialGradient(0,0,r*0.55,0,0,haloR);
  halo.addColorStop(0,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${(dark?0.22:0.15)+hoverMix*0.22})`);
  halo.addColorStop(1,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},0)`);
  ctx.fillStyle=halo;
  ctx.beginPath();ctx.arc(0,0,haloR,0,Math.PI*2);ctx.fill();

  // Bubble sphere with membrane wobble
  ctx.save();
  ctx.scale(sx,sy);

  // Translucent neutral-glass interior: airy pearl core, Morandi-tinted Fresnel rim
  const orbGrad=ctx.createRadialGradient(-r*0.28,-r*0.32,2,0,0,r*1.08);
  orbGrad.addColorStop(0,dark?`rgba(255,252,246,0.34)`:`rgba(255,255,255,0.74)`);
  orbGrad.addColorStop(0.38,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${dark?0.56:0.62})`);
  orbGrad.addColorStop(0.84,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${dark?0.84:0.86})`);
  orbGrad.addColorStop(1,mixRgb(orbRgb,dark?[250,246,238]:[255,255,255],dark?0.22:0.20));
  ctx.shadowColor=dark?'rgba(0,0,0,0.44)':'rgba(25,20,14,0.14)';
  ctx.shadowBlur=12+hoverMix*8;
  ctx.shadowOffsetY=4+hoverMix*2;
  ctx.beginPath();
  ctx.arc(0,0,r,0,Math.PI*2);
  ctx.fillStyle=orbGrad;
  ctx.fill();

  // Subtle pearl-glass soap-film rim shimmer
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();

  // Soft bottom-right warm bounce light inside the bubble
  const caustic=ctx.createRadialGradient(r*0.36,r*0.42,1,r*0.32,r*0.38,r*0.72);
  caustic.addColorStop(0,dark?'rgba(255,248,238,0.34)':'rgba(255,255,255,0.52)');
  caustic.addColorStop(1,'rgba(255,248,238,0)');
  ctx.fillStyle=caustic;
  ctx.fillRect(-r,-r,r*2,r*2);

  // Subtle pearl & warm-blush soap-film arcs
  ctx.lineWidth=1.8;
  ctx.strokeStyle=dark?'rgba(255,250,244,0.28)':'rgba(255,255,255,0.54)';
  ctx.beginPath();ctx.arc(0,0,r-1.5,shimmerAng,shimmerAng+1.55);ctx.stroke();
  ctx.strokeStyle=dark?'rgba(238,194,172,0.26)':'rgba(232,178,154,0.36)';
  ctx.beginPath();ctx.arc(0,0,r-1.5,shimmerAng+Math.PI,shimmerAng+Math.PI+1.35);ctx.stroke();

  // Crisp curved upper-left glass specular crescent + tiny pin catchlight
  ctx.strokeStyle=dark?'rgba(255,255,255,0.72)':'rgba(255,255,255,0.92)';
  ctx.lineWidth=2.4;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.arc(0,0,r*0.74,Math.PI*1.12,Math.PI*1.44);
  ctx.stroke();
  ctx.fillStyle=dark?'rgba(255,255,255,0.68)':'rgba(255,255,255,0.88)';
  ctx.beginPath();ctx.arc(-r*0.52,-r*0.10,1.65,0,Math.PI*2);ctx.fill();
  ctx.restore();

  // Outer translucent glass film edge
  ctx.lineWidth=1.25+hoverMix*0.55;
  ctx.strokeStyle=dark?`rgba(255,250,244,${0.26+hoverMix*0.40})`:`rgba(255,255,255,${0.86+hoverMix*0.14})`;
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();

  // Crisp floating icon inside the bubble
  drawOrbIcon(a.icon);
  ctx.restore();

  // Subtle live status pearl tucked at bottom-right rim
  const dotColor=a.status==='done'?'#5ba082':a.status==='review'?'#d4a25e':'#78a6a0';
  const dotPulse=(!reduced&&a.status==='running')?(0.78+0.22*Math.sin(ms/420+a.phase)):1;
  const dx=r*0.70,dy=r*0.70;
  ctx.beginPath();ctx.arc(dx,dy,4.3,0,Math.PI*2);
  ctx.fillStyle=dark?'#141413':'#faf9f5';
  ctx.fill();
  ctx.beginPath();ctx.arc(dx,dy,2.95*dotPulse,0,Math.PI*2);
  ctx.fillStyle=dotColor;
  ctx.fill();

  // Clean box-free floating label + subtle hover micro-status
  const text=en?a.en:a.zh;
  const subText=en?a.subEn:a.subZh;
  ctx.font=`500 ${en?12.5:13.5}px -apple-system, "PingFang SC", sans-serif`;
  ctx.textAlign='center';
  ctx.fillStyle=(dark?'rgba(244,240,232,0.86)':'rgba(40,36,32,0.82)');
  if(a.labelTop){
   ctx.textBaseline='bottom';
   ctx.fillText(text,0,-r-9);
   if(hoverMix>0.001){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(226,220,210,0.84)':'rgba(88,82,74,0.86)';
    ctx.fillText(subText,0,-r-28);
    ctx.globalAlpha=1;
   }
  }else{
   ctx.textBaseline='top';
   ctx.fillText(text,0,r+8);
   if(hoverMix>0.001){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(226,220,210,0.84)':'rgba(88,82,74,0.86)';
    ctx.fillText(subText,0,r+27);
    ctx.globalAlpha=1;
   }
  }
  ctx.restore();
 }

 let clock=0;
 function paint(ms){
  if(!shown)return;
  const dt=last<0?1:Math.min(2.2,Math.max(0,(ms-last)/16.67));
  last=ms;
  clock+=dt*16.67;ms=motion.matches?0:clock;
  const reduced=motion.matches;
  const t=reduced?0:ms/1580;
  const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const style=getComputedStyle(document.body);
  const ink=style.color;
  const accentHex=style.getPropertyValue('--accent').trim()||'#c96442';
  const accentRgb=hexToRgb(accentHex.startsWith('#')&&accentHex.length===7?accentHex:'#c96442');
  const en=document.documentElement.lang==='en';

  // Responsive, silky underwater pointer filtering: lively reach with zero twitch or overshoot.
  const follow=1-Math.exp(-dt/7.5);
  const eyeFollow=1-Math.exp(-dt/3.5);
  mx+=(targetX-mx)*follow;my+=(targetY-my)*follow;
  eyeMX+=(targetX-eyeMX)*eyeFollow;eyeMY+=(targetY-eyeMY)*eyeFollow;
  contact+=((inside&&!reduced?1:0)-contact)*(1-Math.exp(-dt/9));
  eyeContact+=((inside&&!reduced?1:0)-eyeContact)*(1-Math.exp(-dt/5));
  const bodyDist=Math.hypot(mx-300,my-212);
  bodyHovered=inside&&bodyDist<86;
  bodyRipple+=(contact*Math.exp(-bodyDist*bodyDist/9600)-bodyRipple)*(1-Math.exp(-dt/10));
  pulse*=Math.pow(0.94,dt);
  squint*=Math.pow(0.89,dt);

  // Serene, free, unbothered central head: gentle breathing float, ZERO drag/tilt toward cursor
  const bob=reduced?0:Math.sin(t*1.05)*2.8;
  headX=300;
  headY=212+bob;

  ctx.clearRect(0,0,W,H);

  // Pure circular radial gradient squashed vertically => zero sharp clipping edges
  ctx.save();
  ctx.translate(headX,304);
  ctx.scale(1,0.23);
  const shadow=ctx.createRadialGradient(0,0,8,0,0,145);
  shadow.addColorStop(0,dark?'rgba(0,0,0,0.34)':'rgba(54,34,18,0.062)');
  shadow.addColorStop(0.55,dark?'rgba(0,0,0,0.12)':'rgba(54,34,18,0.022)');
  shadow.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=shadow;
  ctx.beginPath();ctx.arc(0,0,145,0,Math.PI*2);ctx.fill();
  ctx.restore();

  const armInfos=[];
  hoveredArm=-1;
  let bestDist=62;

  // Sample the resting pose so a moving arm cannot chase its own hit target.
  const nearArm=arms.map((a,i)=>{
   const row=i>>1,side=Math.sign(a.x-300);
   const sx=300+side*[31,26,20,8][row];
   const sy=212+[18,28,38,38][row];
   const cx=(sx+3*(300+a.c1[0])+3*(a.x+a.c2[0])+a.x)/8;
   const cy=(sy+3*(212+a.c1[1])+3*(a.y+a.c2[1])+a.y)/8;
   return {sx,sy,cx,cy,dOrb:Math.hypot(mx-a.x,my-a.y),dMid:Math.hypot(mx-cx,my-cy)};
  });
  nearArm.forEach(({dOrb},i)=>{
   if(inside&&dOrb<bestDist){bestDist=dOrb;hoveredArm=i;}
  });

  const softStep=(dx,dy,lim)=>{
   const d=Math.hypot(dx,dy);
   if(d<=1e-6||lim<=0)return [0,0];
   const s=(lim*Math.tanh(d/lim))/d;
   return [dx*s,dy*s];
  };

  arms.forEach((a,i)=>{
   const side=Math.sign(a.x-300);
   const {dOrb,dMid,sx,sy:rootY,cx,cy}=nearArm[i];

   const orbInf=contact*Math.exp(-((dOrb/138)**2));
   const midInf=contact*Math.exp(-((dMid/128)**2));
   // Buoyant, lively underwater drifting at rest
   const swayX=reduced?0:(Math.sin(t*1.12+a.phase)*10.8+Math.cos(t*0.66+a.phase*1.7)*4.8);
   const swayY=reduced?0:(Math.cos(t*1.24+a.phase)*11.8+Math.sin(t*0.70+a.phase*1.3)*4.6);

   // Critically-damped two-stage filter with smooth tanh speed ceiling: lively reach, zero twitch even on fast whips.
   const ease=1-Math.exp(-dt/7.8);
   const hoverEase=1-Math.exp(-dt/7.5);
   const pullX=orbInf*(mx-a.x)*0.36+bodyRipple*(11+Math.sin(t*1.4+a.phase)*6)*side;
   const pullY=orbInf*(my-a.y)*0.36+bodyRipple*Math.cos(t*1.3+a.phase)*6.5;
   a.vx+=(pullX-a.vx)*ease;a.vy+=(pullY-a.vy)*ease;
   const [dox,doy]=softStep((a.vx-a.ox)*ease,(a.vy-a.oy)*ease,0.82*dt);
   a.ox+=dox;a.oy+=doy;
   a.midVX+=(midInf*(mx-cx)*0.24-a.midVX)*ease;
   a.midVY+=(midInf*(my-cy)*0.24-a.midVY)*ease;
   const [dmx,dmy]=softStep((a.midVX-a.midOX)*ease,(a.midVY-a.midOY)*ease,0.72*dt);
   a.midOX+=dmx;a.midOY+=dmy;
   a.hoverMix+=(contact*Math.exp(-((dOrb/56)**2))-a.hoverMix)*hoverEase;
   a.tap=(a.tap||0)*Math.exp(-dt/9);
   a.bounce+=(a.tap-a.bounce)*ease;

   const endX=Math.max(52,Math.min(W-52,a.x+swayX+a.ox));
   const endY=Math.max(58,Math.min(H-54,a.y+swayY+a.oy));
   const isBack=a.layer==='back';

   const sy=rootY+bob;
   // Translate each endpoint and its handle together. The distributed bend
   // fades to zero slope at both ends so the tangent never snaps on hover.
   const bendX=a.midOX+(reduced?0:3*Math.sin(t+a.phase));
   const bendY=a.midOY+(reduced?0:2.4*Math.cos(t*.9+a.phase));
   const curve=k=>{
    const u=1-k,env=16*k*k*u*u;
    return [
     sx*u**3+3*(headX+a.c1[0])*k*u*u+3*(endX+a.c2[0])*k*k*u+endX*k**3+env*bendX,
     sy*u**3+3*(headY+a.c1[1])*k*u*u+3*(endY+a.c2[1])*k*k*u+endY*k**3+env*bendY
    ];
   };
   const [midX,midY]=curve(0.5);
   a.tipX=endX;a.tipY=endY;a.midX=midX;a.midY=midY;
   armInfos.push({a,curve,endX,endY,sx,sy,side,isBack,hoverMix:a.hoverMix});
  });

  canvas.classList.toggle('is-interactive',bodyHovered||hoveredArm>=0);

  // Depth layering: rear arms -> front arms -> mantle -> translucent idea bubbles -> escaping micro-bubbles
  for(const info of armInfos) if(info.isBack) drawArm(info,dark,accentHex,accentRgb);
  for(const info of armInfos) if(!info.isBack) drawArm(info,dark,accentHex,accentRgb);
  drawMantle(dark,accentHex,accentRgb,ms,reduced);
  for(const info of armInfos) drawOrb(info,dark,ink,en,ms,reduced);

  // Draw escaping micro-bubbles spawned on click
  for(let k=sparks.length-1;k>=0;k--){
   const s=sparks[k];
   s.wob+=0.14*dt;
   s.x+=(s.vx+Math.sin(s.wob)*0.35)*dt;
   s.y+=s.vy*dt;
   s.life-=0.022*dt;
   if(s.life<=0){sparks.splice(k,1);continue;}
   ctx.save();
   ctx.globalAlpha=Math.min(1,s.life*1.25);
   ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
   ctx.fillStyle=dark?'rgba(255,250,244,0.18)':'rgba(255,255,255,0.62)';
   ctx.fill();
   ctx.lineWidth=1;
   ctx.strokeStyle=dark?'rgba(255,248,240,0.58)':'rgba(120,114,104,0.34)';
   ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,0.88)';
   ctx.beginPath();ctx.arc(s.x-s.r*0.32,s.y-s.r*0.32,Math.max(0.7,s.r*0.28),0,Math.PI*2);ctx.fill();
   ctx.restore();
  }

  if(!reduced)frame=requestAnimationFrame(paint);
 }

 window.__octoDebug=()=>({
  headX,headY,bodyRipple,pulse,squint,hoveredArm,
  arms:arms.map(a=>({zh:a.zh,tipX:a.tipX,tipY:a.tipY,midX:a.midX,midY:a.midY,scale:a.scale,hoverMix:a.hoverMix})),
 });

 function start(){cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(paint);}
 function track(e){
  const r=canvas.getBoundingClientRect();
  targetX=(e.clientX-r.left)*W/r.width;
  targetY=(e.clientY-r.top)*H/r.height;
  // On fresh entry (or re-entry after fade), anchor pointer immediately so arms never get swept across.
  if(!inside&&contact<0.24){mx=targetX;my=targetY;}
  if(!inside&&eyeContact<0.24){eyeMX=targetX;eyeMY=targetY;}
  inside=true;
  if(motion.matches)start();
 }
 canvas.addEventListener('pointerenter',track);
 canvas.addEventListener('pointermove',track);
 canvas.addEventListener('pointerdown',e=>{
  track(e);
  if(!motion.matches){
   if(hoveredArm>=0){
    const ha=arms[hoveredArm];
    ha.tap=1;
    spawnBubbles(ha.tipX,ha.tipY,ha.color,6);
   }else{
    pulse=.18;
    squint=1;
    blinkStart=clock;
    spawnBubbles(headX,headY-32,getComputedStyle(document.body).getPropertyValue("--accent").trim(),7);
   }
  }
 });
 canvas.addEventListener('pointerleave',()=>{inside=false;canvas.classList.remove('is-interactive');if(motion.matches)start();});
 const scene=canvas.closest?.('.intro');
 let visible=true;
 function syncScene(){shown=visible&&scene?.style.visibility!=='hidden';start();}
 scene?.addEventListener('scenechange',syncScene);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncScene();}).observe(canvas);
 motion.addEventListener('change',start);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',start));
 start();
})();

// Subtle editorial underwater atmosphere on classic warm-ivory / matte-charcoal canvas
// (Strictly preserves original black & white palette — zero blue/green background washes)
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const bg=document.createElement('canvas');
 bg.id='sea-bg';
 bg.setAttribute('aria-hidden','true');
 document.body.prepend(bg);
 const ctx=bg.getContext('2d');
 if(!ctx)return;
 let vw=0,vh=0,dpr=1,raf=0,visible=true;

 // Graceful, clearly drifting neutral-glass bubbles (~48–90s per screen height)
 const bubbles=Array.from({length:24},(_,i)=>({
  x:((i*137.5)%100)/100,
  y:((i*53.1)%100)/100,
  r:2.1+(i%5)*1.55,
  speed:0.000011+(i%4)*0.0000032,
  drift:0.011+(i%3)*0.004,
  phase:i*0.95,
  alpha:0.20+(i%4)*0.07,
 }));

 // Quiet suspended water motes drifting steadily upward
 const motes=Array.from({length:18},(_,i)=>({
  x:((i*73.1+17)%100)/100,
  y:((i*41.7+11)%100)/100,
  r:0.9+(i%3)*0.45,
  speed:0.0000055+(i%3)*0.0000022,
  phase:i*1.4,
 }));

 // Background silhouette fish cruising horizontally across the viewport (mostly left-to-right)
 const cruisers=[
  {x:0.12,y:0.22,speed:0.000022,dir:1,size:0.78,phase:0.3,amp:11,warm:false,alpha:0.19},
  {x:0.18,y:0.255,speed:0.000020,dir:1,size:0.60,phase:1.1,amp:9,warm:true,alpha:0.21},
  {x:0.62,y:0.46,speed:0.000018,dir:1,size:0.84,phase:2.4,amp:13,warm:false,alpha:0.17},
  {x:0.84,y:0.68,speed:0.000024,dir:-1,size:0.72,phase:3.7,amp:10,warm:false,alpha:0.17},
  {x:0.38,y:0.78,speed:0.000021,dir:1,size:0.88,phase:4.9,amp:12,warm:true,alpha:0.20},
  {x:0.44,y:0.815,speed:0.000019,dir:1,size:0.62,phase:5.6,amp:9,warm:false,alpha:0.16},
  {x:0.74,y:0.33,speed:0.000016,dir:-1,size:0.56,phase:0.9,amp:8,warm:false,alpha:0.15},
 ];

 // Footer seabed reef diorama — kelp & coral live ONLY at the bottom of the page
 const footer=document.querySelector('footer.site-footer');
 const bed=document.createElement('canvas');
 const reef=footer?.appendChild ? bed.getContext('2d') : null;
 if(reef){
  bed.id='reef';bed.setAttribute('aria-hidden','true');footer.appendChild(bed);
 }

 // Minimal editorial silhouette fish (graceful tapered ink-wash silhouette — no cartoon eyes)
 function fish(c,x,y,size,dir,t,dark,alpha,warm){
  c.save();c.translate(x,y);c.scale(dir*size,size);c.rotate(0.06*Math.sin(t*1.25));
  c.globalAlpha=alpha;
  c.fillStyle=warm?(dark?'#d97757':'#b86346'):(dark?'#a9b6ae':'#637069');
  const tail=-16+2.2*Math.sin(t*3.2);
  c.beginPath();
  c.moveTo(10,0);
  c.bezierCurveTo(6,-5.2,-3,-4.8,-8.5,-1.2);
  c.quadraticCurveTo(tail,-6.4,tail-1.5,-5.2);
  c.quadraticCurveTo(tail+3.8,0,tail-1.5,5.2);
  c.quadraticCurveTo(tail,6.4,-8.5,1.2);
  c.bezierCurveTo(-3,4.8,6,5.2,10,0);
  c.closePath();
  c.fill();
  c.restore();
 }

 function drawBed(c,t,dark){
  const h=bed.clientHeight,w=bed.clientWidth;
  if(!w||!h)return;
  const scale=Math.min(w/860,h/240);
  if(bed.width!==Math.round(w*dpr)||bed.height!==Math.round(h*dpr)){
   bed.width=Math.round(w*dpr);bed.height=Math.round(h*dpr);
  }
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);

  // Seamless monochrome warm-parchment / matte-charcoal seabed hill contours
  c.save();c.translate(0,h);
  const hills=dark
   ?['rgba(250,249,245,0.032)','rgba(250,249,245,0.048)','rgba(250,249,245,0.068)']
   :['rgba(20,20,19,0.032)','rgba(20,20,19,0.048)','rgba(20,20,19,0.065)'];
  for(let i=0;i<3;i++){
   c.fillStyle=hills[i];
   const y=-(66-i*21)*scale;
   c.beginPath();c.moveTo(0,y);
   for(let j=0;j<4;j++){
    const d=(j%2?1:-1)*(i===1?-1:1)*scale*17;
    c.bezierCurveTo(w*(j+0.33)/4,y+d,w*(j+0.66)/4,y+d,w*(j+1)/4,y);
   }
   c.lineTo(w,0);c.lineTo(0,0);c.fill();
  }
  c.restore();

  // Lively swaying botanical kelp & seagrass framing both flanks of the seabed
  shore(c,t,dark,scale,h);

  // Delicate fine-art terracotta sea-fan coral branches & quiet pebble texture
  for(const dir of [1,-1]){
   c.save();c.translate(dir===1?0:w,h);c.scale(dir*scale,scale);
   c.lineCap='round';
   function twig(len,n,phase){
    c.save();c.rotate(0.11*Math.sin(phase)+0.042*Math.sin(t*0.78+phase));
    c.lineWidth=1.0+n*1.05;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*0.14,-len*0.56,0,-len);c.stroke();
    if(n){
     c.translate(0,-len);
     for(const sign of [-1,1]){
      c.save();c.rotate(sign*0.48);twig(len*(sign===dir?0.74:0.62),n-1,phase*2+sign);c.restore();
     }
    }
    c.restore();
   }
   c.strokeStyle=dark?'#d97757':'#c96442';c.globalAlpha=dark?0.44:0.48;
   c.save();c.translate(dir===1?124:92,-12);twig(dir===1?34:40,4,dir);c.restore();
   c.strokeStyle=dark?'#9a978e':'#8a857b';c.globalAlpha=dark?0.28:0.30;
   c.save();c.translate(dir===1?192:158,-9);twig(22,3,3);c.restore();
   for(let i=0;i<24;i++){
    const r=1.8+5.2*(1+Math.cos(i*1.9)),x=14+i*11+Math.sin(i*7)*18;
    c.fillStyle=dark?'rgba(250,249,245,0.09)':'rgba(20,20,19,0.075)';
    c.globalAlpha=0.32+0.25*Math.cos(i);
    c.beginPath();c.ellipse(x,-5-(i*17%26),r,r*0.46,0.18*Math.sin(i),0,Math.PI*2);c.fill();
   }
   c.restore();

   // Silhouette fish cruising across the bottom reef
   for(let i=0;i<3;i++){
    const span=w+120;
    const progress=((t*(26+i*5)+(dir===1?0:span*0.5)+i*170)%span);
    const fx=dir===1?progress-60:w+60-progress;
    const fy=h-(132+(i===1?26:-i*8)+8*Math.sin(t*0.85+i*1.7))*scale;
    fish(c,fx,fy,scale*(0.92-i*0.14),dir,t+i,dark,dark?0.34:0.32,i===1);
   }
  }
 }

 let depth=0;
 function updateDepth(){
  const range=(document.documentElement.scrollHeight||vh)-vh;
  depth=range>0?Math.min(1,Math.max(0,(window.scrollY||0)/range)):0;
 }
 window.addEventListener('scroll',updateDepth,{passive:true});
 function resize(){
  dpr=Math.min(1.35,window.devicePixelRatio||1);
  vw=window.innerWidth;vh=window.innerHeight;updateDepth();
  bg.width=Math.round(vw*dpr);bg.height=Math.round(vh*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 resize();
 window.addEventListener('resize',()=>{resize();if(motion.matches)kick();},{passive:true});

 // Lively swaying botanical kelp blades & fern fronds at the bottom seabed ONLY
 function shore(c,t,dark,scale,hBed){
  const ink=dark?'186,196,178':'84,96,86';
  c.save();
  for(const side of [1,-1]){
   c.save();
   c.translate(side===1?0:bed.clientWidth,hBed+3);
   c.scale(side*scale,scale);
   for(let i=0;i<15;i++){
    const phase=i*2.399+side;
    const x=6+i*8.5+Math.sin(i*5)*8;
    const h=(245-i*11)*(0.68+0.32*Math.cos(phase))*(side===1?1:0.86);
    const width=3.5+2.4*Math.cos(phase*3);
    const lean=16+24*Math.sin(phase)+26*Math.sin(t*0.86+phase*0.35);
    const bend=14*Math.cos(phase)+17*Math.sin(t*0.96+phase*0.5);
    c.fillStyle='rgba('+ink+','+(i%3===0?0.18:0.11)+')';
    c.beginPath();c.moveTo(x-width,0);
    c.bezierCurveTo(x+bend-width,-h*0.35,x+lean-bend-width*1.8,-h*0.69,x+lean,-h);
    c.bezierCurveTo(x+lean-bend+width,-h*0.68,x+bend+width*1.4,-h*0.32,x+width,0);
    c.fill();
   }
   for(let j=0;j<3;j++){
    c.save();c.translate(18+j*44,0);
    c.rotate(0.22+j*0.16+0.11*Math.sin(t*0.88+j*1.2+side));
    const h=136-j*24;
    c.strokeStyle=c.fillStyle='rgba('+ink+',0.22)';
    c.lineWidth=1.45;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-22+7*Math.sin(t*0.9+j),-h*0.5,6*Math.sin(t*0.88+j),-h);c.stroke();
    for(let k=1;k<=11;k++){
     const u=k/12;
     const curveX=-40*u*(1-u)+6*u*Math.sin(t*0.88+j);
     c.save();c.translate(curveX,-h*u);
     c.rotate((k%2?1:-1)*(0.92-u*0.38)+0.08*Math.sin(t*1.1+k*0.4));
     c.beginPath();c.ellipse(0,-7.5,4.2-1.8*u,12-3.6*u,0,0,Math.PI*2);c.fill();
     c.restore();
    }
    c.restore();
   }
   c.restore();
  }
  c.restore();
 }

 // Gentle pure warm-ivory sunlight shafts near the surface (zero blue/green tint)
 function shafts(t,dark){
  ctx.save();
  ctx.transform(1,0,-0.32,1,0,0);
  for(const [pos,width] of [[0.20,0.085],[0.36,0.035],[0.49,0.065],[0.88,0.11]]){
   const x=vw*pos+18*Math.sin(t*0.24+pos*9),w=vw*width;
   const g=ctx.createLinearGradient(x-w,0,x+w,0);
   g.addColorStop(0,'rgba(255,250,240,0)');
   g.addColorStop(0.48,dark?'rgba(255,250,240,0.028)':'rgba(255,255,255,0.48)');
   g.addColorStop(1,'rgba(255,250,240,0)');
   ctx.fillStyle=g;ctx.fillRect(x-w,0,w*2,vh);
  }
  ctx.restore();
  const fade=ctx.createLinearGradient(0,0,0,vh*0.68);
  fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent');
  ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;
  ctx.fillRect(0,0,vw,vh);ctx.restore();
 }

 let previous=0;
 function draw(ms){
  if(!visible)return;
  if(!motion.matches&&previous&&ms-previous<30){raf=requestAnimationFrame(draw);return;}
  const elapsed=previous?Math.min(55,ms-previous):0;
  previous=ms;
  const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const reduced=motion.matches;
  const t=reduced?0:ms/1000;
  ctx.clearRect(0,0,vw,vh);

  // Subtle surface sunlight shafts at top (pure neutral ivory, preserves exact #faf9f5 / #141413 background)
  const shaftAlpha=Math.max(0,1-depth*1.15);
  if(shaftAlpha>0.01){
   ctx.save();ctx.globalAlpha=shaftAlpha;shafts(t,dark);ctx.restore();
  }

  // Minimal editorial silhouette fish swimming continuously across the screen (left-to-right & right-to-left)
  if(vw>640){
   for(const f of cruisers){
    if(!reduced){
     f.x+=f.dir*f.speed*elapsed;
     if(f.dir===1&&f.x>1.08)f.x=-0.08;
     if(f.dir===-1&&f.x<-0.08)f.x=1.08;
    }
    const fx=f.x*vw;
    const fy=f.y*vh+Math.sin(t*0.72+f.phase)*f.amp;
    fish(ctx,fx,fy,f.size,f.dir,t+f.phase,dark,f.alpha*(dark?1.05:0.95),f.warm);
   }
  }

  // Footer seabed (kelp, coral & bottom shoal appear ONLY at the bottom of the page)
  if(reef&&(reduced||depth>0.62||bed.getBoundingClientRect?.().top<vh+40))drawBed(reef,t,dark);

  // Suspended underwater motes drifting upward
  ctx.fillStyle=dark?'rgba(250,248,242,0.16)':'rgba(90,86,78,0.13)';
  for(const m of motes){
   if(!reduced){
    m.y-=m.speed*elapsed;
    if(m.y<-0.04){m.y=1.04;m.x=(m.x+0.27)%1;}
   }
   const mx0=(m.x+Math.sin(t*0.28+m.phase)*0.012)*vw;
   const my0=m.y*vh;
   ctx.beginPath();ctx.arc(mx0,my0,m.r,0,Math.PI*2);ctx.fill();
  }

  // Gracefully rising neutral-glass bubbles (clearly alive, calm & refined)
  for(const b of bubbles){
   if(!reduced){
    b.y-=b.speed*elapsed;
    if(b.y<-0.06){b.y=1.06;b.x=(b.x+0.31)%1;}
   }
   const x=(b.x+Math.sin(t*0.38+b.phase)*b.drift)*vw;
   const y=b.y*vh;
   ctx.save();
   ctx.globalAlpha=b.alpha*(dark?0.62:0.76);
   const g=ctx.createRadialGradient(x-b.r*0.32,y-b.r*0.32,0.5,x,y,b.r);
   g.addColorStop(0,dark?'rgba(255,252,246,0.28)':'rgba(255,255,255,0.90)');
   g.addColorStop(0.7,dark?'rgba(250,248,244,0.05)':'rgba(220,214,204,0.08)');
   g.addColorStop(1,dark?'rgba(250,248,244,0.15)':'rgba(150,144,134,0.17)');
   ctx.fillStyle=g;
   ctx.beginPath();ctx.arc(x,y,b.r,0,Math.PI*2);ctx.fill();
   ctx.lineWidth=0.85;
   ctx.strokeStyle=dark?'rgba(250,248,244,0.26)':'rgba(116,110,100,0.22)';
   ctx.stroke();
   ctx.fillStyle=dark?'rgba(255,255,255,0.54)':'rgba(255,255,255,0.92)';
   ctx.beginPath();ctx.arc(x-b.r*0.34,y-b.r*0.34,Math.max(0.65,b.r*0.21),0,Math.PI*2);ctx.fill();
   ctx.restore();
  }

  if(!reduced)raf=requestAnimationFrame(draw);
 }
 const kick=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);};
 window.addEventListener('scroll',()=>{if(motion.matches)kick();},{passive:true});
 document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible)kick();});
 motion.addEventListener('change',kick);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',kick));
 kick();
})();


/* Jelly "duang-duang" elastic squash-and-stretch interaction on hover & tap */
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const CARDS = '.ov-card,.ed-card,.ed-contrast-card,.ed-mem-card,.ed-prompt-card,.ed-scale-row,.ov-flow-node,.ed-arch-diagram .ed-node,.ed-window-strip .ed-win,.ov-harness-list span,.philosophy-toc a,.doc-body details';
  const WIDE = '.ov-how-box,.ov-philosophy-bar,.ed-statement-panel,.ed-manifesto,.ed-matrix-card';

  function duang(el, strength = 1) {
    if (motion.matches || typeof el.animate !== 'function') return;
    const now = performance.now();
    if (strength <= 1 && el._jellyAt && now - el._jellyAt < 420) return;
    el._jellyAt = now;
    const isWide = el.matches(WIDE);
    const s = isWide ? 0.35 * strength : strength;
    const frames = [
      { transform: 'scale3d(1, 1, 1)', offset: 0 },
      { transform: `scale3d(${(1 + 0.020 * s).toFixed(4)}, ${(1 - 0.018 * s).toFixed(4)}, 1)`, offset: 0.32 },
      { transform: `scale3d(${(1 - 0.010 * s).toFixed(4)}, ${(1 + 0.011 * s).toFixed(4)}, 1)`, offset: 0.68 },
      { transform: 'scale3d(1, 1, 1)', offset: 1 },
    ];
    el._jellyAnim?.cancel();
    el._jellyAnim = el.animate(frames, {
      duration: isWide ? 760 : 820,
      easing: 'ease-in-out',
    });
  }

  document.querySelectorAll(`${CARDS},${WIDE}`).forEach((el) => {
    el.addEventListener('pointerenter', () => duang(el, 1));
    el.addEventListener('pointerdown', () => duang(el, 1.35));
  });
})();

// Keep native scrolling, momentum and anchor navigation. Only the opening
// scene settles to a boundary when a short wheel gesture ends between scenes.
(()=>{
 const intro=document.querySelector('.home .intro');
 const overview=document.querySelector('.home #overview');
 if(!intro||!overview||!window.matchMedia||!window.IntersectionObserver)return;
 const nav=document.querySelector('.home .topbar');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const body=document.body;
 const cards=[...overview.querySelectorAll('.ov-block:first-child .ov-card')];
 let height=0,enabled=false,frame=0,timer=0,held=false,previous=0,origin=0,settling=false;
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function paint(){
  frame=0;
  if(!enabled)return;
  const y=Math.max(0,window.scrollY),p=Math.min(1,y/height);
  const out=ease(p/.64),enter=ease((p-.31)/.61);
  cards.forEach((card,i)=>{
   const t=ease((p-.49-i*.05)/.38);
   card.style.opacity=t;
   card.style.translate=t<1?'0 '+(1-t)*26+'px':'';
  });
  intro.style.opacity=1-out;
  intro.style.transform='translateY('+(-24*out)+'px) scale('+(1-.068*out)+')';
  nav.style.opacity=1-ease(p/.32);
  nav.style.transform='translateY('+Math.min(y,96)+'px)';
  const visibility=p>=.64?'hidden':'';
  if(intro.style.visibility!==visibility){
   intro.style.visibility=visibility;
   intro.dispatchEvent(new Event('scenechange'));
  }
  nav.style.visibility=p>=.32?'hidden':'';
  overview.style.opacity=enter;
  overview.style.transform=p<1?'translateY('+(-(height-y)*.83)+'px)':'';
  overview.style.pointerEvents=p<.53?'none':'';
  intro.style.pointerEvents=p>.36?'none':'';
 }
 function measure(){
  clearTimeout(timer);
  body.classList.toggle('diving',!motion.matches);
  height=intro.offsetHeight;
  enabled=!motion.matches&&height>0&&height<=window.innerHeight+2;
  body.classList.toggle('diving',enabled);
  if(!enabled){
   for(const card of cards){card.style.opacity='';card.style.translate='';}
   for(const el of [nav,intro,overview])for(const key of ['opacity','transform','visibility','pointerEvents'])el.style[key]='';
   intro.dispatchEvent(new Event('scenechange'));
  }
  previous=origin=window.scrollY;settling=false;
  paint();
 }
 function settle(){
  const y=window.scrollY;
  if(!enabled||held||y<=0||y>=height||settling)return;
  const target=Math.abs(y-origin)>6?(y>origin?height:0):(y>height*.5?height:0);
  settling=true;
  window.scrollTo({top:target,behavior:'smooth'});
 }
 function scroll(){
  if(!enabled)return;
  if(!frame)frame=requestAnimationFrame(paint);
  const y=window.scrollY;
  if(y<=0||y>=height){origin=y;settling=false;}
  clearTimeout(timer);
  if(y>0&&y<height&&!held&&!settling)timer=setTimeout(settle,145);
  previous=y;
 }
 function interrupt(){if(settling){origin=previous;settling=false;}}
 window.addEventListener('wheel',interrupt,{passive:true});
 window.addEventListener('touchstart',()=>{interrupt();held=true;},{passive:true});
 for(const event of ['touchend','touchcancel'])window.addEventListener(event,()=>{held=false;scroll();},{passive:true});
 window.addEventListener('scroll',scroll,{passive:true});
 window.addEventListener('resize',measure);
 window.addEventListener('pageshow',measure);
 motion.addEventListener('change',measure);
 measure();
 const observe=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
   observe.unobserve(e.target);
   if(!motion.matches&&e.boundingClientRect.top>0)e.target.classList.add('surface-in');
  }
 },{rootMargin:'0px 0px -4% 0px'});
 document.querySelectorAll('.home .ov-block:not(:first-child) .ov-head,.home .ov-card,.home .ov-how-box,.home .ov-philosophy-bar,.home .showcase > *,.home .faq h2,.home .faq details,.home .downloads > *,.home .foot-grid').forEach(el=>{
  if(el.matches('.ov-card')&&window.innerWidth>850)el.style.setProperty('--lag',Array.from(el.parentElement.children).indexOf(el)*85+'ms');
  if(!enabled||!cards.includes(el))observe.observe(el);
 });
})();
