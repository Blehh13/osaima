#!/usr/bin/env python3
"""Synthesises the demo video's music bed and sound effects (no samples, no licences).
music2.wav: ~126 s, 112 BPM, A minor (Am-F-C-G): soft intro, drums from the name reveal,
a lighter break in the middle, full ending and a long tail.  sfx/*.wav: whoosh, key, click, chime, hit."""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, a=0.005, d=0.1, s=0.0, r=0.05, hold=None):
    """ADSR envelope of n samples."""
    a_n, d_n, r_n = int(a * SR), int(d * SR), int(r * SR)
    h = n - a_n - d_n - r_n if hold is None else int(hold * SR)
    h = max(h, 0)
    e = np.concatenate([np.linspace(0, 1, a_n, False), np.linspace(1, s, d_n, False), np.full(h, s), np.linspace(s, 0, r_n)])
    return np.pad(e, (0, max(0, n - len(e))))[:n]


def lp(x, f):
    b, a = butter(2, f / (SR / 2), "low")
    return lfilter(b, a, x)


def hp(x, f):
    b, a = butter(2, f / (SR / 2), "high")
    return lfilter(b, a, x)


def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def saw(f, tt):
    return 2 * ((f * tt) % 1) - 1


def kick():
    tt = t(0.45)
    f = 50 + 120 * np.exp(-tt * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 7) * 0.95


def snare():
    tt = t(0.3)
    n = hp(rng.standard_normal(len(tt)), 1200) * np.exp(-tt * 18)
    tone = np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25)
    return (0.55 * n + 0.35 * tone) * 0.8


def hat(open_=False):
    tt = t(0.25 if open_ else 0.06)
    return hp(rng.standard_normal(len(tt)), 7000) * np.exp(-tt * (12 if open_ else 70)) * 0.25


def pad(freqs, dur):
    tt = t(dur)
    x = sum(saw(f * d, tt) for f in freqs for d in (0.997, 1.003))
    x = lp(x, 1600) / (2 * len(freqs))
    return x * env(len(tt), a=0.6, d=0.2, s=0.85, r=0.8)


def pluck(f, dur=0.35):
    tt = t(dur)
    x = saw(f, tt) * 0.6 + np.sin(2 * np.pi * f * tt) * 0.4
    return lp(x, 3500) * np.exp(-tt * 9)


def bass(f, dur):
    tt = t(dur)
    x = np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)
    return x * env(len(tt), a=0.005, d=0.05, s=0.8, r=0.05)


def place(buf, x, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf):
        return
    n = min(len(x), len(buf) - i)
    buf[i:i + n] += x[:n] * gain


def music(total=128.0):
    bpm = 112
    beat = 60 / bpm
    bar = 4 * beat
    out = np.zeros(int(total * SR))
    # Am F C G (as MIDI: root octave 3 for bass, chord tones octave 4)
    prog = [(57, [69, 72, 76]), (53, [65, 69, 72]), (48, [67, 72, 76]), (55, [67, 71, 74])]
    nbars = int(total / bar)
    drums_from, break_from, break_to, end_bar = 4, 30, 34, nbars - 3
    for b in range(nbars):
        t0 = b * bar
        root, chord = prog[b % 4]
        ch = [note(m) for m in chord]
        place(out, pad(ch, bar + 0.8), t0, 0.22 if b < end_bar else 0.18)
        if b >= 2 and b < end_bar:
            for k in range(8):  # eighth-note bass
                place(out, bass(note(root - 12), beat / 2 * 0.9), t0 + k * beat / 2, 0.30 if not (break_from <= b < break_to) else 0.15)
        if b >= 2:
            arp = chord + [chord[0] + 12]
            for k in range(16):  # sixteenth arpeggio
                m = arp[(k * 3) % 4] + 12
                place(out, pluck(note(m)), t0 + k * beat / 4, 0.07 if b < drums_from else 0.09)
        if drums_from <= b < end_bar and not (break_from <= b < break_to):
            for k in range(4):
                place(out, kick(), t0 + k * beat, 0.55)
                if k in (1, 3):
                    place(out, snare(), t0 + k * beat, 0.32)
            for k in range(8):
                place(out, hat(open_=(k % 4 == 2)), t0 + k * beat / 2, 0.5)
        # riser into the drums and out of the break
        if b in (drums_from - 1, break_to - 1):
            tt = t(bar)
            nz = hp(rng.standard_normal(len(tt)), 2000) * np.linspace(0, 1, len(tt)) ** 2 * 0.25
            place(out, nz, t0)
    # final chord tail
    place(out, pad([note(m) for m in (57, 64, 69, 72, 76)], 6), end_bar * bar, 0.25)
    out = np.tanh(out * 1.2) * 0.8
    fade = int(3 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def whoosh(dur=0.7):
    tt = t(dur)
    nz = rng.standard_normal(len(tt))
    out = np.zeros_like(nz)
    for i, f in enumerate(np.geomspace(400, 6000, 12)):  # crude sweeping band
        seg = slice(int(i * len(tt) / 12), int((i + 1) * len(tt) / 12))
        out[seg] = lp(hp(nz, f * 0.6), f * 1.4)[seg]
    return out * np.sin(np.pi * tt / dur) ** 2 * 0.6


def key():
    tt = t(0.05)
    return (hp(rng.standard_normal(len(tt)), 2500) * 0.5 + np.sin(2 * np.pi * 1800 * tt) * 0.2) * np.exp(-tt * 120)


def click():
    tt = t(0.08)
    return (np.sin(2 * np.pi * 1200 * tt) * 0.6 + hp(rng.standard_normal(len(tt)), 3000) * 0.3) * np.exp(-tt * 80)


def chime():
    tt = t(1.2)
    return sum(np.sin(2 * np.pi * note(m) * tt) * np.exp(-tt * 4) for m in (81, 88)) * 0.35


def hit():
    tt = t(2.5)
    boom = np.sin(2 * np.pi * (45 + 60 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 2.2)
    air = lp(rng.standard_normal(len(tt)), 3000) * np.exp(-tt * 3) * 0.25
    return (boom + air) * 0.8


def save(name, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.89
    wavfile.write(name, SR, (np.stack([x, x], 1) * 32767).astype(np.int16))


if __name__ == "__main__":
    pub = os.path.join(HERE, "studio", "public")
    os.makedirs(os.path.join(pub, "sfx"), exist_ok=True)
    save(os.path.join(pub, "music2.wav"), music())
    for n, f in [("whoosh", whoosh), ("key", key), ("click", click), ("chime", chime), ("hit", hit)]:
        save(os.path.join(pub, "sfx", n + ".wav"), f())
    print("ok")
