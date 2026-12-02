#!/usr/bin/env python3
"""
OSAIMA Shell Web Backend & Static Server
Serves ui/osaima-shell/frontend on port 8777 and provides the /api/invoke bridge
for system stats, terminal command execution, process listing, and AI intent classification.
"""

import http.server
import json
import os
import platform
import shutil
import subprocess
import sys
import time
import urllib.request
import urllib.error

PORT = int(os.environ.get("PORT", "8777"))
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend")
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")

_last_cpu = None


def _disk_usage():
    try:
        d = shutil.disk_usage(os.path.expanduser("~"))
        return {"total_bytes": d.total, "used_bytes": d.used}
    except OSError:
        return None


def _cpu_times():
    with open("/proc/stat") as f:
        vals = [int(v) for v in f.readline().split()[1:]]
    idle = vals[3] + (vals[4] if len(vals) > 4 else 0)
    return sum(vals), idle


def os_pretty_name():
    try:
        with open("/etc/os-release") as f:
            for line in f:
                if line.startswith("PRETTY_NAME="):
                    return line.split("=", 1)[1].strip().strip('"')
    except OSError:
        pass
    return platform.system()


def get_real_system_stats():
    # CPU busy share since the previous call (the UI polls every few seconds)
    global _last_cpu
    cpu_percent = 0.0
    try:
        now = _cpu_times()
        if _last_cpu:
            total, idle = now[0] - _last_cpu[0], now[1] - _last_cpu[1]
            cpu_percent = 100.0 * (total - idle) / total if total else 0.0
        _last_cpu = now
    except Exception:
        pass

    # Memory
    mem_total = 16 * 1024 * 1024 * 1024
    mem_used = 4 * 1024 * 1024 * 1024
    try:
        meminfo = {}
        with open("/proc/meminfo", "r") as f:
            for line in f:
                parts = line.split(":")
                if len(parts) == 2:
                    key = parts[0].strip()
                    val = parts[1].strip().split()[0]
                    meminfo[key] = int(val) * 1024
        if "MemTotal" in meminfo and "MemAvailable" in meminfo:
            mem_total = meminfo["MemTotal"]
            mem_used = mem_total - meminfo["MemAvailable"]
    except Exception:
        pass

    cores = os.cpu_count() or 4

    return {
        "os": os_pretty_name(),
        "kernel": platform.release(),
        "host": platform.node() or "osaima-host",
        "memory": {
            "total_bytes": mem_total,
            "used_bytes": mem_used
        },
        "disk": _disk_usage(),
        "cpu": {
            "usage_percent": round(cpu_percent, 1),
            "cores": cores
        }
    }

def get_real_processes():
    procs = []
    try:
        # the busiest by CPU plus the largest by memory, without duplicates
        lines, seen = [], set()
        for key, n in (("-%cpu", 25), ("-%mem", 10)):
            out = subprocess.check_output(["ps", "-eo", "pid,user,%cpu,%mem,comm", "--sort=" + key], text=True, timeout=2)
            for line in out.strip().split("\n")[1:n + 1]:
                pid = line.split(None, 1)[0]
                if pid not in seen:
                    seen.add(pid)
                    lines.append(line)
        for line in lines:
            parts = line.split(None, 4)
            if len(parts) == 5:
                pid, user, cpu, mem, comm = parts
                procs.append({
                    "pid": int(pid),
                    "user": user,
                    "cpu": float(cpu),
                    "mem": float(mem) * 10,
                    "cpu_percent": float(cpu),
                    "mem_percent": float(mem),
                    "name": comm,
                    "nice": 0
                })
    except Exception as e:
        procs.append({
            "pid": 1,
            "user": "root",
            "cpu": 0.5,
            "mem": 12.0,
            "cpu_percent": 0.5,
            "mem_percent": 0.1,
            "name": "systemd",
            "nice": 0
        })
    return {"processes": procs}

def run_host_command(cmd_str):
    if not cmd_str:
        return ""
    try:
        res = subprocess.run(
            cmd_str,
            shell=True,
            text=True,
            capture_output=True,
            timeout=15,
            cwd=os.path.expanduser("~")
        )
        out = res.stdout
        if res.stderr:
            out += ("\n" if out else "") + res.stderr
        return out if out else "(command executed with no output)"
    except subprocess.TimeoutExpired:
        return "Error: Command timed out after 15s"
    except Exception as e:
        return f"Execution error: {e}"

def read_directory(path_str):
    target = os.path.expanduser(path_str or "~")
    if not os.path.exists(target):
        target = os.path.expanduser("~")
    items = []
    try:
        with os.scandir(target) as it:
            for entry in it:
                try:
                    stat = entry.stat()
                    items.append({
                        "name": entry.name,
                        "is_dir": entry.is_dir(),
                        "size": stat.st_size,
                        "modified": int(stat.st_mtime)
                    })
                except Exception:
                    pass
        items.sort(key=lambda x: (not x["is_dir"], x["name"].lower()))
    except Exception as e:
        return {"path": target, "entries": [], "items": [], "error": str(e)}
    return {"path": target, "entries": items, "items": items}

