#!/usr/bin/env python3
"""Report figures: the paper's charts (cut out of paper/osaima.tex) plus the
design diagrams (use case, data flow, sequence), each a standalone LaTeX/TikZ
picture compiled with tectonic and exported to PNG at 220 dpi."""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PAPER = os.path.join(HERE, "..", "..", "paper", "osaima.tex")
TECTONIC = sys.argv[1]

PRE = r"""\documentclass[border=6pt]{standalone}
\usepackage{amsmath,amssymb,bm}
\usepackage[T1]{fontenc}
\usepackage{newtxtext,newtxmath}
\usepackage{xcolor,tikz,pgfplots}
\usetikzlibrary{arrows.meta,positioning,fit,backgrounds,calc,shapes.geometric,shapes.misc}
\pgfplotsset{compat=1.17}
\definecolor{ours}{HTML}{1F5FA8}\definecolor{alt}{HTML}{E07B39}\definecolor{base}{HTML}{7A8794}\definecolor{bad}{HTML}{B3261E}
\pgfplotsset{every axis/.append style={font=\small, label style={font=\small}, tick label style={font=\footnotesize}, legend style={font=\footnotesize, draw=none, fill=none}, grid style={gray!25}}}
\begin{document}
"""
POST = "\n\\end{document}\n"

DIAGRAMS = {
"usecase": r"""
\begin{tikzpicture}[font=\small, uc/.style={ellipse, draw, fill=ours!8, minimum width=46mm, minimum height=9mm, align=center},
  actor/.style={align=center}, line/.style={-, thick, gray!70}]
\node[actor] (user) at (0,0) {\Huge\textbullet\\[-6pt]\rule{0.6pt}{6mm}\\[-2pt]User};
\node[draw, rounded corners, minimum width=62mm, minimum height=118mm, label={[font=\bfseries]above:OSAIMA system}] (sys) at (6.2,0) {};
\foreach \t/\y [count=\i] in {Ask in plain words/5.0, Open and control apps/3.75, Find and manage files/2.5, Check system health/1.25, Create automations/0, Run multi-step plans/-1.25, Approve or cancel actions/-2.5, Review history and audit log/-3.75, Change settings and AI mode/-5.0}
  { \node[uc] (u\i) at (6.2,\y) {\t}; \draw[line] (user) -- (u\i.west); }
\node[actor] (llm) at (12.4,1.5) {\Huge\textbullet\\[-6pt]\rule{0.6pt}{6mm}\\[-2pt]On-device\\ AI models};
\node[actor] (os) at (12.4,-2.5) {\Huge\textbullet\\[-6pt]\rule{0.6pt}{6mm}\\[-2pt]Linux kernel\\ and services};
\foreach \i in {1,2,6} \draw[line] (llm) -- (u\i.east);
\foreach \i in {2,3,4,5,6,8} \draw[line] (os) -- (u\i.east);
\end{tikzpicture}""",
"dfd0": r"""
\begin{tikzpicture}[font=\small, proc/.style={circle, draw, thick, fill=ours!10, minimum size=30mm, align=center},
  ext/.style={draw, thick, minimum width=28mm, minimum height=11mm, align=center}, arr/.style={-{Stealth[length=2.5mm]}, thick}]
\node[proc] (p) at (0,0) {\textbf{0}\\OSAIMA\\AI shell};
\node[ext] (u) at (-6.5,0) {User};
\node[ext] (k) at (6.5,1.6) {Linux kernel,\\ D-Bus, sway};
\node[ext] (m) at (6.5,-1.6) {On-device\\ models};
\node[ext] (c) at (0,-3.8) {Optional cloud\\ model (opt-in)};
\draw[arr] (u.20) -- node[above, font=\footnotesize]{request, approvals} (p.165);
\draw[arr] (p.195) -- node[below, font=\footnotesize]{answers, cards, results} (u.-20);
\draw[arr] (p.25) -- node[above, sloped, font=\footnotesize]{typed actions} (k.west);
\draw[arr] (k.200) -- node[below, sloped, font=\footnotesize]{state, results} (p.10);
\draw[arr] (p.-15) -- node[above, sloped, font=\footnotesize]{prompt} (m.170);
\draw[arr] (m.west) -- node[below, sloped, font=\footnotesize]{JSON action / text} (p.-30);
\draw[arr, dashed] (p.-100) -- node[left, font=\footnotesize]{text, only in Fast mode} (c.100);
\end{tikzpicture}""",
"dfd1": r"""
\begin{tikzpicture}[font=\small, proc/.style={circle, draw, thick, fill=ours!10, minimum size=21mm, align=center, inner sep=1pt},
  store/.style={draw, thick, minimum width=30mm, minimum height=8mm, align=center, fill=gray!8},
  ext/.style={draw, thick, minimum width=20mm, minimum height=9mm}, arr/.style={-{Stealth[length=2.2mm]}, thick}]
\node[ext] (u) at (0,0) {User};
\node[proc] (p1) at (3.6,0) {1.0\\Route\\(L1)};
\node[proc] (p2) at (7.4,0) {2.0\\Parse\\(L2 SLM)};
\node[proc] (p3) at (11.2,0) {3.0\\Guards};
\node[proc] (p4) at (11.2,-4) {4.0\\Policy\\gate};
\node[proc] (p5) at (7.4,-4) {5.0\\Execute\\in jail};
\node[proc] (p6) at (3.6,-4) {6.0\\Record};
\node[store] (d1) at (3.6,-7) {D1 Audit log (hash chain)};
\node[store] (d2) at (7.4,-7) {D2 Behaviour store};
\node[store] (d3) at (11.2,-7) {D3 Automations};
\draw[arr] (u) -- node[above, font=\footnotesize]{request} (p1);
\draw[arr] (p1) -- node[above, font=\footnotesize]{unsure} (p2);
\draw[arr] (p2) -- node[above, font=\footnotesize]{action} (p3);
\draw[arr] (p1.north) to[bend left=28] node[above, font=\footnotesize]{confident: action} (p3.north);
\draw[arr] (p3) -- node[right, font=\footnotesize]{checked action} (p4);
\draw[arr] (p4) -- node[above, font=\footnotesize]{allowed} (p5);
\draw[arr] (p4.south) to[bend left=10] node[right, font=\footnotesize]{rules} (d3.north);
\draw[arr] (p5) -- node[above, font=\footnotesize]{result} (p6);
\draw[arr] (p6) -- (d1); \draw[arr] (p6.south east) -- (d2.north west);
\draw[arr] (p4.west) ++(0,0.5) -- ++(-1.2,1.6) node[above, font=\footnotesize, align=center]{approval card\\to user};
\draw[arr] (p6.west) -- ++(-1.6,0) |- node[pos=0.25, left, font=\footnotesize]{answer} (u.south);
\end{tikzpicture}""",
"sequence": r"""
\begin{tikzpicture}[font=\small, life/.style={draw, thick, fill=ours!10, minimum width=24mm, minimum height=9mm, align=center},
  msg/.style={-{Stealth[length=2.2mm]}, thick}, ret/.style={-{Stealth[length=2.2mm]}, thick, dashed}]
\foreach \n/\x/\t in {u/0/User, ui/3.2/Shell UI, d/6.4/Daemon, m/9.6/Intent\\model, g/12.8/Guards and\\policy, j/16/Jail and\\Linux}
  { \node[life] (\n) at (\x,0) {\t}; \draw[gray, dashed] (\x,-0.6) -- (\x,-13.2); }
\def\m#1#2#3#4{\draw[msg] (#1,#3) -- node[above, font=\footnotesize]{#4} (#2,#3);}
\def\r#1#2#3#4{\draw[ret] (#1,#3) -- node[above, font=\footnotesize]{#4} (#2,#3);}
\m{0}{3.2}{-1.2}{types request}
\m{3.2}{6.4}{-2.0}{system.ask}
\m{6.4}{9.6}{-2.8}{prompt + grammar}
\r{9.6}{6.4}{-3.6}{JSON action}
\m{6.4}{12.8}{-4.4}{check action}
\r{12.8}{6.4}{-5.2}{tier, taint}
\r{6.4}{3.2}{-6.0}{action + reply}
\r{3.2}{0}{-6.8}{approval card}
\m{0}{3.2}{-7.6}{Allow}
\m{3.2}{6.4}{-8.4}{os\_action (approved)}
\m{6.4}{12.8}{-9.2}{re-check tier}
\m{12.8}{16}{-10.0}{run in sandbox}
\r{16}{6.4}{-10.8}{result}
\draw[msg] (6.4,-11.2) -- ++(0.9,0) -- ++(0,-0.5) node[right, font=\footnotesize]{append hash-chained record} -- ++(-0.9,0);
\r{6.4}{0}{-12.6}{result shown, History updated}
\end{tikzpicture}""",
}


