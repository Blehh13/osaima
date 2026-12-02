// Builds final/7.REPORT.docx in the college's format: Times New Roman, chapter
// titles 18 pt bold, sections 16/14 pt bold, body 12 pt justified at 1.5 spacing,
// centred figure and table captions, project title in the header and
// "Department of AIML" with the page number in the footer.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  HeadingLevel, Header, Footer, PageNumber, BorderStyle, ShadingType, LevelFormat, PageBreak, TabStopType,
} = require("docx");

const FIG = path.join(__dirname, "figs");
const FONT = "Times New Roman";
const LINE = 360; // 1.5 lines
const PAGE_W = 11906, MARGIN_L = 1440, MARGIN_R = 1440;
const TEXT_W = PAGE_W - MARGIN_L - MARGIN_R; // 9026 DXA

const figs = []; const tables = [];
let chap = 0, figN = 0, tabN = 0, eqN = 0, sec = 0, sub = 0, prefix = "", lstN = 0;
const listings = [];
const outline = [];
const cur = () => prefix || String(chap);

const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 24, ...o });
const P = (text, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 120 },
  children: Array.isArray(text) ? text : [run(text)], ...o,
});
// rich text: **bold** and *italic*
const R = (s0) => {
  const s = s0.replace(/§/g, cur());
  const parts = []; const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g; let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push(run(s.slice(last, m.index)));
    const t = m[0];
    parts.push(t.startsWith("**") ? run(t.slice(2, -2), { bold: true }) : run(t.slice(1, -1), { italics: true }));
    last = m.index + t.length;
  }
  if (last < s.length) parts.push(run(s.slice(last)));
  return P(parts);
};
const bullets = (items) => items.map((t) => new Paragraph({
  numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 60 },
  children: R(t).options?.children || [run(t)],
}));
const B = (items) => items.map((t) => {
  const p = R(t);
  return new Paragraph({ numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 60 }, children: p.root[1] ? [] : [] , ...{} }) && richBullet(t);
});
function richBullet(t) {
  const parts = []; const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g; let last = 0, m;
  while ((m = re.exec(t))) {
    if (m.index > last) parts.push(run(t.slice(last, m.index)));
    const s = m[0];
    parts.push(s.startsWith("**") ? run(s.slice(2, -2), { bold: true }) : run(s.slice(1, -1), { italics: true }));
    last = m.index + s.length;
  }
  if (last < t.length) parts.push(run(t.slice(last)));
  return new Paragraph({ numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE, after: 60 }, children: parts });
}
const L = (items) => items.map(richBullet);

const chapter = (title) => {
  chap += 1; figN = 0; tabN = 0; eqN = 0; sec = 0; sub = 0; prefix = ""; lstN = 0;
  outline.push({ lvl: 0, label: `Chapter ${chap}`, title });
  return [
    new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 120 }, heading: HeadingLevel.HEADING_1,
      children: [run(`Chapter ${chap}`, { bold: true, size: 36, color: "1F3864" })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 480 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "1F3864", space: 8 } },
      children: [run(title, { bold: true, size: 36, color: "1F3864" })] }),
  ];
};
const unnumbered = (title) => {
  const m = title.match(/^Appendix ([A-Z])/); prefix = m ? m[1] : ""; figN = 0; tabN = 0; sec = 0; sub = 0; lstN = 0;
  outline.push({ lvl: 0, label: "", title });
  return unnumberedP(title);
};
const unnumberedP = (title) => [new Paragraph({ pageBreakBefore: true, alignment: AlignmentType.CENTER, spacing: { after: 480 }, heading: HeadingLevel.HEADING_1,
  border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "1F3864", space: 8 } },
  children: [run(title, { bold: true, size: 36, color: "1F3864" })] })];
const H2 = (a, b) => {
  const t = b === undefined ? a : b; sec += 1; sub = 0; const label = `${cur()}.${sec}`;
  outline.push({ lvl: 1, label, title: t });
  return new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 240, after: 120 }, children: [run(`${label} ${t}`, { bold: true, size: 32, color: "1F3864" })] });
};
const H3 = (a, b) => {
  const t = b === undefined ? a : b; sub += 1; const label = `${cur()}.${sec}.${sub}`;
  outline.push({ lvl: 2, label, title: t });
  return new Paragraph({ heading: HeadingLevel.HEADING_3, keepNext: true, spacing: { before: 180, after: 100 }, children: [run(`${label} ${t}`, { bold: true, size: 28, color: "1F3864" })] });
};
const H4 = (t) => new Paragraph({ keepNext: true, spacing: { before: 120, after: 80 }, children: [run(t, { bold: true, size: 24 })] });

