
'use strict';
for(const node of document.querySelectorAll('.tex')){
 katex.render(node.textContent,node,{displayMode:node.classList.contains('display'),throwOnError:false});
}
const $=id=>document.getElementById(id),ticks=[...document.querySelectorAll('.ticks button')];
let ink,blue,green,orange,purple,grid,muted,spring,sheet,field;
function palette(){
 const style=getComputedStyle(document.documentElement);
 [ink,blue,green,orange,purple,grid,muted,spring,sheet,field]=['canvas-ink','blue','v','a','purple','grid','diagram-muted','spring','sheet','field'].map(key=>style.getPropertyValue('--'+key).trim());
}
palette();
$('theme').onclick=()=>{
 const root=document.documentElement;
 root.dataset.mode=root.dataset.mode==='dark'?'light':'dark';
 $('themeLabel').textContent=root.dataset.mode==='dark'?'淺色模式':'深色模式';
 palette();updateLabel("theme",$("themeLabel").textContent);render();
};
function fill(input){
 const pct=(input.value-input.min)/(input.max-input.min)*100;
 input.style.setProperty('--progress',pct+'%');
}
let sceneBounds,drag=null;
function dragScene(e){
 const box=$('scene').getBoundingClientRect(),{E,R,cy,Y}=sceneBounds;
 const x=e.clientX-box.left-E,y=e.clientY-box.top;
 if(e.type==='pointerdown'){
  if(!e.isPrimary||e.button!==0)return;
  const kind=Math.abs(y-Y)<38?'block':Math.hypot(x,y-cy)<R+33?'circle':'';
  if(!kind)return;
  drag={kind,id:e.pointerId,back:q>.5&&q<1};
  $('scene').setPointerCapture(e.pointerId);
 }
 if(!drag||drag.id!==e.pointerId)return;
 let phase;
 if(drag.kind==='circle'){
  if(Math.hypot(x,y-cy)<3)return;
  phase=(Math.atan2(cy-y,x)/tau+1)%1;
 }else{
  phase=Math.acos(Math.min(1,Math.max(-1,x/R)))/tau;
  if(drag.back)phase=1-phase;
 }
 if(Math.abs(phase*4-Math.round(phase*4))<.035)phase=Math.round(phase*4)/4;
 seek(phase);
}
$('scene').onpointerdown=dragScene;
$('scene').onpointermove=dragScene;
$('scene').onlostpointercapture=()=>{drag=null};
function updateLabel(id,label){
 $(id).title=label;$(id).setAttribute('aria-label',label);
 $(id).querySelector("span").textContent=label;
}
$('noteJump').onclick=()=>{stop();$('notes').showModal()};
$('close').onclick=()=>$('notes').close();
$('notes').addEventListener('click',e=>{
 if(e.target!==$('notes'))return;
 const r=$('notes').getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('notes').close();
});
function setPanel(visible){
 $('settings').hidden=!visible;
 $('settingsButton').setAttribute('aria-expanded',visible);
 updateLabel('settingsButton',visible?'收合參數':'顯示參數');
}
$('settingsButton').onclick=()=>setPanel($('settings').hidden);
let fallback=false,wasVisible=true;
function isFull(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
function showMode(){
 const on=isFull()||fallback;
 document.body.classList.toggle('max',on);
 updateLabel('full',on?'還原畫面':'全螢幕');
}
function localFocus(enabled){
 if(enabled){wasVisible=!$('settings').hidden;setPanel(false)}
 else setPanel(wasVisible);
 fallback=enabled;showMode();
 if(enabled){
  window.scrollTo(0,0);
  $('notice').hidden=false;
  clearTimeout(localFocus.timer);
  localFocus.timer=setTimeout(()=>$('notice').hidden=true,3200);
 }else $('notice').hidden=true;
}
$('full').onclick=async()=>{
 const root=document.documentElement;
 if(fallback){localFocus(false);return}
 try{
  if(isFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  showMode();
 }catch(err){if(!isFull())localFocus(true)}
};
document.addEventListener('fullscreenchange',showMode);
document.addEventListener('webkitfullscreenchange',showMode);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fallback&&!$('notes').open)localFocus(false)});


