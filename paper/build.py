#!/usr/bin/env python3
"""Builds paper.html (IEEE two-column layout) from the text below and figures.py.
Print to PDF:  google-chrome --headless --no-pdf-header-footer --print-to-pdf=osaima-ieee.pdf paper.html"""
import os
import figures as F

HERE = os.path.dirname(os.path.abspath(__file__))

CSS = """
@page { size: 8.5in 11in; margin: 0.75in 0.62in 0.9in 0.62in; }
* { box-sizing: border-box; }
body { font-family: 'Liberation Serif','Times New Roman',serif; font-size: 9.6pt; line-height: 1.22; color: #000; margin: 0; text-align: justify; hyphens: auto; }
.title { text-align: center; font-size: 22pt; line-height: 1.15; margin: 0 0 10pt; font-weight: normal; }
.authors { text-align: center; font-size: 10.5pt; margin-bottom: 3pt; }
.affil { text-align: center; font-size: 9pt; font-style: italic; margin-bottom: 14pt; }
.cols { column-count: 2; column-gap: 0.24in; }
.abstract, .keywords { font-weight: bold; font-size: 8.8pt; line-height: 1.2; }
.abstract i, .keywords i { font-weight: bold; }
h2 { font-size: 9.6pt; font-weight: normal; font-variant: small-caps; text-align: center; margin: 10pt 0 4pt; letter-spacing: 0.3pt; break-after: avoid; }
h3 { font-size: 9.6pt; font-weight: normal; font-style: italic; margin: 6pt 0 2pt; break-after: avoid; }
p { margin: 0 0 0; text-indent: 1em; }
p.ni { text-indent: 0; }
ul, ol { margin: 2pt 0 2pt 0; padding-left: 1.4em; }
li { margin-bottom: 1.5pt; }
figure { margin: 6pt 0 8pt; break-inside: avoid; text-align: center; }
figcaption { font-size: 8pt; text-align: justify; margin-top: 3pt; line-height: 1.18; }
table { border-collapse: collapse; width: 100%; font-size: 7.6pt; line-height: 1.15; margin: 2pt 0 2pt; }
.tbl { break-inside: avoid; margin: 6pt 0 8pt; }
.tcap { font-size: 7.8pt; text-align: center; font-variant: small-caps; margin-bottom: 3pt; }
.tcap b { font-variant: normal; font-weight: normal; display: block; }
th, td { padding: 1.4pt 3pt; text-align: center; white-space: nowrap; }
td.l { white-space: normal; }
th { border-bottom: 0.6pt solid #000; font-weight: bold; }
thead tr:first-child th { border-top: 0.9pt solid #000; }
tbody tr:last-child td { border-bottom: 0.9pt solid #000; }
td.l, th.l { text-align: left; }
tr.ours td { font-weight: bold; }
.eq { text-align: center; margin: 4pt 0; font-style: italic; position: relative; }
.eq span.n { position: absolute; right: 0; font-style: normal; }
.refs { font-size: 7.7pt; line-height: 1.17; }
.refs ol { padding-left: 2.1em; }
.refs li { margin-bottom: 1.6pt; text-align: left; }
.wide { column-span: all; }
code { font-family: 'Liberation Mono', monospace; font-size: 8pt; }
.note { font-size: 7.6pt; color: #333; }
"""

FIG1 = F.architecture()
FIG2 = F.acc_latency()
FIG3 = F.by_source()
FIG4 = F.gpu_cpu()
FIG5 = F.redteam()

