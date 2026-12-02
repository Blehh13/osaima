// Phase 2 Review 4 presentation, in the college template's structure (4:3):
// Title · Contents · Abstract · Objective · Literature Survey · Proposed Methodology ·
// Implementation and Result Analysis · Demonstration · References.
// Look: navy section slides, white content slides, teal accent, icons in coloured circles.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const FIG = (f) => path.join(__dirname, "figs", f);
const ICO = (n, v = "w") => path.join(__dirname, "ppt", "icons", `${n}-${v}.png`);
const ASSET = (f) => path.join(__dirname, "ppt", "assets", f);
const NAVY = "1F3864", TEAL = "0F766E", SKY = "EEF3FA", INK = "1A1A1A", MUTED = "5A6472", LINE = "D5DFEE", WHITE = "FFFFFF", MINT = "D7F0EA";
const F = "Calibri", FH = "Cambria";

const pres = new pptxgen();
pres.layout = "LAYOUT_4x3"; // 10 x 7.5 in, as the template
pres.title = "OSAIMA: Operating System Adaptive Intelligence Management Architecture";
const W = 10, H = 7.5;
let n = 0;

// ---------- helpers ----------
const footer = (s, dark = false) => {
  s.addText("Dept of AIML, JIT  ·  Batch 2023-27", { x: 0.45, y: H - 0.42, w: 6, h: 0.3, fontFace: F, fontSize: 10, color: dark ? "9FB3D1" : MUTED, isTextBox: true, margin: 0 });
  s.addText(String(n), { x: W - 1.05, y: H - 0.42, w: 0.6, h: 0.3, fontFace: F, fontSize: 10, color: dark ? "9FB3D1" : MUTED, align: "right", isTextBox: true, margin: 0 });
};
const slide = (title, { dark = false, kicker = null } = {}) => {
  const s = pres.addSlide(); n += 1;
  s.background = { color: dark ? NAVY : WHITE };
  if (kicker) s.addText(kicker.toUpperCase(), { x: 0.45, y: 0.3, w: 9, h: 0.3, fontFace: F, fontSize: 11, bold: true, color: TEAL, charSpacing: 3, isTextBox: true, margin: 0 });
  if (title) s.addText(title, { x: 0.45, y: kicker ? 0.55 : 0.35, w: 8.2, h: 0.8, fontFace: FH, fontSize: title.length > 34 ? 24 : 30, bold: true, color: dark ? WHITE : NAVY, isTextBox: true, margin: 0, valign: "middle" });
  s.addImage({ path: ASSET("jit.png"), x: W - 1.25, y: 0.3, w: 0.78, h: 0.57 });
  footer(s, dark);
  return s;
};
const circleIcon = (s, name, x, y, d = 0.6, color = TEAL) => {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color } });
  s.addImage({ path: ICO(name), x: x + d * 0.2, y: y + d * 0.2, w: d * 0.6, h: d * 0.6 });
};
const card = (s, { x, y, w, h, icon, head, body, color = TEAL, size = 12 }) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 }, shadow: { type: "outer", blur: 6, offset: 2, angle: 90, color: "000000", opacity: 0.08 } });
  circleIcon(s, icon, x + 0.2, y + 0.2, 0.55, color);
  s.addText(head, { x: x + 0.9, y: y + 0.18, w: w - 1.05, h: 0.6, fontFace: F, fontSize: 15, bold: true, color: NAVY, valign: "middle", isTextBox: true, margin: 0 });
  s.addText(body, { x: x + 0.2, y: y + 0.9, w: w - 0.4, h: h - 1.05, fontFace: F, fontSize: size, color: INK, valign: "top", isTextBox: true, margin: 0 });
};
const bullets = (s, items, { x = 0.5, y = 1.5, w = 9, h = 5.3, size = 16, color = INK } = {}) =>
  s.addText(items.map((t, i) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: i < items.length - 1 } })),
    { x, y, w, h, fontFace: F, fontSize: size, color, valign: "top", paraSpaceAfter: 10, isTextBox: true, margin: 0 });