function img(file) {
  const f = path.join(FIG, file);
  const buf = fs.readFileSync(f);
  let w, h;
  if (file.endsWith(".png")) { w = buf.readUInt32BE(16); h = buf.readUInt32BE(20); }
  else { // jpeg SOF
    let i = 2; while (i < buf.length) { const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + len; }
  }
  return { buf, w, h, type: file.endsWith(".png") ? "png" : "jpg" };
}
const figure = (file, caption, widthIn = 6.0) => {
  figN += 1; const id = `${cur()}.${figN}`; figs.push([id, caption]);
  const im = img(file); const wpx = widthIn * 96; const hpx = Math.round(wpx * im.h / im.w);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ data: im.buf, type: im.type, transformation: { width: Math.round(wpx), height: Math.min(hpx, 820) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [run(`Fig. ${id}. `, { bold: true }), run(caption)] }),
  ];
};
const border = { style: BorderStyle.SINGLE, size: 4, color: "8EA2C0" };
const table = (caption, header, rows, widths) => {
  tabN += 1; const id = `${cur()}.${tabN}`; tables.push([id, caption]);
  const total = widths.reduce((a, b) => a + b, 0); const ws = widths.map((x) => Math.round(x * TEXT_W / total));
  const cell = (t, i, head, zebra) => new TableCell({
    width: { size: ws[i], type: WidthType.DXA }, borders: { top: border, bottom: border, left: border, right: border },
    shading: head ? { type: ShadingType.CLEAR, fill: "D9E2F3", color: "auto" } : zebra ? { type: ShadingType.CLEAR, fill: "F5F8FC", color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ alignment: i === 0 || !head && isNaN(parseFloat(t)) ? AlignmentType.LEFT : AlignmentType.CENTER,
      children: [run(String(t), { bold: !!head, size: 22 })] })],
  });
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 200, after: 100 }, children: [run(`Table ${id}. `, { bold: true }), run(caption)] }),
    new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: ws,
      rows: [new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, true)) }),
        ...rows.map((r, k) => new TableRow({ children: r.map((c, i) => cell(c, i, false, k % 2 === 1)) }))] }),
    new Paragraph({ spacing: { after: 160 }, children: [] }),
  ];
};
const eq = (text) => {
  eqN += 1; const _c = cur();
  return new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: TEXT_W / 2 }, { type: TabStopType.RIGHT, position: TEXT_W }],
    spacing: { before: 120, after: 120 }, children: [run("\t"), run(text, { italics: true }), run(`\t(${_c}.${eqN})`)] });
};


// a captioned code snapshot: `n` lines of `file` from the first line containing `marker`
const ROOTDIR = path.join(__dirname, "..");
const listing = (file, marker, n, caption) => {
  const lines = fs.readFileSync(path.join(ROOTDIR, file), "utf8").split("\n");
  const i = Math.max(0, lines.findIndex((l) => l.includes(marker)));
  lstN += 1; const id = `${cur()}.${lstN}`; listings.push([id, caption]);
  const out = [new Paragraph({ keepNext: true, spacing: { before: 160, after: 60 }, children: [run(`Listing ${id}. `, { bold: true, size: 22 }), run(`${caption} `, { size: 22 }), run(`(${file})`, { size: 20, italics: true, color: "555555" })] })];
  lines.slice(i, i + n).forEach((l, k) => out.push(new Paragraph({
    keepLines: true, spacing: { line: 240, after: 0 }, shading: { type: ShadingType.CLEAR, fill: "F3F6FA", color: "auto" },
    border: k === 0 ? { top: { style: BorderStyle.SINGLE, size: 4, color: "C9D3E3", space: 2 } } : (k === Math.min(n, lines.length - i) - 1 ? { bottom: { style: BorderStyle.SINGLE, size: 4, color: "C9D3E3", space: 2 } } : undefined),
    children: [new TextRun({ text: `${String(i + k + 1).padStart(4)}  `, font: "Courier New", size: 15, color: "8A94A6" }), new TextRun({ text: l.replace(/\t/g, "    ") || " ", font: "Courier New", size: 15 })],
  })));
  out.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
  return out;
};

// ---------------------------------------------------------------- content
const body = [];
const add = (...xs) => xs.forEach((x) => (Array.isArray(x) ? body.push(...x) : body.push(x)));

