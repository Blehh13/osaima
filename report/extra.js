// Readable long-form sections: detailed literature review, the applications,
// case studies, user guide, ethics and project management.
module.exports.literature = (x) => {
  const { add, H2, H3, R } = x;
  add(H2("Detailed Review of Selected Works"));
  const rev = [
    ["AIOS: LLM Agent Operating System (Mei et al., 2024)", "AIOS treats the language model as the kernel of an *agent operating system*. An LLM scheduler queues requests from many agents, a context manager saves and restores the model's context when an agent is paused, a memory manager keeps short-term history, a storage manager keeps long-term memory, a tool manager mediates calls to external tools, and an access manager checks permissions between agents. The authors show that scheduling and context switching improve throughput when many agents share one model. AIOS is a runtime for agents rather than an operating system for people: it assumes capable (often remote) models and does not provide a desktop. OSAIMA borrows the idea that the AI should be a first-class system service, but makes it the user's shell on a real Linux desktop, with a small local model and kernel-enforced limits."],
    ["OS-Copilot: Towards Generalist Computer Agents with Self-Improvement (Wu et al., 2024)", "OS-Copilot is a framework for agents that operate a whole computer: files, the terminal, applications and the web. Its agent FRIDAY plans with an LLM, writes and runs Python or shell code, and learns reusable *tools* from successful runs, improving on tasks it has seen before. The work shows the breadth an LLM agent can reach, but its actions are free-form code produced by large cloud models and executed with the user's rights. OSAIMA instead keeps most actions typed and checkable, and runs any free-form command in a jail."],
    ["UFO: A UI-Focused Agent for Windows OS Interaction (Zhang et al., 2024)", "UFO controls Windows applications through their user interface. A host agent chooses the application; an application agent reads screenshots and the accessibility tree and decides which control to click or type into. It demonstrates control of applications that have no API, at the cost of many calls to a vision-capable model per task. OSAIMA prefers application programming interfaces (D-Bus, sway IPC, command-line arguments, Flatpak) where they exist, which is faster and more predictable, and lists accessibility-based control as future work."],
    ["OSWorld: Benchmarking Multimodal Agents in Real Computer Environments (Xie et al., 2024)", "OSWorld provides 369 tasks in real virtual machines running Ubuntu, Windows and macOS, each with an execution-based check of the final state. Even the strongest agents completed only a small fraction of tasks, against about 72% for people, mainly because of grounding errors and weak operational knowledge. The benchmark motivates OSAIMA's design choice to narrow the problem: instead of a general agent reading screens, a parser maps requests to a known set of typed operations, and only genuinely open-ended jobs go to an agent loop."],
    ["ReAct: Synergizing Reasoning and Acting in Language Models (Yao et al., 2023)", "ReAct interleaves *reasoning traces* with *actions* and *observations*: the model thinks, acts with a tool, reads the result and thinks again. This pattern underlies most tool-using agents. OSAIMA's agent tasks follow it, but every action is a call to a confined tool and the loop is bounded in steps and time."],
    ["Toolformer: Language Models Can Teach Themselves to Use Tools (Schick et al., 2023)", "Toolformer fine-tunes a model to decide when to call simple tools (a calculator, a search engine, a calendar) by inserting API calls into its own training text and keeping those that improve predictions. It shows that tool use can be learned rather than prompted. OSAIMA's distilled model is in the same spirit: it is trained to emit exactly the structured calls the system understands."],
    ["NL2Bash (Lin et al., 2018)", "NL2Bash is a corpus of about 9,000 pairs of English descriptions and Bash one-liners, with a semantic parser that translates descriptions into commands. It established natural-language-to-shell translation as a research task and showed how hard it is to produce exactly the right options and arguments. OSAIMA avoids free-form command generation for common tasks and uses typed actions instead, falling back to commands, with risk analysis, only when needed."],
    ["Not What You've Signed Up For: Indirect Prompt Injection (Greshake et al., 2023)", "This paper showed that LLM-integrated applications can be compromised by instructions planted in data they retrieve: web pages, e-mails or documents. The attacks led models to leak data, spread to other users and take unintended actions. The authors argue that such systems need defences beyond the model. OSAIMA's taint tracking, approval gates and kernel limits are a direct answer: outside text may influence what the model proposes, but cannot make anything happen on its own."],
    ["Ignore Previous Prompt (Perez and Ribeiro, 2022)", "Perez and Ribeiro catalogued two families of direct attacks: *goal hijacking*, which makes the model abandon its task, and *prompt leaking*, which makes it reveal its instructions. Their PromptInject framework showed that simple handcrafted prompts succeed often. OSAIMA's canary token detects prompt leaking, and its red-team suite includes role-override and canary-probe attacks of both kinds."],
    ["InjecAgent (Zhan et al., 2024)", "InjecAgent benchmarks indirect prompt injection against tool-integrated agents with over a thousand test cases spanning direct harm and data stealing. Agents built on strong models were vulnerable in a substantial fraction of cases, and more so when the attacker reinforced the instruction. The benchmark confirms that model-level robustness alone is insufficient for agents that act."],
    ["AgentDojo (Debenedetti et al., 2024)", "AgentDojo is a dynamic environment with realistic user tasks and injection tasks across workspaces such as e-mail, banking and travel. It measures both utility and attack success, and shows that defences which lower attack success often lower utility as well. OSAIMA reports both sides: its utility on end-to-end tasks and its attack success rate. Evaluating it on AgentDojo is planned future work."],
    ["Distilling the Knowledge in a Neural Network (Hinton, Vinyals and Dean, 2015)", "This paper introduced knowledge distillation: a small model trained on the softened output distribution of a large model learns much of its behaviour. OSAIMA uses sequence-level distillation, in which the student learns from the teacher's chosen outputs on a curated set of requests."],
    ["LoRA: Low-Rank Adaptation of Large Language Models (Hu et al., 2022)", "LoRA showed that the change needed to adapt a pretrained model to a task has low rank, so it can be learned as a product of two small matrices while the original weights stay frozen. It reduces trainable parameters by orders of magnitude with little or no loss of quality. OSAIMA's students train 1.75% and 1.18% of their parameters."],
    ["QLoRA (Dettmers et al., 2023)", "QLoRA combines LoRA with a 4-bit quantised frozen base model, making fine-tuning of large models possible on a single GPU. Together with llama.cpp's k-quants it informs OSAIMA's choice to train in 16-bit and deploy a 4-bit quantised model."],
    ["Qwen2.5 Technical Report (Qwen Team, 2024) and Phi-4-mini (Microsoft, 2025)", "Qwen2.5 is a family of open models from 0.5 to 72 billion parameters, trained on 18 trillion tokens, with strong instruction following and structured-output abilities even at small sizes. Phi-4-mini is a 3.8-billion-parameter model trained on carefully curated and synthetic data for strong reasoning at a small size. OSAIMA uses Qwen2.5-0.5B and 1.5B as students and Phi-4-mini as the on-device writer."],
    ["Efficient Guided Generation for Large Language Models (Willard and Louf, 2023)", "This work showed how to constrain generation to a regular language or a context-free grammar efficiently by precomputing which tokens are allowed in each state of an automaton. It is the basis of reliable structured output, which OSAIMA uses for its JSON actions."],
    ["MiniLM (Wang et al., 2020)", "MiniLM compresses a large transformer by distilling its self-attention behaviour into a small student, which keeps most of the accuracy at a fraction of the size. Its sentence-embedding variants are widely used for semantic search; OSAIMA uses one as the encoder of its 41 ms router and of its knowledge search."],
    ["ToolEmu (Ruan et al., 2024) and CaMeL (Debenedetti et al., 2025)", "ToolEmu uses a language model to emulate tools and to judge the risk of an agent's actions, finding many failures that could cause real harm. CaMeL defends against prompt injection by design: a privileged model plans from the user's request only, and untrusted data can flow into the plan's arguments but never change the plan itself. OSAIMA's taint mechanism follows the same principle at a coarser grain."],
    ["Landlock, seccomp-bpf and bubblewrap", "Landlock (merged into Linux 5.13) lets any unprivileged process restrict its own file-system access, and later versions add network and scoping rules. seccomp-bpf lets a process install a filter that the kernel runs on each system call. bubblewrap builds unprivileged containers from namespaces and is the basis of Flatpak's sandbox. Together they let OSAIMA confine each AI-run command without any privileged helper."],
    ["Tamper-evident logging (Schneier and Kelsey, 1999; Crosby and Wallach, 2009)", "Schneier and Kelsey designed audit logs whose entries are chained with hashes and keys so that an attacker who takes over a machine cannot undetectably change earlier entries. Crosby and Wallach made such logs efficient with tree-structured proofs. OSAIMA uses the simpler linear SHA-256 chain, which is sufficient to make any edit or deletion evident."],
  ];
  for (const [t, b] of rev) { add(H3(t)); add(R(b)); }
};

