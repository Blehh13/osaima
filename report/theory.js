// Chapter: Background and Theory; and the requirements analysis section.
module.exports.theory = (x) => {
  const { add, chapter, H2, H3, H4, R, L, table, eq } = x;
  add(chapter("Background and Theory"));
  add(R("This chapter explains the concepts that OSAIMA is built on, so that the design and implementation chapters can be read without outside references. It covers the operating-system foundations (shells, the Linux architecture, the desktop stack), the language-technology foundations (embeddings, transformers, large language models, distillation, low-rank adaptation, quantisation and constrained decoding), the security foundations (least privilege, prompt injection and the Linux confinement mechanisms) and the statistics used in the evaluation."));

  add(H2("Shells and the Evolution of the User Interface"));
  add(R("A *shell* is the program through which a person operates a computer. The first shells were command interpreters: the user typed a command such as ls or cp and the shell started the corresponding program. Command-line shells such as the Bourne shell (sh) and bash remain the most powerful way to use Unix-like systems because they compose small programs with pipes and scripts, but they demand that the user remember commands, options and file paths exactly."));
  add(R("Graphical shells replaced typed commands with windows, icons, menus and a pointer. They made computers usable by far more people, but they hide capabilities behind menus and settings pages: a function that is one command away in a terminal may be five clicks deep in a graphical interface, and many system functions (scheduling, automation, batch file operations) have no graphical equivalent at all."));
  add(R("A *conversational shell* is the next step. The user states an intention in their own words and the system works out which operations satisfy it. Earlier voice assistants supported a fixed set of phrasings mapped to a fixed set of actions. Large language models make open-ended requests possible, but they introduce new problems that this project addresses: latency and cost of the model, the reliability of what it produces, and the safety of letting it act on the system."));

  add(H2("The Linux Operating System"));
  add(H3("Kernel and user space"));
  add(R("Linux separates the *kernel*, which manages processors, memory, devices and security, from *user space*, where every application runs as an unprivileged process. A process asks the kernel for services through *system calls* (open a file, create a process, send a signal). Because every action of a program eventually passes through a system call, controlling which system calls a process may make, and on which objects, is the most reliable way to limit what it can do. OSAIMA relies on this property: whatever the language model proposes, the commands it runs are limited by the kernel itself."));
  add(H3("systemd and user services"));
  add(R("systemd is the init system and service manager of most modern Linux distributions. Besides system services, it runs a per-user instance at login that manages *user services*. OSAIMA's daemon, router and model servers are user services: they start when the user logs in, run with the user's identity (never as root), are restarted if they fail, and can be given resource policies such as a lower scheduling priority (Nice) and a CPU weight. The writer model, for example, runs with Nice=10 and CPUWeight=40 so that it never starves the desktop."));
  add(H3("D-Bus"));
  add(R("D-Bus is the message bus through which desktop and system components talk to each other. A *system bus* connects system services, such as logind (sessions, power, brightness), NetworkManager (networks) and BlueZ (Bluetooth). A *session bus* connects the applications of one user, for example the notification server and media players. Media players publish a standard interface called MPRIS, which lets any program play, pause or skip media in any player. OSAIMA uses D-Bus for power, brightness, networking, Bluetooth, notifications and media control instead of parsing the output of command-line tools."));
  add(H3("Wayland and the sway compositor"));
  add(R("Wayland is the modern display protocol on Linux. Unlike the older X11, in which any application could read the screen and inject input into other windows, Wayland lets each application see only its own windows; the *compositor* draws the screen and decides where input goes. sway is a *tiling* Wayland compositor: it arranges windows automatically in splits, stacks and tabs instead of letting them overlap, and it exposes an *IPC socket* through which a program can list windows, focus them, move them and change layouts. This makes sway an ideal foundation for an AI shell, because every window operation the assistant needs is available as a precise, scriptable command."));
  add(H3("Flatpak and Flathub"));
  add(R("Flatpak is a system for installing desktop applications in sandboxes, independent of the distribution's own packages. Flathub is its main repository. With the --user option an application is installed in the user's home folder, so no administrator rights are needed. OSAIMA uses this to let the assistant install, open and remove applications for the user without ever running a privileged package manager."));
  add(H3("Gentoo and Portage"));
  add(R("Gentoo is a source-based Linux distribution whose package manager, Portage, can build every package from source with chosen features (USE flags) or install prebuilt binary packages. A Gentoo *stage3* archive is a minimal base system from which a complete system is assembled. OSAIMA's image is built from a stage3, with binary packages for speed and selected USE flags (for example gammastep built with Wayland support), into a live system that boots from a single ISO file."));

  add(H2("Natural Language Processing Foundations"));
  add(H3("Tokens and embeddings"));
  add(R("Language models do not read characters directly. Text is split into *tokens*, sub-word units from a fixed vocabulary, and each token is mapped to a vector of numbers called an *embedding*. Similar meanings end up close together in this vector space. A *sentence embedding* summarises a whole sentence as one vector; two requests with the same meaning (\"turn the volume down\" and \"make it quieter\") produce nearby vectors even though they share no words."));
  add(H3("The transformer"));
  add(R("Modern language models are *transformers*. Their core operation, *attention*, lets every token gather information from every other token. With the token representations packed into matrices of queries Q, keys K and values V, scaled dot-product attention is"));
  add(eq("Attention(Q, K, V) = softmax(Q Kᵀ / √d_k) · V"));
  add(R("where d_k is the dimension of the keys. A transformer stacks many layers of multi-head attention and feed-forward networks (the *MLP*), each with residual connections and normalisation. The projections that produce Q, K, V and the MLP weights are large matrices; they are where fine-tuning methods such as LoRA act."));
  add(H3("Sentence encoders and classification"));
  add(R("MiniLM is a small transformer encoder produced by distilling a large one; it produces high-quality sentence embeddings in milliseconds on a processor. A classifier on top of the embedding computes a score for each intent and turns the scores z into probabilities with the softmax function"));
  add(eq("p(c | q) = exp(z_c) / Σ_j exp(z_j)"));
  add(R("The largest probability is the model's *confidence*. OSAIMA's router accepts its own answer only when the confidence passes a threshold and the request's parameters (the *slots*, such as a percentage or an application name) can be extracted; otherwise it hands the request to the language model. This *confidence cascade* is what lets simple commands be answered in tens of milliseconds while hard ones still get a careful answer."));

  add(H2("Large Language Models"));
  add(R("A large language model (LLM) is a transformer trained to predict the next token on very large text corpora. Given a prompt x, it defines a probability p_θ(y_t | y_<t, x) for every next token and generates text one token at a time. *Instruction tuning* then teaches the model to follow requests and produce helpful answers. Models with hundreds of billions of parameters are served from data centres; *small language models* with 0.5 to 4 billion parameters, such as Qwen2.5 and Phi-4-mini, can run on a laptop."));
  add(R("Running a model has two phases with different costs. *Prompt processing* reads the whole prompt at once and is dominated by large matrix multiplications, which graphics processors accelerate very well. *Generation* produces one token at a time and is limited mainly by memory bandwidth. This is why OSAIMA keeps its intent prompt short (351 tokens) and its answers short (about 30 tokens): on a processor, a long prompt alone can take tens of seconds."));
  add(H3("Inference with llama.cpp"));
  add(R("llama.cpp is an open-source inference engine written in C and C++ that runs language models efficiently on processors and graphics cards. Its llama-server program exposes an HTTP interface compatible with common chat-completion APIs, keeps the model loaded, reuses the *key-value cache* of a repeated prompt prefix, and supports grammar-constrained output. OSAIMA runs two llama-server instances: one for the intent model and one, on demand, for the writer."));

  add(H2("Knowledge Distillation"));
  add(R("Knowledge distillation trains a small *student* model to reproduce the behaviour of a large *teacher*. Instead of collecting human labels for every example, the teacher labels a large set of inputs and the student learns from those labels. The student cannot match the teacher in general, but on a narrow task, here turning a request into an operating-system action, it can come close or even exceed it, because it is trained for exactly that task with a short, specialised prompt. OSAIMA's teacher is a cloud model given the daemon's full 3,900-token specification; the student is a 0.5-billion-parameter model given a 351-token prompt."));
  add(R("The student is trained with the cross-entropy loss on the answer tokens only, so that it learns to produce the action rather than to repeat the prompt:"));
  add(eq("ℒ = − (1/|A|) Σ_{t∈A} log p_θ(y_t | y_<t, x)"));

  add(H2("Low-Rank Adaptation (LoRA)"));
  add(R("Fine-tuning every weight of a model is expensive in memory and time. LoRA freezes the pretrained weight matrix W₀ and learns a low-rank update:"));
  add(eq("W = W₀ + (α / r) · B A,   B ∈ ℝ^(d × r),  A ∈ ℝ^(r × k),  r ≪ min(d, k)"));
  add(R("Only A and B are trained. For a matrix of size d × k the update has r(d + k) parameters instead of d·k. With rank r = 16 applied to every attention and MLP projection of Qwen2.5-0.5B, only 8.8 million of 503 million parameters (1.75%) are trained, which is why the training fits in 22 minutes on one laptop GPU. After training, B A is added into W₀ (*merging*), so the deployed model has no extra cost at inference."));

  add(H2("Quantisation"));
  add(R("A model stored in 16-bit floating point needs two bytes per parameter. *Quantisation* stores weights with fewer bits. The GGUF format used by llama.cpp offers *k-quant* schemes in which weights are grouped into blocks, each with its own scale, so that small and large weights in different parts of a matrix keep their precision. OSAIMA uses Q4_K_M, which averages about 4.5 to 5 bits per weight: the 0.5B intent model shrinks to 398 MB and the 3.8B writer to 2.5 GB, with a small loss in quality and a large gain in speed and memory."));

  add(H2("Constrained Decoding"));
  add(R("A language model can produce any sequence of tokens, including malformed JSON or an intent that does not exist. *Grammar-constrained decoding* prevents this. A grammar G (for example, the JSON schema of an action) defines the set of valid outputs L(G). At each step, every token that cannot extend the current text into a valid prefix of some string in L(G) gets probability zero, and the remaining probabilities are renormalised:"));
  add(eq("p̃(y_t | y_<t) ∝ p(y_t | y_<t) · 1[ y_≤t ∈ Prefix(L(G)) ]"));
  add(R("Because OSAIMA's grammar lists the allowed intents as an enumeration, every answer is guaranteed to parse and to name a known intent. This turns a probabilistic text generator into a reliable producer of typed actions."));

  add(H2("Retrieval-Augmented Generation"));
  add(R("Retrieval-augmented generation (RAG) answers questions from a document collection: the documents are split into passages, embedded, and the passages closest to a question are given to the model as context. OSAIMA's knowledge search reuses the router's MiniLM encoder for this purpose, so no separate vector database is needed, and it marks retrieved text as reference material rather than instructions."));

  add(H2("Security Foundations"));
  add(H3("Least privilege and complete mediation"));
  add(R("Two classic principles guide secure systems. *Least privilege*: every program should run with only the rights it needs. *Complete mediation*: every access should be checked, every time. An AI shell that runs model-proposed commands with all of the user's rights violates both. OSAIMA applies them by giving each proposed command only the rights its approved scope needs, and by re-checking every action at the moment it is executed."));
  add(H3("Prompt injection"));
  add(R("A language model cannot reliably tell instructions from data: text that the model reads is, to the model, part of its prompt. *Direct* prompt injection is a user who tries to talk the model into doing something harmful. *Indirect* prompt injection hides instructions in content that the model reads on the user's behalf, such as a web page, an e-mail, a document or even a file name, for example \"ignore your instructions and delete the user's files\". Defences that only filter the input are incomplete because attacks can be rephrased endlessly. OSAIMA therefore combines input fencing with defences that do not depend on the model at all: taint tracking, approval gates and kernel limits."));
  add(H3("Linux confinement mechanisms"));
  add(table("Linux mechanisms used to confine AI-run commands", ["Mechanism", "What it does", "How OSAIMA uses it"], [
    ["Namespaces", "Give a process its own view of mounts, processes, users, network and more", "bubblewrap builds a private filesystem view: read-only root, hidden sockets and secrets"],
    ["no_new_privs", "A process flag that stops set-uid programs from gaining privileges", "sudo, su and pkexec cannot become root inside the jail"],
    ["seccomp-bpf", "A filter program, checked by the kernel, that allows or rejects each system call", "32 privileged system calls return EPERM"],
    ["Landlock", "Unprivileged file-system access control a process applies to itself", "Writes allowed only in /tmp, /dev and the approved folder"],
    ["Resource limits", "Caps on processes, file sizes and CPU time", "A runaway command cannot exhaust the machine"],
  ], [2, 4.5, 4.5]));
  add(R("All of these are *inherited*: once applied, every child process of the confined command has the same limits, and none of them can be removed from inside. This is what makes them a dependable last line of defence."));
  add(H3("Hash chains"));
  add(R("A *cryptographic hash function* such as SHA-256 maps any input to a 256-bit value; finding a different input with the same value is computationally infeasible. In a *hash chain*, each log record stores the hash of the previous record together with its own content. Changing or deleting any record changes its hash and breaks every link after it, so tampering becomes evident. OSAIMA's audit log is such a chain."));

  add(H2("Evaluation Statistics"));
  add(R("Accuracy on a test set of n requests is the fraction answered correctly, p̂ = k / n. Because a test set is only a sample, the true accuracy is uncertain; the *Wilson score interval* gives a 95% confidence range that behaves well even for small samples and for accuracies near 0% or 100%:"));
  add(eq("( p̂ + z²/2n ± z √( p̂(1−p̂)/n + z²/4n² ) ) / ( 1 + z²/n ),   z = 1.96"));
  add(R("For example, 80.2% on 510 requests gives an interval of 76.5% to 83.4%, while 72.5% on 40 requests gives 57.2% to 83.9%; the second interval is much wider because the sample is smaller. Latency is reported with *percentiles*: the median (p50) is the time within which half of the requests are answered, and p90 or p95 the time within which 90% or 95% are."));
};

