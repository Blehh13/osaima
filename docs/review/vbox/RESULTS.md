# osaima.iso in VirtualBox: functional test, 23 Oct 2026

ISO: `osaima.iso`, 5,254,297,600 bytes, sha256 `975061300a180803c16c603231599149ec8f8ff85b3c7fdc0b4a383c73523f7d`.
Host: Windows 11, RTX 4060 Laptop, 16 GB RAM. VirtualBox 7.1.6, VM: Linux 64-bit, EFI,
4 CPUs, VMSVGA, 128 MB VRAM, 3D off, NAT.

**Timings are not representative of a presentation laptop.** The VM had to run with
3 GB RAM instead of 6 GB, because the host's other open apps left about 1 GB free (6 GB
and 4 GB VMs drove host available memory to 148 MB and 9 MB within a minute). Also,
Virtual Machine Platform and WSL are enabled on this host, so VirtualBox ran on top of
Hyper-V (`NEM` in VBox.log), the slow mode DEMO.md warns about.

## Results

| Check | Result | Notes |
|---|:-:|---|
| Boot 1 to full desktop | PASS | wallpaper at 67 s, top bar + Assistant + Onboarding by 77 s after VM start. Userspace up at 45.7 s (systemd-analyze) |
| Top bar | PASS | new window buttons (– □ ×), taskbar entries, AI status, Online, Battery, Sleep, Controls |
| "Found 0 GPUs" (second-boot race) | PASS | 0 on all 4 boots |
| Reboot via `acpipowerbutton` | **FAIL** | guest still running after 126 s. logind never logs a power-key event, so the guest ignores the ACPI button |
| Boot after hard `reset` | PASS | desktop after 58 s |
| Boot after power off + start | PASS | desktop after 67-72 s (boots 2 and 4) |
| Open Settings (`osaima-open settings`) | PASS | window in 448 ms |
| Control center (`osaima-open control`) | **FAIL** | window appears after 16.2 s, but its panel stays blank (still blank 22 s later). Super+C sent through VirtualBox did not reach sway; the binding `$mod+c` exists |
| Intent model ready after boot | slow | in-VM model loaded at 68 s, but the daemon only reports ready at 183 s: its first warm-up at 47 s goes to port 8080 (general model, not started at boot) and the next try is ~135 s later |
| "AI:" indicator | **FAIL** (boot 1) | stayed "AI: starting" for over 10 min on boot 1 although the daemon logged "intent model ready" at 183 s. Correct on boot 2 |
| "move the screenshots from Pictures into a folder called Shots" | answers, wrong | real answer (not "still getting ready") at about 4.5 min after boot: "Couldn't do that: ~/Pictures/screenshot1.png doesn't exist", 11.2 s. The model invented a file name instead of searching first |
| Instant commands (router) | PASS | open terminal 88 ms, 12 plus 30 = 42 (1 ms), 5 min timer 106 ms, volume down 117 ms (but "Could not connect to PipeWire") |
| "draft an email to my professor..." | **FAIL** | needs the general model (port 8080), which is not running: "No LLM backend answered (the on-device model is starting ..., please ask again shortly)", shown as "I can't reach the AI core right now". Misleading; asking again does not help |
| Screen lock | note | swayidle locks after 15 min idle; the lock screen is the wallpaper only, with no prompt or clock |

## CPU vs GPU demo mode (same requests, typed into the assistant)

| Request | In-VM CPU, 0.5B | Host GPU, 1.5B (GPU-DEMO.md) |
|---|---:|---:|
| find pdfs bigger than 10 MB | 6.3 s | 0.85 s |
| remind me to call mom at 6 pm | 8.8 s | 0.57 s |
| show me photos from last week | n/a | 4.2 s |
| close everything and open the browser | timed out after 39 s, ended "unknown" | (input merged by the test harness) |
| draft an email ... | fails (general model) | fails (same) |
| daemon "intent model ready" after daemon start | 137 s | 1.3 s |

The GPU mode only worked after `VBoxManage modifyvm <vm> --nat-localhostreachable1 on`:
VirtualBox 7 blocks the guest from reaching the host's 127.0.0.1 through 10.0.2.2 by default.

## Screenshots

1. `01-boot1-desktop-77s.png`: first boot, full desktop.
2. `02-cpu-move-screenshots-wrong-11s.png`: the move request, wrong answer after 11.2 s.
3. `03-cpu-requests.png`: instant commands, timer, calculator, terminal.
4. `04-gpu-mode-requests.png`: GPU mode answers (0.9 s, 0.6 s) and the email failure.
5. `05-control-center-blank.png`: control center window with an empty panel.
6. `06-boot4-after-reset-and-powercycle.png`: desktop after reset and power cycle.

No usable screen recording: VirtualBox restarts the recording file at each VM start and
the last one was cut by a forced power off (13.9 KB).