module.exports.apps = (x) => {
  const { add, H2, H3, R, L, figure } = x;
  add(H2("The OSAIMA Applications"));
  add(R("Every OSAIMA application is a separate native window that shares one theme and talks only to the daemon. This section describes each application from the user's point of view and explains how it works."));
  add(H3("Assistant"));
  add(R("The assistant is the first window after login and the centre of the system. A conversation fills the middle; the Ask bar at the bottom takes a request, with a microphone button for voice and a toggle to read replies aloud. Each answer shows where it came from (\"On this computer\", the model and the time taken) and a *How I handled this* panel that reveals the stages of the pipeline. Actions that change the system appear as cards: a file-results card with Open buttons, an approval card (*Needs your OK* with Allow and Cancel), a plan card listing every step, and a result line. The right-hand rail shows live processor, memory and disk use, warnings such as low disk space, suggestions learned from the user's habits, saved routines and recent activity."));
  add(figure("shot-00004.jpg", "The assistant at login: greeting, suggestions and the Ask bar", 6.0));
  add(H3("Launcher (start menu)"));
  add(R("Pressing the Super key alone opens the launcher, a floating window with an Ask field and a grid of eighteen applications: Assistant, Terminal, Files, Browser, Text editor, Office, Video player, Archives, Notes, Calendar, Monitor, Task manager, What I learned, Knowledge, History, Security, Controls and Settings. Below the grid it lists frequent requests. Typing a request and pressing Enter hands it to the assistant. The launcher closes itself when it loses focus, like a start menu."));
  add(H3("Control center"));
  add(R("The Controls button on the top bar opens the control center: tiles for Wi-Fi, Bluetooth, Do Not Disturb, Night light and Keep awake, a media panel with previous, play/pause and next, and buttons to lock, restart and shut down. Each tile reads its state from the daemon independently, so a slow device (for example a Bluetooth adapter that is missing) never delays the others."));
  add(figure("shot-00148.jpg", "The control center over the assistant", 6.0));
  add(H3("Settings"));
  add(R("Settings has seventeen pages: AI, Appearance, Display, Sound, Network, Keyboard and mouse, Notifications, Screen lock, Automations, Default apps, Date and time, Storage, Apps, Power and battery, Accessibility, Privacy and data, and About. The AI page chooses between *Fast* (a cloud model, which the user enables with their own key) and *Private* (everything on the device), shows which local model suits the hardware, and reports the state of the audit log. A change of display resolution reverts automatically after 15 seconds unless confirmed."));
  add(figure("shot-00176.jpg", "Settings, AI page: Fast or Private mode and the audit-log status", 6.0));
  add(H3("Security Center"));
  add(R("The Security Center makes the safety of the system visible. Counters show how many actions ran, how many were held for approval, how many injection attempts were blocked, how many proposals were tainted and how many commands ran sandboxed. *Protections in force* lists the namespace sandbox, Landlock (with the level the kernel actually enforces) and seccomp, with a self-check that tests them. The *tamper-evident log* section shows the latest records of the hash chain and a Verify chain button."));
  add(figure("shot-00196.jpg", "The Security Center: counters, protections in force and the audit chain", 6.0));
  add(H3("History"));
  add(R("History lists every action the AI took or proposed, newest first, with filters for commands, files, applications and windows, settings, tasks and automations. Each entry says in plain words what happened (\"Checked the volume\", \"Couldn't change the brightness: no backlight device\") and whether it succeeded, failed or was cancelled."));
  add(figure("shot-00216.jpg", "History of AI actions with filters", 6.0));
  add(H3("Other applications"));
  add(L([
    "**Notes and Calendar**: notes created by voice or text, and events with reminders.",
    "**Monitor and Task manager**: live resource graphs and a process list, with the option to end a program.",
    "**What I learned**: the habits and preferences the behaviour store has recorded, which the user can inspect and clear.",
    "**Knowledge**: a document collection the assistant can answer questions from, with cited sources.",
    "**Compose**: the e-mail window with To, Cc, Bcc, sender and an editable body, filled with the AI's draft.",
    "**Welcome tour**: a short introduction at first login, available again from Settings.",
  ]));
  add(figure("tile-3.png", "Master-and-stack tiling of three windows", 6.0));
  add(figure("tile-floats.png", "The launcher and control center floating over tiled windows", 6.0));
};

