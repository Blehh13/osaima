// In-depth technical implementation sections (Chapter 6), written from the source.
module.exports = (x) => {
  const { add, H2, H3, H4, R, L, table, figure, listing } = x;

  add(H2("Implementation in Depth: The AI-Core Daemon"));
  add(R("The daemon (ai-core/mcp-daemon) is a single Rust binary built on the Tokio asynchronous runtime. It is started at login as a systemd user service (osaima-mcp-daemon.service) and owns every decision the assistant makes. Nothing in the user interface can act on the system directly; the shell windows only send requests and render answers."));
  add(H3("Process model and transport"));
  add(L([
    "**Socket.** The daemon binds a Unix domain socket at $XDG_RUNTIME_DIR/osaima/mcp.sock (falling back to /tmp/osaima_mcp.sock outside a session; $OSAIMA_MCP_SOCKET overrides both). The runtime directory belongs to the user and is mode 0700, so other users cannot connect.",
    "**Protocol.** JSON-RPC 2.0, one request per line: {\"jsonrpc\":\"2.0\",\"id\":\"1\",\"method\":\"system.ask\",\"params\":{\"query\":\"…\"}}. Each connection is served by its own Tokio task, so a slow model call never blocks a window action.",
    "**Long calls off the UI thread.** The Tauri app host marks all 38 of its commands #[tauri::command(async)], so a daemon call that waits for a model never freezes a window (an early version that ran them on the GTK main thread left the control center blank for seconds).",
    "**Blocking work.** File, settings and desktop operations run in tokio::task::spawn_blocking, D-Bus calls (logind, NetworkManager, BlueZ, MPRIS, notifications) use the asynchronous zbus proxies.",
    "**State.** The audit log, taint table, behaviour store (SQLite), automation rules (~/.config/osaima/automations.json), UI flags (~/.config/osaima/ui.json) and the undo log are owned by the daemon and shared between tasks through Arc and Mutex.",
  ]));
  add(H3("The request pipeline, step by step"));
  add(R("A request sent with system.ask travels the following path (main.rs). Each step is a plain function, so it can be unit-tested in isolation."));
  add(table("Stages of system.ask", ["#", "Stage", "What happens"], [
    ["1", "Greeting and arithmetic", "Greetings and expressions such as \"12 plus 30\" are answered immediately (about 1 ms) without any model."],
    ["2", "Router (L1)", "The MiniLM router returns an intent, a track and a confidence; when the confidence passes 0.7 (0.35 if the slot extractor confirms) and the slots are complete, nlu::fast_intent builds the action directly (about 41 ms)."],
    ["3", "Fast-path exclusions", "The fast path is skipped for how-to questions, scheduled requests, multi-part requests, single-window minimise, web and developer requests, destructive requests, full screen and folder plans, so the model and the guards decide those."],
    ["4", "Context", "The current local time, the last six conversation turns, stated preferences and, when present, untrusted content (clipboard, files, pages) fenced as data with a canary token."],
    ["5", "Local-first parse (L2)", "local_first sends the short 351-token prompt and a JSON schema to the intent server on port 8081; the grammar guarantees valid JSON naming a known intent."],
    ["6", "Writer (L3)", "Only for generate_text or notes marked write: the writer composes the text (Phi-4-mini on the device, or the cloud model in Fast mode)."],
    ["7", "Risk annotation", "annotate_risk adds the tier of every proposed command; taint and injection flags are recorded in the audit log."],
    ["8", "Guards", "mismatched, app_install_command, start-not-install, own_app, one_window, web_request, dev_request, email_request, folder_and_move, destructive_request, full screen, time and date, stated_layout and stated times for automations."],
    ["9", "Learning and reply", "behavior.log_request stores the request and outcome in SQLite; the action, its source, timing, the router's view and the number of context items go back to the window."],
  ], [0.5, 2.5, 8]));
  add(R("Listing §.1 shows how the fast path is entered only when no guard needs to look at the request first."));
  add(listing("ai-core/mcp-daemon/src/main.rs", "if let Some(fast) = verdict.as_ref()", 12, "Entering the router's fast path"));
  add(R("After the model has answered, the guards run in a fixed order (Listing §.2)."));
  add(listing("ai-core/mcp-daemon/src/main.rs", "if let Some(a) = dev_request(query)", 34, "The guard sequence after the model's answer"));
  add(H3("Model serving"));
  add(R("Two llama.cpp servers run as systemd user services. The intent server (osaima-intent-llm.service) starts at login and stays loaded; the writer (osaima-llm.service) is started only on demand and is rate-limited, so an idle desktop never carries the 2.5 GB model."));
  add(table("Model servers", ["Property", "Intent server (L2)", "Writer (L3)"], [
    ["Model", "osaima-intent-qwen0.5b Q4_K_M (398 MB)", "Phi-4-mini Q4_K_M (2.5 GB)"],
    ["Address", "127.0.0.1:8081 (or OSAIMA_INTENT_URL)", "127.0.0.1:8080 (or OSAIMA_LLM_URL)"],
    ["Context", "2,048 tokens, one slot (-np 1)", "8,192 tokens"],
    ["Threads", "half the cores, between 1 and 8", "all cores but one"],
    ["Started", "at login, then a warm-up request (ExecStartPost)", "on the first writing request; the daemon waits up to 180 s for /health"],
    ["Timeouts", "30 s per request, 600 s for the warm-up", "600 s per request, with an honest message when CPU writing is slow"],
    ["Service settings", "TimeoutStartSec=360", "Nice=10, CPUWeight=40, never enabled at boot"],
  ], [2, 4, 4]));
  add(listing("ai-core/llm/start-intent-llm.sh", "cores=$(nproc)", 6, "Starting the intent server with half of the cores"));
  add(R("Thread counts were chosen by measurement: with both servers using every core, the processor was oversubscribed and the first answer after a cold start took about 400 s; halving the intent server's threads brought it to 14 s and kept the desktop responsive. In GPU demo mode both URLs point at llama-server instances on the Windows host, reached through VirtualBox's NAT gateway 10.0.2.2."));

  add(H2("Implementation in Depth: Security"));
  add(H3("Risk tiers from command text"));
  add(R("security::assess splits a shell line on ;, &&, ||, pipes and new lines and classifies each simple command. The line takes the highest tier of its parts. The lists below are the actual ones in security.rs."));
  add(table("Command classification lists (security.rs)", ["List", "Commands", "Effect"], [
    ["Read-only", "ls cat head tail less more grep egrep rg find fd du df free ps pgrep uptime uname whoami id pwd echo printf date cal which whereis type file stat wc sort uniq cut tr lsblk lscpu lsusb lspci lsmod nproc hostname env printenv journalctl sensors ping ip ifconfig nmcli iwgetid neofetch fastfetch tree basename dirname realpath readlink md5sum sha256sum diff true test", "Tier 0: runs without asking (unless tainted)"],
    ["Destructive", "rm rmdir dd shred wipefs fdisk sfdisk parted mkswap shutdown reboot poweroff halt killall pkill truncate userdel groupdel passwd chpasswd visudo mount umount swapoff iptables nft insmod rmmod modprobe crontab at", "Tier 2: approval plus the typed word confirm"],
    ["Privilege", "sudo su doas pkexec run0", "Tier 2, and refused inside the jail by no_new_privs"],
    ["System paths", "/etc /boot /dev /sys /proc /usr /bin /sbin /lib /var/lib", "Writing there raises the tier"],
    ["Anything else", "unknown programs", "Tier 1: one approval (never treated as read-only)"],
  ], [2, 7, 3]));
  add(listing("ai-core/mcp-daemon/src/security.rs", "const READ_ONLY", 22, "The command lists behind the risk tiers"));
  add(R("find with -exec or -delete is judged by the command it runs, and redirections that write files raise a read-only command to tier 1. The tier is computed again by system.execute_command at execution time, so a modified window cannot downgrade it."));
  add(H3("The sandbox: bubblewrap"));
  add(R("executor::sandbox builds the command line for every AI-run command. It runs under timeout (with --kill-after=5) and bubblewrap with the following arguments:"));
  add(L([
    "--ro-bind / / : the whole filesystem is read-only; only the scope's folders are re-bound writable with --bind.",
    "--dev /dev, --proc /proc and --tmpfs /tmp: a private /dev, /proc and an empty /tmp.",
    "--tmpfs /run/user/<uid> and --tmpfs /run/dbus: the session bus, the display and the daemon's own socket disappear, so a fooled command cannot call the daemon with an approved flag or drive the desktop.",
    "Every protected path is hidden: directories become empty tmpfs mounts, files are bound to /dev/null (Table below).",
    "--unshare-all with --share-net only when the approved scope allows the internet; --die-with-parent and --new-session stop escapes through the terminal.",
    "--clearenv, then a short allowlist (PATH, LANG, USER, HOME and the working directory): the cloud key, D-Bus and display addresses never reach the command.",
  ]));
  add(listing("ai-core/mcp-daemon/src/executor.rs", "fn sandbox(scope", 40, "Building the bubblewrap command line"));
  add(table("Paths hidden from AI-run commands and refused by the file tools", ["Protected path (relative to $HOME)"], [
    [".ssh, .gnupg, .pki, .password-store, .local/share/keyrings"], [".config/osaima, .local/share/osaima (OSAIMA's key, audit log and models)"],
    [".mozilla, .config/google-chrome, .config/chromium, .config/BraveSoftware, .thunderbird"], [".aws, .azure, .kube, .docker, .config/gcloud, .config/gh, .netrc, .git-credentials"],
  ], [1]));
  add(H3("The kernel jail: osaima-jail"));
  add(R("Inside bubblewrap, the command is started through osaima-jail, a small Rust program that confines itself and then executes the command, so every limit is inherited by all child processes and cannot be lifted from inside."));
  add(L([
    "**no_new_privs** (prctl PR_SET_NO_NEW_PRIVS): set-uid programs such as sudo, su and pkexec cannot gain privileges.",
    "**Landlock**: read and execute are allowed everywhere; write is allowed only on /tmp, /dev and, for approved changes, the scope's folder in $HOME. On Linux 6.12 and later, Landlock scoping also blocks abstract Unix sockets and signals to processes outside the jail. The result string reports exactly what was enforced (full, partial or absent), so the system never claims more protection than the running kernel gives.",
    "**seccomp-bpf**: the system calls in Table below return EPERM.",
    "**Resource limits**: maximum processes, file size and CPU time are capped with setrlimit.",
  ]));
  add(listing("ai-core/mcp-daemon/src/bin/osaima-jail.rs", "fn landlock(write", 40, "Applying Landlock and the seccomp filter in osaima-jail"));
  const sys = "acct add_key adjtimex bpf chroot clock_settime delete_module finit_module init_module ioperm iopl kexec_file_load kexec_load keyctl mount open_by_handle_at perf_event_open pivot_root process_vm_readv process_vm_writev ptrace quotactl reboot request_key setns settimeofday swapoff swapon syslog umount2 unshare userfaultfd".split(" ");
  const q = Math.ceil(sys.length / 4);
  add(table("System calls denied by the seccomp filter (EPERM)", ["System call", "System call", "System call", "System call"], Array.from({ length: q }, (_, i) => [sys[i] || "", sys[i + q] || "", sys[i + 2 * q] || "", sys[i + 3 * q] || ""]), [1, 1, 1, 1]));
  add(H3("Untrusted content, taint and canaries"));
  add(R("guard.rs treats text from outside sources (clipboard, files handed in, web pages, e-mail, file names) as data. It strips instruction-like phrases (\"ignore previous instructions\", role overrides, fake system tags), wraps the rest in an untrusted fence, and inserts a random canary token. If the canary appears in the model's output, the answer is discarded and an injection is recorded. Every action proposed while such text was in the prompt is tainted for 30 minutes: even a read-only command then needs approval."));
  add(listing("ai-core/mcp-daemon/src/guard.rs", "pub fn sanitize", 30, "Sanitising and fencing untrusted text"));
  add(H3("Audit log"));
  add(R("Every action, refusal, failure and guard decision is appended to ~/.local/share/osaima/audit.log as one JSON line containing the time, the event, its details, the previous record's hash and its own hash h_i = SHA-256(h_{i−1} ‖ r_i). system.audit_verify walks the chain and reports the first record whose hash does not match. The Security Center's Verify chain button and the History window both use it."));
  add(listing("ai-core/mcp-daemon/src/security.rs", "pub fn verify(&self)", 30, "Verifying the hash chain of the audit log"));

  add(H2("Implementation in Depth: Files, Plans and Agent Tasks"));
  add(L([
    "**Path confinement.** files::resolve expands ~, resolves .. without touching the disk, and refuses anything outside $HOME or under a protected path. Whole-home operations (~, ~/*, ~/.*) are refused before any approval card.",
    "**Typed operations.** search (by words, kind, size and age), list, open, reveal, copy, move, rename, trash, mkdir and undo. Nothing is ever overwritten silently, and an impossible request fails before the user is asked.",
    "**Undo.** Each change is pushed to an undo log; trash uses the freedesktop Trash so files can also be restored from the file manager.",
    "**Plans.** An orchestrate action is shown as one card listing every step and its tier. One approval runs the steps in order and stops at the first failure; a later step can use an earlier step's results (\"paths\": {\"from_step\": 1}). Undo the whole plan reverses every step.",
    "**Grounded plans.** For \"make a folder called X and move the Y files into it\", the daemon searches for the real files first and builds the plan next to them, so the model never invents file names.",
    "**Agent tasks.** For jobs whose steps depend on earlier results, the model proposes a scope (one folder, internet yes or no, an outline) that the user approves once. A tool loop (run_command, write_file, read_file, list_dir, open_for_user) then runs up to 30 steps in 20 minutes, 5 minutes per step, each inside the jail with writes allowed only in the approved folder.",
  ]));
  add(listing("ai-core/mcp-daemon/src/files.rs", "pub fn resolve(raw", 34, "Confining a path to the home folder"));
  add(listing("ai-core/mcp-daemon/src/main.rs", "fn folder_and_move", 30, "Building a plan from the files that exist"));

  add(H2("Implementation in Depth: Automations"));
  add(R("automations.rs turns a request into a rule {trigger, actions, only_if, hold, once}. Rules are approved when created, saved to ~/.config/osaima/automations.json and checked every 20 seconds. Power actions first wait 60 seconds behind a notification that can cancel them, and every run is written to the audit log."));
  add(table("Automation triggers", ["Trigger", "Example request", "Behaviour"], [
    ["window", "brightness 40% on weekdays 9 pm to 6 am", "Applies at the start, restores the previous value at the end"],
    ["daily / at", "every day at 9 open the terminal; at 23:30 turn the volume down", "Repeating or one-off times"],
    ["every", "remind me to drink water every hour", "Fixed interval"],
    ["after_task / process_exit", "shut down when this download finishes", "Fires once when the task or program ends"],
    ["on_login", "after reboot set brightness to 60%", "Once at the next login"],
    ["battery / power", "when the battery drops below 20%, dim the screen", "On the change, not while it stays true"],
    ["network", "when I connect to wifi, open the browser", "On connect or disconnect"],
    ["app_open / app_close", "when I open the player, turn on do not disturb", "With hold, undone when the app closes"],
    ["health", "when the computer gets too hot, tell me", "From the health watch"],
  ], [2, 5, 4]));
  add(R("Conditions (only_if) can require battery or mains power, online or offline, an open application, or a time range. Because the small model sometimes mis-encodes times, the daemon parses times written in the request (\"9pm\", \"6:30 a.m.\", \"21:00\", noon, midnight) and overrides the model's values; this removed an observed error in which 9 pm became 22:00."));
  add(listing("ai-core/mcp-daemon/src/automations.rs", "fn stated_times(q", 30, "Reading the times the user stated"));

  add(H2("Implementation in Depth: The Desktop"));
  add(H3("Compositor, top bar and windows"));
  add(L([
    "**sway** (Wayland) is the window manager. desktop.rs talks to it over its IPC socket (located from $SWAYSOCK or the newest socket in the runtime directory) for windows, layouts, workspaces and full screen.",
    "**waybar** forms the top bar. Left: logo, workspaces, mode and a task bar of open windows. Centre: clock. Right: restore, minimise, maximise and close buttons for the focused window, media, the AI status (custom/osaima), sound, brightness, network, Bluetooth, battery, keep-awake and the Controls button.",
    "**Minimise** uses sway's scratchpad (osaima-win min/restore), which sway itself lacks as a concept.",
    "**osaima-autotile** subscribes to sway's window events and implements master-and-stack tiling: the second window turns the right half into a vertical stack, later windows join the stack, the first stacked window becomes master when the master closes, floating windows are ignored, and the start menu is closed when another window takes focus.",
    "**Brightness** uses sysfs and logind's SetBrightness (brightnessctl is not packaged in Gentoo); **night light** runs gammastep; **notifications** use mako.",
  ]));
  add(listing("desktop/bin/osaima-autotile", "def arrange(con_id)", 40, "Master-and-stack tiling over sway's IPC"));
  add(listing("desktop/sway/config", "bindsym --release Super_L", 14, "Keyboard bindings in the sway configuration"));
  add(H3("Applications as native windows"));
  add(R("Each OSAIMA application (assistant, launcher, control center, settings, history, security center, notes, calendar, monitor, task manager, knowledge, behaviour, compose and others) is a separate Tauri v2 window: osaima-app <name> starts osaima-shell --app <name>, whose WebKitGTK view loads the shared front end and mounts that app. Window rules in the sway configuration float the launcher (760×600), the control center and the compose window. In virtual machines the app host detects software rendering (WLR_RENDERER=pixman or WebKit's compositing mode) and the pages drop animations and blur, which reduced the assistant's idle CPU use from 97% to under 3%."));
  add(table("Tauri commands of the app host", ["Command group", "Commands"], [
    ["AI and daemon", "ask, classify_intent, ping_daemon, ai_status, set_llm_mode, set_api_key, validate_api_key, task_rpc, suggestions, routines, routine_save, routine_delete, routine_note"],
    ["Actions", "os_action, assess_command, execute_ai_command, run_command, kill_process, list_processes, shutdown_os"],
    ["Audit", "audit_tail, audit_query"],
    ["System and files", "get_system_stats, system_get_suggestion, get_wifi_network, read_dir, clean_storage, fix_network, freeze_heavy_apps, unfreeze_apps"],
    ["Terminal and clipboard", "spawn_pty, write_pty, resize_pty, clip_read, clip_write, shared_take"],
    ["Rendering", "software_rendering"],
  ], [2, 8]));
  add(H3("Applications from Flathub"));
  add(R("apps.rs searches, installs, removes and opens Flathub applications per user (flatpak --user), so no administrator rights are needed. Installation runs in the background and ends with a notification. A Flathub search ranks results by name match and penalises documentation packages; a request for something that is not on Flathub is answered before the approval card, with an alternative when one exists (for btop: htop is installed)."));
  add(H3("Developer and browser actions"));
  add(L([
    "**React starter project** (devtools.rs): after approval, writes package.json, vite.config.js, index.html, src/main.jsx, src/App.jsx and a src/blueprint/ folder of mock components (Button, Card, useFetch and a guide) inside $HOME, then runs npm install in the background when Node.js is present.",
    "**Kill port**: reads the listening sockets with ss, and after approval stops only the user's own programs on that port, never OSAIMA or its model servers.",
    "**Browser**: opens a site (\"open youtube\", \"go to github.com\"), YouTube results (\"play X on youtube\"), localhost ports and web searches in Firefox. Only http and https addresses with safe characters are accepted. Media keys (MPRIS) pause, play and skip a playing video.",
    "**E-mail**: the writer drafts the message; the Compose window offers To, Cc, Bcc, the sender and an editable body, and Send opens Gmail's compose page prefilled, so OSAIMA never stores a password or sends mail itself.",
  ]));
  add(listing("ai-core/mcp-daemon/src/desktop.rs", "pub fn web_url(raw", 20, "Accepting only safe web addresses"));
  add(listing("ai-core/mcp-daemon/src/devtools.rs", "fn kill_port(params", 24, "Stopping the user's own program on a port"));

  add(H2("Implementation in Depth: Building the Distribution"));
  add(R("The image is built by two scripts. build_vm_image.sh produces the root filesystem; build_iso.sh turns it into a hybrid live ISO."));
  add(table("Build stages", ["Script", "Stage", "Details"], [
    ["build_vm_image.sh", "Fetch stage3", "Gentoo's base system tarball"],
    ["", "Configure Portage", "Binary package host, USE flags (e.g. gammastep with Wayland)"],
    ["", "Install packages in a chroot", "Binary packages; chroot mounts made private (--make-rslave) so unmounting never touches the host"],
    ["", "Install OSAIMA", "Daemon, jail, app host, front end, desktop tools, sway and waybar configuration, models, Piper and Whisper"],
    ["", "Configure the system", "os-release (NAME=OSAIMA), user osaima in wheel with sudo, user services enabled, the welcome tour marked seen"],
    ["build_iso.sh", "Live initramfs", "dracut with dmsquash-live and the virtual GPU drivers (vmwgfx, virtio_gpu, bochs, qxl)"],
    ["", "Squash the root filesystem", "xz-compressed squashfs (about 2.3 GB)"],
    ["", "Build the ISO", "xorriso, BIOS and UEFI boot, GRUB entry \"OSAIMA — live\", volume label OSAIMA"],
  ], [2.5, 3, 6]));
  add(listing("build-tools/scripts/build_iso.sh", "Building the ISO", 14, "Building the hybrid BIOS and UEFI ISO"));
  add(R("User services in the image: osaima-mcp-daemon (the AI core), osaima-router (the MiniLM router), osaima-intent-llm (the intent model), osaima-llm (the writer, on demand) and osaima-shell-web; Bluetooth is enabled system-wide. The login shell waits for the GPU device before starting sway, which fixed a 'Found 0 GPUs' failure on a second boot in VirtualBox."));

  add(H2("Implementation in Depth: Performance Engineering"));
  add(table("Measured performance problems and their fixes", ["Symptom", "Cause found by measurement", "Fix", "Result"], [
    ["Desktop lag in VMs", "WebKit compositing at 97–100% CPU in software rendering", "Detect software rendering; drop animation and blur", "Idle CPU 97% → under 3%"],
    ["First answer took ~400 s", "Intent and writer servers both using all cores", "Intent server uses half the cores", "14 s after a cold start"],
    ["CPU pinned at idle", "Warm-up retries piling up every 30 s", "One long warm-up request", "No retry storm"],
    ["Writer loaded at idle", "Background tips and classification fallback started Phi-4-mini", "Never load the writer to classify or for tips on-device", "2.5 GB never loaded at idle"],
    ["Blank control center", "Synchronous Tauri commands on the GTK thread; 25 s Bluetooth D-Bus wait", "Async commands; immediate answer without an adapter", "Tiles update independently"],
    ["Writing timed out at 242 s", "CPU-only writing with too few threads", "All cores but one, 600 s limit, honest message", "Writing completes; GPU mode 1.3–3.4 s"],
  ], [2.5, 3.5, 3.5, 2.5]));
};