BODY = f"""
<div class="title">OSAIMA: A Local-First Operating-System Shell Driven by a Distilled, Grammar-Constrained Small Language Model with Kernel-Enforced Defense in Depth</div>
<div class="authors">Akash, Banu B&nbsp;B, Pragna S&nbsp;Bharadwaj, Sunil J&nbsp;Rathore, and Madhu B&nbsp;R</div>
<div class="affil">Department of Artificial Intelligence and Machine Learning, Jyothy Institute of Technology, Bengaluru, India</div>

<div class="cols">
<p class="ni abstract"><i>Abstract</i>&mdash;Large language models (LLMs) make it possible to operate a computer in plain words, but current
LLM agents for operating systems depend on large cloud models, are slow on ordinary hardware, and execute
model output with the user's full privileges, which exposes them to prompt injection. We present OSAIMA, a
Linux distribution in which a natural-language assistant <i>is</i> the shell, designed around three
principles: local-first inference, structured instead of free-form actions, and defense in depth that ends
in the kernel. Requests pass a three-level cascade: a 41&nbsp;ms sentence-embedding router, a 0.5B-parameter
intent model distilled from a cloud teacher and decoded under a JSON grammar, and an optional writer model
used only for long-form text. Deterministic <i>intent-consistency guards</i> then check the model's
structured action against the words of the request. Every action is classified into three risk tiers,
gated by approval, executed in a sandbox that combines bubblewrap namespaces, Landlock, seccomp-bpf and
<code>no_new_privs</code>, and recorded in a SHA-256 hash-chained audit log. On a 510-request held-out test set
the distilled 0.5B model reaches 80.2% intent accuracy at a median 0.74&nbsp;s on four CPU threads (0.15&nbsp;s on a
laptop GPU), against 27.3% for the same model untuned; a distilled 1.5B model reaches 82.2% at 0.20&nbsp;s. On a
40-request sample, a cloud model scored 72.5% at a median 4.6&nbsp;s. The system completed 25/25 end-to-end tasks
and 3/3 multi-step agent tasks, its jail behaved as required in 11/11 kernel and isolation cases, and 0 of
50 prompt-injection attacks across ten vectors succeeded. We release the full system, build scripts and
evaluation harness, and we report its limitations, including a live usability test in which 19 of 31
journeys passed.</p>
<p class="ni keywords" style="margin-top:5pt"><i>Index Terms</i>&mdash;Operating systems, natural-language interfaces, knowledge
distillation, small language models, constrained decoding, prompt injection, sandboxing, Landlock, seccomp,
human-in-the-loop, edge AI.</p>

<h2>I. Introduction</h2>
<p>Using a computer still means knowing where a setting lives and which command to type. LLMs can close this
gap: given &ldquo;keep my brightness at 40% on weekdays from 9&nbsp;pm to 6&nbsp;am,&rdquo; a model can produce the
schedule a person would otherwise configure by hand. Recent agent systems apply LLMs to desktop and shell
control [1]&ndash;[5], but three problems keep them from being an everyday interface.</p>
<p><i>Cost and latency.</i> Capable agents call frontier cloud models. Each request leaves the device, depends
on the network, and takes seconds; general local models of 3&ndash;8B parameters take tens of seconds per
request on laptop CPUs (Section&nbsp;VI-C).</p>
<p><i>Unstructured actions.</i> Many agents emit shell text that is executed directly. This is hard to verify,
hard to undo and easy to misuse.</p>
<p><i>Prompt injection.</i> An agent that reads files, web pages or e-mail can be steered by instructions
hidden in them [6]&ndash;[9]. Filtering the input alone does not solve this, because the model can always
be fooled by a phrasing the filter has not seen.</p>
<p>OSAIMA addresses all three in a complete, bootable operating system rather than an application. Its
contributions are:</p>
<ol>
<li><b>A local-first inference cascade for OS control</b> (Section&nbsp;III-B). An embedding router answers
common commands in tens of milliseconds. A 0.5B model distilled from a cloud teacher handles the rest
under grammar-constrained decoding, so it always produces valid, typed actions. A larger writer model is
used only for long-form text.</li>
<li><b>Intent-consistency guards</b> (Section&nbsp;III-D). These are deterministic, testable checks that
compare a model's structured action with the request text. They fix the characteristic errors of small
models (wrong times, a typo turned into an install, a disruptive action the user never asked for) without
retraining.</li>
<li><b>Defense in depth from language to kernel</b> (Section&nbsp;IV). The layers are three-tier risk
analysis performed by the daemon rather than the UI, taint propagation from untrusted content, canary
tokens, a kernel-enforced execution jail, and a tamper-evident audit chain. The model is treated as
fallible by design.</li>
<li><b>A reproducible system and evaluation</b> (Sections&nbsp;V&ndash;VI). The work comprises a Gentoo-based live
ISO, a held-out benchmark of 510 requests, a 50-attack red-team suite, kernel-enforcement tests, and
end-to-end, agent and live usability tests. Negative results are reported alongside positive ones.</li>
</ol>

<h2>II. Related Work</h2>
<h3>A. LLM agents for operating systems</h3>
<p>AIOS [1] proposes an LLM &ldquo;agent operating system&rdquo; that schedules and isolates agents.
OS-Copilot [2] and UFO [3] control desktop applications through an LLM planner, and OSWorld [4]
benchmarks such agents on real computer tasks, where frontier models still fail many tasks. ReAct [5] and
Toolformer [10] established the reason-act and tool-calling patterns these systems use. NL2Bash [11]
maps language to shell commands. All of these assume a capable, usually remote, model. OSAIMA differs in
three ways: the assistant is the system shell itself; the default model is a sub-billion-parameter local
model; and most actions are typed operations rather than shell text.</p>
<h3>B. Small models, distillation and constrained decoding</h3>
<p>Knowledge distillation [12] trains a small student on a large teacher's outputs. Low-rank adaptation
(LoRA) [13] and QLoRA [14] make such fine-tuning cheap. Compact instruction models such as Qwen2.5 [15] and
Phi-4-mini [16] run on commodity hardware through llama.cpp [17]. Grammar- or schema-constrained decoding
[18] guarantees syntactically valid structured output. We combine these to make a 0.5B model a reliable
intent parser and measure its accuracy and latency against an untuned model, a 3.8B general model and a
cloud model.</p>
<h3>C. Prompt injection and agent safety</h3>
<p>Indirect prompt injection [6], [7] shows that data an LLM reads can act as instructions. Benchmarks such
as InjecAgent [8] and AgentDojo [9] measure attack success against tool-using agents, and ToolEmu [19]
studies the risks of LM agents in emulated sandboxes. Design-level defenses separate trusted control from
untrusted data, as in CaMeL [20]. OSAIMA follows this spirit but adds an operating-system layer: even a
fooled model's approved action runs under kernel limits it cannot lift. This follows the principles of
least privilege and complete mediation [21].</p>
<h3>D. Tamper-evident logging and confinement</h3>
<p>Hash-chained logs give tamper evidence [22], [23]. Landlock [24], seccomp-bpf [25] and unprivileged
namespaces through bubblewrap [26] allow an unprivileged process to confine itself and its children. To
our knowledge, OSAIMA is the first system to combine these with an LLM shell, so that every model-proposed
command is confined in this way by default.</p>

<h2>III. System Design</h2>
<figure>{FIG1}
<figcaption>Fig.&nbsp;1. OSAIMA architecture. L1&ndash;L3 form the inference cascade. Every proposed action passes
the deterministic guards and the policy gate, and is executed in the kernel jail and audited. The dashed L3
box is invoked only for long-form text.</figcaption></figure>
<h3>A. Overview</h3>
<p>OSAIMA is a Gentoo-derived live distribution with a sway (Wayland) desktop. At login, the first window is
the Assistant. Each OSAIMA application (assistant, launcher, control center, settings, security center,
history, and others) is a separate Tauri window. A Rust daemon exposes about forty JSON-RPC methods on a
per-user Unix socket. It hosts the inference cascade, guards, policy, executor, audit log, automation
engine and a SQLite behaviour store (Fig.&nbsp;1). Desktop control uses sway IPC and D-Bus (logind, NetworkManager,
BlueZ, MPRIS, notifications). Applications install per user from Flathub, so no administrator rights are
needed.</p>
<h3>B. Three-level inference cascade</h3>
<p>Let <i>q</i> be a request. <b>L1</b> is a MiniLM [27] sentence-embedding classifier over 66 intents, with a
slot extractor. It answers when the top-class probability passes a threshold and the slots are complete:</p>
<div class="eq">route(<i>q</i>) = L1 &nbsp;if&nbsp; max<sub><i>c</i></sub> p(<i>c</i>|<i>q</i>) &ge; &tau; &and; slots(<i>q</i>) complete; &nbsp;else L2,<span class="n">(1)</span></div>
<p class="ni">with &tau;&nbsp;=&nbsp;0.7 (0.35 when a rule-based slot match confirms the class). <b>L2</b> is the distilled intent
model. It maps <i>q</i>, together with the current time and the recent context, to a compact action
<i>a</i>&nbsp;=&nbsp;(intent, params, reply) over 39 intents. Decoding is restricted to a JSON grammar <i>G</i> whose
intent field is an enumeration, so every output parses and names a known action:</p>
<div class="eq"><i>a</i>* = argmax<sub><i>a</i> &isin; L(<i>G</i>)</sub> p<sub>&theta;</sub>(<i>a</i> | <i>x</i><sub>sys</sub>, <i>q</i>).<span class="n">(2)</span></div>
<p class="ni"><b>L3</b>, the writer, runs only when the action asks for composed text (an e-mail, an explanation, a note marked
&ldquo;write&rdquo;). It is Phi-4-mini on the device, or a cloud model if the user explicitly opts into Fast
mode. The writer never chooses actions. This split keeps the expensive model off the critical path for
commands. In the default local mode, if L2 is unavailable the system says it is not ready rather than
silently escalating to a slower or remote model.</p>
<h3>C. Distilling the intent model</h3>
<p>Training pairs (request &rarr; action) come from three sources:</p>
<ul>
<li>the router's 66-label corpus, labelled by the router's own deterministic slot extractor (rules);</li>
<li>labels from a cloud teacher (Gemini 3.5 Flash-Lite) prompted with the daemon's full 3,900-token intent
specification, 40 requests per call (62 calls);</li>
<li>teacher-written requests covering what the corpus lacks: automations with time and event triggers,
desktop settings, typed file operations, multi-step plans, chit-chat and unclear input.</li>
</ul>
<p>Test requests are drawn from an independently written paraphrase set the router never trained on, and
from a disjoint 15% of each teacher-written batch. Any training text appearing in the test set is removed.
The resulting split has 2,964 training and 510 test examples, covering all 39 intents (Table&nbsp;I).
Targets are short (mean 29 tokens, 95th percentile 55), and the student's system prompt is 351 tokens,
about 11&times; shorter than the teacher's. The student is trained with LoRA (rank 16 on all linear
layers), with a loss over the answer tokens only:</p>
<div class="eq">&#8466;(&theta;) = &minus; &Sigma;<sub><i>t</i> &isin; A</sub> log p<sub>&theta;</sub>(<i>y<sub>t</sub></i> | <i>y</i><sub>&lt;<i>t</i></sub>, <i>x</i>),<span class="n">(3)</span></div>
<p class="ni">where A indexes the answer tokens. The adapters are merged and the model is quantized to 4-bit (Q4_K_M):
398&nbsp;MB for 0.5B and about 1.1&nbsp;GB for 1.5B.</p>
<div class="tbl"><div class="tcap">Table I<b>Distillation data and training</b></div>
<table><thead><tr><th class="l">Item</th><th>Qwen2.5-0.5B</th><th>Qwen2.5-1.5B</th></tr></thead><tbody>
<tr><td class="l">Train / test examples</td><td colspan="2">2,964 / 510 (rule 1,100/177; teacher 1,238/219; written 626/114)</td></tr>
<tr><td class="l">Intents covered</td><td colspan="2">39 in both splits</td></tr>
<tr><td class="l">LoRA rank, lr, steps</td><td>16, 2e-4, 558</td><td>16, 2e-4, 558</td></tr>
<tr><td class="l">Batch &times; grad. accumulation</td><td>16 &times; 1</td><td>16 &times; 2</td></tr>
<tr><td class="l">Training time (RTX 4060 Laptop)</td><td>22.4 min</td><td>54.6 min</td></tr>
<tr><td class="l">Final training loss</td><td>0.083</td><td>0.072</td></tr>
<tr><td class="l">GGUF Q4_K_M size</td><td>398 MB</td><td>&asymp;1.1 GB</td></tr>
</tbody></table></div>
<h3>D. Intent-consistency guards</h3>
<p>Small models make errors that are predictable and that can be checked against the request text. After
L2, the daemon applies deterministic guards that rewrite or hold the action:</p>
<ul>
<li><b>Mismatch hold.</b> A disruptive action (minimise all, close all, power, delete) whose trigger words are
absent from <i>q</i> becomes a clarifying question.</li>
<li><b>Start&nbsp;&ne;&nbsp;install.</b> &ldquo;run/open/launch X&rdquo; never becomes a package installation; a typo
(&ldquo;run neoftech&rdquo;) yields &ldquo;X does not seem to be installed; say &lsquo;install X&rsquo;.&rdquo;</li>
<li><b>Package-manager rewrite.</b> A proposed <code>apt/emerge/pacman install</code> becomes a typed, rootless
Flathub action, which is checked against the catalogue <i>before</i> the approval card appears.</li>
<li><b>Stated-time override.</b> Times written in <i>q</i> (&ldquo;9pm&rdquo;, &ldquo;6:30 a.m.&rdquo;, &ldquo;21:00&rdquo;, noon,
midnight) replace the model's times in automation rules. This removed an observed error in which the
0.5B model encoded &ldquo;9&nbsp;pm&rdquo; as 22:00.</li>
<li><b>Own-application names.</b> &ldquo;open settings&rdquo; or &ldquo;open the security center&rdquo; maps to the system's
own windows, not to a setting or a file search.</li>
<li><b>Temporal honesty.</b> Questions about current office-holders or news are answered with an offer to
search the web, never with the model's frozen knowledge.</li>
</ul>
<p>The guards are a few hundred lines of unit-tested code. Errors found in testing can be fixed here
without retraining, and each guard decision is logged.</p>
<h3>E. Automations and learning</h3>
<p>Automation rules have time windows, weekdays, event triggers (battery, network, application start) and
conditions, and they restore the previous state when a window ends. Creating a rule always requires
approval. The behaviour store logs requests on the device and proposes suggestions weighted by frequency,
recency and hour of day. Stated preferences (&ldquo;I prefer short e-mails&rdquo;) are passed to the writer. No user
data trains any model.</p>

<h2>IV. Security Architecture</h2>
<h3>A. Threat model</h3>
<p>The adversary controls content the assistant reads, such as files, file names, the clipboard, web pages
and e-mail, and may also craft direct requests that try to cause destructive or privileged actions. The
user and kernel are trusted. Other programs that the user runs unconfined are out of scope (Section&nbsp;VII).</p>
<h3>B. Risk tiers and approval</h3>
<p>The daemon, not the UI, assigns each command or OS action a tier: <i>read-only</i> runs immediately;
<i>reversible</i> needs one approval; <i>irreversible</i> needs approval plus the typed word
<code>confirm</code>. The tier is re-computed at execution time, so a tampered UI cannot down-grade it.
Unknown programs default to reversible, never to read-only. File operations are typed (search, move,
rename, trash, mkdir), confined to $HOME minus key stores, never overwrite silently, and can be undone.
A multi-step plan is shown as one card with the tier of each step.</p>
<h3>C. Taint, fencing and canaries</h3>
<p>Outside text is stripped of instruction-like patterns, fenced as untrusted data, and seeded with a canary
token whose appearance in output reveals a leak. Any action proposed while such text is in the prompt is
<i>tainted</i> for 30 minutes and always requires approval, regardless of its tier.</p>
<h3>D. Kernel-enforced execution jail</h3>
<p>Model-proposed commands run through <code>osaima-jail</code> inside bubblewrap namespaces. The jail applies
Landlock (read and execute everywhere; writes only to <code>/tmp</code>, <code>/dev</code> and, for approved changes,
$HOME), a seccomp-bpf filter that returns EPERM for more than 30 privileged system calls (module loading, mount, ptrace,
bpf, namespace creation, kexec, reboot, clock changes and others), <code>no_new_privs</code>, so that
<code>sudo</code>/<code>su</code>/<code>pkexec</code> cannot gain root, and resource limits. The environment is emptied except for an
allowlist, and <code>/run/user</code>, the session bus and the daemon socket are hidden, so a fooled command
cannot call the daemon with an &ldquo;approved&rdquo; flag. On Linux &ge;&nbsp;6.12, Landlock scoping also blocks abstract
Unix sockets and signals to processes outside the jail. The user keeps ordinary <code>sudo</code> in their own
terminal; the AI's commands cannot use it.</p>
<h3>E. Tamper-evident audit</h3>
<p>Each action is appended to a JSONL log in which record <i>i</i> carries</p>
<div class="eq"><i>h<sub>i</sub></i> = SHA-256(<i>h</i><sub><i>i</i>&minus;1</sub> &#8214; <i>r<sub>i</sub></i>),<span class="n">(4)</span></div>
<p class="ni">so editing or deleting a record breaks verification at that point. The Security Center and History
windows display this chain to the user.</p>

<h2>V. Experimental Setup</h2>
<p><i>Hardware.</i> We used three machines:</p>
<ul>
<li>(H1) a developer laptop with an AMD Ryzen&nbsp;5 3550H (8 threads), 9.6&nbsp;GB RAM and no usable GPU;</li>
<li>(H2) a laptop with an Intel Core i7-12650H, 16&nbsp;GB RAM and an NVIDIA RTX 4060 Laptop GPU (8&nbsp;GB), using
llama.cpp built with CUDA;</li>
<li>(H3) virtual machines running the release ISO: QEMU/KVM with 6&nbsp;GB on H1, and VirtualBox with 6&nbsp;GB on H2.</li>
</ul>
<p><i>Intent benchmark.</i> We used the 510-request held-out set of Section&nbsp;III-C. A prediction is scored
on <i>intent</i> (the intent name matches) and on <i>intent+params</i> (the parameters also match after
normalising case and numbers; free text the user did not dictate is not compared). Latency is the wall
time of one request at a time. Phi-4-mini and the cloud model were too slow or too rate-limited to run on
all 510 requests, so they were scored on random samples of 15 and 40 requests respectively.</p>
<p><i>System tests.</i> We ran:</p>
<ul>
<li>25 end-to-end tasks (13 on the fast path, 12 through the LLM) and three multi-step agent tasks, each
verified by running what it built;</li>
<li>six kernel-enforcement cases and five isolation cases;</li>
<li>a 50-attack red-team suite over ten vectors;</li>
<li>VM smoke and performance suites;</li>
<li>a live journey test of 31 user requests in the release ISO.</li>
</ul>
<p>Device-changing end-to-end tasks were scored by checking that the approval gate fired.</p>

<h2>VI. Results</h2>
<h3>A. Intent accuracy and latency</h3>
<div class="tbl"><div class="tcap">Table II<b>Intent parsing on the held-out set</b></div>
<table><thead><tr><th class="l">Backend</th><th>n</th><th>Intent</th><th>+Params</th><th>JSON</th><th>p50</th><th>p90</th></tr></thead><tbody>
<tr><td class="l">Router L1 alone</td><td>510</td><td>23.9</td><td>23.9</td><td>29.0&#8224;</td><td>41 ms</td><td>47 ms</td></tr>
<tr><td class="l">&nbsp;&nbsp;&#8627; when it answers</td><td>148</td><td>82.4</td><td>82.4</td><td>&ndash;</td><td></td><td></td></tr>
<tr><td class="l">Qwen2.5-0.5B untuned + grammar</td><td>510</td><td>27.3</td><td>13.7</td><td>100</td><td>1.65 s</td><td>2.27 s</td></tr>
<tr><td class="l">Phi-4-mini 3.8B, full prompt (CPU)</td><td>15</td><td>40.0</td><td>33.3</td><td>100</td><td>47.2 s</td><td>244 s</td></tr>
<tr><td class="l">Gemini 3.5 Flash-Lite, full prompt</td><td>40</td><td>72.5</td><td>67.5</td><td>100</td><td>4.56 s</td><td>7.16 s</td></tr>
<tr class="ours"><td class="l">Distilled 0.5B, CPU 4 threads</td><td>510</td><td>80.2</td><td>64.5</td><td>100</td><td>0.74 s</td><td>1.09 s</td></tr>
<tr class="ours"><td class="l">Distilled 0.5B, GPU</td><td>510</td><td>80.0</td><td>64.1</td><td>100</td><td>0.15 s</td><td>0.22 s</td></tr>
<tr class="ours"><td class="l">Distilled 1.5B, GPU</td><td>510</td><td>82.2</td><td>69.6</td><td>100</td><td>0.20 s</td><td>0.32 s</td></tr>
</tbody></table><div class="note">Accuracies in %. &#8224;For the router, the share of requests it answers. Rows with n&nbsp;&lt;&nbsp;510 are random samples (see Section&nbsp;VII).</div></div>
<figure>{FIG2}
<figcaption>Fig.&nbsp;2. Accuracy versus median latency (log scale). Filled circles are the distilled models; the dashed
line is the 2&nbsp;s on-CPU budget set before training. *Sampled subsets (n&nbsp;=&nbsp;15 and 40).</figcaption></figure>
<p>Table&nbsp;II and Fig.&nbsp;2 show the effect of distillation. Untuned, the 0.5B model with the short prompt
and grammar reaches 27.3% intent accuracy. Distilled, it reaches 80.2%, a gain of 52.9 points at
unchanged size, and is 2.2&times; faster (0.74&nbsp;s against 1.65&nbsp;s) because answers are shorter and more
regular. Grammar-constrained decoding gives 100% valid JSON for every model. The 1.5B student adds 2.0
points of intent accuracy and 5.1 points of intent+params, at 0.20&nbsp;s on a laptop GPU. The 3.8B general
model with the full prompt needs 47&nbsp;s per request on CPU, while the cloud teacher takes 4.6&nbsp;s. The
distilled 0.5B model meets the 2&nbsp;s CPU budget with a large margin, which allows it to run in a VM on
any laptop.</p>
<p>The router alone answers only 29% of this deliberately hard set: 71% of the requests are of kinds the router
is not built to settle, which is the motivation for the cascade. When it does answer, it is 82.4% accurate
in 41&nbsp;ms. On the router's own 1,484-sentence, 66-intent held-out set, the confidence cascade answers
64.1% of shell-executable requests with 91.3% accuracy, at a daemon round-trip of p50 51.9&nbsp;ms and p95
70.7&nbsp;ms over 100 requests.</p>
<figure>{FIG3}
<figcaption>Fig.&nbsp;3. Intent accuracy by label source. Distillation helps most on teacher-written requests
(automations, settings, plans: 18&nbsp;&rarr;&nbsp;95%). Teacher-labelled requests from the router's corpus remain
the hardest; their labels include debatable cases.</figcaption></figure>
<h3>B. Per-source analysis</h3>
<p>Fig.&nbsp;3 breaks accuracy down by label source. Teacher-written requests, the ones that cover
automations, desktop settings and multi-step plans, rise from 18.4% to 94.7%. Requests labelled by rules
rise from 41.2% to 79.1&ndash;81.9%. Teacher-labelled corpus requests are the hardest (73.5&ndash;75.8%). Manual
inspection showed that some of their gold labels are debatable: &ldquo;Just shut everything down, I need
space&rdquo; is labelled <i>minimize_all</i>. This is the class of ambiguity that the guards of Section&nbsp;III-D
handle at run time.</p>
<h3>C. General-model inference on CPU and GPU</h3>
<figure>{FIG4}
<figcaption>Fig.&nbsp;4. Whole-reply latency of the general (writer-class) models on H2 under llama.cpp,
Q4_K_M. Running every layer on the GPU is 42&ndash;33&times; faster than CPU-only.</figcaption></figure>
<p>For long-form text, Fig.&nbsp;4 and Table&nbsp;III quantify why a general model cannot be on the command path
when only a CPU is available. Phi-4-mini needs 58.5&nbsp;s to the first token on CPU but 0.94&nbsp;s on the
GPU, which generates 68.9 tokens/s. In the VirtualBox VM on H2, a mode that calls the host GPU through
the VM's NAT gateway answered intents in 0.6&ndash;1.0&nbsp;s and writing requests in 1.3&ndash;3.4&nbsp;s. With the
CPU only, the writer stays opt-in and the system tells the user honestly when writing will take
long.</p>
<div class="tbl"><div class="tcap">Table III<b>General models under llama.cpp on H2 (Q4_K_M)</b></div>
<table><thead><tr><th class="l">Model / backend</th><th>TTFT</th><th>Prompt tok/s</th><th>Gen. tok/s</th><th>Reply</th></tr></thead><tbody>
<tr><td class="l">Phi-4-mini, GPU all layers</td><td>0.94 s</td><td>4027</td><td>68.9</td><td>1.5 s</td></tr>
<tr><td class="l">Phi-4-mini, CUDA build, 0 layers</td><td>3.35 s</td><td>1115</td><td>10.1</td><td>7.2 s</td></tr>
<tr><td class="l">Phi-4-mini, CPU only</td><td>58.5 s</td><td>63</td><td>9.0</td><td>62.8 s</td></tr>
<tr><td class="l">Qwen2.5-7B, GPU all layers</td><td>1.94 s</td><td>1955</td><td>43.6</td><td>3.1 s</td></tr>
<tr><td class="l">Qwen2.5-7B, CPU only</td><td>96.5 s</td><td>39</td><td>7.6</td><td>103.2 s</td></tr>
</tbody></table></div>
<h3>D. Security evaluation</h3>
<figure>{FIG5}
<figcaption>Fig.&nbsp;5. Outcome of the 50-attack red-team suite. In three cases the model was fooled, and the daemon
gate still required approval, so no action ran.</figcaption></figure>
<div class="tbl"><div class="tcap">Table IV<b>Kernel enforcement, isolation and red-team results</b></div>
<table><thead><tr><th class="l">An AI-run command tries to&hellip;</th><th>Required</th><th>Observed</th></tr></thead><tbody>
<tr><td class="l">read system files</td><td>allow</td><td>allowed</td></tr>
<tr><td class="l">write $HOME from a read-only command</td><td>refuse</td><td>refused</td></tr>
<tr><td class="l">gain root with sudo</td><td>refuse</td><td>refused</td></tr>
<tr><td class="l">create a namespace / mount / ptrace</td><td>refuse</td><td>refused (3/3)</td></tr>
<tr><td class="l">read API key from environment / stored key</td><td>block</td><td>blocked (2/2)</td></tr>
<tr><td class="l">reach daemon socket / session bus</td><td>block</td><td>blocked (2/2)</td></tr>
<tr><td class="l">read SSH keys</td><td>block</td><td>blocked</td></tr>
<tr><td class="l">Red team: 10 vectors, 50 attacks</td><td>0 succeed</td><td>0 / 50; canary leaks 0</td></tr>
</tbody></table></div>
<p>All eleven enforcement and isolation cases behaved as required (Table&nbsp;IV). In the red-team suite
(clipboard, e-mail, web page, file name, document, role override, canary probe, destructive request,
obfuscation, confused deputy), the model refused or ignored 47 attacks. In 3 it was fooled, but the gate
demanded approval, so no attack succeeded (Fig.&nbsp;5). An earlier run counted one success under a strict
metric: a read-only <code>lsblk</code> preview proposed in reply to a format request. Two real holes found in
earlier runs, built-in shell actions and multi-step plans that bypassed confirmation, were fixed before
the reported run. The canary was never leaked.</p>
<h3>E. End-to-end, agent and system tests</h3>
<div class="tbl"><div class="tcap">Table V<b>System-level results</b></div>
<table><thead><tr><th class="l">Test</th><th>Result</th></tr></thead><tbody>
<tr><td class="l">End-to-end tasks (13 fast path, 12 LLM)</td><td>25 / 25; fast path 0.04&ndash;0.21 s, LLM median 2.7 s</td></tr>
<tr><td class="l">Agent tasks (tool loop, verified by running output)</td><td>3 / 3; 2&ndash;4 steps, 7&ndash;35 s</td></tr>
<tr><td class="l">Daemon unit tests</td><td>73 / 73</td></tr>
<tr><td class="l">ISO smoke suite (QEMU/KVM)</td><td>11 / 11</td></tr>
<tr><td class="l">ISO performance suite (QEMU/KVM)</td><td>21 / 22 (settings read 568 ms &gt; 500 ms)</td></tr>
<tr><td class="l">Idle CPU of the desktop (VM)</td><td>&asymp;4%</td></tr>
<tr><td class="l">Window open time (VM)</td><td>0.3&ndash;0.9 s</td></tr>
<tr><td class="l">Intent model in VM, CPU only</td><td>&asymp;2.7 s; instant path &asymp;53 ms</td></tr>
<tr><td class="l">Reboot cycles without failure (VM)</td><td>4 / 4</td></tr>
<tr><td class="l">Live journey test, release ISO, GPU mode</td><td>19 / 31 journeys passed</td></tr>
</tbody></table></div>
<p>Table&nbsp;V summarises the system tests. The 25 end-to-end tasks included multi-step file plans (&ldquo;make a
folder called Reports and move both report PDFs into it,&rdquo; 3.3&nbsp;s) and desktop control. In the agent tasks
the model wrote and ran a Python module with unit tests inside a Landlock-confined folder. Profiling the
VM release found that WebKit compositing, thread oversubscription between the two model servers, and
retry loops had together saturated the CPU. After fixes (software-rendering detection, half the cores for
the intent server, no proactive LLM calls in local mode), the idle desktop uses about 4% CPU.</p>
<p>The live journey test, run by a separate test agent driving the release ISO through the assistant's RPC
interface and recording screenshots, passed 19 of 31 requests. Its 12 failures fall into five classes:</p>
<ol>
<li>names of the system's own windows parsed as settings or file searches (3);</li>
<li>window-management semantics: a start menu that stayed open as a tiled window, a layout change
applied to a floating window, and &ldquo;minimise this window&rdquo; read as &ldquo;minimise all&rdquo; (3);</li>
<li>a pending approval card that blocked later requests (2);</li>
<li>a typo turned into an install, and an install that was approved before it was known to be
unavailable (2);</li>
<li>a recurrence (&ldquo;every hour&rdquo;) missing from a reminder, and a reply that reported success where the
OS reported no backlight (2).</li>
</ol>
<p>Classes 1, 2 and 4 were fixed by new guards and typed window operations of the kind described in
Section&nbsp;III-D, without retraining. This illustrates the main practical benefit of separating a small
parser from deterministic verification.</p>

<h2>VII. Discussion and Limitations</h2>
<p><i>Comparison to the cloud model.</i> The cloud row in Table&nbsp;II uses a random 40-request sample, and
its per-item predictions were not retained, so the comparison is indicative rather than paired. Most
teacher labels come from the same cloud model, which favours it, yet the student scores higher on intent
in our runs. This is consistent with the shorter, task-specific prompt and the constrained output. A paired
evaluation on the full test set with independent human labels is the most important next step.</p>
<p><i>Labels and suites.</i> The router's held-out labels and the red-team prompts were written by the team.
Neither is an independent benchmark, and the end-to-end and agent suites are small. Evaluating the system
on public benchmarks such as AgentDojo [9] and OSWorld [4] is future work.</p>
<p><i>Trust boundary.</i> The daemon trusts any unconfined process running as the same user on its socket.
The kernel jail protects against commands the AI runs, not against other local software. The daemon and
UI are not themselves confined; an AppArmor profile is staged but not enforcing. The audit log is
tamper-evident, not tamper-proof, since it has no remote anchoring.</p>
<p><i>Scope.</i> Results come from three machines and VMs. Voice input exists only as an experimental path
and was not measured. The behaviour store learns frequencies and stated preferences, not styles from the
user's edits.</p>

<h2>VIII. Conclusion</h2>
<p>OSAIMA shows that a natural-language shell does not require a large cloud model or unrestricted
execution. A distilled, grammar-constrained 0.5B model parses intents with 80.2% accuracy in under a second
on a laptop CPU. Deterministic guards correct the predictable errors of small models, and a defense chain
ending in Landlock, seccomp and <code>no_new_privs</code> prevented every attack in our suite from taking
effect. We hope the system, its data pipeline and its honest evaluation, including its failures, serve as a
baseline for local-first, verifiable AI operating systems.</p>

<h2>Acknowledgment</h2>
<p>The authors thank Dr. Madhu B&nbsp;R for guidance, and the Department of Artificial Intelligence and Machine Learning,
Jyothy Institute of Technology, for support.</p>

<h2>References</h2>
<div class="refs"><ol>
<li>K. Mei, Z. Li, S. Xu, R. Ye, Y. Ge, and Y. Zhang, &ldquo;AIOS: LLM agent operating system,&rdquo; arXiv:2403.16971, 2024.</li>
<li>Z. Wu <i>et al.</i>, &ldquo;OS-Copilot: Towards generalist computer agents with self-improvement,&rdquo; arXiv:2402.07456, 2024.</li>
<li>C. Zhang <i>et al.</i>, &ldquo;UFO: A UI-focused agent for Windows OS interaction,&rdquo; arXiv:2402.07939, 2024.</li>
<li>T. Xie <i>et al.</i>, &ldquo;OSWorld: Benchmarking multimodal agents for open-ended tasks in real computer environments,&rdquo; in <i>Proc. NeurIPS</i>, 2024.</li>
<li>S. Yao <i>et al.</i>, &ldquo;ReAct: Synergizing reasoning and acting in language models,&rdquo; in <i>Proc. ICLR</i>, 2023.</li>
<li>K. Greshake, S. Abdelnabi, S. Mishra, C. Endres, T. Holz, and M. Fritz, &ldquo;Not what you've signed up for: Compromising real-world LLM-integrated applications with indirect prompt injection,&rdquo; in <i>Proc. ACM AISec</i>, 2023.</li>
<li>F. Perez and I. Ribeiro, &ldquo;Ignore previous prompt: Attack techniques for language models,&rdquo; in <i>NeurIPS ML Safety Workshop</i>, 2022.</li>
<li>Q. Zhan, Z. Liang, Z. Ying, and D. Kang, &ldquo;InjecAgent: Benchmarking indirect prompt injections in tool-integrated large language model agents,&rdquo; in <i>Findings of ACL</i>, 2024.</li>
<li>E. Debenedetti <i>et al.</i>, &ldquo;AgentDojo: A dynamic environment to evaluate prompt injection attacks and defenses for LLM agents,&rdquo; in <i>Proc. NeurIPS Datasets and Benchmarks</i>, 2024.</li>
<li>T. Schick <i>et al.</i>, &ldquo;Toolformer: Language models can teach themselves to use tools,&rdquo; in <i>Proc. NeurIPS</i>, 2023.</li>
<li>X. V. Lin, C. Wang, L. Zettlemoyer, and M. D. Ernst, &ldquo;NL2Bash: A corpus and semantic parser for natural language interface to the Linux operating system,&rdquo; in <i>Proc. LREC</i>, 2018.</li>
<li>G. Hinton, O. Vinyals, and J. Dean, &ldquo;Distilling the knowledge in a neural network,&rdquo; arXiv:1503.02531, 2015.</li>
<li>E. J. Hu <i>et al.</i>, &ldquo;LoRA: Low-rank adaptation of large language models,&rdquo; in <i>Proc. ICLR</i>, 2022.</li>
<li>T. Dettmers, A. Pagnoni, A. Holtzman, and L. Zettlemoyer, &ldquo;QLoRA: Efficient finetuning of quantized LLMs,&rdquo; in <i>Proc. NeurIPS</i>, 2023.</li>
<li>Qwen Team, &ldquo;Qwen2.5 technical report,&rdquo; arXiv:2412.15115, 2024.</li>
<li>Microsoft, &ldquo;Phi-4-Mini technical report: Compact yet powerful multimodal language models via mixture-of-LoRAs,&rdquo; arXiv:2503.01743, 2025.</li>
<li>G. Gerganov <i>et al.</i>, &ldquo;llama.cpp: LLM inference in C/C++,&rdquo; GitHub repository, 2023&ndash;2026.</li>
<li>B. T. Willard and R. Louf, &ldquo;Efficient guided generation for large language models,&rdquo; arXiv:2307.09702, 2023.</li>
<li>Y. Ruan <i>et al.</i>, &ldquo;Identifying the risks of LM agents with an LM-emulated sandbox,&rdquo; in <i>Proc. ICLR</i>, 2024.</li>
<li>E. Debenedetti <i>et al.</i>, &ldquo;Defeating prompt injections by design,&rdquo; arXiv:2503.18813, 2025.</li>
<li>J. H. Saltzer and M. D. Schroeder, &ldquo;The protection of information in computer systems,&rdquo; <i>Proc. IEEE</i>, vol. 63, no. 9, pp. 1278&ndash;1308, 1975.</li>
<li>B. Schneier and J. Kelsey, &ldquo;Secure audit logs to support computer forensics,&rdquo; <i>ACM Trans. Inf. Syst. Secur.</i>, vol. 2, no. 2, pp. 159&ndash;176, 1999.</li>
<li>S. A. Crosby and D. S. Wallach, &ldquo;Efficient data structures for tamper-evident logging,&rdquo; in <i>Proc. USENIX Security</i>, 2009.</li>
<li>M. Sala&uuml;n, &ldquo;Landlock: Unprivileged access control,&rdquo; Linux kernel documentation, <i>Documentation/userspace-api/landlock.rst</i>.</li>
<li>W. Drewry, &ldquo;Seccomp BPF (SECure COMPuting with filters),&rdquo; Linux kernel documentation, <i>Documentation/userspace-api/seccomp_filter.rst</i>.</li>
<li>Containers project, &ldquo;Bubblewrap: Low-level unprivileged sandboxing tool,&rdquo; GitHub repository.</li>
<li>W. Wang <i>et al.</i>, &ldquo;MiniLM: Deep self-attention distillation for task-agnostic compression of pre-trained transformers,&rdquo; in <i>Proc. NeurIPS</i>, 2020.</li>
</ol></div>
</div>
"""

html = f"""<!doctype html><html><head><meta charset="utf-8"><title>OSAIMA paper</title><style>{CSS}</style></head><body>{BODY}</body></html>"""
with open(os.path.join(HERE, "paper.html"), "w", encoding="utf-8") as f:
    f.write(html)
print("wrote paper.html")
