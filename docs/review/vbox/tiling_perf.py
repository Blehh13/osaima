#!/usr/bin/env python3
"""OSAIMA window-manager and performance checks in a VirtualBox VM (see hard_cases.py for setup).

Tiling: opens foot terminals on an empty workspace and reads each window's geometry from
`swaymsg -t get_tree` (master + stack: the first window takes the left half, the rest stack
on the right), then closes the master, tries tabbed layout, and opens the floating launcher
and control center to check they leave the tiles alone. Launcher: checks it closes when focus
moves to another window. Performance: time from launch to the window existing, per app, and
idle CPU. Writes <out>/tiling_perf.json, <out>/RESULTS-tiling-perf.md and screenshots.

    python tiling_perf.py <out dir>"""
import json
import os
import subprocess
import sys
import time

import paramiko
from PIL import Image

VB = r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
SW = "export SWAYSOCK=$(ls /run/user/1000/sway-ipc.*.sock); "
WS = "5"

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect("127.0.0.1", port=2223, username="osaima", password="osaima", allow_agent=False, look_for_keys=False)


def run(cmd, timeout=120):
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    return o.read().decode(errors="replace") + e.read().decode(errors="replace")


def shot(name):
    path = os.path.join(out, name)
    subprocess.run([VB, "controlvm", "osaima-test", "screenshotpng", path], capture_output=True)
    im = Image.open(path).convert("RGB")
    im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS) \
      .quantize(256, method=Image.Quantize.MEDIANCUT).save(path, optimize=True)
    return name


def tree():
    return json.loads(run(SW + "swaymsg -t get_tree"))


def walk(node, ws=None):
    if node.get("type") == "workspace":
        ws = node.get("name")
    if node.get("pid") and node.get("type") in ("con", "floating_con"):
        yield ws, node
    for k in ("nodes", "floating_nodes"):
        for c in node.get(k, []):
            yield from walk(c, ws)


def windows(ws=WS):
    """tiled and floating windows on a workspace, with geometry"""
    res = []
    for w, n in walk(tree()):
        if w == ws or n.get("sticky"):
            r = n["rect"]
            res.append({"id": n["id"], "title": n.get("name"), "app": n.get("app_id"), "floating": n["type"] == "floating_con",
                        "x": r["x"], "y": r["y"], "w": r["width"], "h": r["height"], "focused": n.get("focused")})
    return res


def ws_layout(ws=WS):
    def find(n):
        if n.get("type") == "workspace" and n.get("name") == ws:
            return n
        for c in n.get("nodes", []):
            f = find(c)
            if f:
                return f
    w = find(tree())
    return w and {"layout": w.get("layout"), "children": [c.get("layout") for c in w.get("nodes", [])]}


def wait_count(n, ws=WS, timeout=20):
    t0 = time.time()
    while time.time() - t0 < timeout:
        tiled = [w for w in windows(ws) if not w["floating"]]
        if len(tiled) >= n:
            return round(time.time() - t0, 2)
        time.sleep(0.25)
    return None


def master_stack_ok(tiled, screen_w=1600):
    """first window ~left half, full height; the others share the right half"""
    if len(tiled) < 2:
        return len(tiled) == 1
    left = [w for w in tiled if w["x"] < screen_w * 0.25]
    right = [w for w in tiled if w["x"] >= screen_w * 0.4]
    master_ok = len(left) == 1 and 0.4 < left[0]["w"] / screen_w < 0.6
    stack_ok = len(right) == len(tiled) - 1 and len({w["x"] for w in right}) == 1
    return master_ok and stack_ok


results = {"tiling": [], "launcher": {}, "perf": {}}
geom = lambda ws: [{k: w[k] for k in ("title", "x", "y", "w", "h", "floating")} for w in windows(ws)]

# ---- tiling on an empty workspace
run(SW + f"swaymsg workspace {WS} >/dev/null")
for n in (1, 2, 3, 4, 5):
    run(SW + f'swaymsg exec "foot -T tile-{n}" >/dev/null')
    wait_count(n)
    time.sleep(1)
    if n in (2, 3, 5):
        tiled = [w for w in windows() if not w["floating"]]
        ok = master_stack_ok(sorted(tiled, key=lambda w: w["x"]))
        results["tiling"].append({"step": f"{n} windows", "pass": ok, "layout": ws_layout(), "geometry": geom(WS),
                                  "shot": shot(f"tile-{n}.png")})

# close the master (left-most window)
tiled = sorted([w for w in windows() if not w["floating"]], key=lambda w: (w["x"], w["y"]))
run(SW + f'swaymsg "[con_id={tiled[0]["id"]}] kill" >/dev/null')
time.sleep(2)
tiled = sorted([w for w in windows() if not w["floating"]], key=lambda w: w["x"])
results["tiling"].append({"step": "after closing the master", "pass": master_stack_ok(tiled) and len(tiled) == 4,
                          "layout": ws_layout(), "geometry": geom(WS), "shot": shot("tile-master-closed.png")})