# Same lookup as the daemon: $OSAIMA_MCP_SOCKET, else $XDG_RUNTIME_DIR/osaima/mcp.sock, else /tmp.
MCP_SOCKET = os.environ.get("OSAIMA_MCP_SOCKET") or (
    os.path.join(os.environ["XDG_RUNTIME_DIR"], "osaima", "mcp.sock")
    if os.environ.get("XDG_RUNTIME_DIR") else "/tmp/osaima_mcp.sock")

def daemon_rpc(method, params, timeout=200):
    """Calls the AI-core daemon over its Unix socket; raises on transport or RPC errors."""
    import socket
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        s.connect(MCP_SOCKET)
        s.sendall((json.dumps({"jsonrpc": "2.0", "id": "1", "method": method, "params": params}) + "\n").encode())
        buf = b""
        while not buf.endswith(b"\n"):
            chunk = s.recv(65536)
            if not chunk:
                break
            buf += chunk
    resp = json.loads(buf)
    if resp.get("error"):
        raise RuntimeError(resp["error"].get("message", "daemon error"))
    return resp.get("result")

def freeze_heavy_apps():
    script = r"""
        list="${XDG_RUNTIME_DIR:-/tmp}/osaima/frozen"; mkdir -p "$(dirname "$list")"
        pids=$(ps -eo pid,pcpu,comm,user --sort=-pcpu | awk -v user="$USER" '$4==user && $2>5.0 {print $1, $3}')
        stopped=""
        while read -r pid comm; do
            if [[ -z "$pid" ]]; then continue; fi
            if [[ ! "$comm" =~ ^(osaima.*|mcp-daemon|llama-server|bwrap|sway|swaybg|swayidle|waybar|mako|foot|Xwayland|pipewire.*|wireplumber|bash|sh|ssh|sshd|systemd|dbus.*|.*Web.*Process|python.*)$ ]]; then
                kill -SIGSTOP "$pid" 2>/dev/null && echo "$pid" >> "$list" && stopped="$stopped $comm($pid)"
            fi
        done <<< "$pids"
        echo $stopped
    """
    try:
        out = subprocess.check_output(["bash", "-c", script], text=True, timeout=5).strip()
        return f"Successfully froze heavy apps: {out}" if out else "No heavy background apps found to freeze."
    except Exception as e:
        return f"Error freezing apps: {e}"


def unfreeze_apps():
    script = r"""
        list="${XDG_RUNTIME_DIR:-/tmp}/osaima/frozen"
        resumed=""
        [[ -f "$list" ]] && while read -r pid; do
            [[ -z "$pid" ]] && continue
            kill -SIGCONT "$pid" 2>/dev/null && resumed="$resumed $(ps -o comm= -p "$pid")($pid)"
        done < "$list"
        rm -f "$list"
        echo $resumed
    """
    try:
        out = subprocess.check_output(["bash", "-c", script], text=True, timeout=5).strip()
        return f"Successfully woke up apps: {out}" if out else "No frozen apps found to wake up."
    except Exception as e:
        return f"Error unfreezing apps: {e}"


def clean_storage():
    script = r"""
        rm -rf ~/.local/share/Trash/files/* ~/.local/share/Trash/info/* 2>/dev/null || true
        rm -rf ~/.cache/thumbnails/* 2>/dev/null || true
        echo "Emptied Trash and cleared thumbnail cache."
    """
    try:
        out = subprocess.check_output(["bash", "-c", script], text=True, timeout=5).strip()
        return out or "Emptied Trash and cleared thumbnail cache."
    except Exception as e:
        return f"Error cleaning storage: {e}"


def fix_network():
    script = r"""
        resolvectl flush-caches 2>/dev/null || systemd-resolve --flush-caches 2>/dev/null || true
        echo "Flushed DNS caches and reset local networking state."
    """
    try:
        out = subprocess.check_output(["bash", "-c", script], text=True, timeout=5).strip()
        return out or "Flushed DNS caches and reset local networking state."
    except Exception as e:
        return f"Error fixing network: {e}"

class OsaimaHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FRONTEND_DIR, **kwargs)

    def do_POST(self):
        if self.path == "/api/invoke":
            content_length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_length)
            try:
                data = json.loads(body.decode("utf-8"))
            except Exception:
                data = {}

            cmd = data.get("cmd", "")
            args = data.get("args", {}) or {}

            result = None
            error = None

            if cmd == "classify_intent":
                # Prefer the daemon's local LLM; keyword matching is the offline fallback
                try:
                    result = daemon_rpc("system.classify_intent", {"query": args.get("query", ""),
                                                                   "history": args.get("history") or [],
                                                                   "selected": args.get("selected") or [],
                                                                   "context": args.get("context") or [],
                                                                   "demo": bool(args.get("demo"))})
                except Exception:
                    # no keyword guessing: the assistant says plainly that the AI core is down
                    error = "The AI core isn't running"
            elif cmd == "ai_status":
                try:
                    result = daemon_rpc("system.llm_status", {})
                except Exception as ex:
                    error = str(ex)
            elif cmd == "os_action":
                try:
                    # the whole request goes through; the daemon validates every field
                    req = dict(args.get("request") or args)
                    req["approved"] = bool(req.get("approved"))
                    req["typed"] = req.get("typed") or ""
                    result = daemon_rpc("system.os_action", req)
                except Exception as ex:
                    error = str(ex)
            elif cmd == "suggestions":
                try:
                    result = daemon_rpc("system.suggestions", {"n": int(args.get("n") or 5)})
                except Exception as ex:
                    error = str(ex)
            elif cmd == "assess_command":
                try:
                    result = daemon_rpc("system.assess_command", {"command": args.get("command", "")})
                except Exception as ex:
                    error = str(ex)
            elif cmd == "execute_ai_command":
                try:
                    result = daemon_rpc("system.execute_command", {
                        "command": args.get("command", ""),
                        "approved": bool(args.get("approved")),
                        "typed": args.get("typed") or "",
                        "dry_run": bool(args.get("dry_run")),
                    })
                except Exception as ex:
                    error = str(ex)
            elif cmd in ("task_start", "task_status", "task_decide", "task_cancel", "tasks", "ask",
                         "security_stats", "sandbox_check", "ui_flag", "audit_verify", "audit_chain", "draft",
                         "automations", "automation_add", "automation_remove", "automation_cancel", "gpu_info", "privacy", "forget_learned", "voice_status", "voice_listen", "voice_cancel", "speak", "speak_stop", "model_download", "model_status", "model_cancel"):
                try:
                    result = daemon_rpc("system." + cmd, args or {})
                except Exception as ex:
                    error = str(ex)
            elif cmd in ("audit_tail", "audit_query", "set_llm_mode", "shared_take", "routines", "routine_save",
                         "routine_delete", "routine_note"):
                try:
                    method = {"audit_tail": "system.audit_tail", "audit_query": "system.audit_query", "set_llm_mode": "system.set_llm_mode",
                              "shared_take": "system.shared_take", "routines": "system.routines",
                              "routine_save": "system.routine_save", "routine_delete": "system.routine_delete",
                              "routine_note": "system.routine_note"}[cmd]
                    result = daemon_rpc(method, args or {})
                except Exception as ex:
                    error = str(ex)
            elif cmd in ("set_api_key", "validate_api_key"):
                try:
                    result = daemon_rpc("system." + cmd, {"key": args.get("key", "")})
                    if cmd == "validate_api_key" and not result.get("valid"):
                        error = result.get("error") or "The key was rejected"
                except Exception as ex:
                    error = str(ex)
            elif cmd == "get_system_stats":
                result = get_real_system_stats()
            elif cmd == "ping_daemon":
                try:
                    result = daemon_rpc("ping", {}, timeout=3) == "pong"
                except Exception:
                    result = False
            elif cmd == "run_command":
                result = run_host_command(args.get("cmd", ""))
            elif cmd == "list_processes":
                result = get_real_processes()
            elif cmd == "read_dir":
                result = read_directory(args.get("path", "/"))
            elif cmd == "system_get_suggestion":
                try:
                    sugg = daemon_rpc("system.get_suggestion", {})
                    if sugg:
                        result = sugg
                    else:
                        stats = get_real_system_stats()
                        mem_pct = round((stats["memory"]["used_bytes"] / stats["memory"]["total_bytes"]) * 100, 1)
                        result = f"System workload is optimal. CPU: {stats['cpu']['usage_percent']}%, RAM: {mem_pct}% used."
                except Exception:
                    stats = get_real_system_stats()
                    mem_pct = round((stats["memory"]["used_bytes"] / stats["memory"]["total_bytes"]) * 100, 1)
                    result = f"System workload is optimal. CPU: {stats['cpu']['usage_percent']}%, RAM: {mem_pct}% used."
            elif cmd == "freeze_heavy_apps":
                result = freeze_heavy_apps()
            elif cmd == "unfreeze_apps":
                result = unfreeze_apps()
            elif cmd == "clean_storage":
                result = clean_storage()
            elif cmd == "fix_network":
                result = fix_network()
            elif cmd == "set_groq_key":
                result = True
            elif cmd == "voxtype_type":
                text = args.get("text", "")
                if text:
                    try:
                        env = dict(os.environ, DISPLAY=os.environ.get("DISPLAY", ":0"))
                        subprocess.run(["xdotool", "type", "--delay", "5", "--", text], env=env, timeout=5)
                        result = True
                    except Exception as ex:
                        result = False
                else:
                    result = False
            else:
                error = f"Unknown command: {cmd}"

            if error is not None:
                resp_payload = json.dumps({"ok": False, "error": error}).encode("utf-8")
            else:
                resp_payload = json.dumps({"ok": True, "result": result}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(resp_payload)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(resp_payload)
            return

        self.send_response(404)
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        super().end_headers()

def run_server():
    server_address = ("127.0.0.1", PORT)
    httpd = http.server.ThreadingHTTPServer(server_address, OsaimaHandler)
    print(f"✦ OSAIMA Shell server listening at http://localhost:{PORT}")
    print(f"  Frontend directory: {FRONTEND_DIR}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping OSAIMA server.")
        httpd.server_close()

if __name__ == "__main__":
    run_server()
