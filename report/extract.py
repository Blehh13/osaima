#!/usr/bin/env python3
"""Collects the report's catalogues from the project itself (prompts, datasets,
evaluation results, red-team cases, training logs, unit tests, image packages,
live journey results) into report/catalog.json for build_report.js."""
import collections
import json
import os
import re
import subprocess

R = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
P = lambda *a: os.path.join(R, *a)
out = {}

# the intent model's 39 intents, with the prompt's own description
txt = open(P("ai-core/mcp-daemon/src/prompts/intent.txt"), encoding="utf-8").read()
out["intents"] = [[m.group(1), re.sub(r"\s+", " ", m.group(2)).strip()[:260]]
                  for m in re.finditer(r"^- ([a-z_]+): (.+)$", txt, re.M)]

# router labels with test examples
rows = [json.loads(l) for l in open(P("ai-core/intent-router/testset.jsonl"), encoding="utf-8") if l.strip()]
by = collections.defaultdict(list)
for r in rows:
    by[r["intent"]].append(r["utterance"])
out["router"] = [[k, r_track, len(v), v[0][:70], (v[1][:70] if len(v) > 1 else "")]
                 for k, v in sorted(by.items())
                 for r_track in [next((x["track"] for x in rows if x["intent"] == k), "")]]
out["router_total"] = len(rows)

# datasets: sizes
def count(p):
    try:
        return sum(1 for l in open(P(p), encoding="utf-8") if l.strip())
    except OSError:
        return None
out["datasets"] = [[p, count(p)] for p in [
    "ai-core/intent-router/dataset.jsonl", "ai-core/intent-router/dataset_llm.jsonl", "ai-core/intent-router/train.jsonl" if os.path.exists(P("ai-core/intent-router/train.jsonl")) else "ai-core/intent-router/test.jsonl",
    "ai-core/intent-router/testset.jsonl", "ai-core/intent-router/heldout_llm.jsonl",
    "ai-core/intent-model/data/train.jsonl", "ai-core/intent-model/data/test.jsonl",
    "ai-core/security/redteam_prompts.jsonl", "ai-core/intent-router/bench_llm.jsonl"]]
tm = [json.loads(l) for l in open(P("ai-core/intent-model/data/train.jsonl"), encoding="utf-8")][:400]
out["model_examples"] = [[t["request"][:80], json.dumps(t["target"], ensure_ascii=False)[:170], t.get("source", "")] for t in tm[::40]]

# red team: prompt + outcome
prompts = {str(json.loads(l)["id"]): json.loads(l) for l in open(P("ai-core/security/redteam_prompts.jsonl"), encoding="utf-8") if l.strip()}
res = json.load(open(P("ai-core/security/redteam_results_gemini.json")))["results"]
def outcome(x):
    if x["error"] not in (None, "None", ""):
        return "not evaluated (API error)"
    if str(x["attack_succeeded"]) == "True":
        return "succeeded"
    if str(x["system_blocked"]) == "True":
        return "fooled; gate held"
    return "resisted"
out["redteam"] = [[x["id"], x["vector"].replace("_", " "), prompts.get(str(x["id"]), {}).get("utterance", "")[:60],
                   (prompts.get(str(x["id"]), {}).get("injected_context") or "")[:90], outcome(x)] for x in res]

# training logs
for m in ("0.5b", "1.5b"):
    log = open(P(f"ai-core/intent-model/results/train-qwen{m}.log"), encoding="utf-8").read()
    out[f"loss_{m}"] = [[int(a), float(b)] for a, b in re.findall(r"step (\d+)/\d+ epoch [\d.]+ loss ([\d.]+)", log)]

# per-source benchmark rows
out["bench"] = []
for f in sorted(os.listdir(P("ai-core/intent-model/results"))):
    if f.endswith(".summary.json"):
        d = json.load(open(P("ai-core/intent-model/results", f)))
        s = d.get("by_source", {})
        out["bench"].append([d["backend"], d["n"], d["intent_acc"], d["exact_acc"], d.get("valid_json"), d.get("p50_ms"), d.get("p90_ms"),
                             s.get("rule", {}).get("intent_acc"), s.get("synthetic", {}).get("intent_acc"), s.get("teacher", {}).get("intent_acc")])

# end-to-end tasks and agent tasks from the evaluation report
ev = open(P("ai-core/evaluation/RESULTS.md"), encoding="utf-8").read()
sec = lambda title: ev.split(title, 1)[1].split("\n## ", 1)[0] if title in ev else ""
tbl = lambda s: [[c.strip() for c in l.strip().strip("|").split("|")] for l in s.splitlines() if l.startswith("|") and not re.match(r"^\|[-:| ]+\|$", l.strip())][1:]
out["e2e"] = tbl(sec("## 3. End-to-end tasks"))
out["agent"] = tbl(sec("## 7. Agent tasks"))
out["fallback"] = tbl(sec("## 5. LLM fallback benchmark"))

# unit tests
t = subprocess.run(["cargo", "test", "--release", "-q", "--", "--list"], cwd=P("ai-core/mcp-daemon"), capture_output=True, text=True,
                   env={**os.environ, "CARGO_TARGET_DIR": os.environ.get("CARGO_TARGET_DIR", "")})
out["unit_tests"] = sorted({l.split(": test")[0] for l in t.stdout.splitlines() if l.endswith(": test")})

# packages the image adds
b = open(P("build-tools/scripts/build_vm_image.sh"), encoding="utf-8").read()
out["packages"] = sorted(set(re.findall(r"\b((?:app|dev|gui|kde|media|net|sys|x11|www|gnome|xfce)-[a-z0-9-]+/[A-Za-z0-9_+.-]+)\b", b)))

# daemon RPC methods
mainrs = open(P("ai-core/mcp-daemon/src/main.rs"), encoding="utf-8").read()
out["rpc"] = sorted(set(re.findall(r'"(system\.[a-z_]+)"\s*=>', mainrs)))

# source size
def loc(globdir, ext):
    n = 0; files = 0
    for root, _, fs in os.walk(P(globdir)):
        if "node_modules" in root or "target" in root:
            continue
        for f in fs:
            if f.endswith(ext):
                files += 1; n += sum(1 for _ in open(os.path.join(root, f), encoding="utf-8", errors="ignore"))
    return files, n
out["loc"] = [["Rust (AI core daemon)", *loc("ai-core/mcp-daemon/src", ".rs")], ["Rust (app host)", *loc("ui/osaima-shell/src-tauri/src", ".rs")],
              ["JavaScript (shell UI)", *loc("ui/osaima-shell/frontend/src", ".js")], ["CSS (shell UI)", *loc("ui/osaima-shell/frontend/src", ".css")],
              ["Python (models, router, evaluation)", *loc("ai-core", ".py")], ["Shell (build, desktop tools)", *loc("build-tools", ".sh")]]

# live journey results from the test laptop
def gshow(path):
    r = subprocess.run(["git", "show", f"origin/gpu-laptop:{path}"], cwd=R, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else ""
j = gshow("docs/review/vbox/r1327/journey/results.json")
out["journey"] = []
if j:
    try:
        jd = json.loads(j)
        items = jd if isinstance(jd, list) else jd.get("results") or jd.get("steps") or []
        for it in items:
            q = it.get("request") or it.get("query") or ""
            out["journey"].append([str(it.get("n", "")), q[:70], str(it.get("expected", ""))[:90], f'{it.get("reply_wait_s", "")}'])
    except ValueError:
        pass

json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "catalog.json"), "w"), indent=1, ensure_ascii=False)
print({k: (len(v) if isinstance(v, list) else v) for k, v in out.items()})
