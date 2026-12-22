#!/usr/bin/env python3
"""Does the ground stay put while nothing moves? Lands, wanders, then keeps so few pieces that the
   sweep runs all the time, and counts any frame that shows less ground than the one before.   dev/steady.py  (needs tools/eye.mjs)"""
import subprocess, sys, os
js = """const P=g.place.planet;P.keep=20;let last=null,drops=0;const o=P._ground;P._ground=function(e,s){o.call(this,e,s);let m=0;for(const n of P.show)m=Math.max(m,n.level);const d=[P.show.length,m];if(last&&(d[0]<last[0]*0.9||d[1]<last[1]))drops++;last=d};
const w=g.walker,t0=performance.now();while(performance.now()-t0<14000){if(performance.now()-t0<7000)w.view.applyAxisAngle(w.up,0.05);await new Promise(r=>setTimeout(r,50))}P._ground=o;return JSON.stringify({drops,shown:last[0],kept:P.nodes.size,frames:P.tick})""".replace('\n', ' ')
here = os.path.dirname(os.path.abspath(__file__))
out = subprocess.run([sys.executable, here + '/play.py', '/tmp/steady.jpg', '-begin#2500', '-low#1000', '-g.flight.throttle=0.7;#7000', '-g.flight.throttle=0;#500', '-land#2500', '-up#500', '-out#1500', '-' + js + '#50'], capture_output=True, text=True).stdout
print(out); sys.exit(0 if '\\"drops\\":0' in out else 1)