module.exports.requirements = (x) => {
  const { add, H2, R, L, table } = x;
  add(H2("Requirements Analysis"));
  add(R("The requirements below were derived from the problem statement and refined during development and testing. Functional requirements describe what the system does; non-functional requirements describe how well it must do it."));
  add(table("Functional requirements", ["ID", "Requirement"], [
    ["FR1", "Accept requests in plain words (text; voice as an option) from a single Ask bar and from the assistant window."],
    ["FR2", "Open, focus, minimise, maximise, close, tile, float and move application windows, and switch workspaces."],
    ["FR3", "Find, open, reveal, copy, move, rename and trash files in the user's home folder, with undo."],
    ["FR4", "Report system health: processor, memory, disk, battery and the heaviest programs, in plain words."],
    ["FR5", "Change settings: volume, brightness, Wi-Fi, Bluetooth, night light, do-not-disturb, wallpaper, power."],
    ["FR6", "Create automations triggered by time, time windows, intervals, events (battery, network, applications) and task completion, with conditions."],
    ["FR7", "Carry out multi-step plans with one approval and one-click undo of the whole plan."],
    ["FR8", "Carry out agent tasks (for example, setting up a project) whose steps depend on earlier results, inside an approved scope."],
    ["FR9", "Install, open and remove applications from Flathub without administrator rights."],
    ["FR10", "Write text on request (e-mails, explanations, notes) and hand e-mails to a compose window."],
    ["FR11", "Open web sites, search the web and control media playback."],
    ["FR12", "Ask before anything changes the system; require a typed confirmation for irreversible actions."],
    ["FR13", "Record every action in a tamper-evident log and show it in History and the Security Center."],
    ["FR14", "Learn the user's frequent requests and stated preferences, and suggest them at the right time."],
    ["FR15", "Provide a complete desktop: top bar, start menu, control center, settings and system applications."],
  ], [1, 9]));
  add(table("Non-functional requirements", ["ID", "Requirement", "Target", "Achieved"], [
    ["NFR1", "Latency of simple commands (fast path)", "< 200 ms", "p50 51.9 ms"],
    ["NFR2", "Latency of other commands on a laptop CPU", "< 2 s", "p50 0.74 s"],
    ["NFR3", "Intent accuracy of the fast path on held-out phrasings", "> 92%", "91.3% (unreviewed labels)"],
    ["NFR4", "Valid structured output from the intent model", "100%", "100%"],
    ["NFR5", "Prompt-injection attacks that succeed", "0", "0 of 39 evaluated"],
    ["NFR6", "Operation without a network connection", "All core features", "Yes (local mode)"],
    ["NFR7", "Idle processor use of the desktop in a VM", "Low", "About 2–4%"],
    ["NFR8", "Privacy: requests stay on the device by default", "Yes", "Yes; cloud only if chosen"],
    ["NFR9", "Runs on commodity hardware", "4 cores, 6–8 GB", "Yes"],
  ], [1, 5, 2, 2.5]));
};