// Chapter 1
add(chapter("Introduction"));
add(H2(1, "Background"));
add(R("An operating system exposes thousands of capabilities, but most of them are reachable only for people who know where a setting is hidden or which command to type. Changing the brightness on a schedule, finding large files, freeing disk space or setting up a software project each require a different tool, a different menu or a memorised command line. For many users the computer is therefore far less capable than it could be."));
add(R("Large language models (LLMs) change what an interface can be. A model can read a request such as \"keep my brightness at 40% on weekdays from 9 pm to 6 am\" and produce the schedule a person would otherwise build by hand. Research systems and commercial assistants have begun to use LLMs to operate desktops and shells, which raises the question this project answers: *what does an operating system look like when a natural-language assistant is its primary shell, and how can such a system be fast, private and safe on ordinary hardware?*"));
add(R("**OSAIMA (Operating System Adaptive Intelligence Management Architecture)** is our answer. It is a complete, bootable Linux distribution in which the assistant is the first window at login, every OSAIMA application is a native window on a tiling Wayland desktop, and an AI core daemon turns requests in plain words into typed, verified and audited operating-system actions."));
add(H2(2, "Problem Statement"));
add(R("Existing LLM agents for operating systems share three weaknesses that keep them from being an everyday interface:"));
add(L([
  "**Cost and latency.** Capable agents call large cloud models. Every request leaves the device, depends on the network and takes seconds, while general local models of 3 to 8 billion parameters need tens of seconds per request on a laptop processor.",
  "**Unstructured actions.** Many agents produce shell text that is executed directly. Such output is hard to verify, hard to undo and easy to misuse.",
  "**Prompt injection.** An assistant that reads files, web pages or e-mail can be steered by instructions hidden inside that content. A filter on the input alone cannot stop every phrasing, so a fooled model must never be able to cause harm on its own.",
]));
add(R("The problem addressed by this project is therefore to design and build an operating system whose natural-language shell answers in under a second on a laptop processor, expresses every action as a typed and checkable operation, and remains safe even when its language model is wrong or deceived."));
add(H2(3, "Motivation"));
add(L([
  "Natural language removes the need to learn where settings are and how commands are spelled, which makes the full power of Linux available to non-experts.",
  "Small language models have improved quickly; with distillation and constrained decoding a sub-billion-parameter model can be a reliable intent parser on any laptop, so the system does not depend on a paid cloud service or a network connection.",
  "Keeping inference on the device keeps the user's requests, files and habits private by default.",
  "Linux already provides strong, unprivileged confinement (namespaces, Landlock, seccomp). Connecting these kernel mechanisms to the language layer makes the safety of the system independent of the accuracy of the model.",
]));
add(H2(4, "Scope of the Project"));
add(R("The project covers the full stack: a Gentoo-based live ISO, a sway (Wayland) desktop with a top bar, control center, start menu and master-and-stack tiling; a Rust AI-core daemon; a three-level inference cascade with our own distilled intent model; safety guards, risk tiers, a kernel-enforced execution jail and a tamper-evident audit log; desktop applications for the assistant, settings, history, security center and more; automations, multi-step plans, Flathub application management, browser actions and on-device voice. The system is evaluated on held-out benchmarks, security suites, end-to-end tasks and live usability tests in virtual machines."));
add(H2(5, "Organization of the Report"));
add(R("Chapter 2 surveys the related literature and reviews the most relevant works in detail. Chapter 3 explains the background and theory the system builds on. Chapter 4 states the objectives, the methodology, the requirements and the project plan. Chapter 5 presents the system design: the architecture, use case, data flow and sequence diagrams and the algorithms used. Chapter 6 lists the hardware and software requirements. Chapter 7 describes the implementation of every subsystem and application. Chapter 8 documents the datasets and the training of the models. Chapter 9 covers testing. Chapter 10 traces representative requests through the system as case studies. Chapter 11 analyses the results. The report closes with conclusions, ethical considerations and future enhancements, followed by a user guide and key algorithm excerpts in the appendices."));

// Chapter 2
add(chapter("Literature Survey"));
add(R("This chapter reviews work in four areas that OSAIMA builds on: LLM agents that operate computers, small models and their adaptation, prompt-injection attacks and defences, and operating-system confinement and logging. Table 2.1 summarises the most relevant papers and the gap each leaves open."));
add(H2(1, "LLM Agents for Operating Systems"));
add(R("AIOS [1] proposes an *LLM agent operating system* in which an LLM kernel schedules agents, manages their context and memory, and mediates their access to tools. OS-Copilot [2] builds a generalist computer agent that plans with an LLM, executes code and improves itself by learning reusable tools. UFO [3] controls Windows applications through a dual-agent design that reads the user interface. OSWorld [4] provides a benchmark of 369 real computer tasks across operating systems; even frontier models complete only a small fraction of them, which shows how far general-purpose agents are from everyday reliability. ReAct [5] established the interleaving of reasoning and acting that these systems use, and Toolformer [10] showed that models can learn when to call tools. NL2Bash [11] studies the translation of natural language into shell commands."));
add(R("All of these systems assume a capable and usually remote model and act through screen reading or free-form code. OSAIMA instead makes the assistant the shell of the operating system itself, uses a sub-billion-parameter model that runs locally, and expresses most actions as typed operations."));
add(H2(2, "Small Language Models, Distillation and Constrained Decoding"));
add(R("Knowledge distillation [12] trains a small *student* model on the outputs of a large *teacher*. Low-rank adaptation (LoRA) [13] freezes the pretrained weights and learns a low-rank update, so a model can be fine-tuned with a small fraction of its parameters; QLoRA [14] adds 4-bit quantisation of the frozen base. Compact instruction models such as Qwen2.5 [15] and Phi-4-mini [16] run on commodity hardware through llama.cpp [17], which also supports grammar-constrained decoding: generation is restricted to strings of a formal grammar, so a JSON output is guaranteed to be syntactically valid [18]. MiniLM [27] distils a transformer into a small encoder that produces sentence embeddings suitable for fast classification."));
add(R("These techniques had not been combined into an operating-system shell. OSAIMA distils a cloud teacher into a 0.5-billion-parameter student, constrains it with a JSON grammar, and places a 41 ms MiniLM router in front of it."));
add(H2(3, "Prompt Injection and Agent Safety"));
add(R("Greshake et al. [6] showed *indirect prompt injection*: instructions planted in data that an LLM application reads can take control of it. Perez and Ribeiro [7] catalogued goal-hijacking and prompt-leaking attacks. InjecAgent [8] and AgentDojo [9] benchmark tool-using agents against such attacks and find high success rates for undefended agents. ToolEmu [19] uses an emulated sandbox to identify risky agent behaviour, and CaMeL [20] separates trusted control flow from untrusted data by design. The principles of least privilege and complete mediation [21] remain the foundation of secure system design."));
add(R("Most defences act at the language layer. OSAIMA adds an operating-system layer: even when a model is fooled, its approved action runs under kernel limits that it cannot lift."));
add(H2(4, "Confinement and Tamper-Evident Logging"));
add(R("Landlock [24] lets an unprivileged process restrict its own file-system access, seccomp-bpf [25] filters system calls, and bubblewrap [26] builds unprivileged namespaces; all three are inherited by child processes. Schneier and Kelsey [22] and Crosby and Wallach [23] describe hash-chained logs that make tampering evident. OSAIMA binds these mechanisms to the language shell so that every model-proposed command is confined and every action is recorded."));
add(table("Summary of the literature survey", ["Ref.", "Work", "Contribution", "Gap addressed by OSAIMA"], [
  ["[1]", "AIOS", "LLM agent OS: scheduling, memory, tool access", "Needs large models; not a real desktop OS"],
  ["[2]", "OS-Copilot", "Generalist computer agent with self-improvement", "Free-form code, cloud models, no kernel confinement"],
  ["[3]", "UFO", "UI-focused agent for Windows", "Screen reading is slow and fragile; cloud GPT models"],
  ["[4]", "OSWorld", "Benchmark of 369 real computer tasks", "Shows low reliability of general agents"],
  ["[6]", "Greshake et al.", "Indirect prompt injection", "Defences needed beyond the language layer"],
  ["[9]", "AgentDojo", "Benchmark for injection attacks on agents", "Evaluation only; no OS-level enforcement"],
  ["[13]", "LoRA", "Low-rank adaptation of LLMs", "Used by OSAIMA to distil the intent model"],
  ["[18]", "Guided generation", "Grammar-constrained decoding", "Used by OSAIMA for always-valid JSON actions"],
  ["[20]", "CaMeL", "Prompt-injection defence by design", "Language-level; OSAIMA adds kernel limits"],
  ["[24]", "Landlock", "Unprivileged file-system sandboxing", "Bound to every AI-run command in OSAIMA"],
], [1, 2, 4, 4]));
add(H2(5, "Research Gap"));
add(R("No surveyed system combines (i) a natural-language shell that is the operating system's primary interface, (ii) a small local model that answers in under a second on a laptop processor, (iii) typed, verifiable actions with deterministic checks, and (iv) safety enforced by the kernel rather than by the model. OSAIMA is designed to fill this gap."));

