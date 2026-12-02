# OSAIMA MCP Servers (FastMCP Prototypes)

This directory contains standalone Model Context Protocol (MCP) servers built with Python and FastMCP:

- `filesystem_mcp.py` — File reading, directory listing, and glob search.
- `process_mcp.py` — Process inspection, CPU/memory tracking, and signal management.
- `network_mcp.py` — Network status and interface telemetry.
- `system_monitor_mcp.py` — CPU, RAM, disk, and sensor monitoring.
- `terminal_mcp.py` — Sandboxed command execution over stdio.
- `ui_automator_mcp.py` — Window and UI automation helpers.

## Architecture Note

In the production OSAIMA live desktop environment, low-latency, kernel-enforced execution is handled natively by the Rust core (`ai-core/mcp-daemon/src/`):
- Typed, undoable file operations: `files.rs`
- Window & layout management: `desktop.rs` (via Sway IPC)
- Hardware & desktop settings: `syssettings.rs` & `os_control.rs`
- Sandboxed execution: `executor.rs` + `osaima-jail` (bubblewrap + Landlock ABI v6 + seccomp-bpf)
- Vitals & pressure monitoring: `health.rs`

These Python scripts serve as standalone external MCP servers compliant with the standard Model Context Protocol over stdio for external MCP client inspection and test harnesses.