const pi=Math.PI, tau=2*pi;
let q=0,playing=false,frameId=0,last=0,plotBounds;
const fmt=(n,d=2)=>Math.abs(n)<1e-9?'0':(n>0?'+':'−')+Math.abs(n).toFixed(d);
function model(){
 const A=+$('A').value,m=+$('m').value,k=+$('k').value;
 const p={amplitude:A,m,k,velocity:$('vel').checked,acceleration:$('acc').checked,
          force:$('force').checked,trail:$('dots').checked};
 const z=PhysicsModel.state(p,q*tau/Math.sqrt(k/m));
 return {...z,p,A,m,k,w:z.omega,T:z.period,s:Math.sin(z.theta),c:Math.cos(z.theta),F:z.force};
}
function surface(id){
 const el=$(id),W=el.clientWidth,H=el.clientHeight,d=Math.min(3,window.devicePixelRatio||1);
 if(el.width!==Math.round(W*d)||el.height!==Math.round(H*d)){el.width=Math.round(W*d);el.height=Math.round(H*d)}
 const ctx=el.getContext('2d');
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
 ctx.lineJoin='round';ctx.lineCap='round';
 function line(x,y,u,v,color=grid,w=1,dash=[]){
  ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();ctx.setLineDash([]);
 }
 function text(label,x,y,color=ink,size=16,align='center',weight=550){
  ctx.font=weight+' '+size+'px system-ui,"Microsoft JhengHei",sans-serif';ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(label,x,y);
 }
 function dot(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill()}
 // Scale in CSS pixels. The canvas transform already accounts for pixel density.
 const weight=Math.max(5.5,Math.min(8,Math.min(W,H)*.014));
 function arrow(x,y,dx,dy,color){
  const L=Math.hypot(dx,dy);
  if(L<1e-8){dot(x,y,weight*.68,color);return}
  // Keep the tip at the physical endpoint, tapering the head on short vectors.
  const head=Math.min(2.55*weight,L*.68);
  const wing=Math.min(1.25*weight,head*.63);
  const shaft=Math.min(weight/2,wing*.48);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(dy,dx));
  ctx.beginPath();
  ctx.moveTo(0,-shaft);
  ctx.lineTo(L-head,-shaft);
  ctx.lineTo(L-head,-wing);
  ctx.lineTo(L,0);
  ctx.lineTo(L-head,wing);
  ctx.lineTo(L-head,shaft);
  ctx.lineTo(0,shaft);
  ctx.closePath();
  ctx.strokeStyle=field;ctx.lineWidth=Math.min(2.5,shaft);ctx.stroke();
  ctx.fillStyle=color;ctx.fill();
  ctx.restore();
 }
 function rect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 return {W,H,ctx,line,text,dot,arrow,rect};
}
function plot({A,w,T}){
 const {W,H,ctx,line,text,dot}=surface('plot'),small=W<520;
 const left=small?80:98,right=W-26,h=(H-34)/3,at=z=>left+z*(right-left);
 const curveWidth=Math.max(4.2,Math.min(6,Math.min(W,H*1.5)*.0085));
 const marker=curveWidth*.85+2,large=W>=620&&H>=360;
 if(plotBounds?.left!==left||plotBounds?.right!==right){
  const timeline=$('scrub').parentElement;
  timeline.style.setProperty('--axis-left',left+'px');
  timeline.style.setProperty('--axis-right',(W-right)+'px');
 }
 plotBounds={left,right};
 const series=[['x (m)',blue,A,z=>Math.cos(tau*z)],['v (m/s)',green,A*w,z=>-Math.sin(tau*z)],['a (m/s²)',orange,A*w*w,z=>-Math.cos(tau*z)]];
 for(let i=0;i<=4;i++){
  const X=at(i/4);line(X,8,X,H-30,grid,1,[5,6]);text(['0','¼T','½T','¾T','T'][i],X,H-15,ink,large?17:15,'center',650);
 }
 line(at(q),6,at(q),H-30,muted,2);
 series.forEach(([label,color,max,fn],j)=>{
  const mid=h*(j+.5)+4,amp=Math.min(h*.36,h*.5-9);
  text(label,10,mid,color,large?18:small?14:16,'left',700);
  const n=Number(max.toPrecision(3)),size=large?16:small?13:14;
  text(n,left-12,mid-amp,muted,size,'right');text('−'+n,left-12,mid+amp,muted,size,'right');
  line(left,mid,right,mid,grid,1.3);ctx.beginPath();
  for(let i=0;i<=240;i++){const p=i/240;ctx.lineTo(at(p),mid-amp*fn(p))}
  ctx.strokeStyle=color;ctx.lineWidth=curveWidth;ctx.stroke();
  const y=mid-amp*fn(q);
  if(j===0){
   const span=Math.min(.135,99/(right-left)),a=Math.max(0,q-span),b=Math.min(1,q+span);
   const dy=amp*tau*Math.sin(tau*q);
   const ya=y+dy*(a-q),yb=y+dy*(b-q);
   ctx.save();
   ctx.beginPath();ctx.rect(left-2,4,right-left+4,h);ctx.clip();
   const dash=[9,8],tangent=curveWidth*.78;
   line(at(a),ya,at(b),yb,sheet,tangent+2.5,dash);
   line(at(a),ya,at(b),yb,green,tangent,dash);
   ctx.restore();
  }
  dot(at(q),y,marker+2.5,sheet);dot(at(q),y,marker,color);
 });
}
function render(){
 const z=model(),{A,m,k,T,w,c,s,x,v,a,F}=z;
 sceneBounds=drawSpringScene(surface('scene'),z.p,z,
  {ink,blue,green,orange,purple,grid,muted,spring,field},Number($('A').max));
 plot(z);
 for(const key of ['x','v','a','F'])$(key).textContent=fmt(z[key],Math.abs(z[key])<.0005?4:Math.abs(z[key])<.01?3:2);
 $('time').textContent='t = '+(T*q).toFixed(2)+' s　／　'+Number(q.toFixed(3))+' T';
 $('scrub').value=Math.round(1000*q);fill($('scrub'));
 $('scrub').setAttribute('aria-valuetext',(q*T).toFixed(2)+' 秒，'+(q*100).toFixed(1)+'% 週期');
 ticks.forEach((b,i)=>b.setAttribute('aria-pressed',Math.abs(q-i/4)<1e-8));
 const message=Math.abs(c)<1e-8?'向'+(s>0?'左':'右')+'通過平衡點 ｜ 速率最大，加速度為零。':
 Math.abs(s)<1e-8?(c>0?'右':'左')+'端 ｜ 速度為零，加速度向'+(c>0?'左':'右')+'，量值最大。':
 '平衡點'+(c>0?'右':'左')+'側 ｜ 向'+(s>0?'左':'右')+'，加速度向'+(c>0?'左':'右')+'，速率'+(c*s>0?'增加':'減少')+'。';
 if($('status').textContent!==message)$('status').textContent=message;
}
function settings(){
 const {A,m,k,T}=model();
 $('Ao').textContent=A.toFixed(2)+' m';$('mo').textContent=m.toFixed(2)+' kg';$('ko').textContent=k+' N/m';
 $('period').textContent=T.toFixed(2);$('freq').textContent=(1/T).toFixed(2);
 $('ratio').textContent=(T/pi).toFixed(2)+' 倍';
 for(const id of ['A','m','k'])fill($(id));
 render();
}
function stop(){
 playing=false;cancelAnimationFrame(frameId);$('play').textContent=q===1?'▶ 重播':'▶ 播放';
}
function seek(t){q=Math.max(0,Math.min(1,t));stop();render()}
function advance(now){
 if(!playing)return;
 q+=(now-last)/1000*Number($('rate').value)/model().T;last=now;
 if(q>=1){if($('loop').checked)q%=1;else return seek(1)}
 render();frameId=requestAnimationFrame(advance);
}
$('play').onclick=()=>{
 if(playing){stop();return}
 if(q===1)q=0;
 playing=true;last=performance.now();$('play').textContent='Ⅱ 暫停';frameId=requestAnimationFrame(advance);
};
$('start').onclick=()=>seek(0);
$('scrub').oninput=e=>seek(Number(e.target.value)/1000);
ticks.forEach((b,i)=>b.onclick=()=>seek(i/4));
function params(A,m,k){
 $('A').value=A;$('m').value=m;$('k').value=k;
 q=0;stop();settings();
}
$('reset').onclick=()=>params(.2,1,4);
document.querySelectorAll('[data-test]').forEach((b,i)=>b.onclick=()=>params(...[[.1,1,4],[.2,4,4],[.2,1,16]][i]));
for(const id of ['A','m','k'])$(id).oninput=()=>{stop();settings()};
for(const id of ['vel','acc','force','dots'])$(id).onchange=settings;
function selectPlot(e){const {left,right}=plotBounds;seek(Math.round(1000*(e.clientX-$('plot').getBoundingClientRect().left-left)/(right-left))/1000)}
$('plot').onpointerdown=e=>{$('plot').setPointerCapture(e.pointerId);selectPlot(e)};
$('plot').onpointermove=e=>{if($('plot').hasPointerCapture(e.pointerId))selectPlot(e)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('resize',render);
settings();new ResizeObserver(()=>render()).observe(document.querySelector('.views'));
