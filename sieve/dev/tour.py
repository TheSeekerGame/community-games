#!/usr/bin/env python3
"""Land on many worlds and picture each:  dev/tour.py out.jpg n[:dayshift] n ...   (moons as n/k: k-th moon of world n)"""
import json, sys, urllib.request, subprocess, tempfile
W, H = 960, 600; out, ws = sys.argv[1], sys.argv[2:]; d = tempfile.mkdtemp(); steps = [{"eval": "const g=sieve;if(g.ui?.busy)g.ui.close();if(!g.started)g.start();g.sound?.setVolume?.({master:0})", "wait": 300}]
LOW = open('dev/play.py').read().split("'low': \"")[1].split('" ,')[0].replace('T.o.veg>0.45', '(T.o.veg>0.4||w.kind!=="land")')
for i, w in enumerate(ws):
    n, _, sh = w.partition(':'); n, _, moon = n.partition('/')
    pick = f"const m=g.sys.bodies.filter(b=>b.parent)[{int(moon)}];if(m){{const t=g.sky.now();g.setBody(null);const R=m.world.radius;for(let k=0;k<3;k++)g.flight.pos[k]=m.pos[k]+[1,.3,.2][k]*R*2;g.setBody(m)}}" if moon else ''
    steps += [{"eval": f"const N=await import('/src/core/numbers.js');const g=sieve;g.setBody(null);g.mode='helm';g.view='out';g.flight.state='fly';g.arrive(N.sunOf({n}),null);{pick};g.sky.shift+=(g.body.world.day)*{float(sh or 0)}", "wait": 1300},
              {"eval": "const g=sieve;await new Promise(r=>setTimeout(r,100));" + LOW, "wait": 2600},
              {"eval": "const g=sieve;const s=g.flight.findSpot(g.place.terra)||{dir:g.flight.pos.map(v=>v/Math.hypot(...g.flight.pos)),alt:g.place.terra.altAt(g.flight.pos)};g.place.planet.clear(s.dir.map(x=>x*(g.place.world.radius+s.alt)),13);const L=g.place.world.radius+s.alt;for(let k=0;k<3;k++)g.flight.pos[k]=s.dir[k]*L;g.flight.land(s);g.flight.k=.98;", "wait": 700},
              {"eval": "const g=sieve;const f=g.flight,q=g.ship.anchors.outside.pos,p=g.shipWorld([q[0]*1.6,0,q[2]]);g.mode='foot';const w=g.walker,T=g.place.terra,l=Math.hypot(...p),h=T.R+Math.max(T.altAt(p),T.sea??-1e9);w.place(p.map(v=>v*h/l),w.facing.clone(),g.env);g.fp=false;g.eye.fresh=true;g.eye.first=0;g.eye.want=5;const s=g.sun,u=w.up;w.view.set(...s).addScaledVector(u,-(s[0]*u.x+s[1]*u.y+s[2]*u.z)).normalize().applyAxisAngle(u,0.7);w.facing.copy(w.view);w.pitch=0.02;const b=g.body.world;return [b.n,b.name,b.kind,b.nature.slice(0,3),g.sky.clock.hour,g.sky.weather.sky,g.frameMs.toFixed(1),g.err].join(' ')", "wait": 3200, "shot": f"{d}/{i}.jpg"}]
q = {"page": "index.html?fresh", "size": [W, H], "ready": 30, "steps": steps, "keep": 30}
print(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8177', json.dumps(q).encode()), timeout=116).read().decode()[:3500])
n = len(ws); cols = 3; f = [f"{d}/{i}.jpg" for i in range(n)]
subprocess.run(['ffmpeg', '-v', 'error', '-y', *sum([['-i', x] for x in f], []), '-filter_complex', f"xstack=inputs={n}:fill=black:layout=" + '|'.join(f"{(i%cols)*W}_{(i//cols)*H}" for i in range(n)), out])