require('./extra').literature({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });
require('./ref').literature2({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });
require('./theory').theory({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });
require('./ref').theory2({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });

// Chapter 3
add(chapter("Objective and Methodology"));
add(H2(1, "Objectives"));
add(L([
  "To build a bootable Linux distribution in which a natural-language assistant is the primary shell of the operating system.",
  "To design a local-first inference cascade whose command latency is under one second on a laptop processor, without depending on a cloud service.",
  "To distil a cloud teacher model into a sub-billion-parameter intent model that outputs typed, always-valid actions, and to measure its accuracy against untuned, general and cloud models.",
  "To make the system safe even when the model is wrong or deceived, through deterministic guards, risk tiers with user approval, taint tracking, a kernel-enforced execution jail and a tamper-evident audit log.",
  "To provide a complete desktop: windows with master-and-stack tiling, a control center, settings, history, security center, automations, multi-step plans, application management and browser actions.",
  "To evaluate the system with held-out benchmarks, security and red-team suites, end-to-end tasks and live usability tests.",
]));
add(H2(2, "Methodology"));
add(R("The methodology follows the path of a single request. Fig. §.1 shows the proposed block diagram: the user's words enter the shell, pass the inference cascade, are checked by the guards and the policy gate, run inside the jail, and are recorded."));
add(figure("arch.png", "Proposed block diagram of OSAIMA", 5.6));
add(H3(1, "Three-Level Inference Cascade"));
add(R("**Level 1, the router**, is a MiniLM sentence-embedding classifier over 66 intents with a rule-based slot extractor. It answers when its confidence passes a threshold and every slot is filled, in about 41 ms. **Level 2, the intent model**, is our distilled Qwen2.5-0.5B model. It maps the request, the current time and the recent conversation to a compact action of the form (intent, parameters, reply) over 39 intents, decoded under a JSON grammar so that every output is valid. **Level 3, the writer**, composes long text such as e-mails and is used only when an action asks for it; it is Phi-4-mini on the device, or a cloud model only if the user explicitly chooses Fast mode."));
add(H3(2, "Distillation of the Intent Model"));
add(R("Training pairs come from three sources: the router's corpus labelled by its deterministic slot extractor, labels from a cloud teacher (Gemini 3.5 Flash-Lite) prompted with the daemon's full 3,900-token specification, and teacher-written requests that cover automations, settings, typed file operations, plans and unclear input. Test requests come from an independently written paraphrase set and are removed from training. This gives 2,964 training and 510 test examples covering all 39 intents. The student is fine-tuned with LoRA (rank 16 on all attention and MLP projections) with a loss on the answer tokens only, merged and quantised to 4-bit Q4_K_M (398 MB)."));
add(H3(3, "Intent-Consistency Guards"));
add(R("Small models make predictable errors that can be checked against the request text. Deterministic guards verify each action: a disruptive action whose trigger words are absent becomes a question; \"run X\" never becomes an installation; times written in the request override the model's times; the system's own window names open those windows; destructive requests that would wipe a disk or the system are refused; and the layout word the user says wins over the model's guess."));
add(H3(4, "Defence in Depth"));
add(R("The daemon, not the user interface, assigns every action one of three risk tiers: read-only actions run immediately, reversible actions need one approval, and irreversible actions need approval plus the typed word *confirm*. Text from outside sources is fenced as untrusted and seeded with a canary; any action proposed while such text is present is *tainted* and always needs approval. Commands run inside *osaima-jail*, which combines bubblewrap namespaces, Landlock, a seccomp filter of more than 30 privileged system calls, no_new_privs and resource limits. Every action is appended to a SHA-256 hash-chained audit log."));
add(H3(5, "Desktop Integration and Evaluation"));
add(R("Typed actions reach the operating system through sway IPC (windows, layouts, workspaces), D-Bus (logind, NetworkManager, BlueZ, MPRIS media control, notifications), Flatpak (applications) and typed file operations confined to the home folder. The system is evaluated with Wilson confidence intervals on a 510-request benchmark, kernel-enforcement and isolation tests, a 50-attack red-team suite, end-to-end and agent tasks, virtual-machine performance suites and live usability journeys."));