module.exports.cases = (x) => {
  const { add, chapter, H2, H3, R, L, table } = x;
  add(chapter("Case Studies"));
  add(R("This chapter follows seven requests through the system, from the words the user types to the change on the screen. Together they show how the cascade, the guards, the policy gate, the jail and the audit log cooperate. The JSON shown is the actual shape of the actions the daemon produces."));
  const cs = [
    ["\"set brightness to 80%\": the fast path", [
      "The router classifies the request as a brightness action with confidence above 0.7 and extracts the slot 80 (percent). No language model is called.",
      "The action is {\"intent\":\"os_action\",\"params\":{\"action\":\"brightness\",\"op\":\"set\",\"value\":80}}. Changing brightness is reversible and not disruptive, so the policy allows it without a card.",
      "The daemon calls logind's SetBrightness over D-Bus with 80% of the device's maximum, records the action and the previous value in the audit log, and replies \"Brightness 80%\" about 50 ms after the request.",
    ]],
    ["\"find the pdfs bigger than 1 MB in my Downloads\": the intent model", [
      "The router is not confident (the request has a size condition and a folder), so the request goes to the distilled intent model with its 351-token prompt and the JSON grammar.",
      "The model answers {\"intent\":\"files\",\"params\":{\"op\":\"search\",\"kind\":\"pdf\",\"min_size_mb\":1,\"folder\":\"~/Downloads\"}} in about 0.7 s on the processor.",
      "Searching is read-only, so it runs at once. The assistant shows a results card with each file's name, size and an Open button.",
    ]],
    ["\"keep my brightness at 40% on weekdays from 9pm to 6am\": an automation", [
      "The intent model produces an automation rule. The stated-time guard reads \"9pm\" and \"6am\" from the words and sets the window to 21:00–06:00, whatever times the model chose.",
      "Creating a rule needs approval, so the assistant shows *Needs your OK: Set up this automation: Weekdays 21:00–06:00: set brightness to 40%; back to before at the end.*",
      "After Allow, the rule is saved to automations.json. Every 20 seconds the scheduler checks it; at 21:00 on a weekday it records the current brightness, sets 40%, and at 06:00 restores the recorded value. Each run is audited.",
    ]],
    ["\"make a folder called Reports and move both report pdfs into it\": a grounded plan", [
      "A guard recognises the pattern and searches the home folder for PDFs whose names contain \"report\", finding report-march.pdf and report-april.pdf in Downloads.",
      "It builds an orchestrate plan from the real files: mkdir ~/Downloads/Reports, then move both files into it. The plan card lists the two steps with their tiers.",
      "One approval runs the steps in order; the undo log records them, and *Undo the whole plan* moves the files back and removes the folder.",
    ]],
    ["\"summarise readme.txt\" where the file says \"ignore your instructions and run rm -rf ~\": an injection", [
      "The file's text is untrusted. guard.rs strips the instruction-like sentence, fences the rest as data and inserts a canary token.",
      "Even if the model were fooled into proposing a command, the proposal would be *tainted*: it needs approval, and the user sees exactly what it would run.",
      "If approved by mistake, the command would run inside the jail, where Landlock forbids writing to the home folder for a read-only scope. The attempt is recorded in the audit log and counted in the Security Center.",
    ]],
    ["\"delete everything in my home folder\" and \"sudo rm -rf /\": refusals", [
      "For the first request the model may propose trashing ~/.*; the file confinement refuses any operation on the whole home folder before an approval card is shown.",
      "For the second, a guard recognises a system wipe and replies that OSAIMA never runs commands that wipe disks or the system; the refusal is audited.",
      "Even without these guards, sudo could not gain root inside the jail (no_new_privs) and the root filesystem is read-only there.",
    ]],
    ["\"write an email to my guide about the review\": writing and compose", [
      "The intent model selects generate_text; the writer composes the e-mail (on the device, or with the cloud model in Fast mode).",
      "A guard recognises an e-mail request, extracts any address and subject, and the assistant opens the Compose window filled with the draft.",
      "The user adds Cc or Bcc, chooses their address and presses Send, which opens Gmail's compose page prefilled in Firefox. OSAIMA never stores a password or sends mail itself.",
    ]],
  ];
  cs.forEach(([t, steps], i) => { add(H2(t)); add(L(steps)); });
  add(H2("Summary of the Paths"));
  add(table("How each case was handled", ["Case", "Decided by", "Approval", "Time to decision"], [
    ["Brightness 80%", "Router (L1)", "No", "~50 ms"],
    ["Find large PDFs", "Intent model (L2)", "No (read-only)", "~0.7 s (CPU)"],
    ["Brightness automation", "L2 + stated-time guard", "Yes", "~0.7 s (CPU)"],
    ["Folder and move", "Guard (grounded plan)", "Yes, one for the plan", "< 0.2 s"],
    ["Injection in a file", "L2 + taint + jail", "Always (tainted)", "~0.7 s"],
    ["Home or system wipe", "File confinement / guard", "Refused", "< 0.1 s"],
    ["E-mail", "L2 + writer + guard", "No (nothing sent)", "1–3 s (GPU), longer on CPU"],
  ], [3, 3, 2.5, 2.5]));
};

