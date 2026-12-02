#!/usr/bin/env python3
"""Clicks at screen coordinates inside the OSAIMA guest through a virtual mouse (/dev/uinput,
run with sudo). Used by the VirtualBox test harnesses to press approval buttons (Allow, Run
plan, Cancel, Undo) the way a presenter would.

A relative mouse with sway's flat acceleration moves exactly 1 px per unit: it is pushed into
the top-left corner, then moved to the target.

    sudo python3 guest_click.py X Y [X Y ...]      # pixels of the 1600x900 output
    sudo python3 guest_click.py --key KEY [...]    # KEY: super, esc, enter, tab, shift+tab"""
import fcntl
import os
import struct
import subprocess
import sys
import time

EV_SYN, EV_KEY, EV_REL = 0, 1, 2
SYN_REPORT, REL_X, REL_Y, BTN_LEFT = 0, 0, 1, 0x110
KEYS = {"super": 125, "esc": 1, "enter": 28, "tab": 15, "shift": 42}
UI_SET_EVBIT, UI_SET_KEYBIT, UI_SET_RELBIT, UI_DEV_CREATE, UI_DEV_DESTROY = 0x40045564, 0x40045565, 0x40045566, 0x5501, 0x5502
NAME, VENDOR, PRODUCT = "osaima-test-mouse", 0x1234, 0x5678
SWAY_ID = f"{VENDOR}:{PRODUCT}:{NAME}"


def emit(fd, typ, code, val):
    os.write(fd, struct.pack("llHHi", 0, 0, typ, code, val))


def sway(*cmd):
    """sway command as the desktop user (this script runs as root)"""
    sock = next((os.path.join("/run/user/1000", f) for f in os.listdir("/run/user/1000") if f.startswith("sway-ipc.")), None)
    if sock:
        subprocess.run(["runuser", "-u", "osaima", "--", "env", f"SWAYSOCK={sock}", "swaymsg", *cmd], capture_output=True)


def device():
    fd = os.open("/dev/uinput", os.O_WRONLY | os.O_NONBLOCK)
    for ev in (EV_KEY, EV_REL, EV_SYN):
        fcntl.ioctl(fd, UI_SET_EVBIT, ev)
    for k in (BTN_LEFT, *KEYS.values()):
        fcntl.ioctl(fd, UI_SET_KEYBIT, k)
    for r in (REL_X, REL_Y):
        fcntl.ioctl(fd, UI_SET_RELBIT, r)
    os.write(fd, struct.pack("80sHHHHi", NAME.encode(), 3, VENDOR, PRODUCT, 1, 0) + struct.pack("256i", *([0] * 256)))
    fcntl.ioctl(fd, UI_DEV_CREATE)
    time.sleep(1.0)
    sway("input", SWAY_ID, "accel_profile", "flat")
    sway("input", SWAY_ID, "pointer_accel", "0")
    time.sleep(0.3)
    return fd


def move(fd, dx, dy):
    # in steps, so no single event is clamped
    while dx or dy:
        sx = max(-100, min(100, dx)); sy = max(-100, min(100, dy))
        emit(fd, EV_REL, REL_X, sx); emit(fd, EV_REL, REL_Y, sy); emit(fd, EV_SYN, SYN_REPORT, 0)
        dx -= sx; dy -= sy
        time.sleep(0.005)


def click(fd, x, y):
    move(fd, -4000, -4000)
    time.sleep(0.1)
    move(fd, x, y)
    time.sleep(0.15)
    emit(fd, EV_KEY, BTN_LEFT, 1); emit(fd, EV_SYN, SYN_REPORT, 0)
    time.sleep(0.08)
    emit(fd, EV_KEY, BTN_LEFT, 0); emit(fd, EV_SYN, SYN_REPORT, 0)
    time.sleep(0.4)


def key(fd, name):
    """one key, or a chord like shift+tab"""
    ks = [KEYS[p] for p in name.split("+")]
    for k in ks:
        emit(fd, EV_KEY, k, 1); emit(fd, EV_SYN, SYN_REPORT, 0); time.sleep(0.03)
    time.sleep(0.05)
    for k in reversed(ks):
        emit(fd, EV_KEY, k, 0); emit(fd, EV_SYN, SYN_REPORT, 0); time.sleep(0.03)
    time.sleep(0.4)


if __name__ == "__main__":
    fd = device()
    args = sys.argv[1:]
    try:
        if args and args[0] == "--key":
            for name in args[1:]:
                key(fd, name)
        else:
            for i in range(0, len(args), 2):
                click(fd, int(args[i]), int(args[i + 1]))
    finally:
        time.sleep(0.3)
        fcntl.ioctl(fd, UI_DEV_DESTROY)
        os.close(fd)