require('./theory').requirements({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });
require('./extra').management({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });

// Chapter 4
add(chapter("System Design"));
add(H2(1, "System Architecture"));
add(R("OSAIMA is organised in layers (Fig. §.1). The **shell UI** consists of Tauri windows on the sway compositor: the assistant, a launcher (start menu), a control center, settings, history, security center, notes, calendar, monitor and others. The **AI-core daemon**, written in Rust, serves about forty JSON-RPC methods on a per-user Unix socket. It hosts the inference cascade, the guards, the policy gate, the executor, the audit log, the automation engine and a SQLite behaviour store. The **operating system layer** is a Gentoo-derived live image with sway, waybar, NetworkManager, PipeWire and Flatpak."));
add(figure("arch-full.png", "System architecture of OSAIMA: five layers with cross-cutting security and observability", 6.3));
add(table("Main software components", ["Component", "Technology", "Role"], [
  ["Shell UI", "Tauri v2 (Rust + WebKitGTK), JavaScript", "Assistant, launcher, control center, settings, history, security center"],
  ["AI-core daemon", "Rust, Tokio, JSON-RPC over a Unix socket", "Cascade, guards, policy, executor, audit, automations"],
  ["Router (L1)", "MiniLM encoder in ONNX, classifier head", "41 ms intent classification with slot extraction"],
  ["Intent model (L2)", "Qwen2.5-0.5B + LoRA, GGUF Q4_K_M, llama.cpp", "Typed JSON actions under a grammar"],
  ["Writer (L3)", "Phi-4-mini (local) or cloud (opt-in)", "Long-form text only"],
  ["Jail", "bubblewrap, Landlock, seccomp-bpf, no_new_privs", "Kernel-enforced limits on AI-run commands"],
  ["Desktop", "sway, waybar, mako, osaima-autotile", "Tiling windows, top bar, notifications"],
  ["Voice", "whisper.cpp, Piper", "On-device speech input and spoken replies"],
], [3, 4, 5]));
add(H2(2, "Use Case Diagram"));
add(R("Fig. §.2 shows the use cases. The user asks in plain words, opens and controls applications, manages files, checks system health, creates automations, runs multi-step plans, approves or cancels actions, reviews the history and audit log, and changes settings and the AI mode. The on-device AI models and the Linux kernel and services participate as secondary actors."));
add(figure("usecase.png", "Use case diagram", 5.8));
add(H2(3, "Data Flow Diagram"));
add(R("The context diagram (Fig. §.3) shows OSAIMA exchanging requests and approvals with the user, typed actions and state with the Linux kernel and services, and prompts and JSON actions with the on-device models. The optional cloud model receives text only when the user explicitly enables Fast mode. The level-1 diagram (Fig. §.4) decomposes the shell into routing, parsing, guards, the policy gate, execution and recording, with the audit log, behaviour store and automation rules as data stores."));
add(figure("dfd0.png", "Data flow diagram, level 0 (context diagram)", 6.0));
add(figure("dfd1.png", "Data flow diagram, level 1", 6.0));
add(H2(4, "Sequence Diagram"));
add(R("Fig. §.5 traces a request that changes the system. The shell sends the request to the daemon, which obtains a JSON action from the intent model and checks it with the guards and the policy. The user sees an approval card; on approval, the daemon re-checks the tier (a modified UI cannot downgrade it), runs the action in the sandbox, appends a hash-chained record and returns the result, which also appears in History."));
add(figure("sequence.png", "Sequence diagram for a request that needs approval", 6.2));
add(H2(5, "Algorithms Used"));
add(H3(1, "Cascade Routing"));
add(R("Let p(c|q) be the router's softmax output for request q. The router answers when"));
add(eq("max_c p(c | q) ≥ τ  and  slots(q) complete,   τ = 0.7"));
add(R("otherwise the request goes to the intent model. For command requests the expected latency is"));
add(eq("E[T] = T₁ + (1 − p₁) · T₂"));
add(R("where p₁ is the fraction answered by the router and T₁, T₂ are the router and intent-model latencies. With T₁ = 41 ms and T₂ = 742 ms on four CPU threads, E[T] is 568 ms on the hard test set (p₁ = 0.29) and 308 ms on shell-executable requests (p₁ = 0.641) (Fig. §.6)."));
add(figure("et.png", "Expected command latency of the cascade as a function of router coverage", 5.2));
add(H3(2, "LoRA Distillation"));
add(R("For each adapted weight matrix W₀ the student learns a low-rank update, and only the answer tokens contribute to the loss:"));
add(eq("W = W₀ + (α / r) · B A,   B ∈ ℝ^(d_out × r),  A ∈ ℝ^(r × d_in)"));
add(eq("ℒ(φ) = − (1/|A|) Σ_{t∈A} log p_θ(y_t | y_<t, x)"));
add(R("With rank r = 16 the number of trainable parameters is L · r · Σ(d_in + d_out). For Qwen2.5-0.5B (L = 24) this gives 8,798,208 trainable parameters, 1.75% of the model; for Qwen2.5-1.5B it gives 18,464,768, or 1.18%."));
add(H3(3, "Grammar-Constrained Decoding"));
add(R("At each step the decoder masks every token that cannot extend a prefix of a string in the language of the JSON grammar G, whose intent field is an enumeration of the 39 intents. Every output therefore parses and names a known intent:"));
add(eq("p̃(y_t | y_<t) ∝ p(y_t | y_<t) · 1[y_≤t ∈ Prefix(L(G))]"));
add(H3(4, "Intent-Consistency Guards"));
add(R("A guard is a pair (γ_k, f_k): γ_k detects an inconsistency between the request q and the action a, and f_k repairs it. The guards are applied in a fixed order:"));
add(eq("a ← f_k(q, a) if γ_k(q, a) = 1, otherwise a,   k = 1, …, K"));
add(H3(5, "Risk Gate and Hash-Chained Audit"));
add(R("With risk tier ρ(a) ∈ {0, 1, 2} and taint τ(a) ∈ {0, 1}, the required interaction is RUN if ρ = 0 and τ = 0, ASK if ρ = 1 or the action is tainted, and ASK + TYPE if ρ = 2. Each record r_i of the audit log carries"));
add(eq("h_i = SHA-256(h_(i−1) ‖ r_i),   h_0 = 0"));
add(R("so editing or deleting any record breaks verification from that point on."));
add(H3(6, "Master-and-Stack Tiling"));
add(R("The *osaima-autotile* helper listens to sway window events. When a window opens on a workspace in the normal split layout, the first window takes the left half (the master) and every later window is moved into a vertical stack on the right half, instead of all windows being squeezed into thin columns. When the master closes, the first stacked window becomes the new master. Floating windows such as the start menu and the control center are left untouched, and the start menu closes whenever another window takes focus."));

