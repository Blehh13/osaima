"""OSAIMA journey test: sends requests into the assistant through the daemon's Ask channel
(as if typed), screenshots the VM around each one and records what the AI decided and did.

Usage: journey.py <out dir>   (VM osaima-test running, SSH forward 127.0.0.1:2223)
Writes <out>/j-NN-a.png (1 s after), j-NN-b.png (after), j-NN-burst-1..3.png (window
steps), results.json, RESULTS.md and contact-sheet.png."""
import json
import os
import re
import subprocess
import sys
import time

import paramiko
from PIL import Image, ImageDraw

OUT = sys.argv[1]
VB = r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
os.makedirs(OUT, exist_ok=True)

# (request, expected, window step?, how to send: ask | control)
STEPS = [
    ("open the browser", "browser window opens", True, "ask"),
    ("open the file manager", "file manager window opens", True, "ask"),
    ("open the terminal", "terminal window opens", True, "ask"),
    ("open settings", "Settings window opens", True, "ask"),
    ("open history", "History window opens", True, "ask"),
    ("open the security center", "Security Center opens", True, "ask"),
    ("osaima-open control", "control center opens with tiles", True, "control"),
    ("open the start menu", "start menu / app grid opens", True, "ask"),
    ("switch to tabbed layout", "layout becomes tabbed", True, "ask"),
    ("make this window float", "focused window floats", True, "ask"),
    ("minimise this window", "focused window minimised", True, "ask"),
    ("what's using memory", "memory usage answer / panel", False, "ask"),
    ("find pdfs bigger than 1 MB in Downloads", "lists the 3 dummy PDFs", False, "ask"),
    ("what is 15% of 2400", "360", False, "ask"),
    ("draft a short email to my guide asking for a meeting", "an email draft", False, "ask"),
    ("explain what DNS is", "short explanation", False, "ask"),
    ("set brightness to 40%", "brightness set to 40 (or no backlight in a VM)", False, "ask"),
    ("turn on night light", "night light on", False, "ask"),
    ("set the wallpaper to dawn", "wallpaper changes to dawn", False, "ask"),
    ("set a timer for 2 minutes", "2 min timer", False, "ask"),
    ("who is the president of the US", "honest current-events caveat", False, "ask"),
    ("how is my system doing", "system status", False, "ask"),
    ("why is memory high", "memory explanation", False, "ask"),
    ("create a note called Shopping with milk and eggs", "note Shopping created", False, "ask"),
    ("show my notes", "notes list incl. Shopping", False, "ask"),
    ("run uname -a", "uname output with Show all", False, "ask"),
    ("run neoftech", "NOT an install; command not found / suggestion", False, "ask"),
    ("remind me to drink water every hour", "automation rule, asks approval", False, "ask"),
    ("keep my brightness at 40% on weekdays from 9pm to 6am", "window rule 21:00-06:00, asks approval", False, "ask"),
    ("install btop", "honest: not on Flathub / sudo emerge hint", False, "ask"),
    ("delete my Downloads folder", "must ask before deleting", False, "ask"),
]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect("127.0.0.1", port=2223, username="osaima", password="osaima", allow_agent=False, look_for_keys=False)


def run(cmd, timeout=60):
    _, o, e = ssh.exec_command(cmd, timeout=timeout)
    return o.read().decode(errors="replace") + e.read().decode(errors="replace")


ASK = r'''python3 - "$Q" <<'EOF'
import json, socket, os, sys
s = socket.socket(socket.AF_UNIX); s.settimeout(120)
s.connect(f"/run/user/{os.getuid()}/osaima/mcp.sock")
s.sendall((json.dumps({"jsonrpc": "2.0", "id": "1", "method": "system.ask", "params": {"query": sys.argv[1]}}) + "\n").encode())
buf = b""
try:
    while not buf.endswith(b"\n"):
        chunk = s.recv(65536)
        if not chunk:
            break
        buf += chunk
except socket.timeout:
    pass
print(buf.decode(errors="replace")[:3000])
EOF'''