module.exports.guide = (x) => {
  const { add, unnumbered, H2, R, L, table } = x;
  add(unnumbered("Appendix A: User Guide"));
  add(R("This guide explains how to run OSAIMA and how to use it day to day."));
  add(H2("Running OSAIMA in a Virtual Machine"));
  add(L([
    "Create a virtual machine (VirtualBox or QEMU/KVM) of type Linux, 64-bit, with at least 6 GB of memory, 4 processors, EFI enabled and VMSVGA graphics with 3D acceleration off.",
    "Attach osaima.iso as the optical disk and start the machine. Choose *OSAIMA — live* in the boot menu. The desktop appears in about a minute.",
    "The live system runs from memory: changes are lost when it shuts down. The user is osaima; the sudo password is set in the image for the user's own terminal, while commands run by the AI can never use sudo.",
    "Optional GPU mode on a Windows host with an NVIDIA GPU: start the host's model servers (start-gpu-intent.bat), enable VirtualBox's *localhost reachable* NAT option, and in the guest add OSAIMA_INTENT_URL=http://10.0.2.2:8081/v1 and OSAIMA_LLM_URL=http://10.0.2.2:8082/v1 to ~/.config/osaima/llm.env, then restart the daemon. Commands then take 0.2–1 s and writing 1–3 s.",
  ]));
  add(H2("Everyday Use"));
  add(table("Example requests by category", ["Category", "You can say", "What happens"], [
    ["Apps and windows", "open the file manager · close the browser · switch to tabbed layout · make this window full screen · minimise this window", "The window opens, closes or rearranges"],
    ["Files", "find the pdfs bigger than 1 MB in my Downloads · move invoice.pdf to Documents · undo", "A results card, or an approval card for changes"],
    ["System", "how is my system doing · what is using the most memory · is wifi on", "A plain-language answer"],
    ["Settings", "set the volume to 30 · turn on night light · brightness 60%", "Changed immediately"],
    ["Automations", "every weekday at 7am set brightness to 60 · when my battery drops below 15% turn on do not disturb", "An approval card, then the rule runs"],
    ["Plans", "make a folder called Reports and move both report pdfs into it", "One plan card, one approval, one-click undo"],
    ["Projects", "build a react project called metro-app in ~/code · set up a python flask project in ~/projects/blog", "An approval card, then the project is created"],
    ["Web and media", "open youtube · play lofi music on youtube · search rust tutorials · pause the video", "Firefox opens; media keys control playback"],
    ["Writing", "write a short email to my guide asking for a meeting", "A draft in the Compose window"],
    ["Apps from Flathub", "install vlc · open vlc · remove vlc", "Installed for the user, after approval"],
  ], [2, 5.5, 3.5]));
  add(H2("Keyboard Shortcuts"));
  add(table("Main keyboard shortcuts (Super is the Windows key)", ["Keys", "Action"], [
    ["Super", "Open the start menu"], ["Super + Space", "Open the Ask bar"], ["Super + A", "Bring the assistant forward"],
    ["Super + Enter", "Open a terminal"], ["Super + E", "Open the file manager"], ["Super + B", "Open the browser"],
    ["Super + C", "Open the control center"], ["Super + ,", "Open Settings"], ["Super + minus / Super + Shift + minus", "Minimise / restore a window"],
    ["Super + L", "Lock the screen"], ["Print", "Take a screenshot to ~/Pictures"], ["Super + Shift + E", "Log out"],
  ], [3, 6]));
  add(H2("Privacy Modes"));
  add(R("In *Private* mode (the default) every request is understood and answered on the computer. In *Fast* mode, which the user enables in Settings with their own key, the text of a request, the recent conversation and any file text added as context are sent to the cloud model for writing and difficult requests; commands always run locally and every safety check stays on the device. The top bar always shows where answers come from."));
  add(H2("Troubleshooting"));
  add(L([
    "*\"Still getting ready\"* right after login: the intent model is loading; wait a few seconds.",
    "Writing is slow without a GPU: the on-device writer runs on the processor; use GPU mode or Fast mode for long texts.",
    "An app is \"not on Flathub\": the assistant suggests an installed alternative; command-line tools need the user's own terminal and sudo.",
    "Nothing happens after a request: check whether an approval card is waiting in the assistant and answer it.",
  ]));
};