const img = (s, f, x, y, w, h, cap) => {
  s.addImage({ path: FIG(f), x, y, w, h, sizing: { type: "contain", w, h } });
  if (cap) s.addText(cap, { x, y: y + h + 0.05, w, h: 0.3, fontFace: F, fontSize: 10.5, italic: true, color: MUTED, align: "center", isTextBox: true, margin: 0 });
};
const shot = (s, f, x, y, w, h, cap) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, rectRadius: 0.08, fill: { color: NAVY }, shadow: { type: "outer", blur: 8, offset: 3, angle: 90, color: "000000", opacity: 0.25 } });
  s.addImage({ path: FIG(f), x, y, w, h, sizing: { type: "cover", w, h } });
  if (cap) s.addText(cap, { x, y: y + h + 0.07, w, h: 0.3, fontFace: F, fontSize: 11, color: MUTED, align: "center", isTextBox: true, margin: 0 });
};
const tableRows = (rows) => rows.map((r, i) => r.map((c) => ({ text: String(c), options: { bold: i === 0, color: i === 0 ? WHITE : INK, fill: { color: i === 0 ? NAVY : i % 2 ? WHITE : SKY } } })));
const divider = (num, title, sub) => {
  const s = slide(null, { dark: true });
  s.addShape(pres.shapes.OVAL, { x: 0.8, y: 2.3, w: 1.6, h: 1.6, fill: { color: TEAL } });
  s.addText(String(num), { x: 0.8, y: 2.3, w: 1.6, h: 1.6, fontFace: FH, fontSize: 48, bold: true, color: WHITE, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  s.addText(title, { x: 2.8, y: 2.05, w: 6.6, h: 1.25, fontFace: FH, fontSize: title.length > 24 ? 28 : 36, bold: true, color: WHITE, valign: "bottom", isTextBox: true, margin: 0 });
  s.addText(sub, { x: 2.8, y: 3.4, w: 6.6, h: 0.9, fontFace: F, fontSize: 16, color: "C9D6EA", valign: "top", isTextBox: true, margin: 0 });
  return s;
};
const stat = (s, x, y, w, big, label, color = TEAL) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 1.55, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 } });
  s.addText(big, { x, y: y + 0.12, w, h: 0.8, fontFace: FH, fontSize: 30, bold: true, color, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  s.addText(label, { x: x + 0.1, y: y + 0.9, w: w - 0.2, h: 0.6, fontFace: F, fontSize: 11, color: MUTED, align: "center", valign: "top", isTextBox: true, margin: 0 });
};

// ================= 1. Title =================
{
  const s = pres.addSlide(); n += 1; s.background = { color: WHITE };
  s.addImage({ path: ASSET("jit.png"), x: 0.45, y: 0.35, w: 1.25, h: 0.92 });
  s.addImage({ path: ASSET("vtu.png"), x: W - 1.55, y: 0.3, w: 1.05, h: 1.05 });
  s.addText([
    { text: "Jyothy Charitable Trust®", options: { fontSize: 10, breakLine: true } },
    { text: "Jyothy Institute of Technology", options: { fontSize: 17, bold: true, color: NAVY, breakLine: true } },
    { text: "Tataguni, off Kanakapura Road, Bengaluru 560082", options: { fontSize: 9.5, breakLine: true } },
    { text: "Approved by AICTE, New Delhi  ·  Affiliated to Visvesvaraya Technological University, Belagavi", options: { fontSize: 9.5 } },
  ], { x: 1.8, y: 0.3, w: 6.4, h: 1.05, fontFace: F, color: INK, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  s.addText("Department of Artificial Intelligence and Machine Learning", { x: 0.5, y: 1.45, w: 9, h: 0.45, fontFace: F, fontSize: 16, bold: true, color: NAVY, align: "center", isTextBox: true, margin: 0 });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 2.05, w: 8.8, h: 1.75, rectRadius: 0.12, fill: { color: NAVY } });
  s.addText("Project Presentation on", { x: 0.6, y: 2.12, w: 8.8, h: 0.35, fontFace: F, fontSize: 13, color: "C9D6EA", align: "center", isTextBox: true, margin: 0 });
  s.addText("OSAIMA", { x: 0.6, y: 2.42, w: 8.8, h: 0.62, fontFace: FH, fontSize: 36, bold: true, color: WHITE, align: "center", valign: "middle", isTextBox: true, margin: 0, charSpacing: 6 });
  s.addText("Operating System Adaptive Intelligence Management Architecture", { x: 0.6, y: 3.02, w: 8.8, h: 0.4, fontFace: F, fontSize: 15, color: "7FD8C8", align: "center", isTextBox: true, margin: 0 });
  s.addText("Phase 2  ·  Review 4  ·  Batch 2023-27", { x: 0.6, y: 3.4, w: 8.8, h: 0.3, fontFace: F, fontSize: 11, color: "C9D6EA", align: "center", isTextBox: true, margin: 0 });
  const team = [["Akash Manjunath", "1JT23AI003"], ["Banu B B", "1JT23AI007"], ["Pragna S Bharadwaj", "1JT23AI035"], ["Sunil J Rathore", "1JT23AI054"]];
  team.forEach(([name, usn], i) => {
    const x = 0.6 + i * 2.25;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.1, w: 2.05, h: 1.25, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, "user", x + 0.75, 4.2, 0.55, i % 2 ? NAVY : TEAL);
    s.addText(name, { x, y: 4.78, w: 2.05, h: 0.3, fontFace: F, fontSize: 12, bold: true, color: NAVY, align: "center", isTextBox: true, margin: 0 });
    s.addText(usn, { x, y: 5.05, w: 2.05, h: 0.26, fontFace: F, fontSize: 11, color: MUTED, align: "center", isTextBox: true, margin: 0 });
  });
  s.addText([{ text: "Under the guidance of  ", options: { color: MUTED } }, { text: "Dr. Madhu B R", options: { bold: true, color: NAVY } }, { text: "  ·  Professor and Head, Dept. of AIML", options: { color: MUTED } }],
    { x: 0.5, y: 5.6, w: 9, h: 0.45, fontFace: F, fontSize: 14, align: "center", isTextBox: true, margin: 0 });
  s.addImage({ path: ASSET("osaima-logo.png"), x: 4.5, y: 6.1, w: 1.0, h: 1.0 });
  footer(s);
}

// ================= 2. Contents =================
{
  const s = slide("Contents");
  const items = [["Abstract", "doc"], ["Objective", "check"], ["Literature Survey", "list"], ["Proposed Methodology", "layers"], ["Implementation and Result Analysis", "chip"], ["Demonstration", "terminal"], ["References", "search"]];
  items.forEach(([t, ic], i) => {
    const y = 1.45 + i * 0.78;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 1.2, y, w: 7.6, h: 0.62, rectRadius: 0.31, fill: { color: i % 2 ? SKY : WHITE }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, ic, 1.26, y + 0.05, 0.52, i % 2 ? NAVY : TEAL);
    s.addText(`${i + 1}.  ${t}`, { x: 2.0, y, w: 6.6, h: 0.62, fontFace: F, fontSize: 17, color: NAVY, valign: "middle", isTextBox: true, margin: 0 });
  });
}