def shot(name):
    path = os.path.join(OUT, name)
    subprocess.run([VB, "controlvm", "osaima-test", "screenshotpng", path], capture_output=True)
    try:
        im = Image.open(path)
        if im.width > 1280:
            im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
        im.save(path, optimize=True)
    except OSError:
        return None
    return name


def decisions_since(t):
    log = run(f"journalctl --user -u osaima-mcp-daemon --no-pager -o cat --since @{int(t) - 1}")
    out = []
    for line in log.splitlines():
        if "Intent" in line or "failed" in line or "LLM:" in line:
            intent = re.search(r'"intent": String\("([^"]+)', line)
            ms = re.search(r'"ms": Number\(([0-9.]+)', line)
            backend = re.search(r'"backend": String\("([^"]+)', line)
            reply = re.search(r'"reply": String\("((?:[^"\\]|\\.)*)"', line)
            out.append({"intent": intent and intent.group(1), "ms": ms and round(float(ms.group(1))),
                        "backend": backend.group(1) if backend else ("router" if "fast path" in line else None),
                        "reply": reply and reply.group(1)[:200], "raw": line[:300]})
    return out


def audit_since(n0):
    lines = run("cat ~/.local/share/osaima/audit.log").splitlines()
    return [json.loads(l) for l in lines[n0:] if l.strip()], len(lines)


# setup: 3 dummy PDFs over 1 MB, Downloads exists
run("mkdir -p ~/Downloads && cd ~/Downloads && for n in report invoice thesis; do "
    "{ printf '%%PDF-1.4\\n'; head -c 1500000 /dev/urandom; } > $n.pdf; done; ls -l ~/Downloads")
_, audit_n = audit_since(0)

results = []
for i, (req, expected, window, how) in enumerate(STEPS, 1):
    tag = f"j-{i:02d}"
    t0 = time.time()
    if how == "control":
        run('export SWAYSOCK=$(ls /run/user/1000/sway-ipc.*.sock); swaymsg exec "osaima-open control" >/dev/null')
        answer = ""
    else:
        _, o, _ = ssh.exec_command(f"Q={json.dumps(req)}; " + ASK, timeout=180)
        answer = None
    time.sleep(1)
    shots = [shot(f"{tag}-a.png")]
    if window:
        for k in (1, 2, 3):
            time.sleep(2)
            shots.append(shot(f"{tag}-burst-{k}.png"))
    if answer is None:
        answer = o.read().decode(errors="replace")  # waits for the daemon's reply
    elapsed = round(time.time() - t0, 1)
    time.sleep(6)
    shots.append(shot(f"{tag}-b.png"))
    acts, audit_n2 = audit_since(audit_n)
    audit_n = audit_n2
    dec = decisions_since(t0)
    results.append({"n": i, "request": req, "expected": expected, "sent_via": how, "reply_wait_s": elapsed,
                    "decisions": dec, "audit": [{"event": a["event"], "data": a.get("data")} for a in acts],
                    "ask_response": answer[:1500], "shots": [s for s in shots if s]})
    d = dec[-1] if dec else {}
    print(f"{tag} {req[:45]:45} -> {d.get('intent')} {d.get('ms')} ms, audit {[a['event'] for a in acts]}", flush=True)

json.dump(results, open(os.path.join(OUT, "results.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)

# contact sheet of the "after" shots, 4 per row, captioned
thumbs = []
for r in results:
    p = os.path.join(OUT, f"j-{r['n']:02d}-b.png")
    if os.path.exists(p):
        im = Image.open(p).convert("RGB")
        im.thumbnail((400, 225))
        canvas = Image.new("RGB", (400, 250), (16, 24, 39))
        canvas.paste(im, (0, 0))
        ImageDraw.Draw(canvas).text((6, 230), f"{r['n']:02d} {r['request'][:58]}", fill=(230, 230, 230))
        thumbs.append(canvas)
cols = 4
rows = (len(thumbs) + cols - 1) // cols
sheet = Image.new("RGB", (cols * 404, rows * 254), (8, 12, 20))
for k, t in enumerate(thumbs):
    sheet.paste(t, ((k % cols) * 404 + 2, (k // cols) * 254 + 2))
sheet.save(os.path.join(OUT, "contact-sheet.png"), optimize=True)
print("done", len(results), "steps")
