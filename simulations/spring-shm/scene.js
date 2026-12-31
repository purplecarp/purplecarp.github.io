'use strict';
function drawSpringScene(surface,p,state,colors,maxAmplitude){
 const {W,H,ctx,line,text,dot,arrow,rect}=surface;
 const {ink,blue,green,orange,purple,grid,muted,spring}=colors;
 const {period:T,t,omega,theta,v,circleVY,a,circleAY,force}=state;
 const A=p.amplitude,c=Math.cos(theta),s=Math.sin(theta),tau=2*Math.PI,small=W<480;
 const E=W*.515,wall=small?17:25,half=small?19:25;
 // Keep the same projection scale when vectors or trails are toggled.
 const Y=H-110,free=Y-46;
 const cy=free*.5;
 const maxWidth=Math.min(W*.39,E-wall-half-42,W-E-half-22);
 // Leave room for the wide tangent arrowhead above and below the circle.
 const margin=Math.max(11,Math.min(16,Math.min(W,H)*.028));
 const reach=Math.max(14,Math.min(maxWidth,cy-margin)),R=reach*A/maxAmplitude;
 const px=E+R*c,py=cy-R*s,font=small?15:W>=620?18:16;

 // Fit the full slider range once. A tangent needs clearance beyond the circle,
 // whereas centripetal acceleration points inward and can cross the center.
 const lengthScale=reach/maxAmplitude;
 const tangentRoom=Math.sqrt(Math.max(0,(cy-5)**2-reach**2));
 const vScale=Math.min(W*.14,tangentRoom)/(maxAmplitude*omega);
 const aScale=lengthScale/Math.max(5,omega**2/2);
 const fScale=lengthScale/Math.max(6,p.k/1.8);
 const vx=v*vScale,vy=-circleVY*vScale;
 const ax=a*aScale,ay=-circleAY*aScale;
 text('向右為正',W-15,20,muted,small?13:16,'right');

 line(E-reach-12,cy,E+reach+12,cy,grid);line(E,cy-reach-8,E,cy+reach+8,grid);
 ctx.beginPath();ctx.arc(E,cy,R,0,tau);ctx.lineWidth=2.5;ctx.strokeStyle=muted;ctx.stroke();
 line(E,cy,px,py,blue,2.4);dot(E,cy,3.5,ink);
 line(px,py,px,Y,blue,2.5,[6,6]);
 const rail=Y+23;
 if(p.trail){
  for(let i=0;i<=Math.floor(t/.05+1e-8);i++){
   const b=tau*i*.05/T,X=E+R*Math.cos(b);dot(X,rail+10,2,blue);
   dot(X,cy-R*Math.sin(b),2,blue);
  }
 }
 // Leave the tips of short vectors visible at small amplitudes.
 const pointSize=Math.min(small?8:9,R*.32);
 dot(px,py,pointSize,blue);
 if(p.velocity){
  if(Math.abs(s*c)>.02){
   line(px,py,px+vx,py,green,2.2,[5,4]);
   line(px+vx,py,px+vx,py+vy,green,1.7,[4,5]);
  }
  arrow(px,py,vx,vy,green,'v');
 }
 if(p.acceleration)arrow(px,py,ax,ay,orange,'a');
 const center=Math.min(pointSize,p.velocity?Math.hypot(vx,vy)*.29:Infinity,
  p.acceleration?Math.hypot(ax,ay)*.29:Infinity);
 if(center>3){
  dot(px,py,center+1.5,colors.field);
  dot(px,py,center,blue);
 }
 text('等速圓周運動',12,19,blue,small?13:16,'left',650);

 line(E-R,Y-32,E-R,rail+16,grid,1.4,[4,5]);line(E+R,Y-32,E+R,rail+16,grid,1.4,[4,5]);
 line(E,Y-39,E,rail+16,muted,1.6,[4,4]);
 rect(wall-9,Y-35,10,59,2,'#93aabe');
 for(let i=0;i<6;i++)line(wall-8,Y-26+i*9,wall,Y-33+i*9,'#667f96',1.2);
 rect(wall-9,rail,W-wall-8,6,3,'#9cb3c6');
 line(wall,rail,W-18,rail,ink,1.8);
 const end=px-half,L=end-wall,lead=Math.min(13,L*.12),coil=(L-lead*2)/13;
 line(wall,Y,wall+lead,Y,ink,2.3);line(end-lead,Y,end,Y,ink,2.3);
 ctx.beginPath();ctx.moveTo(wall+lead,Y);
 for(let i=0;i<13;i++){
  const X=wall+lead+coil*i;
  ctx.bezierCurveTo(X+coil*.42,Y-17,X+coil*1.15,Y-17,X+coil*.65,Y);
  ctx.bezierCurveTo(X+coil*.12,Y+17,X+coil*.56,Y+17,X+coil,Y);
 }
 ctx.strokeStyle=spring;ctx.lineWidth=small?1.8:2.55;ctx.stroke();
 rect(px-half,Y-22,2*half,45,6,'#124579');rect(px-half+1,Y-22,2*half-2,40,5,'#236cb8');
 line(px-half+5,Y-19,px+half-5,Y-19,'#71a7df',2);
 text('m',px,Y-2,'white',20,'center',700);
 const marks=rail+15;
 for(const [pos,label] of [[E-R,'−A'],[E,'0'],[E+R,'+A']]){
  line(pos,marks-5,pos,marks+2,ink,1.6);
  text(label,pos,marks+13,ink,font,R<25&&pos!==E?(pos<E?'right':'left'):'center',650);
 }
 text('x',W-20,marks+12,ink,16);
 const row=(y,dx,key,color)=>{
  arrow(px,y,dx,0,color,key==='F'?key:key+'ₓ');
  const zero=Math.abs(dx)<1e-8;
  text(zero?key+' = 0':key,px+(dx<0?12:-12),y,color,font+1,dx<0?'left':'right',750);
 };
 if(p.velocity)row(Y-42,vx,'v',green);
 if(p.acceleration)row(rail+49,ax,'a',orange);
 if(p.force)row(rail+74,force*fScale,'F',purple);
 return {E,R,cy,Y};
}
if(typeof module!=='undefined')module.exports=drawSpringScene;