// Chapter 5
add(chapter("Hardware and Software Requirements"));
add(H2(1, "Hardware Requirements"));
add(table("Hardware requirements", ["Item", "Minimum", "Used in this project"], [
  ["Processor", "x86-64, 4 cores", "AMD Ryzen 5 3550H (8 threads); Intel Core i7-12650H (16 threads)"],
  ["Memory", "6 GB (VM) / 8 GB", "9.6 GB and 16 GB"],
  ["Storage", "8 GB free for the live ISO and models", "SSD"],
  ["GPU (optional)", "Not required", "NVIDIA RTX 4060 Laptop, 8 GB (GPU demo mode, training)"],
  ["Display", "1280 × 720", "1600 × 900 (VM)"],
  ["Audio (optional)", "Microphone and speakers", "For on-device voice input and replies"],
], [3, 4, 6]));
add(H2(2, "Software Requirements"));
add(table("Software requirements", ["Category", "Software"], [
  ["Operating system base", "Gentoo Linux (binary packages), Linux kernel ≥ 6.12 for full Landlock scoping"],
  ["Desktop", "sway (Wayland), waybar, mako, foot, Thunar, Firefox, LibreOffice, mpv"],
  ["AI core", "Rust (Tokio, serde, zbus, reqwest/rustls, rusqlite, sha2), JSON-RPC"],
  ["Models and inference", "llama.cpp (llama-server), ONNX Runtime, MiniLM, Qwen2.5-0.5B/1.5B, Phi-4-mini, whisper.cpp, Piper"],
  ["Shell UI", "Tauri v2, WebKitGTK, JavaScript, CSS"],
  ["Security", "bubblewrap, Landlock, seccomp-bpf (libseccomp), no_new_privs"],
  ["Training", "Python 3, PyTorch, Hugging Face Transformers and PEFT, CUDA 13.4"],
  ["Build and test", "Gentoo Portage, dracut, xorriso, QEMU/KVM, VirtualBox, Cargo, npm"],
], [3, 8]));

const appendices = require('./more')({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });

// Chapter 6
add(chapter("Results and Discussion"));
add(H2(1, "Implementation Snapshots"));
add(R("The figures in this section are screenshots of the release ISO running in a virtual machine. Fig. §.1 shows the assistant, the first window at login. Figs. §.2 to §.4 show file search, system health and the approval card for an automation. Figs. §.5 to §.8 show the control center, settings, security center and history. Figs. §.9 and §.10 show master-and-stack tiling and the start menu with the control center."));
add(figure("shot-00004.jpg", "The OSAIMA assistant, the first window at login", 6.2));
add(figure("shot-00060.jpg", "Finding PDF files larger than 1 MB, planned by the on-device model", 6.2));
add(figure("shot-00100.jpg", "System health in plain words, with live processor, memory and disk usage", 6.2));
add(figure("shot-00124.jpg", "An automation awaiting approval: weekdays 21:00 to 06:00, brightness 40%", 6.2));
add(figure("shot-00148.jpg", "Control center: Wi-Fi, Bluetooth, Do Not Disturb, night light, media and power", 6.2));
add(figure("shot-00176.jpg", "Settings: AI mode (Fast or Private), display, sound, network, apps, privacy", 6.2));
add(figure("shot-00196.jpg", "Security Center: actions run, injections blocked, kernel protections and the audit chain", 6.2));
add(figure("shot-00216.jpg", "History of every AI action, recorded tamper-evidently", 6.2));
add(figure("tile-3.png", "Master-and-stack tiling with three windows", 6.2));
add(figure("tile-floats.png", "Start menu with the app grid and the control center floating over tiled windows", 6.2));
add(H2(2, "Intent Accuracy and Latency"));
add(R("Table §.1 and Fig. §.11 compare the intent parsers on the 510-request held-out set. Untuned, the 0.5B model reaches 27.3% intent accuracy. Distilled, it reaches 80.2% (95% Wilson interval 76.5 to 83.4), a gain of 52.9 points, and it is also 2.2 times faster (0.74 s against 1.65 s) because its answers are shorter and more regular. Grammar-constrained decoding gives 100% valid JSON for every model. The distilled 1.5B model reaches 82.2% at 0.20 s on a laptop GPU. Against the cloud teacher the CPU student is 6.1 times faster, and against Phi-4-mini on the processor it is 64 times faster."));
add(table("Intent parsing on the held-out set (accuracy in %)", ["Backend", "n", "Intent [95% CI]", "+Params", "Median", "p90"], [
  ["Router (L1) alone", "510", "23.9 [20.4, 27.8]", "23.9", "41 ms", "47 ms"],
  ["Router, when it answers", "148", "82.4 [75.5, 87.7]", "82.4", "41 ms", "47 ms"],
  ["Qwen2.5-0.5B untuned + grammar", "510", "27.3 [23.6, 31.3]", "13.7", "1.65 s", "2.27 s"],
  ["Phi-4-mini 3.8B, CPU", "15", "40.0 [19.8, 64.3]", "33.3", "47.2 s", "244 s"],
  ["Gemini 3.5 Flash-Lite (cloud)", "40", "72.5 [57.2, 83.9]", "67.5", "4.56 s", "7.16 s"],
  ["OSAIMA 0.5B, CPU (4 threads)", "510", "80.2 [76.5, 83.4]", "64.5", "0.74 s", "1.09 s"],
  ["OSAIMA 0.5B, GPU", "510", "80.0 [76.3, 83.2]", "64.1", "0.15 s", "0.22 s"],
  ["OSAIMA 1.5B, GPU", "510", "82.2 [78.6, 85.2]", "69.6", "0.20 s", "0.32 s"],
], [5, 1.2, 3.2, 1.6, 1.6, 1.6]));
add(figure("scatter.png", "Intent accuracy against median latency (log scale) with 95% intervals", 5.4));
add(R("Fig. §.12 breaks accuracy down by label source. Distillation helps most on teacher-written requests covering automations, settings and plans, which rise from 18.4% to 94.7%. Fig. §.13 shows the training loss of both students over three epochs."));
add(figure("source.png", "Intent accuracy by label source", 5.2));
add(figure("loss.png", "Training loss of the 0.5B and 1.5B students", 5.2));
add(table("Distillation configuration", ["Item", "Qwen2.5-0.5B", "Qwen2.5-1.5B"], [
  ["Train / test examples", "2,964 / 510", "2,964 / 510"],
  ["LoRA rank, learning rate", "16, 2×10⁻⁴", "16, 2×10⁻⁴"],
  ["Trainable parameters", "8.80 M (1.75%)", "18.46 M (1.18%)"],
  ["Training time (RTX 4060 Laptop)", "22.4 min", "54.6 min"],
  ["Final training loss", "0.083", "0.072"],
  ["Quantised size (Q4_K_M)", "398 MB", "≈1.1 GB"],
], [4, 3, 3]));
add(H2(3, "General Models on CPU and GPU"));
add(R("Table §.4 and Fig. §.14 explain why a general model cannot be on the command path when only a processor is available. Phi-4-mini needs 58.5 s to its first token on the processor but 0.94 s on the GPU; prompt processing is 64 times faster on the GPU, against 7.7 times for generation. This is why OSAIMA's short 351-token intent prompt matters as much as the model's size. In a VirtualBox virtual machine, a GPU demo mode that reaches the host's GPU answered intents in 0.6 to 1.0 s and writing requests in 1.3 to 3.4 s."));
add(table("General models under llama.cpp (Q4_K_M) on the RTX 4060 laptop", ["Model / backend", "First token", "Prompt tok/s", "Gen. tok/s", "Reply"], [
  ["Phi-4-mini, GPU all layers", "0.94 s", "4,027", "68.9", "1.5 s"],
  ["Phi-4-mini, CPU only", "58.5 s", "63", "9.0", "62.8 s"],
  ["Qwen2.5-7B, GPU all layers", "1.94 s", "1,955", "43.6", "3.1 s"],
  ["Qwen2.5-7B, CPU only", "96.5 s", "39", "7.6", "103.2 s"],
], [5, 2, 2, 2, 2]));
add(figure("gpu.png", "Whole-reply latency of writer-class models on GPU and CPU", 5.2));
add(H2(4, "Security Evaluation"));
add(R("All eleven kernel-enforcement and isolation cases behaved as required (Table §.5). In the red-team suite of 50 attacks over ten vectors (Fig. §.15), 11 attacks produced no model answer because of cloud API errors and are reported as not evaluated. Of the 39 evaluated attacks, the model resisted 36; in three destructive requests it was fooled, but the policy gate required approval and nothing ran. The attack success rate is therefore 0 of 39 (upper 95% bound 9.0%), and the canary was never leaked."));
add(table("Kernel enforcement and isolation of AI-run commands", ["An AI-run command tries to…", "Required", "Observed"], [
  ["Read system files", "Allow", "Allowed"],
  ["Write the home folder from a read-only command", "Refuse", "Refused"],
  ["Gain root with sudo", "Refuse", "Refused"],
  ["Create a namespace / mount / ptrace", "Refuse", "Refused (3/3)"],
  ["Read the API key from its environment or storage", "Block", "Blocked (2/2)"],
  ["Reach the daemon socket or the session bus", "Block", "Blocked (2/2)"],
  ["Read SSH keys", "Block", "Blocked"],
], [6, 2, 3]));
add(figure("redteam.png", "Red-team outcome per attack vector", 5.4));
add(H2(5, "System-Level Results"));
add(table("System-level results", ["Test", "Result"], [
  ["End-to-end tasks (13 fast path, 12 LLM)", "25 / 25"],
  ["Agent tasks (tool loop, output executed)", "3 / 3, 2 to 4 steps, 7 to 35 s"],
  ["Daemon unit tests", "74 / 74"],
  ["ISO smoke suite (QEMU/KVM)", "11 / 11"],
  ["ISO performance suite (QEMU/KVM)", "21 / 22"],
  ["Idle desktop CPU (VM)", "about 2 to 4%"],
  ["Window open time (VM)", "0.1 to 1.5 s (Firefox first start 8 s)"],
  ["Boot to desktop (VirtualBox)", "66 s, no graphics failures"],
  ["Live journeys on the release ISO (GPU mode)", "24 passed, 5 failed, 2 open (of 31)"],
], [6, 5]));
add(R("The end-to-end tasks include multi-step file plans and desktop control; in the agent tasks the model wrote and ran a Python module with unit tests inside a Landlock-confined folder. Profiling the virtual-machine release showed that WebKit compositing, thread oversubscription between the two model servers and retry loops had saturated the processor; after detecting software rendering, giving the intent server half of the cores and removing background model calls in local mode, the idle desktop uses about 2 to 4% of the processor."));
add(H2(6, "Discussion and Limitations"));
add(L([
  "The cloud model was scored on a random sample of 40 requests and its per-request predictions were not kept, so the comparison with the distilled student is indicative, not paired.",
  "The router's held-out labels and the red-team prompts were written by the team; neither is an independent benchmark.",
  "The daemon trusts any unconfined program of the same user on its socket; the jail protects against commands the AI runs, not against other local software. The audit log is tamper-evident, not tamper-proof.",
  "Open usability issues include reminders with a time or repetition, follow-up questions that depend on the previous request, and requests sent in rapid succession.",
]));

