"""Builds a per-request transcript of an OSAIMA VM session from behavior.db (what the user
typed), the daemon log (what the AI decided and replied) and audit.log (what was done).
Usage: build_transcript.py <log dir> <guest boot epoch seconds> <out.md> [GPU mode start, seconds after boot]"""
import datetime as dt
import json
import re
import sqlite3
import sys

root, boot, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
gpu_from = float(sys.argv[4]) if len(sys.argv) > 4 else 1057


def epoch(iso):
    return dt.datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc).timestamp()


def hhmmss(t):
    return dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%H:%M:%S")


def field(pattern, line):
    m = re.search(pattern, line)
    return m.group(1) if m else None


def rust_debug_to_json(s):
    """The daemon logs serde_json values in Rust Debug form: Object {...}, String("x"), Number(1), Array [...]."""
    s = re.sub(r'String\(("(?:[^"\\]|\\.)*")\)', r"\1", s)
    s = re.sub(r"Number\(([-0-9.e]+)\)", r"\1", s)
    s = re.sub(r"Bool\((true|false)\)", r"\1", s)
    s = s.replace("Object {", "{").replace("Array [", "[").replace("Null", "null")
    return json.loads(s)


# AI decisions from the daemon log
decisions = []
for line in open(f"{root}/ai/unit-osaima-mcp-daemon.log", encoding="utf-8", errors="replace"):
    t = field(r"\[\s*([0-9.]+)\]", line)
    if not t:
        continue
    when = boot + float(t)
    if "Intent classified: " in line or "Intent (fast path): " in line:
        raw = line.split("Intent classified: " if "Intent classified: " in line else "Intent (fast path): ", 1)[1].strip()
        try:
            d = rust_debug_to_json(raw)
        except ValueError:
            d = {"intent": field(r'"intent": String\("([^"]+)', raw), "ms": field(r'"ms": Number\(([0-9.]+)', raw)}
        d["_t"] = when
        d["_kind"] = "fast path (router)" if "fast path" in line else "model"
        decisions.append(d)
    elif "classification failed" in line or "local failed" in line:
        decisions.append({"_t": when, "_kind": "error", "error": line.split("]: ", 1)[1].strip()})

audit = [json.loads(l) for l in open(f"{root}/osaima-data/audit.log", encoding="utf-8")]
for a in audit:
    a["_t"] = a["ts"] / 1000

db = sqlite3.connect(f"{root}/osaima-data/behavior.db")
rows = db.execute("select ts, utterance, track, intent, action_taken, outcome from interactions order by id").fetchall()

lines = ["# OSAIMA VM session transcript", "",
         f"VirtualBox VM, guest booted {hhmmss(boot)} UTC. Times are UTC. "
         "GPU demo mode was switched on at about " + hhmmss(boot + gpu_from) + " (daemon restart).", "",
         "Each entry: what was typed, what the AI decided (handler, intent, time), its reply, "
         "and the actions recorded in the audit log until the next request.", ""]
for n, (ts, utt, track, intent, action_taken, outcome) in enumerate(rows):
    t0 = epoch(ts)
    t1 = epoch(rows[n + 1][0]) if n + 1 < len(rows) else t0 + 120
    # the decision is logged when it finishes; the interaction row is written at about the same moment
    near = [d for d in decisions if t0 - 120 <= d["_t"] <= t0 + 5]
    d = min(near, key=lambda d: abs(d["_t"] - t0)) if near else None
    mode = "GPU" if t0 >= boot + gpu_from else "CPU"
    lines.append(f"## {n + 1}. {hhmmss(t0)} [{mode}] \"{utt}\"")
    lines.append("")
    if d and d["_kind"] == "error":
        lines.append(f"- **AI:** error: {d['error'][:300]}")
    elif d:
        ms = d.get("ms")
        backend = d.get("backend") or ("router" if d["_kind"].startswith("fast") else "?")
        lines.append(f"- **AI decided:** `{d.get('intent')}` via {backend} ({d['_kind']}), "
                     f"{float(ms):.0f} ms" if ms else f"- **AI decided:** `{d.get('intent')}` via {backend}")
        params = d.get("params")
        if params:
            lines.append(f"- **Params:** `{json.dumps(params, ensure_ascii=False)[:600]}`")
        if d.get("reply"):
            lines.append(f"- **Reply:** {d['reply'][:600]}")
    else:
        lines.append(f"- **AI decided:** `{intent}` ({track}); no matching daemon log line")
    lines.append(f"- **Recorded outcome:** {outcome}; track {track}")
    acts = [a for a in audit if t0 - 2 <= a["_t"] < t1 - 2]
    for a in acts:
        data = a.get("data", {})
        res = data.get("result") or data.get("error") or data.get("reason") or ""
        what = " ".join(str(data.get(k)) for k in ("action", "op", "app", "command", "value", "path", "to") if data.get(k))
        lines.append(f"- **Action** `{a['event']}`: {what} → {json.dumps(res, ensure_ascii=False)[:300] if res else 'ok'}")
    lines.append("")

open(out, "w", encoding="utf-8").write("\n".join(lines))
print(f"{len(rows)} requests, {len(decisions)} decisions, {len(audit)} audit events -> {out}")
