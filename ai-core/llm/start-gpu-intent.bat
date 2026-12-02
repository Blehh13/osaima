@echo off
rem OSAIMA GPU demo mode: serves OSAIMA's two local models on this Windows laptop's
rem NVIDIA GPU so an OSAIMA VirtualBox guest can use them through 10.0.2.2
rem (VirtualBox NAT maps 10.0.2.2 to this host's loopback):
rem   intent model (fine-tuned Qwen2.5-1.5B)  http://127.0.0.1:8081/v1
rem   writing model (Phi-4-mini)              http://127.0.0.1:8082/v1
rem (not 8080: NVIDIA Broadcast and other apps often hold 8080 on Windows)
rem Both listen on 127.0.0.1 only: nothing is exposed on the LAN.
rem See docs/review/GPU-DEMO.md. Close both windows to stop the servers.

rem Edit these paths if your copies live elsewhere.
set "LLAMA_SERVER=D:\llama.cpp\build\bin\llama-server.exe"
set "INTENT_MODEL=D:\osaima-models\osaima-intent-qwen1.5b-Q4_K_M.gguf"
set "WRITER_MODEL=D:\osaima-models\microsoft_Phi-4-mini-instruct-Q4_K_M.gguf"
set "CUDA_BIN=D:\CUDA\v13.4\bin"

if not exist "%LLAMA_SERVER%" (echo llama-server not found: %LLAMA_SERVER% & pause & exit /b 1)
if not exist "%INTENT_MODEL%" (
  echo Model not found: %INTENT_MODEL%
  echo Download osaima-intent-qwen1.5b-Q4_K_M.gguf from the intent-model-v1 release.
  pause & exit /b 1
)
if not exist "%WRITER_MODEL%" (
  echo Model not found: %WRITER_MODEL%
  echo Download microsoft_Phi-4-mini-instruct-Q4_K_M.gguf from bartowski/microsoft_Phi-4-mini-instruct-GGUF.
  pause & exit /b 1
)
rem CUDA 13 keeps its runtime DLLs in bin\x64
set "PATH=%CUDA_BIN%\x64;%CUDA_BIN%;%PATH%"

echo Starting the OSAIMA writing model on the GPU at http://127.0.0.1:8082/v1 (separate window)
start "OSAIMA writing model (Phi-4-mini, port 8082)" "%LLAMA_SERVER%" -m "%WRITER_MODEL%" -ngl 99 -c 8192 --host 127.0.0.1 --port 8082 --jinja -np 1 --alias osaima-local

echo Starting the OSAIMA intent model on the GPU at http://127.0.0.1:8081/v1
echo In the VM:  printf 'OSAIMA_INTENT_URL=http://10.0.2.2:8081/v1\nOSAIMA_LLM_URL=http://10.0.2.2:8082/v1\n' ^>^> ~/.config/osaima/llm.env
echo             systemctl --user restart osaima-mcp-daemon
"%LLAMA_SERVER%" -m "%INTENT_MODEL%" -ngl 99 -c 2048 --host 127.0.0.1 --port 8081 --jinja -np 1 --alias osaima-intent
pause