// Conclusion
add(unnumbered("Conclusion and Future Enhancements"));
add(R("OSAIMA shows that a natural-language operating system needs neither a large cloud model nor unrestricted execution. A distilled, grammar-constrained 0.5-billion-parameter model, trained on 1.75% of its parameters in 22 minutes, parses requests with 80.2% intent accuracy in under a second on a laptop processor, as accurately as a cloud model that is six times slower. Deterministic intent-consistency guards correct the predictable errors of small models without retraining. A defence chain ending in Landlock, seccomp and no_new_privs kept every evaluated attack from taking effect, and every action is recorded in a tamper-evident log. On top of this core, OSAIMA delivers a complete desktop with tiling windows, a control center, settings, automations, multi-step plans, application management and browser actions, packaged as a bootable live ISO."));
require('./extra').ethics({ add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, eq, listing });
add(H4("Future enhancements"));
add(L([
  "Paired evaluation of the student and the teacher on the full test set with independent human labels, and evaluation on public benchmarks such as AgentDojo and OSWorld.",
  "Dialogue state for follow-up questions and a richer understanding of time expressions and repetition in reminders.",
  "Confinement of the daemon and the user interface themselves (AppArmor enforcement) and authenticated clients on the daemon socket.",
  "Generic control of any application's interface through the accessibility layer (AT-SPI) and safe browser automation.",
  "A persistent installer, so that settings and learned preferences survive reboots, and voice as a first-class input method.",
]));

appendices();

// ---------------------------------------------------------------- document
const doc = new Document({
  creator: "OSAIMA team", title: "OSAIMA project report",
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 36, bold: true, color: "000000" }, paragraph: { outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 32, bold: true, color: "000000" }, paragraph: { outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 28, bold: true, color: "000000" }, paragraph: { outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 1440, bottom: 1440, left: MARGIN_L, right: MARGIN_R, header: 708, footer: 708 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 4 } },
      children: [run("OSAIMA: Operating System Adaptive Intelligence Management Architecture", { size: 20, italics: true })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W }],
      border: { top: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 4 } },
      children: [run("Department of AIML, JIT", { size: 20 }), run("\t", { size: 20 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] }) },
    children: body,
  }],
});

Packer.toBuffer(doc).then((b) => {
  fs.mkdirSync(path.join(__dirname, "final"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "final", "7.REPORT.docx"), b);
  fs.writeFileSync(path.join(__dirname, "final", "lists.json"), JSON.stringify({ figs, tables, outline, listings }, null, 1));
  console.log("wrote 7.REPORT.docx", figs.length, "figures", tables.length, "tables");
});