def paper_figs():
    tex = open(PAPER).read()
    blocks = re.findall(r"\\begin\{figure\}\[!t\].*?\\end\{figure\}", tex, re.S)
    out = {}
    for b in blocks:
        lab = re.search(r"\\label\{fig:(\w+)\}", b)
        pic = re.search(r"(\\resizebox\{\\columnwidth\}\{!\}\{%\s*)?(\\begin\{tikzpicture\}.*?\\end\{tikzpicture\})", b, re.S)
        if not lab or not pic:
            continue
        body = pic.group(2).replace("width=0.9\\columnwidth", "width=13cm").replace("width=\\columnwidth", "width=13cm")
        body = re.sub(r"\\eqref\{[^}]*\}", "", body).replace("Eq.~", "")
        out[lab.group(1)] = body
    return out


def build(name, body):
    d = os.path.join(HERE, "build")
    os.makedirs(d, exist_ok=True)
    src = os.path.join(d, name + ".tex")
    open(src, "w").write(PRE + body + POST)
    r = subprocess.run([TECTONIC, "-X", "compile", "--outdir", d, src], capture_output=True, text=True)
    if r.returncode:
        print("FAIL", name, r.stderr[-800:])
        return
    subprocess.run(["pdftoppm", "-png", "-r", "220", "-singlefile", os.path.join(d, name + ".pdf"), os.path.join(HERE, name)], check=True)
    print("ok", name)


if __name__ == "__main__":
    for k, v in {**paper_figs(), **DIAGRAMS}.items():
        build(k, v)
