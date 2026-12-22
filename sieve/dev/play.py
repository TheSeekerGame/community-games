#!/usr/bin/env python3
"""Play the game by script through tools/eye.mjs and look at it.
   dev/play.py out.jpg  'step' 'step' ...     a step is JS run with g = window.sieve; end it with  #N  to wait N ms, and it is pictured unless it starts with '-'
   named steps: begin, low (drop to 90 m over a green place in morning light), land, up (stand), out (step off the ramp), cabin (hang in orbit and stand up)"""
import json, sys, urllib.request, subprocess, tempfile, re
import os
W, H = (int(x) for x in os.environ.get("SIZE", "960x600").split("x"))
UNTIL = "await new Promise(r=>{const t0=performance.now();const f=()=>{let ok=false;try{ok=!!(%s)}catch{};ok||performance.now()-t0>%d?r():setTimeout(f,100)};f()});"
N = {
 'begin': "if(g.ui?.busy) g.ui.close(); if(!g.started) g.start(); g.sound?.setVolume?.({master:0});",
 'low': "const f=g.flight,w=g.body.world,T=g.place.terra,s=g.sun;let d=null,t=[s[2],0.3,-s[0]];for(let i=0;i<900;i++){const a=i*0.37,c=[0,1,2].map(k=>s[k]*0.42+t[k]*0.9+[Math.sin(a),Math.cos(a*1.3),Math.sin(a*0.7)][k]*0.35),l=Math.hypot(...c),u=c.map(v=>v/l),al=T.alt(u);if((T.sea===null||al>T.sea+3&&al<T.sea+60)&&T.o.veg>0.45&&T.o.mount<0.3){d=u;break}}d=d||s;const r=w.radius+T.alt(d)+90;for(let k=0;k<3;k++)f.pos[k]=d[k]*r;f.speed=0;f.throttle=0.2;g.view='out';" ,
 'land': "g.acts.tryLand();" + UNTIL % ('g.flight.landed', 14000),
 'up': "g.acts.standUp();",
 'out': "const f=g.flight,A=g.ship?.anchors,q=A?.outside?.pos||[6,0,0],p=g.shipWorld(q);g.mode='foot';const w=g.walker;w.place(p,w.facing.clone(),g.env);w.sitting=false;g.fp=false;g.eye.fresh=true;g.eye.first=0;const d=p.map((v,i)=>v-f.pos[i]);w.view.set(...d).addScaledVector(w.up,-(d[0]*w.up.x+d[1]*w.up.y+d[2]*w.up.z)).normalize();w.facing.copy(w.view);",
 'cabin': "g.view='in';g.acts.standUp();",
}
out, items = sys.argv[1], sys.argv[2:]; d = tempfile.mkdtemp(); steps = []; pics = []
fresh = items and items[0] == '--go'
if fresh: items = items[1:]
for i, s in enumerate(items):
    hide = s.startswith('-'); s = s[1:] if hide else s; m = re.search(r'#(\d+)$', s); w = int(m.group(1)) if m else 700; s = s[:m.start()] if m else s
    st = {"eval": "const g=window.sieve;" + N.get(s.strip(), s), "wait": w}
    if not hide: st["shot"] = f"{d}/{i}.jpg"; pics.append(st["shot"])
    steps.append(st)
steps.append({"eval": "const g=window.sieve;return JSON.stringify({mode:g.mode,st:g.flight.state,h:g.flight.h|0,body:g.body?.world.name,hour:g.sky.clock.hour,sky:g.sky.weather.sky,ms:+g.frameMs.toFixed(1),lines:g.pipe.lines,calls:g.pipe.renderer.info.render.calls,ktris:g.pipe.renderer.info.render.triangles/1000|0,parts:Object.keys(g.place?.parts||{}).join(),err:g.err})"})
q = {"steps": steps, "keep": 40};
if not fresh: q.update({"page": "index.html?fresh", "size": [W, H], "ready": 30})
print(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{os.environ.get("EYE", "8177")}', json.dumps(q).encode()), timeout=115).read().decode()[:3500])
n = len(pics); cols = 1 if n == 1 else 2 if n < 5 else 3
if n: subprocess.run(['ffmpeg', '-v', 'error', '-y', *sum([['-i', f] for f in pics], []), '-filter_complex', (f"xstack=inputs={n}:fill=black:layout=" + '|'.join(f"{(i%cols)*W}_{(i//cols)*H}" for i in range(n))) if n > 1 else 'null', out])
