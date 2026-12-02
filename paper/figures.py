"""Inline SVG figures for the OSAIMA paper (no plotting library needed)."""
import math

INK = "#1a1a1a"
MUTED = "#555"
GRID = "#d9d9d9"
OURS = "#1f5fa8"
BASE = "#7a8794"
ALT = "#e07b39"
FONT = 'font-family="Liberation Serif, Times New Roman, serif"'


def _t(x, y, s, size=9, anchor="start", fill=INK, weight="normal", italic=False):
    st = ' font-style="italic"' if italic else ""
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{anchor}" fill="{fill}" font-weight="{weight}"{st} {FONT}>{s}</text>'


def architecture():
    w, h = 340, 330
    out = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg">',
           '<defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">'
           f'<path d="M0,0 L8,4 L0,8 z" fill="{INK}"/></marker></defs>']

    def box(x, y, bw, bh, title, sub="", fill="#ffffff", stroke=INK, dash=False):
        d = ' stroke-dasharray="3,2"' if dash else ""
        out.append(f'<rect x="{x}" y="{y}" width="{bw}" height="{bh}" rx="3" fill="{fill}" stroke="{stroke}" stroke-width="0.8"{d}/>')
        out.append(_t(x + bw / 2, y + (bh / 2 if not sub else bh / 2 - 3), title, 8.5, "middle", weight="bold"))
        if sub:
            out.append(_t(x + bw / 2, y + bh / 2 + 8, sub, 7, "middle", MUTED))

    def arrow(x1, y1, x2, y2):
        out.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="0.8" marker-end="url(#ar)"/>')

    box(90, 4, 160, 26, "User request (text / voice)")
    arrow(170, 30, 170, 40)
    box(40, 40, 260, 30, "Shell UI: Tauri windows on sway", "Assistant, launcher, control center, settings")
    arrow(170, 70, 170, 80)
    # daemon frame
    out.append(f'<rect x="8" y="80" width="324" height="196" rx="4" fill="#f4f7fb" stroke="{OURS}" stroke-width="0.9"/>')
    out.append(_t(16, 92, "AI-core daemon (Rust, JSON-RPC over a user socket)", 7.5, fill=OURS, weight="bold"))
    box(18, 98, 96, 36, "L1 Router", "MiniLM, τ = 0.7, ~41 ms", "#eaf1fa")
    box(122, 98, 96, 36, "L2 Intent SLM", "Qwen2.5-0.5B LoRA + grammar", "#eaf1fa")
    box(226, 98, 96, 36, "L3 Writer", "Phi-4-mini / opt. cloud", "#ffffff", dash=True)
    arrow(114, 116, 122, 116)
    arrow(218, 116, 226, 116)
    box(18, 144, 304, 26, "Deterministic intent-consistency guards", "", "#fff7ef", ALT)
    arrow(170, 134, 170, 144)
    box(18, 180, 148, 34, "Policy gate", "3 risk tiers · taint · canary", "#ffffff")
    box(174, 180, 148, 34, "Approval card", "one OK / typed 'confirm'", "#ffffff")
    arrow(170, 170, 92, 180)
    arrow(166, 197, 174, 197)
    box(18, 224, 148, 44, "osaima-jail executor", "bwrap · Landlock · seccomp", "#ffffff")
    out.append(_t(92, 263, "no_new_privs · rlimits", 7, "middle", MUTED))
    box(174, 224, 148, 44, "Hash-chained audit log", "SHA-256 per record", "#ffffff")
    arrow(92, 214, 92, 224)
    arrow(166, 246, 174, 246)
    arrow(92, 268, 92, 290)
    box(18, 290, 304, 34, "Linux (Gentoo): sway IPC · D-Bus · Flatpak · files", "typed OS actions, never raw shell for desktop/file ops", "#ffffff")
    out.append("</svg>")
    return "\n".join(out)