// ================= 3. Abstract =================
{
  const s = slide("Abstract", { kicker: "1 · Abstract" });
  s.addText([
    { text: "OSAIMA ", options: { bold: true, color: NAVY } },
    { text: "is a Linux distribution in which a natural-language assistant is the shell. A request passes a three-level cascade: a 41 ms embedding router, our own 0.5-billion-parameter intent model distilled from a cloud teacher and decoded under a JSON grammar, and a writer model used only for long text. Deterministic guards check every action against the user's words. Every action gets a risk tier, needs approval when it changes the system, runs inside a kernel sandbox (namespaces, Landlock, seccomp, no_new_privs) and is recorded in a hash-chained audit log, so the system stays safe even when the model is wrong." },
  ], { x: 0.5, y: 1.45, w: 9, h: 2.5, fontFace: F, fontSize: 14.5, color: INK, valign: "top", isTextBox: true, margin: 0, lineSpacingMultiple: 1.15 });
  stat(s, 0.5, 4.2, 2.1, "80.2%", "intent accuracy on 510 unseen requests", NAVY);
  stat(s, 2.8, 4.2, 2.1, "0.74 s", "per request on a laptop CPU", TEAL);
  stat(s, 5.1, 4.2, 2.1, "6×", "faster than the cloud model", NAVY);
  stat(s, 7.4, 4.2, 2.1, "0 / 39", "evaluated injection attacks succeeded", TEAL);
  s.addText("Local first  ·  Private  ·  Safe by design", { x: 0.5, y: 6.05, w: 9, h: 0.5, fontFace: FH, fontSize: 16, italic: true, color: TEAL, align: "center", isTextBox: true, margin: 0 });
}

// ================= 4. Objective =================
{
  const s = slide("Objectives", { kicker: "2 · Objective" });
  s.addText([{ text: "The problem: ", options: { bold: true, color: NAVY } }, { text: "computers need expertise; LLM agents depend on the cloud, run unstructured shell text and can be steered by prompt injection." }],
    { x: 0.5, y: 1.25, w: 9, h: 0.5, fontFace: F, fontSize: 12.5, color: INK, isTextBox: true, margin: 0, valign: "middle" });
  const objs = [
    ["chat", "A natural-language shell", "A bootable Linux OS whose primary interface is an assistant that understands plain words."],
    ["bolt", "Under one second, on a laptop", "Answer commands locally in < 1 s without any cloud service."],
    ["brain", "Our own small model", "Distil a cloud teacher into a 0.5B model that outputs typed, always-valid actions."],
    ["shield", "Safe even when the model is wrong", "Guards, risk tiers, approval, a kernel jail and a tamper-evident audit log."],
    ["layers", "A complete desktop", "Tiling windows, control center, settings, automations, plans, apps, browser."],
    ["check", "Honest evaluation", "Held-out benchmarks, red-team and security suites, end-to-end and live tests."],
  ];
  objs.forEach(([ic, h, b], i) => card(s, { x: 0.5 + (i % 3) * 3.05, y: 1.95 + Math.floor(i / 3) * 2.45, w: 2.9, h: 2.3, icon: ic, head: h, body: b, color: i % 2 ? NAVY : TEAL, size: 11.5 }));
}

// ================= 5. Literature Survey =================
{
  const s = slide("Literature survey", { kicker: "3 · Literature Survey" });
  const rows = [["Work", "Contribution", "Gap OSAIMA addresses"],
    ["AIOS (Mei et al., 2024)", "LLM agent operating system: scheduling, memory, tool access", "Needs large models; not a desktop OS for people"],
    ["OS-Copilot (Wu et al., 2024)", "Generalist computer agent that writes and runs code", "Free-form code, cloud models, no kernel limits"],
    ["UFO (Zhang et al., 2024)", "UI-reading agent for Windows applications", "Screen reading is slow and fragile"],
    ["OSWorld (Xie et al., 2024)", "369 real computer tasks; agents complete a small fraction", "Motivates typed actions over general agents"],
    ["Greshake et al., 2023", "Indirect prompt injection in LLM apps", "Defence needed beyond the language layer"],
    ["AgentDojo (2024), CaMeL (2025)", "Injection benchmarks; defence by design", "OSAIMA adds kernel-enforced limits"],
    ["LoRA (2022), guided decoding (2023)", "Cheap fine-tuning; grammar-valid output", "Combined into a 0.5B intent parser"],
    ["Landlock, seccomp, bubblewrap", "Unprivileged kernel sandboxing", "Bound to every AI-run command"]];
  s.addTable(tableRows(rows), { x: 0.45, y: 1.4, w: 9.1, colW: [2.7, 3.3, 3.1], fontFace: F, fontSize: 10.5, border: { type: "solid", pt: 0.5, color: LINE }, rowH: 0.44, valign: "middle" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.45, y: 5.65, w: 9.1, h: 1.2, rectRadius: 0.1, fill: { color: NAVY } });
  circleIcon(s, "check", 0.65, 5.95, 0.6, TEAL);
  s.addText([{ text: "Research gap  ", options: { bold: true, color: "7FD8C8" } }, { text: "No system combines a natural-language OS shell, a small local model under one second, typed verifiable actions and kernel-enforced safety. OSAIMA fills this gap." }],
    { x: 1.45, y: 5.7, w: 7.9, h: 1.1, fontFace: F, fontSize: 12.5, color: WHITE, valign: "middle", isTextBox: true, margin: 0 });
}

