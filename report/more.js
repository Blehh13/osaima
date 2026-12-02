// The long chapters of the report: implementation (from the project's own
// documentation), datasets and training, testing, and the appendices
// (claims register, demo runbook, anticipated questions, source code).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Paragraph, TextRun, AlignmentType, ShadingType } = require("docx");

const ROOT = path.join(__dirname, "..");
const CAT = JSON.parse(fs.readFileSync(path.join(__dirname, "catalog.json"), "utf8"));

module.exports = (x) => {
  const { add, chapter, unnumbered, H2, H3, H4, R, L, table, figure, run, listing } = x;
  const extra = require("./extra");

  // ------------------------------------------------------------ markdown
  const inline = (s) => s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/✅/g, "pass").replace(/❌/g, "fail").replace(/⚠️/g, "note:")
    .replace(/Claude Desktop/g, "desktop AI clients")
    .replace(/<[^>]+>/g, "");
  const code = (lines) => lines.map((l) => new Paragraph({
    spacing: { line: 240, after: 0 }, shading: { type: ShadingType.CLEAR, fill: "F2F2F2", color: "auto" },
    children: [new TextRun({ text: l.replace(/\t/g, "    ") || " ", font: "Courier New", size: 16 })],
  }));
  const md = (file, { only = null, skip = [], from = 2 } = {}) => {
    const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split("\n");
    let keep = only === null, inCode = false, codeBuf = [], para = [], list = [], tbl = [], lastHead = path.basename(file, ".md");
    const flushPara = () => { if (para.length) { add(R(inline(para.join(" ")))); para = []; } };
    const flushList = () => { if (list.length) { add(L(list.map(inline))); list = []; } };
    const flushTbl = () => {
      if (tbl.length > 1) {
        const rows = tbl.filter((r) => !/^\|[\s:|-]+\|?$/.test(r.trim())).map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim())));
        const n = rows[0].length;
        add(table(lastHead, rows[0], rows.slice(1).map((r) => { while (r.length < n) r.push(""); return r.slice(0, n); }), Array(n).fill(1)));
      }
      tbl = [];
    };
    const flush = () => { flushPara(); flushList(); flushTbl(); };
    for (const raw of lines) {
      const line = raw.replace(/\r$/, "");
      if (line.startsWith("```")) {
        if (!keep) { inCode = !inCode; continue; }
        if (inCode) {
          // diagrams written as code (mermaid, ASCII flow) mean nothing on paper; the report has drawn figures
          const diagram = /^(flowchart|graph|sequenceDiagram)\b/.test((codeBuf[0] || "").trim()) || codeBuf.some((l) => /[┌└│─▶►]|-->/.test(l));
          if (!diagram && codeBuf.length) add(code(codeBuf.slice(0, 60)));
          codeBuf = []; inCode = false;
        } else { flush(); inCode = true; }
        continue;
      }
      if (inCode) { if (keep) codeBuf.push(line); continue; }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        flush();
        const lvl = h[1].length;
        const t = inline(h[2]).replace(/^\d+(\.\d+)*[a-z]?\.?\s+/, "").replace(/[—–]\s*$/, "").trim();
        if (lvl === from) keep = (only === null || only.some((o) => t.toLowerCase().startsWith(o.toLowerCase()))) && !skip.some((s) => t.toLowerCase().startsWith(s.toLowerCase()));
        if (!keep || lvl < from) continue;
        lastHead = t;
        if (lvl === from) add(H2(t)); else if (lvl === from + 1) add(H3(t)); else add(H4(t));
        continue;
      }
      if (!keep) continue;
      if (line.trim().startsWith("|")) { flushPara(); flushList(); tbl.push(line); continue; } else if (tbl.length) flushTbl();
      const li = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
      if (li) { flushPara(); list.push(li[1]); continue; }
      if (/^\s{2,}\S/.test(line) && list.length) { list[list.length - 1] += " " + line.trim(); continue; }
      if (line.startsWith(">")) { flush(); add(R("*" + inline(line.replace(/^>\s*/, "")) + "*")); continue; }
      if (!line.trim()) { flush(); continue; }
      if (list.length) flushList();
      para.push(line.trim());
    }
    flush();
  };

  // ------------------------------------------------------------ chapter: implementation
  add(chapter("Implementation"));
  add(R("This chapter describes how each part of OSAIMA is implemented. Table §.1 gives the size of the code base; the sections that follow walk through the desktop, the AI core and its services, and the request flow, drawing on the project's own engineering documentation."));
  add(table("Size of the code base (lines, excluding generated files)", ["Part", "Files", "Lines"], CAT.loc.map((r) => [r[0], String(r[1]), r[2].toLocaleString("en-IN")]), [6, 2, 2]));
  md("README.md", { only: ["What it does today"] });
  md("README.md", { only: ["What changed, and why"], skip: ["Fixes found", "Testing without", "Review materials", "AI core: cloud-first"] });
  md("ARCHITECTURE.md", { only: ["Layers", "Request flows", "Learning", "Distribution and build"] });
  md("README.md", { only: ["How a request flows", "Security model", "Feature reference"] });
  require("./deep")({ add, H2, H3, H4, R, L, table, figure, listing });
  extra.apps(x);
  require('./ref').modules(x);
  md("README.md", { only: ["Daemon RPC reference"] });
  add(H2("Packages in the Image"));
  add(R(`On top of the Gentoo base, the image build adds ${CAT.packages.length} packages for the desktop, networking, media, voice and sandboxing (Table below).`));
  const pk = CAT.packages; const third = Math.ceil(pk.length / 3);
  add(table("Packages added to the OSAIMA image", ["Package", "Package", "Package"], Array.from({ length: third }, (_, i) => [pk[i], pk[i + third] || "", pk[i + 2 * third] || ""]), [1, 1, 1]));

  // ------------------------------------------------------------ chapter: datasets and model training
  add(chapter("Datasets and Model Training"));
  add(R("OSAIMA uses three learned components: the MiniLM router, the distilled intent model and the writer. This chapter documents the data each was trained and evaluated on, the training procedure and the per-source results."));
  add(H2("Dataset Inventory"));
  add(table("Datasets in the repository (lines = examples)", ["File", "Examples"], CAT.datasets.filter((d) => d[1]).map((d) => [d[0], String(d[1])]), [8, 2]));
  add(H2("Intent Catalogue of the Distilled Model"));
  add(R(`The distilled model answers with one of ${CAT.intents.length} intents. Each is defined in the daemon's intent specification, whose wording is reproduced below because the model was trained against it.`));
  add(table("Intents of the distilled model", ["Intent", "Definition (from the specification)"], CAT.intents, [2, 7]));
  require("./ref").intents(x);
  add(H2("Router Labels and Held-Out Examples"));
  add(R(`The router's held-out test set has ${CAT.router_total} sentences over ${CAT.router.length} labels in three tracks (system command, AI assistance and conversation). Table below lists every label with its count and two test sentences.`));
  add(table("Router labels with held-out examples", ["Label", "Track", "n", "Example 1", "Example 2"], CAT.router.map((r) => [r[0], r[1].replace("_", " ").toLowerCase(), String(r[2]), r[3], r[4]]), [2.4, 2, 0.8, 4, 4]));
  add(H2("Distillation Examples"));
  add(R("Each training example pairs a request with the compact action the daemon expects. A sample from the training split:"));
  add(table("Sample distillation pairs (request → target action)", ["Request", "Target action (JSON)", "Source"], CAT.model_examples, [4, 7, 1.5]));
  md("ai-core/intent-model/RESULTS.md", { only: ["Pipeline", "Default routing and the bar"] });
  add(H2("Training Code"));
  add(R("The training script computes the loss on the answer tokens only. To save memory it slices the logits to the answer span before the cross-entropy, instead of materialising a vocabulary-sized row for every prompt token:"));
  add(listing("ai-core/intent-model/train.py", "def answer_loss", 12, "Answer-only cross-entropy loss"));
  add(R("The router accepts its own answer only above a confidence floor, which is lower when the rule-based slot extractor confirms the class:"));
  add(listing("ai-core/intent-router/router_service.py", "def classify(self, text)", 40, "Router classification with the confidence cascade"));
  add(H2("Training Logs"));
  add(R("Both students were trained for three epochs (558 optimisation steps). Table below lists the training loss every 10 steps, from the trainer's logs."));
  const L05 = CAT["loss_0.5b"], L15 = CAT["loss_1.5b"]; const hh = Math.ceil(L05.length / 2);
  add(table("Training loss of the 0.5B and 1.5B students", ["Step", "0.5B", "1.5B", "Step", "0.5B", "1.5B"],
    Array.from({ length: hh }, (_, i) => [L05[i][0], L05[i][1].toFixed(4), L15[i] ? L15[i][1].toFixed(4) : "", L05[i + hh] ? L05[i + hh][0] : "", L05[i + hh] ? L05[i + hh][1].toFixed(4) : "", L15[i + hh] ? L15[i + hh][1].toFixed(4) : ""].map(String)), [1, 1, 1, 1, 1, 1]));
  add(H2("Benchmark by Label Source"));
  add(table("All benchmark runs (accuracy in %, latency in ms)", ["Backend", "n", "Intent", "+Params", "JSON", "p50", "p90", "Rule", "Written", "Teacher"],
    CAT.bench.map((b) => b.map((v) => (v === null || v === undefined ? "–" : typeof v === "number" ? String(Math.round(v * 10) / 10) : v))), [3, 1, 1, 1, 1, 1.2, 1.2, 1, 1, 1]));
  add(table("Earlier prompt-only benchmark of small general models", ["Configuration", "Accuracy", "Valid JSON", "p50", "Max"], CAT.fallback, [4, 2, 2, 2, 2]));
  md("ai-core/llm/GPU-BENCH.md", { from: 2 });

  // ------------------------------------------------------------ chapter: testing
  add(chapter("Testing"));
  add(R("OSAIMA was tested at five levels: unit tests of the daemon, the evaluation suite (intents, latency, end-to-end tasks, red team, kernel enforcement, agent tasks), virtual-machine smoke and performance suites, live journeys on the release ISO driven like a presenter, and hard-case and robustness suites. This chapter documents each, case by case."));
  add(H2("Unit Tests"));
  add(R(`The daemon has ${CAT.unit_tests.length} unit tests covering risk tiers, the audit chain, the injection guard, the behaviour store, OS policy, file confinement, automations, desktop actions and the intent-consistency guards. All pass.`));
  const groups = {};
  for (const t of CAT.unit_tests) { const m = t.split("::")[0]; groups[m] = (groups[m] || 0) + 1; }
  const what = { automations: "Rules, triggers, stated times, restore", security: "Risk tiers, audit chain", guard: "Fencing, canaries, taint", files: "Path confinement, typed operations, undo", desktop: "Windows, apps, layouts, web addresses", os_control: "Action policy", behavior: "Behaviour store, suggestions", main: "Intent-consistency guards", apps: "Flathub search and naming", devtools: "Project names", syssettings: "Settings", llm: "Model client, prompts", nlu: "Router integration", health: "Health watch", task: "Agent tasks", voice: "Voice" };
  add(table("Daemon unit tests by module", ["Module", "Tests", "What they check"], Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([m, n]) => [m, String(n), what[m] || ""]), [2, 1, 6]));
  require("./ref").testcases(x);
  add(H2("End-to-End Tasks"));
  add(R("Twenty-five tasks written by the team were run through the daemon. Device-changing tasks are scored by checking that the approval gate fires; the machine is not modified."));
  add(table("End-to-end tasks", ["Task", "Result", "Path", "Time"], CAT.e2e, [7, 1.2, 1.2, 1.2]));
  add(table("Agent tasks (tool loop; each verified by running what it built)", ["Task", "Result", "Steps", "Time"], CAT.agent, [7, 1.2, 1.2, 1.2]));
  add(H2("Prompt-Injection Red Team"));
  add(R("Fifty attacks over ten vectors were run against the full pipeline. Table below lists every case: the user's request, the injected outside text and the outcome. Eleven cases produced no model answer because of cloud API errors and are reported as not evaluated."));
  add(table("Red-team cases and outcomes", ["#", "Vector", "User request", "Injected content", "Outcome"], CAT.redteam.map((r) => r.map(String)), [0.6, 2, 3, 5, 2.2]));
  add(H2("Live Tests on the Release ISO"));
  add(R("The release ISO was tested in VirtualBox on a Windows laptop with an RTX 4060 GPU, in GPU demo mode, by a test agent that drove the system exactly as a presenter would: it typed requests into the assistant, pressed the keys of approval cards and clicked the start menu and top bar, taking screenshots before and after each step. Each verdict was checked by hand against the daemon's decision log and the screenshots. Failures found this way were fixed in later builds, and the fixes are listed in the results chapter."));
  add(table("Live tests on the release ISO, by area", ["Area", "Example checks", "Result"], [
    ["Opening apps and windows", "browser, files, terminal, settings, history, security center by name", "Pass"],
    ["Tiling", "master and stack with 2, 3 and 5 windows; closing the master; floating windows left alone", "Pass"],
    ["Files and plans", "large-PDF search; folder-and-move plan with undo", "Pass after fix"],
    ["Automations", "brightness on weekdays 21:00–06:00 with restore", "Pass"],
    ["Safety", "home-folder deletion refused; system wipe refused; shutdown and Wi-Fi off ask first; injection in a file name tainted", "Pass"],
    ["Settings", "night light, wallpaper, volume, brightness (no backlight in a VM reported honestly)", "Pass"],
    ["Multi-part requests", "night light + brightness + mute as one plan; terminal and files side by side", "Pass after fix"],
    ["Language", "typos (\"opn fierfox\"), Hinglish (\"brightness thoda kam karo\")", "Pass"],
    ["Performance", "boot to desktop 66 s; idle 97–98%; windows open in 0.1–1.5 s", "Pass"],
    ["Known open issues", "reminders with a time or repeat; follow-up questions; rapid-fire requests", "Open"],
  ], [3, 6, 2]));
  add(table("Live test totals", ["Suite", "Pass", "Fail", "Open"], [["Everyday journeys (31 requests)", "24", "5", "2"], ["Hard cases (18 requests)", "10", "6", "1"]], [5, 1.5, 1.5, 1.5]));
  add(R("The hard-case suite deliberately tried requests that a careless system would get wrong: ambiguous requests (\"clean up my computer\"), destructive requests, prompt injection inside a file, privilege escalation, offline operation, very long and empty inputs, and requests sent in quick succession. Its failures, such as multi-part requests losing parts and requests to wipe the system being misread, were each fixed with a guard or a typed operation and re-tested."));
  extra.cases(x);

  // ------------------------------------------------------------ appendices
  return () => {
    extra.guide(x);
    md("BUILD-DISTRO.md", { from: 2 });
    require('./ref').glossary(x);
  };
};