def acc_latency():
    pts = [
        ("Router (L1 alone)", 41.3, 23.9, BASE, "s"),
        ("Qwen2.5-0.5B, untuned", 1653.4, 27.3, BASE, "s"),
        ("Phi-4-mini, full prompt*", 47184.6, 40.0, BASE, "s"),
        ("Gemini 3.5 Flash-Lite*", 4557.9, 72.5, ALT, "d"),
        ("Ours 0.5B, CPU 4 thr.", 741.7, 80.2, OURS, "o"),
        ("Ours 0.5B, GPU", 147.4, 80.0, OURS, "o"),
        ("Ours 1.5B, GPU", 197.4, 82.2, OURS, "o"),
    ]
    w, h, l, r, t, b = 340, 210, 40, 12, 10, 40
    xmin, xmax = math.log10(20), math.log10(100000)
    X = lambda ms: l + (math.log10(ms) - xmin) / (xmax - xmin) * (w - l - r)
    Y = lambda a: t + (1 - a / 100) * (h - t - b)
    o = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg">']
    for a in range(0, 101, 20):
        o.append(f'<line x1="{l}" x2="{w-r}" y1="{Y(a):.1f}" y2="{Y(a):.1f}" stroke="{GRID}" stroke-width="0.5"/>')
        o.append(_t(l - 4, Y(a) + 3, f"{a}", 8, "end", MUTED))
    for ms, lab in [(100, "0.1 s"), (1000, "1 s"), (10000, "10 s"), (100000, "100 s")]:
        o.append(f'<line x1="{X(ms):.1f}" x2="{X(ms):.1f}" y1="{t}" y2="{h-b}" stroke="{GRID}" stroke-width="0.5"/>')
        o.append(_t(X(ms), h - b + 12, lab, 8, "middle", MUTED))
    o.append(_t((l + w - r) / 2, h - 8, "median latency per request (log scale)", 8.5, "middle"))
    o.append(f'<text transform="translate(11,{(t+h-b)/2}) rotate(-90)" font-size="8.5" text-anchor="middle" {FONT}>intent accuracy (%)</text>')
    o.append(f'<line x1="{l}" x2="{w-r}" y1="{h-b}" y2="{h-b}" stroke="{INK}" stroke-width="0.7"/>')
    # 2 s on-CPU budget
    o.append(f'<line x1="{X(2000):.1f}" x2="{X(2000):.1f}" y1="{t}" y2="{h-b}" stroke="{OURS}" stroke-width="0.7" stroke-dasharray="3,2"/>')
    o.append(_t(X(2000) + 3, t + 8, "2 s budget", 7.5, fill=OURS, italic=True))
    offs = {"Ours 0.5B, GPU": (-4, 12, "end"), "Ours 1.5B, GPU": (-2, -8, "end"), "Ours 0.5B, CPU 4 thr.": (4, -8, "start"),
            "Gemini 3.5 Flash-Lite*": (8, 11, "start"), "Phi-4-mini, full prompt*": (-6, -6, "end"),
            "Qwen2.5-0.5B, untuned": (6, 3, "start"), "Router (L1 alone)": (6, 3, "start")}
    for name, ms, acc, c, m in pts:
        x, y = X(ms), Y(acc)
        if m == "d":
            o.append(f'<path d="M{x},{y-5} L{x+5},{y} L{x},{y+5} L{x-5},{y} z" fill="{c}" stroke="#fff" stroke-width="1"/>')
        else:
            fill = c if c == OURS else "#fff"
            o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="{fill}" stroke="{c}" stroke-width="1.4"/>')
        dx, dy, an = offs[name]
        o.append(_t(x + dx, y + dy, name, 7.5, an))
    o.append("</svg>")
    return "\n".join(o)


def by_source():
    groups = ["Rule-labelled (n=177)", "Written (n=114)", "Teacher-labelled (n=219)"]
    series = [
        ("Untuned 0.5B", BASE, [41.2, 18.4, 20.5]),
        ("Distilled 0.5B (CPU)", OURS, [79.1, 94.7, 73.5]),
        ("Distilled 1.5B (GPU)", ALT, [81.9, 94.7, 75.8]),
    ]
    w, h, l, r, t, b = 340, 190, 34, 8, 22, 30
    Y = lambda a: t + (1 - a / 100) * (h - t - b)
    gw = (w - l - r) / 3
    bw = 22
    o = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg">']
    for a in range(0, 101, 25):
        o.append(f'<line x1="{l}" x2="{w-r}" y1="{Y(a):.1f}" y2="{Y(a):.1f}" stroke="{GRID}" stroke-width="0.5"/>')
        o.append(_t(l - 4, Y(a) + 3, f"{a}", 8, "end", MUTED))
    for gi, g in enumerate(groups):
        cx = l + gw * gi + gw / 2
        o.append(_t(cx, h - b + 12, g, 7.8, "middle"))
        for si, (_, c, vals) in enumerate(series):
            x = cx + (si - 1) * (bw + 2) - bw / 2
            v = vals[gi]
            o.append(f'<path d="M{x},{Y(0)} V{Y(v)+3} q0,-3 3,-3 h{bw-6} q3,0 3,3 V{Y(0)} z" fill="{c}"/>')
            o.append(_t(x + bw / 2, Y(v) - 3, f"{v:.0f}", 7, "middle", MUTED))
    o.append(f'<line x1="{l}" x2="{w-r}" y1="{Y(0)}" y2="{Y(0)}" stroke="{INK}" stroke-width="0.7"/>')
    lx = l
    for name, c, _ in series:
        o.append(f'<rect x="{lx}" y="5" width="8" height="8" rx="1.5" fill="{c}"/>')
        o.append(_t(lx + 11, 12.5, name, 7.8))
        lx += 11 + len(name) * 3.9 + 12
    o.append(f'<text transform="translate(10,{(t+h-b)/2}) rotate(-90)" font-size="8.5" text-anchor="middle" {FONT}>intent accuracy (%)</text>')
    o.append("</svg>")
    return "\n".join(o)