// ================= 6. Proposed Methodology =================
{
  const s = slide("The pipeline: a request becomes a safe action", { kicker: "4 · Proposed Methodology" });
  const steps = [["chat", "Request", "plain words, text or voice"], ["bolt", "Router (L1)", "MiniLM, 41 ms"], ["brain", "Intent model (L2)", "our 0.5B model, JSON grammar"], ["check", "Guards", "words vs. action"], ["bell", "Policy + approval", "risk tiers, taint"], ["shield", "Jail + audit", "kernel limits, hash chain"]];
  steps.forEach(([ic, h, b], i) => {
    const x = 0.45 + i * 1.55;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.7, w: 1.4, h: 2.2, rectRadius: 0.1, fill: { color: i % 2 ? SKY : WHITE }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, ic, x + 0.4, 1.85, 0.6, i % 2 ? NAVY : TEAL);
    s.addText(h, { x: x + 0.08, y: 2.55, w: 1.24, h: 0.55, fontFace: F, fontSize: 12, bold: true, color: NAVY, align: "center", valign: "middle", isTextBox: true, margin: 0 });
    s.addText(b, { x: x + 0.08, y: 3.1, w: 1.24, h: 0.7, fontFace: F, fontSize: 10, color: MUTED, align: "center", valign: "top", isTextBox: true, margin: 0 });
    if (i < steps.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 1.42, y: 2.65, w: 0.12, h: 0.28, fill: { color: TEAL }, line: { color: TEAL, width: 0 } });
  });
  bullets(s, [
    "The router answers common commands in tens of milliseconds; only what it is unsure about goes to the model.",
    "The model's answer is always valid JSON naming a known intent, so the system never has to parse free text.",
    "Guards fix the predictable mistakes of a small model without retraining; the policy decides who must approve.",
    "Whatever the model proposes, the kernel limits what the command can touch, and the audit log records it.",
  ], { x: 0.5, y: 4.25, w: 9, h: 2.4, size: 13.5 });
}
{
  const s = slide("Module 1: the three-level inference cascade", { kicker: "4 · Proposed Methodology" });
  const lv = [["L1  Router", "MiniLM sentence embedding + classifier head, 66 intents, slot extractor. Answers when confidence ≥ 0.7 and the slots are complete.", "41 ms", "bolt"],
    ["L2  Intent model", "Qwen2.5-0.5B fine-tuned by us, 39 intents, 351-token prompt, JSON grammar: every answer is a valid typed action.", "0.74 s CPU · 0.15 s GPU", "brain"],
    ["L3  Writer", "Phi-4-mini on the device (or a cloud model only if the user opts in). Used only to compose long text: e-mails, explanations.", "1–3 s on a GPU", "doc"]];
  lv.forEach(([h, b, t, ic], i) => {
    const y = 1.5 + i * 1.6;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.5, y, w: 9.05, h: 1.4, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, ic, 0.7, y + 0.4, 0.6, i % 2 ? NAVY : TEAL);
    s.addText(h, { x: 1.5, y: y + 0.12, w: 5.5, h: 0.45, fontFace: F, fontSize: 15, bold: true, color: NAVY, isTextBox: true, margin: 0, valign: "middle" });
    s.addText(b, { x: 1.5, y: y + 0.55, w: 5.6, h: 0.8, fontFace: F, fontSize: 11.5, color: INK, isTextBox: true, margin: 0, valign: "top" });
    s.addText(t, { x: 7.2, y: y + 0.3, w: 2.2, h: 0.8, fontFace: FH, fontSize: 15, bold: true, color: TEAL, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  });
  s.addText("Expected latency  E[T] = T₁ + (1 − p₁)·T₂  =  308 ms on everyday commands (p₁ = 0.64), 568 ms on the hard test set", { x: 0.5, y: 6.35, w: 9, h: 0.4, fontFace: F, fontSize: 11.5, italic: true, color: MUTED, align: "center", isTextBox: true, margin: 0 });
}
{
  const s = slide("Module 2: distilling our own intent model", { kicker: "4 · Proposed Methodology" });
  const flow = [["list", "Dataset", "2,964 train / 510 test; 39 intents; rules + cloud teacher + written requests"], ["cloud", "Teacher", "Cloud model with the full 3,900-token spec labels the requests"], ["brain", "LoRA training", "rank 16, 1.75% of parameters, 22 min on one laptop GPU"], ["chip", "Export", "merged, quantised to 4-bit: 398 MB, runs on any laptop"]];
  flow.forEach(([ic, h, b], i) => {
    const x = 0.5 + i * 2.3;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5, w: 2.15, h: 2.0, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, ic, x + 0.15, 1.65, 0.5, i % 2 ? NAVY : TEAL);
    s.addText(h, { x: x + 0.75, y: 1.62, w: 1.35, h: 0.55, fontFace: F, fontSize: 13, bold: true, color: NAVY, valign: "middle", isTextBox: true, margin: 0 });
    s.addText(b, { x: x + 0.15, y: 2.25, w: 1.85, h: 1.2, fontFace: F, fontSize: 10.5, color: INK, valign: "top", isTextBox: true, margin: 0 });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.17, y: 2.35, w: 0.12, h: 0.28, fill: { color: TEAL }, line: { color: TEAL, width: 0 } });
  });
  img(s, "loss.png", 0.5, 3.75, 4.4, 2.5, "Training loss over three epochs (0.5B and 1.5B students)");
  img(s, "source.png", 5.15, 3.75, 4.4, 2.5, "Accuracy by label source: untuned 27% → distilled 80%");
}
{
  const s = slide("Module 3: intent-consistency guards", { kicker: "4 · Proposed Methodology" });
  s.addText("Small models make predictable mistakes. A guard is a deterministic check that compares the action with the user's words and repairs or refuses it, with no retraining.", { x: 0.5, y: 1.45, w: 9, h: 0.75, fontFace: F, fontSize: 13.5, color: INK, isTextBox: true, margin: 0 });
  const g = [["x", "Mismatch hold", "A disruptive action (close all, power, delete) whose trigger words are missing becomes a question."],
    ["search", "Start ≠ install", "\"run neoftech\" never becomes a package install; it asks instead."],
    ["clock", "Stated times win", "\"9pm to 6am\" in the words overrides the model's 22:00."],
    ["window", "Own app names", "\"open settings\" opens Settings, not a setting or a file search."],
    ["folder", "Grounded plans", "\"make a folder called Reports and move the report pdfs\" is built from the real files."],
    ["lock", "Refusals", "Disk or system wipes, and the whole home folder, are refused before any card."]];
  g.forEach(([ic, h, b], i) => card(s, { x: 0.5 + (i % 3) * 3.05, y: 2.35 + Math.floor(i / 3) * 2.15, w: 2.9, h: 2.0, icon: ic, head: h, body: b, color: i % 2 ? TEAL : NAVY, size: 11 }));
}
{
  const s = slide("Module 4: safe by design, language to kernel", { kicker: "4 · Proposed Methodology" });
  const layers = [["bell", "Risk tiers and approval", "Read-only runs; reversible needs one OK; irreversible needs the typed word confirm. Decided by the daemon, re-checked at execution."],
    ["search", "Taint and canaries", "Outside text (files, pages, mail, clipboard) is fenced as data with a canary token; actions proposed while it was present always need approval."],
    ["shield", "Kernel jail", "bubblewrap namespaces · Landlock (writes only in the approved folder) · seccomp (32 privileged syscalls blocked) · no_new_privs (no sudo)."],
    ["lock", "Hash-chained audit log", "hᵢ = SHA-256(hᵢ₋₁ ‖ rᵢ): any edit or deletion is evident; shown in History and the Security Center."]];
  layers.forEach(([ic, h, b], i) => {
    const y = 1.45 + i * 1.22;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.5, y, w: 6.1, h: 1.08, rectRadius: 0.1, fill: { color: SKY }, line: { color: LINE, width: 0.75 } });
    circleIcon(s, ic, 0.65, y + 0.26, 0.55, i % 2 ? NAVY : TEAL);
    s.addText(h, { x: 1.35, y: y + 0.08, w: 5.1, h: 0.38, fontFace: F, fontSize: 13.5, bold: true, color: NAVY, isTextBox: true, margin: 0, valign: "middle" });
    s.addText(b, { x: 1.35, y: y + 0.45, w: 5.15, h: 0.62, fontFace: F, fontSize: 10.5, color: INK, isTextBox: true, margin: 0, valign: "top" });
  });
  img(s, "redteam.png", 6.8, 1.7, 2.8, 2.2, "Red team: 0 of 39 evaluated attacks succeeded");
  stat(s, 6.8, 4.4, 2.8, "11 / 11", "kernel-enforcement and isolation tests passed", NAVY);
}
{
  const s = slide("Module 5: a real desktop, typed actions", { kicker: "4 · Proposed Methodology" });
  const d = [["window", "Windows via sway IPC", "open, focus, close, minimise, tabbed/stacked/tiled layouts, workspaces; master-and-stack auto-tiling"],
    ["wifi", "System via D-Bus", "brightness, volume, Wi-Fi, Bluetooth, night light, media keys, notifications, power"],
    ["folder", "Files, typed and undoable", "search, open, move, rename, trash, mkdir, confined to the home folder, with undo"],
    ["gear", "Apps and automations", "Flathub apps without root; automations with time and event triggers that restore afterwards"],
    ["terminal", "Developer and web actions", "React starter projects, free a port, open localhost, web search, YouTube, media control"],
    ["mail", "Writing and e-mail", "drafts opened in a Compose window; Send opens Gmail prefilled, no passwords stored"]];
  d.forEach(([ic, h, b], i) => card(s, { x: 0.5 + (i % 2) * 4.6, y: 1.45 + Math.floor(i / 2) * 1.72, w: 4.45, h: 1.6, icon: ic, head: h, body: b, color: i % 2 ? NAVY : TEAL, size: 10.5 }));
}
{
  // Full system architecture, five layers with cross-cutting columns (what is actually built)
  const s = pres.addSlide(); n += 1; s.background = { color: WHITE };
  s.addText("OSAIMA — System Architecture", { x: 1.4, y: 0.12, w: 7.2, h: 0.45, fontFace: FH, fontSize: 22, bold: true, color: NAVY, align: "center", isTextBox: true, margin: 0 });
  s.addText("A natural-language shell on Linux: local-first, typed actions, kernel-enforced safety", { x: 1.4, y: 0.55, w: 7.2, h: 0.25, fontFace: F, fontSize: 9.5, color: TEAL, align: "center", isTextBox: true, margin: 0 });
  const side = (x, title, items) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 0.12, w: 1.22, h: 6.72, rectRadius: 0.08, fill: { color: NAVY } });
    s.addText(title, { x: x + 0.05, y: 0.2, w: 1.12, h: 0.55, fontFace: F, fontSize: 8, bold: true, color: WHITE, align: "center", valign: "middle", isTextBox: true, margin: 0 });
    items.forEach(([ic, t, d], i) => {
      const y = 0.88 + i * 0.98;
      s.addImage({ path: ICO(ic, "w"), x: x + 0.43, y, w: 0.36, h: 0.36 });
      s.addText(t, { x: x + 0.04, y: y + 0.38, w: 1.14, h: 0.22, fontFace: F, fontSize: 7.5, bold: true, color: WHITE, align: "center", isTextBox: true, margin: 0 });
      s.addText(d, { x: x + 0.04, y: y + 0.58, w: 1.14, h: 0.34, fontFace: F, fontSize: 6, color: "C9D6EA", align: "center", valign: "top", isTextBox: true, margin: 0 });
    });
  };
  side(0.1, "CROSS-CUTTING\nSECURITY", [["bell", "Risk tiers", "read-only · reversible · irreversible"], ["check", "Approval", "one OK, or typed confirm"], ["search", "Taint & canary", "outside text never acts alone"], ["shield", "Kernel jail", "bwrap · Landlock · seccomp"], ["lock", "No root", "no_new_privs blocks sudo"], ["folder", "Protected paths", "keys, tokens, profiles hidden"]]);
  side(8.68, "OBSERVABILITY\n& LEARNING", [["lock", "Audit chain", "SHA-256 hash-linked log"], ["list", "History", "every AI action, in words"], ["shield", "Security Center", "counters, self-check, verify"], ["cpu", "Health watch", "forecasts and anomalies"], ["brain", "Behaviour store", "habits, preferences (SQLite)"], ["bell", "Notifications", "mako, desktop alerts"]]);
  const X = 1.42, Wd = 7.16;
  const layer = (num, y, h, title, color, fill, mods) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X, y, w: Wd, h, rectRadius: 0.06, fill: { color: fill }, line: { color, width: 1.25 } });
    s.addShape(pres.shapes.RECTANGLE, { x: X + 0.08, y: y + 0.07, w: 0.24, h: 0.24, fill: { color } });
    s.addText(String(num), { x: X + 0.08, y: y + 0.07, w: 0.24, h: 0.24, fontFace: F, fontSize: 9, bold: true, color: WHITE, align: "center", valign: "middle", isTextBox: true, margin: 0 });
    s.addText(title, { x: X + 0.38, y: y + 0.05, w: 5.5, h: 0.28, fontFace: F, fontSize: 9.5, bold: true, color, valign: "middle", isTextBox: true, margin: 0 });
    const gap = 0.08, mw = (Wd - 0.16 - gap * (mods.length - 1)) / mods.length;
    mods.forEach(([ic, t, d], i) => {
      const mx = X + 0.08 + i * (mw + gap), my = y + 0.37, mh = h - 0.45;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: mx, y: my, w: mw, h: mh, rectRadius: 0.05, fill: { color: WHITE }, line: { color: "D0D7E2", width: 0.5 } });
      s.addImage({ path: ICO(ic, "navy"), x: mx + 0.05, y: my + 0.06, w: 0.27, h: 0.27 });
      s.addText(t, { x: mx + 0.35, y: my + 0.03, w: mw - 0.38, h: 0.32, fontFace: F, fontSize: 7.3, bold: true, color: INK, valign: "middle", isTextBox: true, margin: 0 });
      s.addText(d, { x: mx + 0.05, y: my + 0.35, w: mw - 0.1, h: mh - 0.36, fontFace: F, fontSize: 5.9, color: MUTED, valign: "top", isTextBox: true, margin: 0 });
    });
  };
  const flow = (y, down, up) => {
    s.addShape(pres.shapes.DOWN_ARROW, { x: X + 1.2, y, w: 0.16, h: 0.2, fill: { color: "2E5AAC" }, line: { color: "2E5AAC", width: 0 } });
    s.addText(down, { x: X + 1.4, y: y - 0.01, w: 2.6, h: 0.22, fontFace: F, fontSize: 6.3, color: "2E5AAC", isTextBox: true, margin: 0, valign: "middle" });
    s.addShape(pres.shapes.UP_ARROW, { x: X + 4.6, y, w: 0.16, h: 0.2, fill: { color: "2E7D32" }, line: { color: "2E7D32", width: 0 } });
    s.addText(up, { x: X + 4.8, y: y - 0.01, w: 2.3, h: 0.22, fontFace: F, fontSize: 6.3, color: "2E7D32", isTextBox: true, margin: 0, valign: "middle" });
  };
  layer(1, 0.86, 1.02, "USER INTERFACE LAYER  ·  Tauri windows on the sway desktop", "2E5AAC", "EEF3FC", [
    ["chat", "Assistant", "conversation, Ask bar, voice, cards"], ["window", "Launcher", "Super key start menu, app grid"], ["gear", "Control center", "Wi-Fi, Bluetooth, DND, night light, media"], ["list", "System apps", "Settings, History, Security, Notes…"], ["mail", "Compose", "AI-drafted e-mail, Cc/Bcc"]]);
  flow(1.9, "request (JSON-RPC, per-user socket)", "answers, approval cards, results");
  layer(2, 2.12, 1.02, "UNDERSTANDING LAYER  ·  the three-level inference cascade", "2E7D32", "EEF7EE", [
    ["bolt", "L1 Router", "MiniLM + slots, τ = 0.7, ~41 ms"], ["brain", "L2 Intent model", "our Qwen2.5-0.5B LoRA, JSON grammar"], ["doc", "L3 Writer", "Phi-4-mini on device; cloud only if chosen"], ["layers", "Context", "time, last turns, prefs, fenced outside text"]]);
  flow(3.16, "typed action {intent, params, reply}", "results, system state");
  layer(3, 3.38, 1.02, "DECISION LAYER  ·  AI-core daemon (Rust)", "C77700", "FFF6E6", [
    ["check", "Guards", "words vs. action; refuse wipes"], ["bell", "Policy gate", "risk tier, taint, approval needed?"], ["list", "Plans & agent tasks", "one approval, undo; scoped tool loop"], ["clock", "Automations", "time and event triggers, restore"], ["brain", "Suggestions", "habits by time of day"]]);
  flow(4.42, "approved, typed operation", "feedback, audit record");
  layer(4, 4.64, 1.02, "EXECUTION LAYER  ·  typed OS actions, confined", "C62828", "FDEEEE", [
    ["window", "Desktop", "sway IPC: windows, layouts, tiling"], ["wifi", "System", "D-Bus: power, brightness, network, media"], ["folder", "Files", "confined to home, no overwrite, undo"], ["gear", "Apps", "Flathub per user, no root"], ["shield", "osaima-jail", "commands in the kernel sandbox"]]);
  flow(5.68, "system calls (limited by the kernel)", "live metrics, telemetry");
  layer(5, 5.9, 0.98, "LINUX LAYER  ·  Gentoo live system", "1F3864", "EEF3FA", [
    ["terminal", "Kernel", "namespaces, Landlock, seccomp"], ["gear", "systemd", "user services, resource policy"], ["window", "Wayland / sway", "compositor and IPC"], ["wifi", "D-Bus services", "logind, NetworkManager, BlueZ"], ["chip", "llama.cpp", "model servers on 8081 / 8080"]]);
  // legend
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.1, y: 6.96, w: 9.8, h: 0.4, rectRadius: 0.06, fill: { color: NAVY } });
  s.addText([
    { text: "Legend   ", options: { bold: true, color: WHITE } },
    { text: "▼ request / action flow (down)     ", options: { color: "8FB4F0" } },
    { text: "▲ results / feedback (up)     ", options: { color: "9AD99E" } },
    { text: "Request path: L1 → L2 → (L3) → guards → policy → approval → jail → audit", options: { color: "C9D6EA" } },
  ], { x: 0.25, y: 6.96, w: 9.5, h: 0.4, fontFace: F, fontSize: 7.5, valign: "middle", isTextBox: true, margin: 0 });
}
{
  const s = slide("Design: use case and data flow", { kicker: "4 · Proposed Methodology" });
  img(s, "usecase.png", 0.4, 1.4, 4.5, 5.4, "Use case diagram");
  img(s, "dfd1.png", 5.1, 1.7, 4.5, 4.6, "Data flow diagram, level 1");
}

