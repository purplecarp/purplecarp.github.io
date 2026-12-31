const {test}=require('node:test');
const assert=require('node:assert/strict');
const model=require('../simulations/spring-shm/model.js');
const draw=require('../simulations/spring-shm/scene.js');
const defaults={amplitude:.2,k:4,m:1,velocity:true,acceleration:true,force:true,trail:true};
const ctx=new Proxy({}, {get:(target,key)=>target[key]??(()=>{})});
function vectors(params,phase=0,W=800,H=450){
 const p={...defaults,...params},arrows={};
 const state=model.state(p,phase*model.state(p,0).period);
 draw({W,H,ctx,text(){},line(){},dot(){},rect(){},arrow(x,y,dx,dy,color,label){arrows[label]={x,y,dx,dy};}},p,state,{},.30);
 return arrows;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('spring arrows: doubling k doubles force and acceleration at the same phase',()=>{
 for(const phase of [0,.125,.5,.625]){
  const first=vectors({k:5},phase),second=vectors({k:10},phase);
  for(const label of ['F','aₓ','a']){near(second[label].dx,2*first[label].dx);near(second[label].dy,2*first[label].dy);}
 }
});
test('spring arrows: doubling mass halves acceleration and preserves force',()=>{
 for(const phase of [0,.125,.5,.625]){
  const first=vectors({m:2},phase),second=vectors({m:4},phase);
  near(second.F.dx,first.F.dx);
  for(const label of ['aₓ','a']){near(second[label].dx,first[label].dx/2);near(second[label].dy,first[label].dy/2);}
 }
});
test('spring arrows: circle and block agree throughout the amplitude slider range',()=>{
 for(const [W,H] of [[800,450],[500,315],[749,334],[341,327],[377,267]]){
  for(const {k,m} of [{k:4,m:1},{k:1,m:4},{k:24,m:.25}]){
   for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
    const base=vectors({k,m,amplitude:.05},phase,W,H);
    for(let i=5;i<=30;i++){
     const arrows=vectors({k,m,amplitude:i/100},phase,W,H);
     near(arrows.a.dx,arrows['aₓ'].dx);
     near(arrows.v.dx,arrows['vₓ'].dx);
     for(const [label,{x,y,dx,dy}] of Object.entries(arrows)){
      near(dx,base[label].dx*i/5);
      near(dy,base[label].dy*i/5);
      assert.ok(x+dx>=0 && x+dx<=W && y+dy>=0 && y+dy<=H,label+' outside canvas');
     }
    }
   }
  }
 }
});
test('spring arrows: default acceleration is visible and vanishes at equilibrium',()=>{
 assert.ok(Math.abs(vectors({})['aₓ'].dx)>=48);
 for(const phase of [.25,.75])near(vectors({},phase)['aₓ'].dx,0);
});
