#!/usr/bin/env python3
"""One JSON-RPC call to the OSAIMA daemon from inside the guest (test harness helper).
    python3 guest_rpc.py METHOD '{"param": 1}'"""
import json
import os
import socket
import sys

s = socket.socket(socket.AF_UNIX)
s.settimeout(30)
s.connect(f"/run/user/{os.getuid()}/osaima/mcp.sock")
s.sendall((json.dumps({"jsonrpc": "2.0", "id": "1", "method": sys.argv[1],
                       "params": json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}}) + "\n").encode())
buf = b""
while not buf.endswith(b"\n"):
    chunk = s.recv(65536)
    if not chunk:
        break
    buf += chunk
print(buf.decode(errors="replace").strip())