// ================= 7. Implementation and Result Analysis =================
{
  const s = slide("Implementation: OSAIMA in action", { kicker: "5 · Implementation" });
  shot(s, "shot-00124.jpg", 0.5, 1.5, 4.35, 2.45, "An automation awaiting approval");
  shot(s, "tile-floats.png", 5.15, 1.5, 4.35, 2.45, "Start menu, control center, tiling");
  shot(s, "shot-00060.jpg", 0.5, 4.35, 4.35, 2.45, "Finding files by meaning");
  shot(s, "shot-00196.jpg", 5.15, 4.35, 4.35, 2.45, "Security Center and the audit chain");
}
{
  const s = slide("Result analysis: accuracy and speed", { kicker: "5 · Result Analysis" });
  s.addChart(pres.charts.BAR, [{ name: "Intent accuracy (%)", labels: ["Router alone", "0.5B untuned", "Phi-4-mini 3.8B", "Cloud model", "Ours 0.5B (CPU)", "Ours 1.5B (GPU)"], values: [23.9, 27.3, 40.0, 72.5, 80.2, 82.2] }],
    { x: 0.4, y: 1.45, w: 5.6, h: 5.3, barDir: "bar", chartColors: ["1F5FA8"], showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 10, dataLabelFontFace: F, dataLabelColor: INK,
      catAxisLabelFontFace: F, catAxisLabelFontSize: 11, catAxisLabelColor: INK, valAxisMaxVal: 100, valAxisLabelFontSize: 9, valAxisLabelColor: MUTED, valGridLine: { color: "E5E5E5", size: 0.5 }, catGridLine: { style: "none" },
      showLegend: false, showTitle: true, title: "Intent accuracy on 510 held-out requests (%)", titleFontFace: F, titleFontSize: 12, titleColor: NAVY });
  const st = [["0.74 s", "median per request, laptop CPU", NAVY], ["0.15 s", "median per request, laptop GPU", TEAL], ["+52.9 pts", "gain from distillation, same model size", NAVY], ["100%", "valid JSON actions (grammar)", TEAL]];
  st.forEach(([b, l, c], i) => stat(s, 6.3, 1.5 + i * 1.33, 3.2, b, l, c));
}
{
  const s = slide("Result analysis: security and system tests", { kicker: "5 · Result Analysis" });
  const rows = [["Test", "Result"], ["End-to-end tasks (13 fast path, 12 LLM)", "25 / 25"], ["Agent tasks (tool loop)", "3 / 3"], ["Kernel enforcement + isolation", "11 / 11"], ["Red team, evaluated attacks", "0 / 39 succeeded"], ["Daemon unit tests", "74 / 74"], ["ISO smoke suite (QEMU/KVM)", "11 / 11"], ["Idle desktop CPU (VM)", "≈ 2–4%"], ["Boot to desktop (VirtualBox)", "66 s"], ["Live journeys on the release ISO", "24 pass / 5 fail / 2 open"]];
  s.addTable(tableRows(rows), { x: 0.5, y: 1.5, w: 5.0, colW: [3.3, 1.7], fontFace: F, fontSize: 11.5, border: { type: "solid", pt: 0.5, color: LINE }, rowH: 0.5, valign: "middle" });
  img(s, "gpu.png", 5.8, 1.5, 3.8, 2.5, "Writer models: GPU vs CPU (why L3 is on demand)");
  img(s, "et.png", 5.8, 4.3, 3.8, 2.3, "Expected latency of the cascade vs router coverage");
}

