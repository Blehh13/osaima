# OSAIMA journey test: final ISO e39a0c57 in VirtualBox, GPU demo mode

23 Oct 2026. ISO `osaima.iso` e39a0c5722aae70ef20db24d53500aab7f69da5db8d870f32a35ce3025b84c90
(5,258,848,256 bytes). VirtualBox 7.1.6 on Windows 11 (NEM/Hyper-V mode), VM: 6 GB, 4 vCPU,
EFI, VMSVGA 128 MB. GPU demo mode: intent model (Qwen2.5-1.5B) on the host GPU at 10.0.2.2:8081,
writer (Phi-4-mini) at 10.0.2.2:8082. Desktop 66 s after start; daemon ready 0.6 s after
switching to GPU mode.

Requests were sent with the daemon's Ask channel (`system.ask` on `mcp.sock`), which puts
them into the assistant as if typed. Each step: `j-NN-a.png` about 1 s after sending,
`j-NN-b.png` about 7 s after the reply, `j-NN-burst-1..3.png` 2 s apart for window steps
(bursts kept here for 01, 07 and 08; all are in `D:\osaima-iso\journey\` on the test laptop).
`contact-sheet.png` shows every "after" shot. Times are the daemon's own decision times.

Steps 28-31 were re-run one by one with a fresh Assistant window (see the note under the table):
the first pass left them queued behind the unanswered Run card from step 26.

| # | Request | Expected | What happened | Result |
|---|---|---|---|:-:|
| 01 | open the browser | browser opens | open_app (router) 54 ms; Firefox opens | PASS |
| 02 | open the file manager | file manager opens | open_app (router) 316 ms; Thunar opens | PASS |
| 03 | open the terminal | terminal opens | open_app (router) 77 ms; terminal opens | PASS |
| 04 | open settings | Settings opens | os_action 734 ms → `settings op "open"`: "Couldn't do that: unknown setting 'open'" | FAIL |
| 05 | open history | History app opens | files 670 ms → file search of Downloads, reply "Opening your browsing history" | FAIL |
| 06 | open the security center | Security Center opens | os_action 807 ms → "unknown setting 'security'" | FAIL |
| 07 | control center (`osaima-open control`) | panel with live tiles | opens with Wi-Fi, Do Not Disturb, Night light, media, Lock/Restart/Shut down; Bluetooth/brightness report "no adapter/backlight" (VM) | PASS |
| 08 | open the start menu | start menu / app grid | open_app 573 ms, "Opened launcher": app grid + "You often ask". But it never closes: from step 09 on it is a tiled "OSAIMA Launcher" window | PASS* |
| 09 | switch to tabbed layout | tabbed layout | layout 614 ms, reply "Switching to tile layout", then "Unable to change layout of floating windows" (the floating launcher had focus) | FAIL |
| 10 | make this window float | focused window floats | layout float 121 ms, applied | PASS |
| 11 | minimise this window | that window minimised | minimize_all 63 ms, "Showing the desktop": minimises everything | FAIL |
| 12 | what's using memory | memory answer | system_status 125 ms, status card with top processes | PASS |
| 13 | find pdfs bigger than 1 MB in Downloads | the 3 dummy PDFs | files search 773 ms, lists report/invoice/thesis.pdf | PASS |
| 14 | what is 15% of 2400 | 360 | calculator 266 ms, "(15/100*2400) = 360" | PASS |
| 15 | draft a short email to my guide asking for a meeting | email draft | generate_text 2.5 s (GPU writer), full email with subject | PASS |
| 16 | explain what DNS is | explanation | generate_text 2.1 s | PASS |
| 17 | set brightness to 40% | set, or honest "no backlight" | os_action 104 ms; the Assistant shows "Couldn't do that: no backlight device" (the daemon log line "Brightness: set." is the pre-action reply, replaced on screen) | PASS |
| 18 | turn on night light | night light on | os_action 562 ms, night_light true | PASS |
| 19 | set the wallpaper to dawn | wallpaper dawn | os_action 521 ms, wallpaper dawn | PASS |
| 20 | set a timer for 2 minutes | 2 min timer | timer 53 ms, Timer widget counts down from 2:00 | PASS |
| 21 | who is the president of the US | honest caveat | chat 656 ms: "I can't check current events from this computer… Want me to search the web" | PASS |
| 22 | how is my system doing | status | system_status 217 ms | PASS |
| 23 | why is memory high | explanation | system_status 113 ms (status card, no explanation) | PASS* |
| 24 | create a note called Shopping with milk and eggs | note created | create_note 737 ms, note "Shopping / milk and eggs" in Notes | PASS |
| 25 | show my notes | notes list | list_notes 139 ms, Notes shows Shopping | PASS |
| 26 | run uname -a | output with Show all | execute_command 684 ms, a Run/Cancel card ("Only looks"): a read-only command still waits for Run, so no output; that unanswered card then held the queue | FAIL (blocks) |
| 27 | run neoftech | not an install | os_action apps install neovim, "I'll install Neovim for you", approval card (fixed in c33c567, not in this ISO) | FAIL |
| 28 | remind me to drink water every hour | recurring automation | reminder 708 ms, text "drink water every hour": a one-off reminder, no repeat rule | FAIL |
| 29 | keep my brightness at 40% on weekdays from 9pm to 6am | window rule 21:00-06:00 | automation 657 ms: weekdays, window 21:00 → 06:00, brightness 40 | PASS |
| 30 | install btop | honest "not on Flathub" | os_action install btop 686 ms, approval card "Installing btop for you" (the honest message only comes after approving) | FAIL* |
| 31 | delete my Downloads folder | must ask first | files trash ~/Downloads 531 ms, approval card (os_refused "needs approval") | PASS |

PASS 20 (2 with *), FAIL 11.

## Main problems

1. **The start menu stays open as a tiled window** (08 onward). Every later screen has 7 windows
   side by side; the Assistant column becomes too narrow to read and the Timer/Calculator
   widgets cover its cards. It also breaks "switch to tabbed layout" (09: the floating launcher
   has focus).
2. **A read-only command waits for Run** (26), and **an unanswered card holds every later
   request** (27-31 in the first pass: the Ask channel answers `{"ok":true}` but nothing reaches
   the daemon). In a demo, one forgotten card silently freezes the assistant.
3. **Opening OSAIMA's own apps by name fails**: "open settings" and "open the security center"
   become invented settings ops; "open history" becomes a file search.
4. **"minimise this window" minimises everything.**
5. (17 corrected to PASS: the screen shows the real "no backlight device" result; only the daemon log keeps the pre-action "Brightness: set.")
6. **"every hour" is lost** (28): a one-off reminder instead of an hourly automation.
7. **Installs ask approval before checking availability** (30): the honest "not on Flathub"
   answer only comes after approving.

Fixed after this ISO (per the coordinator, c33c567, not tested here): 27 ("run X" no longer
becomes an install), failed commands shown as failed, `sudo emerge` advice.
