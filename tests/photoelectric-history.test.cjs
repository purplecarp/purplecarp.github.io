
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../simulations/photoelectric-effect/model.js');
const defaults={metal:'Cs',mode:'laser',wavelength:250,intensity:60};
test('the tube accelerates a photoelectron toward the collector before the meter responds',()=>{
 const e={index:1,energy:1,emittedAt:1};
 const at=t=>M.tubeState([e],t);
 assert.equal(at(.9).flight.length,0);
 assert.equal(at(1).flight[0].x,0);
 assert.ok(at(1.4).flight[0].x>2*at(1.2).flight[0].x);
 assert.equal(at(1.4).current,0);
 assert.ok(at(1.5).flight.length);
 assert.equal(at(1.7).flight.length,0);
 assert.ok(at(1.7).current>0);
 assert.ok(at(1.9).wire[0]>at(1.7).wire[0]);
 assert.equal(at(2.7).current,0);
});
test('tube and meter follow the experiment even after clearing data, switching off or rewinding',()=>{
 const ex=new M.Experiment(),p={...defaults};
 const tube=t=>M.tubeState(ex.update(p,t).activeElectrons,t);
 const bright=tube(3);
 assert.ok(bright.flight.length>0&&bright.current>0);
 ex.clearData(3);p.intensity=0;
 assert.deepEqual(tube(3),bright);
 assert.ok(tube(3.5).current>0);
 assert.deepEqual(tube(6),{flight:[],wire:[],current:0});
 assert.deepEqual(tube(3),bright);
 p.wavelength=700;p.intensity=100;tube(3);
 assert.deepEqual(tube(6),{flight:[],wire:[],current:0});
 p.wavelength=250;tube(6);
 assert.ok(tube(9).current>bright.current);
});
test('wavelength changes preserve old photons, electron energies and graph point colors',()=>{
 let config;
 vm.runInNewContext(fs.readFileSync(require.resolve('../simulations/photoelectric-effect/lesson.js'),'utf8'),{
  PhysicsModel:M,LessonColors:{ink:'outline'},window:{},Classroom:function(c){config=c;}
 });
 const p={...defaults};config.state(p,0);
 const old=config.state(p,2),frozen=JSON.parse(JSON.stringify(old.data));
 let plotted;const a={p,time:2,records:[],graph:g=>plotted=g};
 config.comparisonViews[0].draw(a,old);const originalPoints=JSON.parse(JSON.stringify(plotted.points));
 p.wavelength=450;
 const changed=config.state(p,2);
 assert.deepEqual(JSON.parse(JSON.stringify(changed.data)),frozen);
 assert.deepEqual(changed.photons,old.photons);
 const next=config.state(p,4);
 assert.deepEqual(JSON.parse(JSON.stringify(next.data.slice(0,frozen.length))),frozen);
 assert.ok(next.data.some(e=>e.lambda===450));
 config.comparisonViews[0].draw(a,next);
 assert.deepEqual(JSON.parse(JSON.stringify(plotted.points.slice(0,frozen.length))),originalPoints);
 assert.ok(plotted.points.some(e=>e.color!=='#000000'));
 p.wavelength=700;config.state(p,4);
 const drained=config.state(p,5),later=config.state(p,7);
 assert.deepEqual(later.data,drained.data);
 p.wavelength=250;config.state(p,7);assert.ok(config.state(p,8).data.length>later.data.length);
});
test('new wavelength affects only photons launched after the change and arrival takes 0.45 seconds',()=>{
 const ex=new M.Experiment(),p={...defaults};ex.update(p,0);const before=ex.update(p,2);
 const pending=before.photons[0];p.wavelength=450;ex.update(p,2);
 const arrived=ex.update(p,2.4);
 assert.ok(arrived.data.some(e=>e.index===pending.index&&e.lambda===250));
 assert.ok(arrived.data.every(e=>e.lambda===250));
 assert.ok(ex.update(p,3).data.some(e=>e.lambda===450));
});
test('intensity changes only affect future launches, even when turned off and back on',()=>{
 const ex=new M.Experiment(),p={...defaults,intensity:50};
 const before=ex.update(p,2);
 p.intensity=0;
 assert.deepEqual(ex.update(p,2),before);
 const dark=ex.update(p,3);
 assert.equal(dark.photons.length,0);
 assert.deepEqual(dark.data,[...before.data,...before.photons]);
 assert.equal(dark.data.length,24);
 p.intensity=100;
 assert.deepEqual(ex.update(p,10).data,dark.data);
 const bright=ex.update(p,10.25);
 assert.equal(bright.photons.length,6);
 assert.ok(bright.photons.every(e=>e.born>10));
 assert.deepEqual(bright.data,dark.data);
 p.intensity=25;ex.update(p,10.25);
 const dim=ex.update(p,11.25);
 assert.equal(dim.data.length+dim.photons.length,36);
 assert.deepEqual(dim.data.slice(0,24),dark.data);
});
test('rewinding across intensity changes preserves partial progress to the next photon',()=>{
 const ex=new M.Experiment(),p={...defaults,intensity:25};
 ex.update(p,.25); // 1.5 photons at six per second
 p.intensity=100;ex.update(p,.25);ex.update(p,2);
 p.intensity=50;ex.update(p,.125); // rewind to 0.75 photons, then emit twelve per second
 const resumed=ex.update(p,.25);
 assert.deepEqual(resumed.photons.map(e=>e.index),[1,2]);
 assert.ok(Math.abs(resumed.photons[0].born-(.125+.25/12))<1e-10);
});
test('history is retained beyond 500 points; repeated rendering, clear, seek and reset are consistent',()=>{
 const ex=new M.Experiment(),p={...defaults};ex.update(p,0);
 const full=ex.update(p,50);assert.ok(full.data.length>500);
 assert.deepEqual(ex.update(p,50).data,full.data);
 ex.clearData(50);assert.equal(ex.update(p,50).data.length,0);
 const fresh=ex.update(p,51);assert.ok(fresh.data.length>0);assert.ok(fresh.data.every(e=>e.emittedAt>50));
 ex.update(p,10);const resumed=ex.update(p,11);
 assert.ok(resumed.data.every(e=>e.emittedAt>10&&e.emittedAt<=11));
 assert.equal(new Set(resumed.data.map(e=>e.index)).size,resumed.data.length);
 ex.reset();assert.equal(ex.update(p,0).data.length,0);
});
test('rewinding branches from historical photons without changing their captured wavelength',()=>{
 const ex=new M.Experiment(),p={...defaults};ex.update(p,0);ex.update(p,2);
 p.wavelength=450;ex.update(p,2);ex.update(p,4);
 const past=ex.update(p,1);assert.ok(past.data.every(e=>e.lambda===250));
 const resumed=ex.update(p,3);
 assert.ok(resumed.data.some(e=>e.lambda===250));assert.ok(resumed.data.some(e=>e.lambda===450));
 assert.equal(new Set(resumed.data.map(e=>e.index)).size,resumed.data.length);
});