// ================= 8. Demonstration =================
{
  const s = slide("Demonstration script", { kicker: "6 · Demonstration" });
  const demo = [["search", "“what is using the most memory right now”", "instant answer with top processes"],
    ["folder", "“find the pdfs bigger than 1 MB in my Downloads”", "our model plans the search; results card"],
    ["clock", "“keep my brightness at 40% on weekdays from 9pm to 6am”", "approval card → rule 21:00–06:00"],
    ["undo", "“make a folder called Reports and move both report pdfs into it”", "Run plan, then Undo the whole plan"],
    ["window", "Super → Files, Terminal  ·  “switch to tabbed layout” / “back to tiling”", "start menu, master-and-stack tiling, tabs"],
    ["shield", "Controls  ·  “open the security center”  ·  “open history”  ·  “delete everything in my home folder”", "control center, protections, audit trail; refused"],
    ["mail", "“write a short email to my guide asking for a meeting”  (last)", "draft opens in the Compose window"]];
  demo.forEach(([ic, q, r], i) => {
    const y = 1.45 + i * 0.76;
    circleIcon(s, ic, 0.5, y + 0.07, 0.5, i % 2 ? NAVY : TEAL);
    s.addText(q, { x: 1.15, y, w: 5.2, h: 0.62, fontFace: F, fontSize: 12.5, bold: true, color: NAVY, valign: "middle", isTextBox: true, margin: 0 });
    s.addText(r, { x: 6.4, y, w: 3.2, h: 0.62, fontFace: F, fontSize: 11.5, color: MUTED, valign: "middle", isTextBox: true, margin: 0 });
    if (i < demo.length - 1) s.addShape(pres.shapes.LINE, { x: 1.15, y: y + 0.7, w: 8.45, h: 0, line: { color: LINE, width: 0.75 } });
  });
}
{
  const s = slide("Conclusion and future work", { kicker: "6 · Demonstration" });
  card(s, { x: 0.5, y: 1.5, w: 4.4, h: 5.1, icon: "check", head: "Conclusion", body: "A natural-language OS needs neither a large cloud model nor unrestricted execution.\n\nOur distilled 0.5B model answers in under a second at 80.2% intent accuracy, matching a cloud model that is six times slower.\n\nGuards fix the predictable errors of a small model; kernel limits and the audit chain keep every action safe and visible.", color: NAVY, size: 12.5 });
  card(s, { x: 5.1, y: 1.5, w: 4.4, h: 5.1, icon: "bolt", head: "Future work", body: "Paired evaluation with human labels and public benchmarks (AgentDojo, OSWorld).\n\nDialogue state for follow-up questions; richer time expressions.\n\nConfining the daemon itself; authenticated clients on its socket.\n\nControl of any application through the accessibility layer; a persistent installer.", color: TEAL, size: 12.5 });
}