# floating launcher and control center must not move the tiles
before = geom(WS)
run(SW + 'swaymsg exec "osaima-open launcher" >/dev/null; sleep 3; swaymsg exec "osaima-open control" >/dev/null; sleep 4')
after = windows(WS)
tiles_after = [{k: w[k] for k in ("title", "x", "y", "w", "h", "floating")} for w in after if not w["floating"] and not w.get("title", "").startswith("OSAIMA")]
floats = [w for w in after if w["floating"] or (w.get("title") or "").startswith("OSAIMA")]
same = [g for g in before if not g["floating"]] == tiles_after
results["tiling"].append({"step": "launcher + control center open", "pass": same and all(w["floating"] for w in floats),
                          "floating": [{k: w[k] for k in ("title", "floating", "x", "y", "w", "h")} for w in floats],
                          "tiles_unchanged": same, "shot": shot("tile-floats.png")})

# launcher closes when focus moves to another window
run(SW + 'swaymsg "[title=\\"OSAIMA Control\\"] kill" >/dev/null; swaymsg exec "osaima-open launcher" >/dev/null')
time.sleep(3)
had = any(w["title"] == "OSAIMA Launcher" for w in windows(WS))
run(SW + 'swaymsg "[title=\\"tile-2\\"] focus" >/dev/null')
time.sleep(2)
still = any(w["title"] == "OSAIMA Launcher" for w in windows(WS))
results["launcher"] = {"opened": had, "closed_after_focus_change": had and not still, "shot": shot("launcher-after-focus.png")}

# tabbed layout via the assistant (focus a tile on workspace 5 first)
run(SW + 'swaymsg "[title=\\"tile-2\\"] focus" >/dev/null')
code = ("import json,socket,os,sys; s=socket.socket(socket.AF_UNIX); s.settimeout(30); "
        "s.connect(f'/run/user/{os.getuid()}/osaima/mcp.sock'); "
        "s.sendall((json.dumps({'jsonrpc':'2.0','id':'1','method':'system.ask','params':{'query':sys.argv[1]}})+'\\n').encode()); s.recv(4096)")
run(f"python3 -c {json.dumps(code)} 'switch to tabbed layout'")
time.sleep(6)
lay = ws_layout()
tabbed = "tabbed" in json.dumps(lay)
results["tiling"].append({"step": "tabbed layout (asked)", "pass": tabbed, "layout": lay, "geometry": geom(WS),
                          "shot": shot("tile-tabbed.png")})

# ---- performance: launch -> window exists
run(SW + 'swaymsg workspace 6 >/dev/null')
for name, cmd, match in [("terminal (foot)", 'foot -T perf-foot', "perf-foot"),
                         ("files (thunar)", "thunar", "Thunar"),
                         ("browser (firefox)", "osaima-open browser", "Firefox"),
                         ("settings", "osaima-open settings", "OSAIMA Settings"),
                         ("notes", "osaima-open notes", "OSAIMA Notes"),
                         ("control center", "osaima-open control", "OSAIMA Control")]:
    t = run(SW + f'''t0=$(date +%s%N); swaymsg exec "{cmd}" >/dev/null;
      for i in $(seq 1 300); do swaymsg -t get_tree | grep -q "\\"name\\": \\"[^\\"]*{match}" && break; sleep 0.1; done;
      echo $(( ($(date +%s%N)-t0)/1000000 ))''').strip().splitlines()[-1]
    results["perf"][name] = int(t) if t.isdigit() else t
    time.sleep(2)
shot("perf-windows.png")
run(SW + 'swaymsg "[workspace=6] kill" >/dev/null; swaymsg "[title=\\"OSAIMA Control\\"] kill" >/dev/null; swaymsg workspace 1 >/dev/null')
time.sleep(10)
idle = run("top -bn3 -d5 | grep '^%Cpu' | tail -2; top -bn1 -o %CPU | sed -n '8,14p'; free -m | sed -n 2p")
results["perf"]["idle_top"] = idle

json.dump(results, open(os.path.join(out, "tiling_perf.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
md = ["| check | result | detail |", "|---|:-:|---|"]
for t in results["tiling"]:
    md.append(f"| tiling: {t['step']} | {'PASS' if t['pass'] else 'FAIL'} | layout {t.get('layout')}; shot {t['shot']} |")
L = results["launcher"]
md.append(f"| launcher closes on focus change | {'PASS' if L['closed_after_focus_change'] else 'FAIL'} | opened={L['opened']}; shot {L['shot']} |")
for k, v in results["perf"].items():
    if k != "idle_top":
        md.append(f"| open {k} | {v} ms | launch to window in the tree |")
open(os.path.join(out, "RESULTS-tiling-perf.md"), "w", encoding="utf-8").write("\n".join(md) + "\n\nIdle:\n```\n" + idle + "\n```\n")
print("\n".join(md)); print(idle)
