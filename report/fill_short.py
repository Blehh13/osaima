#!/usr/bin/env python3
"""Fills the college's short Word templates (title sheet, certificate, declaration,
acknowledgement, abstract) in place: each placeholder paragraph's text goes into its
first run, so the template's own fonts, sizes and alignment are kept."""
import os
import re
import shutil
import sys
import zipfile
from xml.sax.saxutils import escape

TPL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "template", "Report format AIML 8th sem")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "final")
TITLE = "OSAIMA: Operating System Adaptive Intelligence Management Architecture"
STUDENTS = [("1JT23AI003", "Akash Manjunath"), ("1JT23AI007", "Banu B B"),
            ("1JT23AI035", "Pragna S Bharadwaj"), ("1JT23AI054", "Sunil J Rathore")]
NAMES_USN = ", ".join(f"{n} ({u})" for u, n in STUDENTS)

ABSTRACT = [
    "Using a computer still requires users to know where each setting lives and which command to type, which keeps much of an operating system's power out of reach of ordinary users. "
    "Large language models (LLMs) make it possible to operate a computer in plain words, but existing LLM agents depend on large cloud models, are slow on ordinary hardware, and execute model output with the user's full privileges, which exposes them to prompt injection.",
    "OSAIMA (Operating System Adaptive Intelligence Management Architecture) is a Gentoo-based Linux distribution in which a natural-language assistant is the shell. "
    "A request passes a three-level cascade: a 41 ms sentence-embedding router, a 0.5-billion-parameter intent model that we distilled from a cloud teacher with low-rank adaptation and decode under a JSON grammar, and a writer model used only for long-form text. "
    "Deterministic intent-consistency guards check every structured action against the words of the request. Every action is assigned a risk tier, gated by user approval, executed inside a kernel-enforced jail (namespaces, Landlock, seccomp-bpf and no_new_privs) and recorded in a SHA-256 hash-chained audit log. "
    "The system also provides automations, multi-step plans with one-click undo, a control center, settings, Flathub app management, master-and-stack window tiling and on-device voice.",
    "On a held-out set of 510 requests the distilled 0.5B model reaches 80.2% intent accuracy at a median 0.74 s on four CPU threads (0.15 s on a laptop GPU), against 27.3% for the untuned model and 72.5% at 4.6 s for a cloud model on a 40-request sample. "
    "The system passed 25 of 25 end-to-end tasks and 11 of 11 kernel-enforcement and isolation tests, and none of the 39 evaluated prompt-injection attacks succeeded. "
    "OSAIMA shows that a natural-language operating system can be local-first, private and safe by design on commodity hardware.",
]


def para_text(p):
    return "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", p))


def set_text(p, new):
    """Puts `new` in the paragraph's first text run and empties the others."""
    runs = list(re.finditer(r"(<w:t)([^>]*)>([^<]*)(</w:t>)", p))
    if not runs:
        return p
    out, last = [], 0
    for i, m in enumerate(runs):
        out.append(p[last:m.start()])
        txt = escape(new) if i == 0 else ""
        attrs = m.group(2) if 'xml:space' in m.group(2) else m.group(2) + ' xml:space="preserve"'
        out.append(f"<w:t{attrs}>{txt}</w:t>")
        last = m.end()
    out.append(p[last:])
    return "".join(out)


def fill(src_name, dst_name, rules, extra=None):
    """rules: list of (match_fn(text) -> bool, replacement or callable(text) -> str or list[str])."""
    src = os.path.join(TPL, src_name)
    dst = os.path.join(OUT, dst_name)
    zin = zipfile.ZipFile(src)
    xml = zin.read("word/document.xml").decode("utf-8")
    used = [False] * len(rules)

    def repl(m):
        p = m.group(0)
        t = para_text(p)
        for i, (match, rep) in enumerate(rules):
            if not used[i] and t.strip() and match(t):
                used[i] = True
                new = rep(t) if callable(rep) else rep
                if isinstance(new, list):  # several paragraphs, cloned from this one
                    return "".join(set_text(p, n) for n in new)
                return set_text(p, new)
        return p

    xml = re.sub(r"<w:p[ >].*?</w:p>", repl, xml, flags=re.S)
    if extra:
        xml = extra(xml)
    missing = [i for i, u in enumerate(used) if not u]
    if missing:
        print(f"  {dst_name}: rules not applied: {missing}", file=sys.stderr)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = xml.encode("utf-8") if item.filename == "word/document.xml" else zin.read(item.filename)
            zout.writestr(item, data)
    print("wrote", dst_name)


