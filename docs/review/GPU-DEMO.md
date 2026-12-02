# GPU demo mode: the VirtualBox guest uses the laptop's NVIDIA GPU

Optional add-on to Option A2 in DEMO.md. By default the ISO answers with its own
models on the VM's CPU, which works on any laptop. GPU demo mode sends the same
requests to two models running on the Windows host's GPU instead:

| Job | Model on the host GPU | Host address | Guest setting |
|---|---|---|---|
| Understanding commands (intent) | fine-tuned Qwen2.5-1.5B | 127.0.0.1:8081 | `OSAIMA_INTENT_URL=http://10.0.2.2:8081/v1` |
| Writing (emails, answers, longer text) | Phi-4-mini | 127.0.0.1:8082 | `OSAIMA_LLM_URL=http://10.0.2.2:8082/v1` |

The writer uses port 8082 on the host, not 8080: on Windows, 8080 is often taken
already (on the test laptop NVIDIA Broadcast holds it), and llama-server then exits.

## Why the VM cannot use the GPU directly

VirtualBox gives the guest an emulated graphics card (VMSVGA). It has no GPU
passthrough on Windows, so CUDA never reaches the guest. The 3D acceleration
setting only speeds up drawing, not computation (and DEMO.md keeps it off). So the
models run on the host, and the guest calls them over the network.

## Numbers

Intent model, 510-example test set (`bench.py distilled`):

| Where the intent model runs | intent_acc | exact_acc | p50 per request |
|---|---:|---:|---:|
| In the VM's CPU, default (0.5B, 4 threads) | 80.2 | 64.5 | ~742 ms * |
| Host GPU, GPU demo mode (1.5B, RTX 4060 Laptop) | 82.2 | 69.6 | 197 ms |

\* measured on the Windows host with the GPU hidden (`--device none -t 4`), not
inside the VM. Inside a 3 GB VM on a busy host the same model took 6-11 s per
request, against 0.6-0.9 s in GPU demo mode (see `vbox/RESULTS.md`). GPU demo mode
also makes the assistant ready about 1 s after the daemon starts instead of ~2 min.

Writer, "draft a short email to my guide asking for a meeting", measured from inside
the VM (6 GB, 4 vCPU, ISO 9a0a6):

| Where Phi-4-mini runs | Time for the email | Generation speed |
|---|---:|---:|
| In the VM's CPU, default | 242 s (488 tokens incl. prompt); the daemon timed out | ~1.2 tok/s |
| Host GPU, GPU demo mode | 1.6-1.7 s (3 runs, 115 tokens) | 81.6 tok/s |

## Setup

On Windows (the host):

1. Needs the CUDA build of llama.cpp and CUDA 13.4 (see `ai-core/llm/GPU-BENCH.md`),
   `osaima-intent-qwen1.5b-Q4_K_M.gguf` from the `intent-model-v1` release and
   `microsoft_Phi-4-mini-instruct-Q4_K_M.gguf` from
   `bartowski/microsoft_Phi-4-mini-instruct-GGUF`, both saved to `D:\osaima-models\`.
2. Double-click `ai-core\llm\start-gpu-intent.bat`. It opens a second window for
   the writer. Leave both open. Ready in a few seconds: each prints
   `listening on http://127.0.0.1:...`. Together they use about 5.8 GB of the 8 GB
   of VRAM.
   Both listen on 127.0.0.1 only, so nothing is reachable from the LAN or the
   venue Wi-Fi. VirtualBox NAT still reaches them: inside the guest the address
   10.0.2.2 is the host's own loopback.

Once, with the VM powered off (VirtualBox 7 blocks the guest from reaching the
host's loopback by default; without this the guest gets no answer from 10.0.2.2):

```bat
"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" modifyvm "<your VM name>" --nat-localhostreachable1 on
```

Inside the VM (it is a live ISO, so this is lost on reboot), open the terminal:

```sh
printf 'OSAIMA_INTENT_URL=http://10.0.2.2:8081/v1\nOSAIMA_LLM_URL=http://10.0.2.2:8082/v1\n' >> ~/.config/osaima/llm.env
systemctl --user restart osaima-mcp-daemon
```

The daemon reads both settings from `llm.env` when it starts. If a host server is
not reachable it falls back to the in-VM model, so a closed window degrades the
demo instead of breaking it.

To check from the guest: `curl -s http://10.0.2.2:8081/health` and
`curl -s http://10.0.2.2:8082/health` should both print `{"status":"ok"}`.

## Before presenting

- Close games, Discord, browsers with video and anything else using the GPU or
  CPU. During a test with a game running in the background, intent latency on the
  same requests went from ~190 ms to 370-550 ms.
- Plug the laptop in and use the High performance power plan: NVIDIA laptop GPUs
  throttle hard on battery.
- VirtualBox VM: 6 GB RAM leaves about 3 GB for Windows and the two model servers
  (they live in VRAM and use little system RAM).

## What the servers run

```
llama-server -m microsoft_Phi-4-mini-instruct-Q4_K_M.gguf -ngl 99 -c 8192 ^
  --host 127.0.0.1 --port 8082 --jinja -np 1 --alias osaima-local
llama-server -m osaima-intent-qwen1.5b-Q4_K_M.gguf -ngl 99 -c 2048 ^
  --host 127.0.0.1 --port 8081 --jinja -np 1 --alias osaima-intent
```

`-ngl 99` puts every layer on the GPU, `-c 2048` is plenty for the short intent
prompt and `-c 8192` leaves room for long writing requests, `-np 1` keeps a single
slot (one presenter, one request at a time). Checked on the host: the same 20 test
requests give the same intent answers with and without `--jinja` and with
`-c 2048` or `-c 4096`.
