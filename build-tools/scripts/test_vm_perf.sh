#!/usr/bin/env bash
#
# test_vm_perf.sh — is a running OSAIMA VM smooth and responsive? Measures,
# over SSH (see run_vm.sh / test_vm.sh): idle load and memory after boot, the
# heaviest processes, AI response times (instant path, our intent model, a
# real action), how fast app windows open, network and services. Prints a
# PASS/FAIL table with the numbers; thresholds are what feels instant to a user.
set -uo pipefail

OUT="${OUT:-$(realpath "$(dirname "$0")/../..")/out/vm}"
SSH=(ssh -q -p "${SSH_PORT:-2222}" -i "$OUT/id_osaima" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null root@127.0.0.1)

for _ in $(seq 1 60); do "${SSH[@]}" true 2>/dev/null && break; sleep 3; done

"${SSH[@]}" 'bash -s' <<'REMOTE'
uid=$(id -u osaima); R=/run/user/$uid
pass=0; fail=0
row() { if [ "$2" = ok ]; then pass=$((pass+1)); s=PASS; else fail=$((fail+1)); s=FAIL; fi; printf '  %-4s %-34s %s\n' "$s" "$1" "$3"; }
rpc() { runuser -u osaima -- python3 - "$1" "$2" <<'PY'
import json, socket, sys, time
t = time.time()
s = socket.socket(socket.AF_UNIX); s.settimeout(120); s.connect(f"/run/user/{__import__('os').getuid()}/osaima/mcp.sock")
s.sendall((json.dumps({"jsonrpc": "2.0", "id": "1", "method": sys.argv[1], "params": json.loads(sys.argv[2])}) + "\n").encode())
b = b""
while not b.endswith(b"\n"):
    c = s.recv(65536)
    if not c: break
    b += c
r = json.loads(b)
x = r.get("result") or {}
print(f'{(time.time()-t)*1000:.0f} {x.get("intent") or "-"} {x.get("source") or "-"} {"error" if "error" in r else "ok"}')
PY
}
sock=$(ls $R/sway-ipc.*.sock 2>/dev/null | head -1)
win() { swaymsg -s "$sock" -t get_tree 2>/dev/null | grep -c "\"name\": \"$1\""; }

echo "== Idle (no user activity)"
sleep 20
read l1 _ < /proc/loadavg
cpu=$(top -b -n 2 -d 5 | awk '/^%Cpu/{v=$8} END{printf "%.0f", 100-v}')
row "CPU busy at idle <= 35%" "$([ "$cpu" -le 35 ] && echo ok)" "${cpu}% (load ${l1})"
mem=$(free -m | awk '/^Mem:/{printf "%d", $3*100/$2}')
row "memory used <= 60%" "$([ "$mem" -le 60 ] && echo ok)" "${mem}% of $(free -m | awk '/^Mem:/{print $2}') MB"
echo "     heaviest: $(ps -eo pcpu,rss,comm --sort=-pcpu | sed -n 2,4p | awk '{printf "%s %s%% %dMB; ", $3, $1, $2/1024}')"
llm=$(pgrep -fc 'phi-4-mini' || true)
row "general model not loaded at idle" "$([ "${llm:-0}" -eq 0 ] && echo ok)" "phi-4-mini processes: ${llm:-0}"

echo "== Services"
for s in osaima-mcp-daemon osaima-router osaima-intent-llm; do
	a=$(runuser -u osaima -- env XDG_RUNTIME_DIR=$R systemctl --user is-active $s 2>&1)
	row "$s" "$([ "$a" = active ] && echo ok)" "$a"
done
for s in NetworkManager bluetooth; do
	a=$(systemctl is-active $s 2>&1); row "$s (system)" "$([ "$a" = active ] || [ "$s" = bluetooth ] && echo ok)" "$a"
done
ip4=$(ip -4 -o addr show scope global | awk '{print $4}' | head -1)
row "network has an address" "$([ -n "$ip4" ] && echo ok)" "${ip4:-none}"

echo "== AI response times"
read ms intent src st < <(rpc system.classify_intent '{"query":"set brightness to 40%"}')
row "instant path < 300 ms" "$([ "$st" = ok ] && [ "$ms" -lt 300 ] && echo ok)" "${ms} ms ($intent via $src)"
rpc system.classify_intent '{"query":"find pdfs bigger than 5 MB in Downloads"}' >/dev/null  # warm the model
read ms intent src st < <(rpc system.classify_intent '{"query":"move the screenshots from Pictures into a folder called Shots"}')
row "our intent model < 3 s" "$([ "$st" = ok ] && [ "$ms" -lt 3000 ] && echo ok)" "${ms} ms ($intent via $src)"
read ms intent src st < <(rpc system.os_action '{"action":"settings","op":"get"}')
row "settings read < 500 ms" "$([ "$st" = ok ] && [ "$ms" -lt 500 ] && echo ok)" "${ms} ms"
read ms intent src st < <(rpc system.health '{}')
row "health status < 500 ms" "$([ "$st" = ok ] && [ "$ms" -lt 500 ] && echo ok)" "${ms} ms"

echo "== Windows open quickly"
for app in Settings History Security Control; do
	lc=$(echo "$app" | tr A-Z a-z)
	t0=$(date +%s%N)
	runuser -u osaima -- env XDG_RUNTIME_DIR=$R SWAYSOCK=$sock WAYLAND_DISPLAY=wayland-1 osaima-open $lc >/dev/null 2>&1 &
	ok=""; for _ in $(seq 1 40); do [ "$(win "OSAIMA $app")" -gt 0 ] && ok=1 && break; sleep 0.25; done
	ms=$(( ($(date +%s%N) - t0) / 1000000 ))
	row "OSAIMA $app opens < 6 s" "$([ -n "$ok" ] && [ "$ms" -lt 6000 ] && echo ok)" "${ok:+${ms} ms}${ok:-did not open}"
done
swaymsg -s "$sock" '[title="^OSAIMA (Settings|History|Security|Control)"] kill' >/dev/null 2>&1

echo "== Desktop pieces"
for p in sway waybar mako; do row "$p running" "$(pgrep -u osaima -x $p >/dev/null && echo ok)" ""; done
row "top bar has window controls" "$(grep -q win-close /usr/share/osaima/desktop/waybar/config.jsonc && echo ok)" ""
row "no crashed user services" "$(runuser -u osaima -- env XDG_RUNTIME_DIR=$R systemctl --user --failed --no-legend | grep -q . || echo ok)" "$(runuser -u osaima -- env XDG_RUNTIME_DIR=$R systemctl --user --failed --no-legend | awk '{print $2}' | tr '\n' ' ')"

echo "== $pass passed, $fail failed"
REMOTE