def front_matter_clean(xml):
    """Drops empty paragraphs at the end (they spilled onto a blank page) and the
    template's leftover header/footer from another department."""
    body_end = xml.rindex("<w:sectPr")
    head, tail = xml[:body_end], xml[body_end:]
    empty = r'<w:p [^>]*>(?:<w:pPr>(?:(?!</w:pPr>).)*</w:pPr>)?(?:<w:r[ >](?:(?!</w:r>).)*<w:tab/></w:r>)*</w:p>\s*$'
    while re.search(empty, head, flags=re.S):
        head = re.sub(empty, "", head, count=1, flags=re.S)
    tail = re.sub(r'<w:(header|footer)Reference [^>]*/>', "", tail)
    return head + tail


def has(s):
    return lambda t: s in t


def main():
    os.makedirs(OUT, exist_ok=True)
    u = {n: usn for usn, n in STUDENTS}

    fill("1.TITLE SHEET and Cover Page.docx", "1.TITLE SHEET and Cover Page.docx", [
        (lambda t: t.strip() == "“Title”", f"“{TITLE}”"),
        (has("USN 1"), f"{STUDENTS[0][0]}   {STUDENTS[0][1]}                {STUDENTS[1][0]}   {STUDENTS[1][1]}"),
        (has("USN 3"), f"{STUDENTS[2][0]}   {STUDENTS[2][1]}"),
        (has("USN 4"), f"{STUDENTS[3][0]}   {STUDENTS[3][1]}"),
        (has("Guide name"), "Dr. Madhu B R"),
        (has("Professor/Associate/Assistant"), "Professor and Head"),
    ])

    fill("2.CERTIFICATE.docx", "2.CERTIFICATE.docx", [
        (has("This is to certify"), f"This is to certify that the project work titled “{TITLE}” is carried out by {NAMES_USN}, bonafide students of Bachelor of Technology at the Jyothy Institute of Technology, Bangalore, in partial fulfillment for the award of degree in Bachelor of Technology in Artificial Intelligence and Machine Learning, during the year 2025-2026."),
        (has("Dr./Prof."), "Dr. Madhu B R"),
        (has("Assistant/Associate Professor"), "Professor and Head"),
    ])

    decl = [
        (lambda t: t.strip() in ("<", "&lt;"), ""),
        (has("hereby declare"), f"We, {NAMES_USN}, are students of eighth semester B.Tech in Artificial Intelligence and Machine Learning at Jyothy Institute of Technology, VTU, hereby declare that the project titled “{TITLE}” has been carried out by us and submitted in partial fulfilment for the award of degree in Bachelor of Technology in Artificial Intelligence and Machine Learning during the academic year 2025-2026. Further, the matter presented in the project has not been submitted previously by anybody for the award of any degree or any diploma to any other University, to the best of our knowledge and faith."),
    ]
    order = iter(STUDENTS)
    for key in ("Name1", "Name2", "Name3", "Name4"):
        usn, name = next(order)
        decl.append((lambda t, k=key: t.strip().rstrip(":").strip() == k, f"{name}:"))
        decl.append((lambda t: t.strip().startswith("USN") and t.strip().rstrip(":").strip() == "USN", f"USN : {usn}"))
    fill("3.DECLARATION.docx", "3.DECLARATION.docx", decl)

    fill("4.ACKNOWLEDGEMENT.docx", "4.ACKNOWLEDGEMENT.docx", [
        (has("Professor and Head of the department"), "It is a matter of immense pleasure to express our sincere thanks to Dr. Madhu B R, Professor and Head of the Department, Artificial Intelligence and Machine Learning, for providing the right academic environment and guidance that made our task possible."),
        (has("our guide Dr./Prof"), "We are deeply grateful to our guide Dr. Madhu B R, Professor and Head, Dept. of Artificial Intelligence and Machine Learning, for sparing his valuable time to extend help in every step of our project work, which paved the way for smooth progress and fruitful culmination of the project."),
        (has("Signature of Students"), [s[1] for s in STUDENTS]),
    ], extra=front_matter_clean)

    fill("5.ABSTRACT.docx", "5.ABSTRACT.docx", [
        (has("This page will contain"), ABSTRACT),
    ])


if __name__ == "__main__":
    main()