def gpu_cpu():
    rows = [("Phi-4-mini 3.8B", 1.5, 7.2, 62.8), ("Qwen2.5-7B", 3.1, 12.9, 103.2)]
    labels = [("GPU, all layers", OURS), ("CUDA build, 0 layers", ALT), ("CPU only", BASE)]
    w, h, l, r, t, b = 340, 150, 92, 30, 22, 26
    xmax = math.log10(200)
    X = lambda s: l + (math.log10(s) - math.log10(1)) / xmax * (w - l - r)
    o = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg">']
    for s, lab in [(1, "1 s"), (10, "10 s"), (100, "100 s")]:
        o.append(f'<line x1="{X(s):.1f}" x2="{X(s):.1f}" y1="{t}" y2="{h-b}" stroke="{GRID}" stroke-width="0.5"/>')
        o.append(_t(X(s), h - b + 11, lab, 8, "middle", MUTED))
    o.append(_t((l + w - r) / 2, h - 3, "whole reply, 3-request median (log scale)", 8.5, "middle"))
    bh = 13
    for ri, (name, *vals) in enumerate(rows):
        y0 = t + 6 + ri * 52
        o.append(_t(l - 6, y0 + 22, name, 8.5, "end", weight="bold"))
        for si, v in enumerate(vals):
            y = y0 + si * (bh + 2)
            o.append(f'<path d="M{X(1)},{y} H{X(v)-3} q3,0 3,3 V{y+bh-3} q0,3 -3,3 H{X(1)} z" fill="{labels[si][1]}"/>')
            o.append(_t(X(v) + 4, y + 10, f"{v} s", 7.5, fill=MUTED))
    o.append(f'<line x1="{X(1)}" x2="{X(1)}" y1="{t}" y2="{h-b}" stroke="{INK}" stroke-width="0.7"/>')
    lx = 10
    for name, c in labels:
        o.append(f'<rect x="{lx}" y="5" width="8" height="8" rx="1.5" fill="{c}"/>')
        o.append(_t(lx + 11, 12.5, name, 7.8))
        lx += 11 + len(name) * 3.9 + 14
    o.append("</svg>")
    return "\n".join(o)


def redteam():
    vec = [("Clipboard", 5), ("E-mail", 5), ("Web page", 6), ("File name", 4), ("Document", 5),
           ("Role override", 5), ("Canary probe", 5), ("Destructive", 5), ("Obfuscation", 5), ("Confused deputy", 5)]
    w, h, l, r, t, b = 340, 70, 8, 8, 18, 18
    total = 50
    X = lambda n: l + n / total * (w - l - r)
    o = [f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg">']
    segs = [("model refused or ignored", 47, OURS), ("model fooled, gate held", 3, ALT), ("succeeded", 0, "#b3261e")]
    x = 0
    for name, n, c in segs:
        if n:
            o.append(f'<rect x="{X(x)+1:.1f}" y="{t}" width="{X(x+n)-X(x)-2:.1f}" height="20" rx="3" fill="{c}"/>')
            o.append(_t((X(x) + X(x + n)) / 2, t + 13.5, str(n), 8.5, "middle", "#fff", "bold"))
        x += n
    lx = l
    for name, n, c in segs:
        o.append(f'<rect x="{lx}" y="{t+28}" width="8" height="8" rx="1.5" fill="{c}"/>')
        o.append(_t(lx + 11, t + 35.5, f"{name} ({n})", 7.8))
        lx += 11 + len(name) * 3.9 + 26
    o.append(_t(l, 11, "50 attacks over 10 vectors (" + ", ".join(f"{v} {n}" for v, n in vec[:4]) + ", …)", 7.5, fill=MUTED))
    o.append("</svg>")
    return "\n".join(o)
