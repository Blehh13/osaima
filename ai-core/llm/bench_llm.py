#!/usr/bin/env python3
"""Benchmark llama-server on the OSAIMA intent prompt.

Starts llama-server for each (model, -ngl) pair, sends one warm-up request, then
RUNS timed requests to /v1/chat/completions with response_format json_object.
Prompt caching is off so every run processes the full system prompt.
Reports medians of: time to first token (client side), prompt-processing tok/s and
generation tok/s (from llama-server's own timings), plus the JSON validity of each reply.

Usage:
  python bench_llm.py --server PATH/llama-server --model a.gguf --model b.gguf --ngl 99 --ngl 0
"""
import argparse, json, os, statistics, subprocess, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PROMPT = os.path.join(HERE, "..", "mcp-daemon", "src", "prompts", "intent.txt")
USER_MSG = "find the pdfs bigger than 10 MB in my Downloads folder and move them to Documents"


def wait_ready(port, proc, timeout=300):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if proc.poll() is not None:
            sys.exit(f"llama-server exited early (code {proc.returncode})")
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/health", timeout=2) as r:
                if r.status == 200:
                    return time.time() - t0
        except Exception:
            pass
        time.sleep(0.5)
    sys.exit("llama-server did not become ready")


def one_request(port, system, max_tokens):
    body = json.dumps({
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": USER_MSG}],
        "response_format": {"type": "json_object"},
        "temperature": 0, "max_tokens": max_tokens, "stream": True,
        "cache_prompt": False, "timings_per_token": False,
    }).encode()
    req = urllib.request.Request(f"http://127.0.0.1:{port}/v1/chat/completions", body,
                                 {"Content-Type": "application/json"})
    t0 = time.perf_counter(); ttft = None; text = []; timings = None
    with urllib.request.urlopen(req, timeout=600) as r:
        for raw in r:
            line = raw.decode().strip()
            if not line.startswith("data: ") or line == "data: [DONE]":
                continue
            chunk = json.loads(line[6:])
            delta = (chunk.get("choices") or [{}])[0].get("delta", {}).get("content")
            if delta:
                if ttft is None:
                    ttft = time.perf_counter() - t0
                text.append(delta)
            if chunk.get("timings"):
                timings = chunk["timings"]
    total = time.perf_counter() - t0
    out = "".join(text)
    try:
        json.loads(out); valid = True
    except ValueError:
        valid = False
    return {"ttft_s": ttft, "total_s": total, "prompt_tokens": timings["prompt_n"],
            "prompt_tps": timings["prompt_per_second"], "gen_tokens": timings["predicted_n"],
            "gen_tps": timings["predicted_per_second"], "valid_json": valid, "output": out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--server", required=True)
    ap.add_argument("--model", action="append", required=True)
    ap.add_argument("--ngl", action="append", type=int, required=True)
    ap.add_argument("--ctx", type=int, default=8192)
    ap.add_argument("--runs", type=int, default=3)
    ap.add_argument("--max-tokens", type=int, default=256)
    ap.add_argument("--port", type=int, default=8089)
    ap.add_argument("--out", default="bench-results.json")
    ap.add_argument("--server-args", default="", help='extra llama-server args, e.g. "--device none -t 8"')
    a = ap.parse_args()
    system = open(PROMPT, encoding="utf-8").read()
    results = []
    for model in a.model:
        for ngl in a.ngl:
            cmd = [a.server, "-m", model, "-ngl", str(ngl), "-c", str(a.ctx), "--port", str(a.port), "--host", "127.0.0.1"] + a.server_args.split()
            print("$", " ".join(cmd), flush=True)
            log = open(os.path.splitext(a.out)[0] + f"-{os.path.basename(model)}-ngl{ngl}.log", "w")
            proc = subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT)
            try:
                load_s = wait_ready(a.port, proc)
                one_request(a.port, system, a.max_tokens)  # warm-up, not counted
                runs = [one_request(a.port, system, a.max_tokens) for _ in range(a.runs)]
            finally:
                proc.terminate(); proc.wait(30); log.close()
            med = {k: statistics.median(r[k] for r in runs) for k in ("ttft_s", "total_s", "prompt_tps", "gen_tps")}
            row = {"model": os.path.basename(model), "ngl": ngl, "server_args": a.server_args, "load_s": round(load_s, 1),
                   "prompt_tokens": runs[0]["prompt_tokens"], "gen_tokens": [r["gen_tokens"] for r in runs],
                   "valid_json": all(r["valid_json"] for r in runs), "median": med, "runs": runs}
            results.append(row)
            print(f"  ttft {med['ttft_s']:.2f}s  prompt {med['prompt_tps']:.0f} tok/s  gen {med['gen_tps']:.1f} tok/s  "
                  f"valid_json={row['valid_json']}  reply={runs[0]['output'][:160]}", flush=True)
    json.dump(results, open(a.out, "w"), indent=2)


if __name__ == "__main__":
    main()
