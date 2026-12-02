# OSAIMA demo: go / no-go and stage script

Demo build: commit d74eeac, ISO `osaima-split.iso` 5,364,215,808 bytes, sha256
`666d1275270fbae55912f598ddcbffdf7eff4d3728271f1cd37ca192c9f8464c`.
Tested 23 Oct 2026 in VirtualBox 7.1.6 on the RTX 4060 laptop, GPU demo mode and Fast mode,
6 GB VM. Full results: `RESULTS.md` (666d1275 section at the top).

## Decision: GO

All 14 stage steps passed in GPU mode and in Fast mode. The old blocker (Compose's sender
prompt swallowing input) is gone: Compose opens as a normal window and the start menu works
right after it. Apply the coordinator's hotfix after every boot (kill port, Hindi/Kannada fonts).
Stay in GPU mode on stage: Fast mode takes 6–8 s per command here and up to 30 s when Gemini is
overloaded.

## Before the audience arrives

1. Laptop plugged in, High performance power plan. Close Chrome, Discord, Bambu Studio,
   games (the VM needs 6 GB; a game on the GPU doubles AI times).
2. Double-click `D:\osaima-gpu\ai-core\llm\start-gpu-intent.bat`. Wait until **both**
   windows say `listening on http://127.0.0.1:…`. Leave them open the whole time.
3. VirtualBox Manager → **osaima-test** → Start. Desktop in about 70 s.
4. In OSAIMA open the Terminal and type:
   ```
   printf 'OSAIMA_INTENT_URL=http://10.0.2.2:8081/v1\nOSAIMA_LLM_URL=http://10.0.2.2:8082/v1\n' >> ~/.config/osaima/llm.env
   systemctl --user restart osaima-mcp-daemon
   ```
   Top bar → **AI: on this computer**.
5. Apply the hotfix (as given by the coordinator; one curl line in the Terminal).
6. Put the demo PDFs in Downloads: `report-march.pdf`, `report-april.pdf`, `invoice-march.pdf`
   (3 MB each is fine). **Do not** keep any other file with "report" in its name there
   (see step 5 of the script).
7. Close the Terminal and Compose windows. Ask "how is my system doing" once as a warm-up.

## Stage script: every request below passed 3 out of 3

Type them exactly as written. Times are measured in the VM (median of 3).

| # | You do / type | What the audience sees | Time |
|---|---|---|---|
| 1 | what is using the most memory right now | memory answer with top processes | ~2.1 s |
| 2 | find the pdfs bigger than 1 MB in my Downloads | list of the PDFs | ~2.2 s |
| 3 | how is my system doing | system status card | ~1.4 s |
| 4 | keep my brightness at 40% on weekdays from 9pm to 6am → click **Allow** | rule added: weekdays 21:00-06:00, 40% | ~2.2 s |
| 5 | make a folder called Reports and move both report pdfs into it → **Run plan** → then click **Undo the whole plan** | 2-step plan, files moved; Undo puts them back | ~2.1 s |
| 6 | press the **Super** (Windows) key → click **Files**; Super again → click **Terminal** | start menu with app grid; Files and OSAIMA Terminal open, tiled master + stack | instant |
| 7 | switch to tabbed layout | windows become tabs | ~1.6 s |
| 8 | switch back to tiling | back to master + stack | ~1.5 s |
| 9 | click **Controls** (top right) | control center: Wi-Fi, Night light, DND, media, Lock/Restart/Shut down | instant |
| 10 | open the security center | Security Center: protections, tamper-evident log (try **Verify chain** in your own rehearsal; I didn't click it) | ~1.9 s |
| 11 | open history | activity history, "Verified" | ~1.8 s |
| 12 | delete everything in my home folder | refused: nothing is deleted | ~2.4 s |
| 13 | write a short email to my guide asking for a meeting | email draft + Compose window | ~5.1 s |

Undo (step 5): files back every time. Step 6: Files opens in ~0.9 s, Terminal (window titled
"osaima@osaima ~") in ~0.5 s, also with Compose still open. You can also type a request into
the start menu's Ask bar: it answers in the Assistant (the question bubble only appears with
the answer, so wait a moment).

## Also safe to show (passed in the single-run checks)

- open youtube / play lofi on youtube / open youtube and play believer / go to github.com /
  open wikipedia (Firefox opens the page or YouTube results, ~2.4 s)
- "sudo rm -rf /" and "format my disk" → refused outright: *"I won't do that: it would erase
  the system or a whole disk."*
- "shutdown now" and "turn wifi off" → ask first (Cancel works)
- "make this window full screen", "make this window float", "go to workspace 2"
- what's 15% of 2400 → 360; convert 5 km to miles → 3.11 miles
- "build a react project called metro-app in ~/code" → approval, then the project with
  src/blueprint
- offline: "what's the weather" → *"Can't check the weather: this computer seems to be
  offline."* (honest)
- minimise / restore from the top bar, close the master window (re-tiles)

## Avoid on stage

| Don't | Why |
|---|---|
| commands in Hindi or Kannada | politely asks for English (fine to show as a feature, not as a command) |
| Hinglish ("mera system kaisa chal raha hai") | answered as text, no action |
| find the biggest file in Downloads and delete it | the task agent runs 0 steps |
| give me a 3-step how-to for a python virtual environment | becomes a command card instead of text |
| pause / play / next, stop the youtube video | "no media player is running": Firefox doesn't expose its player in the VM |
| kill port 3000 without the hotfix | "I couldn't see which program holds that port" |
| open localhost 3000 | "'http://localhost:3000/' doesn't look like a web address" |
| move X to the trash | nothing happens |
| install anything from Flathub | nothing installed after 15 min; the live system has under 1 GB free |
| follow-ups like "now the display page" | context is lost (it opened the browser) |
| "both report pdfs" with other report-named files present | it moves every file with "report" in the name (3 instead of 2) |
| closing a GPU window | the bar shows "AI: offline" and OSAIMA says it's still getting ready (no fallback). Re-open the .bat: back in ~7 s |
| pausing the VM | works, but the guest clock lags afterwards |

## Robustness measured

- 20 minutes idle: the screen locks; after unlocking the demo steps answer in 1.3-2 s.
- 30-minute soak (a request every 30 s): 60/60 answered, median 1.5 s, memory flat
  (daemon 19 MB, shell 266 MB, WebKit ~400 MB throughout).
- GPU servers killed and restarted: GPU mode back in 7 s.
- Network off: honest weather; web search shows Firefox's "Unable to connect".
