// Steps for tools/shot.mjs that play the game: node dev/play.mjs <name> <outdir> writes <outdir>/<name>.json
// Everything goes through window.sieve, as a person's keys would.
import { writeFileSync } from 'node:fs';
const [,, name, out] = process.argv, shot = (n) => `${out}/${name}-${n}.jpg`;
const begin = "sieve.saved=null; if(sieve.ui?.busy) sieve.ui.close(); if(!sieve.started) sieve.start(); sieve.sound?.setVolume?.({master:0})";
const until = (cond, ms = 15000) => `await new Promise(r=>{const t0=performance.now();const f=()=>{let ok=false;try{ok=!!(${cond})}catch{};ok||performance.now()-t0>${ms}?r():setTimeout(f,120)};f()})`;
const stat = "({mode:sieve.mode,state:sieve.flight.state,alt:sieve.flight.alt|0,h:sieve.flight.h|0,body:sieve.body?.world.name,kind:sieve.body?.world.kind,ms:sieve.frameMs.toFixed(1),calls:sieve.pipe.renderer.info.render.calls,tris:sieve.pipe.renderer.info.render.triangles,parts:Object.keys(sieve.place?.parts||{}).join(),errs:sieve.err})";
const S = {
  space: [{ wait: 1500, shot: shot(0) }, { eval: begin, wait: 2500, shot: shot(1) }, { eval: "sieve.view='out'", wait: 1500, shot: shot(2) }, { eval: stat }],
  // drop to low flight, land, step out
  land: [{ eval: begin }, { eval: `{const f=sieve.flight,w=sieve.body.world,T=sieve.place.terra;let d=null;const n=Math.hypot(...sieve.sun);const s=sieve.sun.map(v=>v/n);const t=[s[2],0.3,-s[0]];for(let i=0;i<400;i++){const a=i*0.37;const c=[0,1,2].map(k=>s[k]*0.55+t[k]*0.8+[Math.sin(a),Math.cos(a*1.3),Math.sin(a*0.7)][k]*0.4);const l=Math.hypot(...c);const u=c.map(v=>v/l);const al=T.alt(u);if((T.sea===null||al>T.sea+6)&&T.o.veg>0.4&&T.o.mount<0.4){d=u;break}}d=d||s;const r=w.radius+T.alt(d)+90;for(let k=0;k<3;k++)f.pos[k]=d[k]*r;f.speed=0;f.throttle=0.2}`, wait: 200 }, { eval: "sieve.view='out'", wait: 5000, shot: shot(0) }, { eval: "sieve.acts.tryLand()", wait: 300 }, { eval: until("sieve.flight.landed", 14000), wait: 1500, shot: shot(1) }, { eval: "sieve.acts.standUp()", wait: 1200, shot: shot(2) }, { eval: `{const f=sieve.flight,A=sieve.ship?.anchors;const q=A?.rampFoot?.pos||[6,0,0];const p=sieve.shipWorld([q[0]*1.5,0,q[2]*1.2]);sieve.mode='foot';const w=sieve.walker;w.place(p,w.facing.clone(),sieve.env);sieve.fp=false;sieve.eye.fresh=true;const d=p.map((v,i)=>v-f.pos[i]);w.view.set(...d).normalize();}`, wait: 6000, shot: shot(3) }, { eval: "sieve.walker.view.applyAxisAngle(sieve.walker.up,Math.PI)", wait: 1500, shot: shot(4) }, { eval: stat }],
};
writeFileSync(`${out}/${name}.json`, JSON.stringify(S[name]));
