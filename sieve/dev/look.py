#!/usr/bin/env python3
"""Pictures of worlds through tools/eye.mjs:  dev/look.py out.jpg '{"world":1000,"h":2}' '{"sun":0.1}' ...   (dev/planet.html options; first may hold "bare")"""
import json, sys, urllib.request, subprocess, os, tempfile
out, items = sys.argv[1], [json.loads(a) for a in sys.argv[2:]]
W, H = 800, 500; d = tempfile.mkdtemp(); q = '&'.join(f'{k}={v}' for k, v in items[0].items())
ready = "await new Promise(r=>{const f=()=>window.READY?r():setTimeout(f,80);setTimeout(f,300);setTimeout(r,8000)})"
steps = [{"wait": 200, "shot": f"{d}/0.jpg"}] + [{"eval": f"go({json.dumps(o)});{ready}", "wait": 150, "shot": f"{d}/{i+1}.jpg"} for i, o in enumerate(items[1:])]
steps.append({"eval": "document.getElementById('t').textContent"})
r = urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8177', json.dumps({"page": f"dev/planet.html?{q}", "size": [W, H], "ready": 12, "steps": steps}).encode()), timeout=110).read().decode(); print(r)
n = len(items); cols = min(3, n); rows = (n + cols - 1) // cols; fs = [f"{d}/{i}.jpg" for i in range(n)]
subprocess.run(['ffmpeg', '-v', 'error', '-y', *sum([['-i', f] for f in fs], []), '-filter_complex', (f"xstack=inputs={n}:fill=black:layout=" + '|'.join(f"{(i%cols)*W}_{(i//cols)*H}" for i in range(n))) if n > 1 else 'null', out])
