(() => {
 const M=PhysicsModel,C=LessonColors,experiment=new M.Experiment();
 const color=lambda=>lambda<380?'#b69cff':lambda<490?'#72aaff':lambda<570?'#83dfac':lambda<620?'#efdb72':'#ff8f9e';
 function draw(a,s){
  const W=a.width,H=a.height,p=a.p,sx=W*.16,sy=H*.2,ex=W*.46;
  const metalY=Math.min(H*.74,H-(a.large?116:104)),ey=metalY-5;
  a.text(p.mode==='all'?'所有波段：200–800 nm':p.mode==='white'?'白光：380–750 nm':`單色光：${p.wavelength} nm`,16,30,C.ink,W<500?20:24);
  a.ctx.fillStyle='#718aa4';a.ctx.fillRect(sx-24,sy-15,48,30);a.text('光源',sx,sy+43,C.ink,20,'center');
  a.line(sx,sy,ex,ey,'#354a61',2,[6,6]);
  for(const photon of s.photons){const progress=(s.t-photon.born)/.45;a.dot(sx+(ex-sx)*progress,sy+(ey-sy)*progress,5,color(photon.lambda));}
  a.ctx.fillStyle='#b3bec9';a.ctx.fillRect(W*.22,metalY,W*.6,23);a.text(`${p.metal}：φ = ${s.phi.toFixed(2)} eV`,W*.52,metalY+54,C.ink,W<500?18:24,'center');
  const emitted=s.activeElectrons;
  for(const e of emitted){const age=s.t-e.emittedAt;const velocity=55*Math.sqrt(e.energy),angle=-Math.PI/2+(((e.index*.31)%1)-.5)*.7,x=ex+Math.cos(angle)*velocity*age,y=metalY-5+Math.sin(angle)*velocity*age;if(y>45)a.dot(x,y,5,C.blue);}
  a.text(s.emitting?'光子能量足夠：可產生光電子':p.intensity===0?'光源關閉：停止發射新光子':'光子能量不足：無光電子',W/2,H-14,s.emitting?C.green:C.red,W<500?16:21,'center');
 }
 // A second view of the same launch and impact events as the close-up.
 function apparatus(a,s){
  const c=a.ctx,{flight,wire,current}=M.tubeState(s.activeElectrons,s.t);
  const scale=Math.min(a.width/480,a.height/338);
  c.save();
  c.translate((a.width-480*scale)/2,(a.height-338*scale)/2);
  c.scale(scale,scale);
  const ink='#e2eef9',electron='#66caff',copper='#ffbc77',lead='#849eb6';
  const label=(text,x,y,color=ink,size=17)=>a.text(text,x,y,color,size,'center');
  function gradient(x1,y1,x2,y2,...colors){
   const fill=c.createLinearGradient(x1,y1,x2,y2);
   colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
   return fill;
  }
  function box(x,y,w,h,r,fill,stroke){
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
   if(stroke){c.lineWidth=1.6;c.strokeStyle=stroke;c.stroke();}
  }
  function charge(x,y,r){
   a.dot(x,y,r,electron);
   a.line(x-r*.48,y,x+r*.48,y,'#0a3657',1.7);
  }
  // Wire paths run from the anode to + and from − to the photocathode.
  function drawLead(points){
   const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
   const length=lengths.reduce((sum,d)=>sum+d,0);
   for(let i=0;i<lengths.length;i++)a.line(...points[i],...points[i+1],lead,4);
   for(const progress of wire){
    let distance=progress*length;
    for(let i=0;i<lengths.length;i++){
     if(distance<=lengths[i]){
      const [x,y]=points[i],[u,v]=points[i+1],f=distance/lengths[i];
      charge(x+(u-x)*f,y+(v-y)*f,4.5);
      break;
     }
     distance-=lengths[i];
    }
   }
  }
  drawLead([[390,145],[459,145],[459,282],[211,282]]);
  drawLead([[189,282],[21,282],[21,145],[90,145]]);
  if(current){
   a.arrow(36,257,0,-32,electron);
   a.arrow(444,225,0,32,electron);
  }

  // Evacuated glass envelope and the two metal electrodes.
  box(40,76,400,142,68,gradient(0,76,0,218,'#34617e','#152e44','#112538','#24465f'),'#7bb2ce');
  a.line(108,82,372,82,'#91cce0',2);
  a.line(118,212,362,212,'#46718a',1.5);
  label('真空光電管',86,48,'#a8d9ef');
  a.line(86,56,86,78,'#79abc4',1.5);
  for(const x of [90,390]){
   a.line(x,145,x===90?40:440,145,lead,5);
   box(x-9,98,18,94,5,gradient(x-9,0,x+9,0,'#697f96','#eff6ff','#829bb3'));
  }
  a.line(99,101,99,189,copper,3);
  a.line(381,101,381,189,'#91dfcb',3);
  label('− '+a.p.metal+' 金屬板',112,246,copper);
  label('＋ 收集極',368,246,'#91dfcb');

  // Each incoming photon and its photoelectron share an impact position.
  const impact=index=>110+68*((index*.381966)%1);
  const beam=color(a.p.wavelength),tint=a.p.mode==='laser'?beam:'#ecf5ff';
  if(a.p.intensity){
   const light=gradient(225,49,99,145,tint+'66',tint+'12');
   c.save();c.globalAlpha=Math.sqrt(a.p.intensity/100);
   c.beginPath();c.moveTo(225,49);c.lineTo(99,104);c.lineTo(99,184);c.closePath();
   c.fillStyle=light;c.fill();c.restore();
  }
  c.save();c.translate(225,49);c.rotate(-.65);
  box(0,-13,51,26,5,gradient(0,-13,0,13,'#c2d6e5','#718ba4','#384f68'));
  box(-3,-16,9,32,3,a.p.intensity?tint:'#556d83');
  for(const x of [32,38,44])a.line(x,-8,x,8,'#334c62',2);
  c.restore();
  label(a.p.intensity?'入射光 · '+a.p.intensity+'%':'光源關閉',367,39,tint);
  for(const photon of s.photons){
   const f=(s.t-photon.born)/(photon.emittedAt-photon.born),y=impact(photon.index);
   const x=225-126*f,py=49+(y-49)*f,hue=color(photon.lambda);
   a.line(x+8,py-(y-49)*.064,x,py,hue,2.5);
   a.dot(x,py,4.8,hue);a.dot(x,py,1.8,'#ffffff');
  }
  for(const e of flight){
   const y=impact(e.index);
   if(e.age<.09)a.dot(100,y,10-e.age*60,'#ffe3a183');
   charge(100+280*e.x,y,6.3);
  }
  if(flight.length){
   label('光電子',218,203,electron,16);
   a.arrow(263,197,53,0,electron);
  }else if(!s.emitting){
   label('無光電子逸出',240,203,C.ink,16);
  }

  // A longer battery plate is positive. The meter has a relative scale only.
  a.line(189,268,189,296,'#c2d6e5',5);a.line(211,260,211,304,'#c2d6e5',4);
  label('−',171,272,ink,20);label('+',230,272,ink,20);
  label('直流電源',200,329);
  a.dot(343,282,29,lead);a.dot(343,282,26,'#e5eff5');
  for(let i=0;i<=6;i++){
   const theta=-2.47+i*.3;
   a.line(343+17*Math.cos(theta),287+17*Math.sin(theta),343+21*Math.cos(theta),287+21*Math.sin(theta),'#34526a',1.6);
  }
  const angle=-2.47+1.8*current;
  a.line(343,287,343+20*Math.cos(angle),287+20*Math.sin(angle),'#c54339',2.8);
  a.dot(343,287,3,'#263d51');label('A',343,303,'#253e51',13);
  label(current?'電流計 · 有光電流':'電流計 · 無光電流',350,329,current?C.green:ink,16);
  c.restore();
 }
 // Approximate visible-light colors; use the lesson's 380–750 nm spectrum.
 function pointColor(lambda){
  if(lambda<380||lambda>750)return '#000000';
  let r=0,g=0,b=0;
  if(lambda<440){r=(440-lambda)/60;b=1;}
  else if(lambda<490){g=(lambda-440)/50;b=1;}
  else if(lambda<510){g=1;b=(510-lambda)/20;}
  else if(lambda<580){r=(lambda-510)/70;g=1;}
  else if(lambda<645){r=1;g=(645-lambda)/65;}
  else r=1;
  return '#'+[r,g,b].map(v=>Math.round(255*v).toString(16).padStart(2,'0')).join('');
 }
 function chart(a,s){
  const series=[];
  if(a.p.theory){const f=s.threshold;series.push({color:C.red,dash:[7,6],data:[{x:0,y:-s.phi},{x:f,y:0}]},{color:C.green,data:[{x:f,y:0},{x:1600,y:M.H*1600e12-s.phi}]});}
  const points=s.data.map(e=>({x:e.frequency,y:e.energy,color:pointColor(e.lambda),stroke:e.lambda<380||e.lambda>750?C.ink:undefined}));
  for(const r of a.records)if(r.metal===a.p.metal)points.push({x:r.frequency,y:r.maxKE,color:pointColor(r.wavelength),radius:7,stroke:C.ink});
  a.graph({xmax:1600,ymin:-6,ymax:5,xlabel:'光頻率 f (THz)',ylabel:'電子動能 (eV)',series,points});
 }
 window.lesson=new Classroom({title:'光電效應模擬器',defaults:{wavelength:250,intensity:60,metal:'Cs',mode:'laser',theory:false,speed:1},
 controlsHelp:'播放中可即時調整光強度與單色光波長，時間與已有數據會保留。切換光源模式或金屬會回到起點。',
 controls:[{key:'mode',label:'光源模式',type:'select',options:[['laser','單色光'],['white','白光（380–750 nm）'],['all','所有波段（200–800 nm）']]},{key:'wavelength',label:'波長 λ',min:200,max:800,step:1,unit:'nm',live:true,disabled:p=>p.mode!=='laser'},{key:'intensity',label:'光強度',min:0,max:100,step:1,unit:'%',live:true},{key:'metal',label:'金屬（功函數 φ）',type:'select',clearRecords:true,options:Object.entries(M.metals).map(([key,value])=>[key,`${key}：${value.toFixed(2)} eV`])},{key:'theory',label:'最大動能理論線',type:'check',display:true}],
 state:(p,t)=>({...M.state(p,t),...experiment.update(p,t)}),onReset:()=>experiment.reset(),duration:()=>12,infinitePlayback:true,views:[{label:'光電子演示',draw}],
 comparisonLayout:'side',comparisonTitle:'實驗裝置與動能對照',
 comparisonViews:[
  {label:'動能－頻率圖｜點色代表波長，黑點為不可見光，外框大點為記錄的 Kmax',draw:chart},
  {label:'真空光電管｜彩色光點是光子，藍色負號是電子',draw:apparatus}
 ],
 metrics:(p,s)=>[['入射光子能量',p.mode!=='laser'?`${s.minEnergy.toFixed(2)}–${s.energy.toFixed(2)}`:s.energy.toFixed(2),'eV'],['功函數 φ',s.phi.toFixed(2),'eV'],['最大動能 Kmax',s.maxKE.toFixed(2),'eV（有入射光時）'],['截止頻率',s.threshold.toFixed(0),'THz']],
 note:()=> '無限播放；數據保留產生時的波長與動能，重播開始新一輪實驗。粒子數量與飛行時間為示意；動能由 hf − φ 計算。強度改變不影響最大動能。',
 actions:[{label:'記錄本次最大動能',disabled:a=>a.p.mode!=='laser'||!a.state.emitting,run:a=>{const s=a.state;if(a.p.mode==='laser'&&s.emitting){a.records.push({metal:a.p.metal,wavelength:a.p.wavelength,intensity:a.p.intensity,frequency:s.frequency,maxKE:s.maxKE});if(a.records.length>100)a.records.shift();}}},{label:'清空已記錄數據',run:a=>{a.records=[];experiment.clearData(a.time);}}],
 presets:[{label:'① 短波長，觀察出射',values:{},question:'把光強度降低，單顆光子的能量會變小嗎？',answer:'不會。相同波長的光子能量不變，強度主要影響數量。'},
 {label:'② 只增加光強度',values:{intensity:100},question:'強度增加後，最大動能會增加嗎？',answer:'光子與光電子數量增加，但 Kmax 不變。'},
 {label:'③ 長波長也加強光',values:{wavelength:700,intensity:100},question:'光子能量低於功函數，增加強度能打出電子嗎？',answer:'理想單光子光電效應中不能；必須提高頻率，使 hf 超過功函數。'}]});
})();
