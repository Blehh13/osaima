# Local LLM on a laptop GPU: llama.cpp benchmark

How fast OSAIMA's intent step runs on a local model with no cloud API, on a
mid-range gaming laptop (RTX 4060 Laptop, 8 GB), and how that compares with the CPU.

## Results (median of 3 runs, after 1 warm-up)

Request: the full daemon intent prompt (`ai-core/mcp-daemon/src/prompts/intent.txt`,
about 3.7k tokens) plus the user message *"find the pdfs bigger than 10 MB in my
Downloads folder and move them to Documents"*, sent to `/v1/chat/completions` with
`"response_format": {"type": "json_object"}`, temperature 0. The prompt cache is off
(`cache_prompt: false`), so every run processes the whole system prompt.

| Model (Q4_K_M) | Backend | Time to first token | Prompt tok/s | Generation tok/s | Whole reply | Valid JSON |
|---|---|---:|---:|---:|---:|:-:|
| Phi-4-mini-instruct (3.8B) | GPU, `-ngl 99` | **0.94 s** | 4027 | **68.9** | 1.5 s | 3/3 |
| Phi-4-mini-instruct (3.8B) | `-ngl 0` (CUDA build) | 3.35 s | 1115 | 10.1 | 7.2 s | 3/3 |
| Phi-4-mini-instruct (3.8B) | CPU only, `--device none` | 58.5 s | 63 | 9.0 | 62.8 s | 3/3 |
| Qwen2.5-7B-Instruct | GPU, `-ngl 99` | **1.94 s** | 1955 | **43.6** | 3.1 s | 3/3 |
| Qwen2.5-7B-Instruct | `-ngl 0` (CUDA build) | 5.83 s | 643 | 7.3 | 12.9 s | 3/3 |
| Qwen2.5-7B-Instruct | CPU only, `--device none` | 96.5 s | 39 | 7.6 | 103.2 s | 3/3 |

Read the `-ngl 0` rows with care. In a CUDA build `-ngl 0` keeps the weights in
system RAM, but llama.cpp still sends large prompt batches to the GPU. So those rows
are *not* a CPU-only machine. The `--device none` rows hide the GPU completely and
are the honest "laptop without a usable GPU" number.

Main points:
- On the GPU, both models answer the intent prompt in 1.5 to 3 s end to end. On the
  CPU alone the same request takes 1 to 1.7 minutes, almost all of it spent reading
  the 3.7k-token system prompt (39 to 63 tok/s).
- The GPU is 62x (Phi) and 50x (Qwen) faster to the first token than the CPU.
- Generation speed on the CPU (7 to 9 tok/s) is usable. The long system prompt is
  what's slow, which is why the daemon's short distilled-model prompt
  (`intent_fast.txt`) and the prompt cache matter on CPU-only machines.
- VRAM: both models fit in 8 GB with `-c 8192` (llama-server reported 7.1 GB free
  before loading).

Answer quality (one request, so only an illustration). Phi-4-mini returned
`files/search` (kind pdf, min 10 MB), which finds the files but leaves out the move.
Qwen2.5-7B returned `files/move` with `"min_size_mb:10"` put inside `paths`, which is
wrong. Neither produced the expected `orchestrate` (search, then move with
`from_step`). The 510-example accuracy benchmark is in `ai-core/intent-model/bench.py`.

## Machine

| | |
|---|---|
| GPU | NVIDIA GeForce RTX 4060 Laptop GPU, 8 GB (driver 617.42) |
| CUDA | Toolkit 13.4 (nvcc V13.4.59), installed at `D:\CUDA\v13.4` |
| CPU | Intel Core i7-12650H (6P + 4E cores, 16 threads) |
| RAM | 16 GB |
| OS | Windows 11 Home 10.0.26300 (native, not WSL) |
| llama.cpp | commit `7170cad`, built with `GGML_CUDA=ON`, `CMAKE_CUDA_ARCHITECTURES=89` |

## Exact commands

Build (from a VS 2022 x64 developer prompt, with `D:\CUDA\v13.4\bin` on PATH):

```bat
git clone --depth 1 https://github.com/ggml-org/llama.cpp D:\llama.cpp
cd /d D:\llama.cpp
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DGGML_CUDA=ON ^
  -DCMAKE_CUDA_ARCHITECTURES=89 -DCMAKE_CUDA_COMPILER=D:/CUDA/v13.4/bin/nvcc.exe -DLLAMA_CURL=OFF
cmake --build build --config Release -j 12 --target llama-server llama-bench llama-cli
```

At run time, `D:\CUDA\v13.4\bin\x64` must be on PATH: CUDA 13 keeps `cublas64_13.dll`
and `cudart64_13.dll` there.

Models (from Hugging Face, HEAD-checked first):

```
https://huggingface.co/bartowski/microsoft_Phi-4-mini-instruct-GGUF/resolve/main/microsoft_Phi-4-mini-instruct-Q4_K_M.gguf   (2,491,874,688 bytes)
https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf                     (4,683,074,240 bytes)
```

Server, as started by the benchmark script for each row:

```
llama-server -m <model.gguf> -ngl 99 -c 8192 --port 8089 --host 127.0.0.1
llama-server -m <model.gguf> -ngl 0  -c 8192 --port 8089 --host 127.0.0.1
llama-server -m <model.gguf> -ngl 0  -c 8192 --port 8089 --host 127.0.0.1 --device none
```

Benchmark (`bench_llm.py` in this folder, standard library only):

```
python bench_llm.py --server D:\llama.cpp\build\bin\llama-server.exe ^
  --model D:\osaima-models\microsoft_Phi-4-mini-instruct-Q4_K_M.gguf ^
  --model D:\osaima-models\Qwen2.5-7B-Instruct-Q4_K_M.gguf ^
  --ngl 99 --ngl 0 --out gpu-bench.json
python bench_llm.py ... --ngl 0 --server-args="--device none" --out cpu-only-bench.json
```

Time to first token is measured on the client, from sending the request to the first
streamed content token. Prompt and generation tok/s come from the server's own
`timings`. The raw per-run numbers and replies are in `bench-results/`.
