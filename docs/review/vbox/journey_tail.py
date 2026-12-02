"""Re-runs single journey steps with a fresh Assistant window each time, so an unanswered
approval card from an earlier step can't hold them. Usage: journey_tail.py <out dir> <first n> "<req>" ..."""
import json
import os
import re
import subprocess
import sys
import time

import paramiko
from PIL import Image

OUT, n0, reqs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
VB = r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect("127.0.0.1", port=2223, username="osaima", password="osaima", allow_agent=False, look_for_keys=False)


def run(cmd, timeout=90):
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    return o.read().decode(errors="replace") + e.read().decode(errors="replace")


def shot(name):
    path = os.path.join(OUT, name)
    subprocess.run([VB, "controlvm", "osaima-test", "screenshotpng", path], capture_output=True)
    im = Image.open(path)
    im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS).save(path, optimize=True)
    return name


ASK = ("python3 -c 'import json,socket,os,sys; s=socket.socket(socket.AF_UNIX); "
       "s.connect(f\"/run/user/{os.getuid()}/osaima/mcp.sock\"); "
       "s.sendall((json.dumps({\"jsonrpc\":\"2.0\",\"id\":\"1\",\"method\":\"system.ask\",\"params\":{\"query\":sys.argv[1]}})+\"\\n\").encode()); "
       "print(s.recv(65536).decode()[:300])' ")
SWAY = "export SWAYSOCK=$(ls /run/user/1000/sway-ipc.*.sock); "
results = []
for k, req in enumerate(reqs):
    tag = f"j-{n0 + k:02d}"
    # fresh Assistant: close the window (drops its pending cards), reopen, close the launcher/clutter
    run(SWAY + 'swaymsg "[title=\\"OSAIMA Assistant\\"] kill; [title=\\"OSAIMA Launcher\\"] kill" >/dev/null; sleep 2; '
        'swaymsg exec "osaima-open assistant" >/dev/null; sleep 4')
    audit0 = len(run("cat ~/.local/share/osaima/audit.log").splitlines())
    t0 = time.time()
    resp = run(ASK + json.dumps(req))
    time.sleep(1)
    a = shot(f"{tag}-a.png")
    time.sleep(9)
    b = shot(f"{tag}-b.png")
    log = run(f"journalctl --user -u osaima-mcp-daemon --no-pager -o cat --since @{int(t0) - 1}")
    lines = [l for l in log.splitlines() if "Intent" in l or "failed" in l]
    d = lines[-1] if lines else ""
    intent = re.search(r'"intent": String\("([^"]+)', d)
    ms = re.search(r'"ms": Number\(([0-9.]+)', d)
    reply = re.search(r'"reply": String\("((?:[^"\\]|\\.)*)"', d)
    params = re.search(r'"params": (Object \{.{0,400})', d)
    acts = [json.loads(l) for l in run("cat ~/.local/share/osaima/audit.log").splitlines()[audit0:] if l.strip()]
    r = {"n": n0 + k, "request": req, "intent": intent and intent.group(1), "ms": ms and round(float(ms.group(1))),
         "reply": reply and reply.group(1)[:300], "params": params and params.group(1)[:400],
         "audit": [{"event": x["event"], "data": x.get("data")} for x in acts], "ask_response": resp, "shots": [a, b]}
    results.append(r)
    print(f"{tag} {req[:45]:45} -> {r['intent']} {r['ms']} ms | {r['reply']} | audit {[x['event'] for x in acts]}", flush=True)
json.dump(results, open(os.path.join(OUT, "results-tail.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