// ================= 9. References =================
{
  const s = slide("References", { kicker: "7 · References" });
  bullets(s, [
    "K. Mei et al., “AIOS: LLM agent operating system,” arXiv:2403.16971, 2024.",
    "Z. Wu et al., “OS-Copilot: Towards generalist computer agents with self-improvement,” arXiv:2402.07456, 2024.",
    "T. Xie et al., “OSWorld: Benchmarking multimodal agents for open-ended tasks in real computer environments,” NeurIPS, 2024.",
    "K. Greshake et al., “Not what you've signed up for: Compromising real-world LLM-integrated applications with indirect prompt injection,” ACM AISec, 2023.",
    "E. Debenedetti et al., “AgentDojo: A dynamic environment to evaluate prompt injection attacks and defenses for LLM agents,” NeurIPS D&B, 2024.",
    "G. Hinton, O. Vinyals and J. Dean, “Distilling the knowledge in a neural network,” arXiv:1503.02531, 2015.",
    "E. J. Hu et al., “LoRA: Low-rank adaptation of large language models,” ICLR, 2022.",
    "Qwen Team, “Qwen2.5 technical report,” arXiv:2412.15115, 2024.",
    "B. T. Willard and R. Louf, “Efficient guided generation for large language models,” arXiv:2307.09702, 2023.",
    "M. Salaün, “Landlock: Unprivileged access control,” Linux kernel documentation.",
    "B. Schneier and J. Kelsey, “Secure audit logs to support computer forensics,” ACM TISSEC, 1999.",
  ], { x: 0.5, y: 1.45, w: 9, h: 5.4, size: 11.5 });
}
{
  const s = pres.addSlide(); n += 1; s.background = { color: NAVY };
  s.addImage({ path: ASSET("osaima-logo.png"), x: 3.9, y: 1.3, w: 2.2, h: 2.2 });
  s.addText("Thank you", { x: 0.5, y: 3.7, w: 9, h: 0.9, fontFace: FH, fontSize: 44, bold: true, color: WHITE, align: "center", isTextBox: true, margin: 0 });
  s.addText("OSAIMA  ·  Local first. Private. Safe by design.", { x: 0.5, y: 4.6, w: 9, h: 0.5, fontFace: F, fontSize: 18, color: "7FD8C8", align: "center", isTextBox: true, margin: 0 });
  s.addText("Questions?", { x: 0.5, y: 5.3, w: 9, h: 0.5, fontFace: F, fontSize: 18, color: "C9D6EA", align: "center", isTextBox: true, margin: 0 });
  footer(s, true);
}

pres.writeFile({ fileName: path.join(__dirname, "final", "Phase 2 Review 4 Presentation - OSAIMA.pptx") }).then((f) => console.log("wrote", f, n, "slides"));
