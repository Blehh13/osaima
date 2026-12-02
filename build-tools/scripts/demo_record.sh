#!/usr/bin/env bash
#
# demo_record.sh — record a scripted OSAIMA walkthrough from a running VM
# (run_vm.sh) and turn it into out/osaima-demo.mp4 with captions.
# Every step is real: requests go through the assistant (system.ask, the same
# path as the Ask bar) and apps open as they do from the top bar. Frames are
# captured inside the VM with grim; ffmpeg on the host assembles them.
set -euo pipefail

ROOT="$(realpath "$(dirname "$0")/../..")"
OUT="${OUT:-$ROOT/out/vm}"
WORK="${WORK:-$ROOT/out/demo}"
SSH=(ssh -q -p "${SSH_PORT:-2222}" -i "$OUT/id_osaima" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null root@127.0.0.1)
mkdir -p "$WORK"

"${SSH[@]}" 'bash -s' <<'REMOTE'
set -u
R=/run/user/1000; sock=$(ls $R/sway-ipc.*.sock | head -1)
as() { runuser -u osaima -- env XDG_RUNTIME_DIR=$R SWAYSOCK=$sock WAYLAND_DISPLAY=wayland-1 "$@"; }
ask() { as python3 - "$1" <<'PY'
import json, os, socket, sys
s = socket.socket(socket.AF_UNIX); s.connect(f"/run/user/{os.getuid()}/osaima/mcp.sock")
s.sendall((json.dumps({"jsonrpc": "2.0", "id": "1", "method": "system.ask", "params": {"query": sys.argv[1]}}) + "\n").encode())
s.recv(65536)
PY
}
step() { echo "$(( $(date +%s%N) / 1000000 - T0 )) $1" >> /tmp/demo/steps.txt; }
close_apps() { swaymsg -s $sock '[title="^OSAIMA (Settings|History|Security|Control|Onboarding)$"] kill' >/dev/null 2>&1 || true; }

# demo files for the file search
as mkdir -p /home/osaima/Downloads
for f in project-report invoice-march lecture-notes; do as dd if=/dev/urandom of=/home/osaima/Downloads/$f.pdf bs=1M count=3 status=none; done

rm -rf /tmp/demo; mkdir -p /tmp/demo/f; chmod 777 /tmp/demo /tmp/demo/f
close_apps; swaymsg -s $sock '[title="^OSAIMA Assistant$"] focus' >/dev/null 2>&1
T0=$(( $(date +%s%N) / 1000000 ))
# capture ~2 frames per second until /tmp/demo/stop exists
( i=0; while [ ! -e /tmp/demo/stop ]; do as grim -t jpeg -q 80 /tmp/demo/f/$(printf %05d $i).jpg; i=$((i+1)); sleep 0.35; done ) &

step "OSAIMA — the AI is the shell"; sleep 5
step "Instant commands: answered on this computer in ~70 ms"; ask "what is using the most memory right now"; sleep 8
step "Files, by meaning: our own model plans the search"; ask "find the pdfs bigger than 1 MB in my Downloads"; sleep 14
step "Maths and answers without any cloud"; ask "what is 12 plus 30"; sleep 6
step "System health in plain words"; ask "how is my system doing"; sleep 8
step "Automations: approval first, then it runs on schedule"; ask "keep my brightness at 40% on weekdays from 9pm to 6am"; sleep 14
step "Control center: Wi-Fi, Bluetooth, Do Not Disturb, night light"; swaymsg -s $sock exec "osaima-open control" >/dev/null; sleep 12; close_apps
step "Settings: display, sound, apps, power, privacy, accessibility"; swaymsg -s $sock exec "osaima-open settings" >/dev/null; sleep 8; close_apps
step "Security Center: kernel sandbox, blocked attacks, sealed audit log"; swaymsg -s $sock exec "osaima-open security" >/dev/null; sleep 9; close_apps
step "History: every AI action, tamper-evident"; swaymsg -s $sock exec "osaima-open history" >/dev/null; sleep 7; close_apps
step "OSAIMA — local-first, private, and safe by design"; sleep 4
touch /tmp/demo/stop; sleep 1
echo "frames: $(ls /tmp/demo/f | wc -l)"
REMOTE

# fetch frames and step times, then assemble
rm -rf "$WORK/f"; mkdir -p "$WORK/f"
scp -q -P "${SSH_PORT:-2222}" -i "$OUT/id_osaima" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
	"root@127.0.0.1:/tmp/demo/steps.txt" "$WORK/steps.txt"
scp -q -r -P "${SSH_PORT:-2222}" -i "$OUT/id_osaima" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
	"root@127.0.0.1:/tmp/demo/f/." "$WORK/f/"
n=$(ls "$WORK/f" | wc -l)
dur=$(awk 'END{print $1/1000 + 5}' "$WORK/steps.txt")
fps=$(awk -v n="$n" -v d="$dur" 'BEGIN{printf "%.3f", n/d}')

# captions: each step's text from its start to the next step's start
python3 - "$WORK/steps.txt" "$WORK/captions.txt" <<'PY'
import sys
rows = [l.split(" ", 1) for l in open(sys.argv[1]).read().splitlines() if l.strip()]
out = []
for i, (t, text) in enumerate(rows):
    a = int(t) / 1000; b = int(rows[i + 1][0]) / 1000 if i + 1 < len(rows) else a + 5
    text = text.replace("\\", "").replace("'", "’").replace(":", "\\:").replace(",", "\\,")
    out.append(f"drawtext=text='{text}':enable='between(t,{a:.2f},{b:.2f})':x=(w-tw)/2:y=h-90:fontsize=34:fontcolor=white:box=1:boxcolor=0x0b1220@0.78:boxborderw=18")
open(sys.argv[2], "w").write(",".join(out))
PY
ffmpeg -y -loglevel error -framerate "$fps" -pattern_type glob -i "$WORK/f/*.jpg" \
	-vf "scale=1600:900,$(cat "$WORK/captions.txt"),fps=30" -c:v libx264 -pix_fmt yuv420p -crf 23 "$ROOT/out/osaima-demo.mp4"
ls -l "$ROOT/out/osaima-demo.mp4"
echo "frames $n over ${dur}s"