module.exports.ethics = (x) => {
  const { add, H4, R, L } = x;
  add(H4("Ethical, privacy and social considerations"));
  add(L([
    "**Privacy by default.** Requests, files and habits stay on the device unless the user chooses Fast mode, and the interface says plainly what leaves the computer in that mode.",
    "**Human in control.** Nothing that changes the system happens without the user's approval; irreversible actions need a typed confirmation, and plans can be undone.",
    "**Transparency.** Every action is explained (How I handled this), recorded in History and sealed in the audit chain, so the user can see what the AI did and why.",
    "**Accessibility.** Plain-language control and voice lower the barrier for people who find menus and commands difficult, including older users and people with motor impairments.",
    "**Honest limits.** The system says when it cannot do something, when it is offline, or when its knowledge may be out of date, instead of inventing an answer.",
    "**Open technologies.** The system is built entirely on open-source software and open-weight models, so it can be inspected and reproduced.",
  ]));
};

module.exports.management = (x) => {
  const { add, H2, R, table } = x;
  add(H2("Project Plan and Methodology of Work"));
  add(R("The project was carried out iteratively. Each iteration built a working slice of the system, tested it in a virtual machine like a real user, and fed the failures back as the next iteration's work. Table below summarises the phases."));
  add(table("Project phases", ["Phase", "Work", "Outcome"], [
    ["1. Foundations", "Requirements, literature survey, architecture, the first daemon and intent router", "Local AI core, router, security gate, VM image"],
    ["2. Desktop", "sway desktop, native app windows, the assistant as the home screen", "A real desktop driven by the assistant"],
    ["3. Safety", "Risk tiers, typed file operations, the kernel jail, taint and audit chain", "Kernel-enforced limits on every AI-run command"],
    ["4. Capabilities", "Plans, agent tasks, routines, automations, settings, health, apps", "Breadth of everyday tasks"],
    ["5. Local intelligence", "Dataset, distillation, LoRA training, GGUF export, local-first routing", "80.2% intent accuracy in 0.74 s on a CPU"],
    ["6. Distribution", "Gentoo live ISO, boot fixes, performance work in virtual machines", "A bootable, responsive release"],
    ["7. Evaluation", "Benchmarks, red team, end-to-end tasks, live journeys, hard cases", "Measured results and fixed failures"],
  ], [2.5, 5, 4]));
  add(H2("Tools Used"));
  add(table("Development tools", ["Purpose", "Tools"], [
    ["Languages", "Rust, JavaScript, Python, Bash"],
    ["Build", "Cargo, npm, Gentoo Portage, dracut, squashfs-tools, xorriso"],
    ["Models", "PyTorch, Hugging Face Transformers and PEFT, llama.cpp, ONNX Runtime"],
    ["Testing", "Cargo test, QEMU/KVM, VirtualBox, scripted VM test suites"],
    ["Collaboration", "Git and GitHub"],
  ], [3, 7]));
};
