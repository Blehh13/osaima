#!/usr/bin/env python3
"""Re-tests the rehearsal's plan + "Undo the whole plan" with a real click on the Undo button
(found on screen by template matching), 3 times. Usage: retest_undo.py <out dir>"""
import os
import sys
import time

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from final_suite import Guest, setup_demo   # noqa: E402

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
g = Guest(out)
g.run("pkill -USR1 -x swaylock; pkill -STOP -x swayidle; true")
g.sway("'[title=\"OSAIMA Compose\"] kill' >/dev/null")      # the sender-address prompt from the email step
tmpl = cv2.cvtColor(np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "undo_button_1280.png")).convert("RGB")), cv2.COLOR_RGB2GRAY)

for run in (1, 2, 3):
    setup_demo(g)
    t0 = time.time()
    g.focus_assistant()
    g.ask("make a folder called Reports and move both report pdfs into it")
    t, d = g.wait_decision(t0, 1, 60)
    time.sleep(3)
    g.focus_assistant(); g.keys("enter")                    # Run plan
    time.sleep(5)
    moved = g.run("ls ~/Downloads/Reports 2>&1").split()
    raw = g.shot(f"undo-run{run}-before.png", raw=True)
    small = cv2.cvtColor(np.array(raw.resize((1280, 720), Image.LANCZOS)), cv2.COLOR_RGB2GRAY)
    res = cv2.matchTemplate(small, tmpl, cv2.TM_CCOEFF_NORMED)
    _, score, _, loc = cv2.minMaxLoc(res)
    cx, cy = loc[0] + tmpl.shape[1] // 2, loc[1] + tmpl.shape[0] // 2
    clicked = False
    if score > 0.7:
        g.click(round(cx * 1600 / 1280), round(cy * 900 / 720))
        clicked = True
        time.sleep(5)
    back = g.run("ls ~/Downloads/*.pdf 2>&1; ls ~/Downloads/Reports 2>&1")
    restored = all(f"/home/osaima/Downloads/{n}.pdf" in back for n in ("report-march", "report-april"))
    g.shot(f"undo-run{run}-after.png")
    print(f"run{run}: plan {t}s, moved={moved}, undo button match={score:.2f} clicked={clicked}, "
          f"reports back in Downloads={restored}", flush=True)
g.run("pkill -CONT -x swayidle; true")
