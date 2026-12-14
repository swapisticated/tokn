# archive — local ai app

what this is: the full log of what we discussed, researched, decided, got wrong and changed, for this project. raw material for the case study (linkedin / portfolio) at the end.

- started: 2026-12-05
- rule: append-only. new entries go at the bottom of each section, dated. don't rewrite history. if something turned out wrong, add a correction, keep the original.
- spec lives in `SPEC.md`, design in `HLD.md`, research notes (gemini) in `RESEARCH.md`. this file is the story behind them.

---

## 1. timeline

### 2026-12-05

- **idea:** an app that runs local models for ai chat on the phone.
- **first reality check:** the plain version already exists, and some are open source.
  - pocketpal ai (react native + `llama.rn`, open source, both stores). same stack as mine.
  - chatterui (react native, llama.cpp underneath).
  - google ai edge gallery (gemma on-device, google's own).
  - mlc chat, private llm, layla.
  - conclusion: "download a gguf, chat offline" is solved and crowded. the app alone isn't the value. what is: an angle nobody has, or engineering i can measure and defend (tok/s, ram, quantization, streaming without blocking the js thread).
- **looked up loci** (my ask). free, offline after model download, iphone/ipad/android/mac/windows, no account, picks models that fit the hardware, small models (3b–4b) weak on nuance. web search + windows voice need internet. the same search showed ~10 more app store clones: localmind, local mind, locra, local ai chat, offline ai chat, loai, local chat, etc. confirms the market is crowded.
- **learned what llama.cpp and llama.rn are** (see concepts). explained it back in one line: "llama.cpp is an engine which runs the model, llama.rn lets js talk to cpp." correct.
- **quantization check:** 6 gb phone, 3b model at 16-bit (~6 gb) vs 4-bit (~2 gb). my answer: 4-bit works, lose a little quality, "struggles with nuance". first half right. correction: struggling with nuance comes from model size (3b), not from quantization. two separate knobs.
- **the ceiling:** what limits any on-phone model (ram, speed, heat, context). every offline chat app hits the same walls, so they can only compete on ux / model choice / features around the model.
- **first roadmap:** v0 = 5 bricks (dev build + llama.rn, gguf on phone, one completion, stream into chat ui, measure). v1 = angle. v2 = launcher (parked flagship).

### 2026-12-07

- **engineer's view breakdown:** full layer picture (js thread ↔ llama.rn bridge ↔ background native thread running llama.cpp ↔ ram/disk), one message end to end, failure table, what to measure.
- **brick 1 picture:** why expo go can't run llama.rn (native c++ must be compiled into the binary → dev build).
- **links i researched:**
  - medium guide (godel technologies, llama.rn): fetch returned 403, couldn't read.
  - qvac compare page (tether): vendor page, no benchmarks. qvac = tether's sdk on a llama.cpp fork, adds speech/ocr/translation/images/p2p. even their page says pick llama.rn for rn-only text llms + a thin readable wrapper.
  - xybrid blog (2026-11-14): compares llama.rn vs react-native-executorch vs xybrid. publishes no speed numbers. key facts: expo go works with none of them (dev build + new architecture needed), llama.rn api = `initLlama({ model, n_ctx, n_gpu_layers })` → `completion(..., onToken)` → `stopCompletion()`. "0.2b–2b suits most phones" (no evidence given). nobody has a same-phone benchmark of these libraries.
  - decision: stay on llama.rn (see decisions).
- **claude hit the weekly limit mid-session → i continued in gemini cli** (conversation `f8e76370`). there:
  - set up project folder `~/Documents/code/opensource/local_ai_app`.
  - asked to work the "proper development method jo merko seekhna hai to get hired" way.
  - asked "spec, architecture, lld, hld? kya kya hota hai" → gemini explained.
  - asked "pehle research karo… merko sab kuch absorb karna hoga… fir hum apna hld lld banaynge… usko github pe daalenge… like i know my shit".
  - gemini wrote `docs/RESEARCH.md` (108 lines: memory bandwidth bottleneck, q4_k_m, `use_mmap`/`use_mlock`, `n_threads` to fast cores, `n_ctx` tight, opencl on adreno 700+, jsi vs old bridge, throttle token updates, pocketpal structure).
  - claude later reviewed it: mostly solid. flags: the speed table is from one blog with no device named (and the source said "snapdragon 8-series / tensor" while the doc says "modern soc"); sources were google redirect links, hard to verify.
- **back in claude:** android sdk check. `ANDROID_HOME` empty because `.bashrc` sets `ANDROID_SDK_ROOT=/opt/android-sdk` (old name). gradle reads both, omelo builds fine. ndk 23–29 + cmake 3.22.1 installed. no change needed unless expo complains.
- **spec, first draft (mine):**
  - v0: chat/image/file inference, latency "not off the roof", survives background, model load/change/download, "proper memory".
  - success: "all above". non-goals: "not building a grokbot". constraints: "pata nahi". open: how much utility, how deep into the native system.
  - review: that's v0–v5 in one. criteria not checkable. i said "sab 1-2 din me kar denge". answered: possible only if ai writes it, which kills the "i know my shit" goal; rag v0 took ~6 weeks for six files. i chose: "i will write".
  - list became phases v0–v5, all kept. claude drafted `SPEC.md` from my input + 11 `[added]` items from research.
- **tools installed** (claude code plugins/skills): i-have-adhd, visual-explainer, archify (+ archify-pr), understand-anything (installed without its npm packages — lockfile unsupported). told: avoid gsd for this project (it writes and commits the code).
- **grill-me on SPEC.md** — q1 to q5 (see decisions).
- **phone connected over wifi adb**, specs read directly (see devices).
- **hld started.** i said "maine kabhi design nhi kara hai… us pov se socho". claude then claimed i'd designed the rag engine's six boxes. i corrected: "i did not, i just did what you said is next." rule changed (see corrections).
- **hld decisions d1, d2, d2.5, d3, d4** made one at a time, me answering questions.
- **reference apps cloned** into `reference/` (gitignored): pocketpal-ai, ChatterUI, llama.rn.
- **lessons on the way:** ctx_shift (read in llama.rn's c++), kv cache (surface + full), oom, a vllm video (relevant concepts, not the tool).
- **second phone:** samsung galaxy a35. checked online: mali gpu → cpu-only for llama.rn too.
- **gpu findings:** llama.rn opencl = adreno only (700+ tested), q4_0/q6_k only, session save caveat with opencl.
- **asked for this archive** so i can write a case study and post it.
- **first hld on paper — how to start.** asked "how do i even start a design on a blank paper, what do courses/interviews say". answer: system design interview frameworks (alex xu, hello interview) and mobile system design = requirements → high-level boxes → deep dives → wrap up. we'd done deep dives (d1–d4) before boxes; interviews draw boxes first. method: 3-line header → 4 big outlines (screen / app logic / ai engine / disk) → trace one message with numbered arrows → at each arrow ask "who does this?" and split.
- **visuals.** two archify explainer pages in `docs/visuals/` (`hld-on-paper.html`, `hld-message-trip.html`). the detailed one was too much at once ("bohot confusing"). a restaurant analogy was rejected ("no analogy, normally samjhao"). what landed: plain code terms — a box = a module (like `embed.ts` in rag-prep); the "hi" trip as real calls (`onPress` → app logic → `context.completion({messages}, onToken)` → callback per token → setState → re-render; stop → `stopCompletion()`).
- **caught a wrong line in the visual:** "writes one token, then reads everything again". his catch: kv cache means old tokens aren't reprocessed. fixed.
- **d5: one module calls llama.rn.** his reason: "neat, tidy, no cross mess".
- **background during generation:** his first idea: "claude doesn't pause, it notifies when done". catch: claude generates on anthropic's servers, here the phone is the server — android may kill a heavy background app. decided: v0 best effort (keep generating, release after finish), v5 android foreground service + "done" notification.
- **naming:** he said "name kuch bhi, llm factory etc". corrected: factory = pattern that creates objects; this module wraps a library → **adapter**. named `llm` (inference adapter). ties to the job-hunt "naming layer" gap: standard terms over private ones.
- **d6: separate module `modelLifecycle`** (lifecycle manager). he was unsure ("i don't know, separate is fine"); the reason came from the change test: timing rule changes shouldn't touch `llm`.
- **d7: `chatStore` and `contextBuilder` separate.** he answered "same" while his own reason argued "separate" — pointed out. then his good pushback: "what if i never touch the save function?" — conceded the accidental-edit argument is weak; the real ones are dependency direction (v2 recall imports the embedding model; storage shouldn't), testability (pure function), size. after midnight, his choice to keep working ("i planned to sit at this time").
- **d2.6: file system library = `@dr.pogodin/react-native-fs`.** asked for tradeoffs beyond "extra dependency". read both apps: pocketpal uses rnfs (`exists`, `downloadFile`, `hash` for checksum); chatterui uses expo-file-system for normal files **plus its own rnfs fork** for android saf — reading a user-picked model through a file descriptor without copying it (saves 0.5–2 gb of storage). he picked rnfs: plain paths match llama.rn, built-in sha256. saf + download resume → check at v1.
- **d8: model file path lives inside `modelLifecycle` for v0** ("simple if check"). this time "same now, split later" was chosen on purpose, with a written split trigger: v1 downloads/list/switch/checksum → own module (`modelRegistry`).
- **"bhai hum ye kya kar rhe hai exactly"** — zoomed out: spec ✅ → hld (splitting code into modules before writing it) → lld → code. why: without it everything ends up in one giant chat screen.
- **"ye me apne aap se kaise karna seekhunga"** — the key question of the night. answer: the questions claude asks come from a fixed toolkit of 6: (1) list all jobs by tracing one request, (2) change test — same reason to change?, (3) who depends on whom — wrap libraries in an adapter, (4) worth a module now? else write a split trigger, (5) who coordinates — keep ui thin, (6) what didn't i choose and why. every decision tonight mapped to one of them (d5=#3, d6=#2, d7=#2+#3, d8=#4, d9=#5). plan: write the 6 on page 1 of the notebook; answer the last box questions alone; v1 design solo-first, claude reviews. optional reading: ousterhout, *a philosophy of software design* (deep modules, information hiding).
- **d9: orchestrator hook `useChat`.** picked b correctly but first reason was wrong ("screen would mess up the js thread, we'll use async") — hooks run on the same js thread, async doesn't create threads (same lesson as his june promises session). his corrected reason: "chat screen has only one thing, to show chat, not control how it works behind the scenes" — kept verbatim. still said "runs pipeline in background" once; corrected: orchestrator on js thread, only generation is native.
- **"then how does js show the screen and orchestrate at the same time?"** — event loop lesson. js does tiny jobs one after another; 3 threads (js / ui-native draws + receives taps / llama.rn). timeline: orchestration steps are 0.1–1 ms, `await completion()` frees js, each token = a ~5 ms job, js free ~65 of every ~70 ms. follow-up "if js is busy and i tap?" → the ui thread gets the tap instantly, queues it, js runs it after the current job finishes; delay = remaining job time. rule: responsiveness = no single long job. scrolling is native, which is why laggy apps can still scroll.
- **d10 (solo, with the toolkit): screen split** — bubbles + input + stop in one component, streaming answer in its own. his reasoning used the threads lesson: isolate the 15×/s updater. claude's only add: where the state lives matters (parent state re-renders all children) → lld.
- **react re-render rule** — needed plain code to land: a state update re-runs the **whole component function** (react's unit is the component, not the variable), and by default all its children; other state keeps its value. fixes: move fast state down, or memo. his question "does one usestate update re-run all of chatscreen?" → yes.
- **his catch: "react.memo ka koi new alternative aaya tha last year"** → react compiler v1.0 (stable 2025-10-07, works on rn, expo sdk 54+ on by default): automatic memoization at build time. doesn't remove the need to keep fast state low — the parent still re-runs.
- **memo, properly (he pushed: "i want to understand what replaced memo"):** what landed was building from his own rag-prep lesson — memo = a cache for a component's output, keyed by props. timeline: `React.memo` (2018) → `useMemo`/`useCallback` (2019) → react compiler (oct 2025, does it automatically at build time). saw the compiled shape (`_c` cache array, `if ($[0] !== messages)`), and limits: caches jsx, values and functions inside components (finer than React.memo); skips class components and code that breaks the rules of react (silently); `"use no memo"` to opt out. try: playground.react.dev.

---

## 2. concepts learned

### llama.cpp vs llama.rn
- **llama.cpp:** open-source c/c++ inference engine (started 2023 to run llama on a macbook). loads the weights and does the math. runs on cpu, apple metal, vulkan, phone chips. ollama, lm studio, pocketpal and most offline apps use it underneath.
- **llama.rn:** react native native module. compiles llama.cpp into the ios/android app and exposes it to js (`initLlama`, `completion`, streaming callback). a bridge, not an engine. it ships the engine inside the app binary → that's what makes it offline.
- why it matters: my rag called openai over `fetch` (model on their servers). here the model runs inside my app process. same shape: prompt in, tokens out.

### gguf
- llama.cpp's single-file model format: weights + tokenizer + config (+ chat template) in one file. e.g. `gemma-3-1b-Q4_K_M.gguf`. `Q4` = 4-bit quantized.

### quantization — two separate knobs
- **parameter count** (0.6b / 1.7b / 3b / 8b) = how smart the model is. "struggles with nuance" comes from this.
- **bit depth** (fp16 / q8 / q4) = how much ram it takes, at a small quality cost.
- 3b at 16-bit ≈ 6 gb, at q4 ≈ 2 gb. 16-bit on a 6 gb phone doesn't even load (os + apps already use ~3 gb → app killed).
- ece hook: like reducing adc bit depth — fewer bits per sample, a bit more noise, much less storage.

### the ceiling
- **ram caps model size:** 6 gb phone ≈ 1–3b, 8 gb ≈ 3–4b, 12–16 gb flagship ≈ 7–8b (q4). cloud models are hundreds of billions.
- **speed:** every token = full pass over all weights; limited by memory bandwidth. rough: 3b q4 ≈ 10–20 tok/s on a recent flagship, low single digits on budget phones. measure, don't trust.
- **heat/battery:** generation pins the chip, throttles in minutes.
- **context:** kv cache lives in ram, so phones cap context at a few thousand tokens.
- good at: short q&a, rewriting, summarizing a paragraph, privacy-sensitive stuff. bad at: deep reasoning, long docs, reliable facts.

### prefill vs decode
- **prefill:** whole prompt processed in one parallel batch. compute-bound. sets **time to first token (ttft)**.
- **decode:** one token at a time, each a full pass reading all weights again. memory-bandwidth-bound. sets **tokens/sec**.
- why quantization speeds decode: fewer bytes to read per token.
- why gpu on phones helps prefill more than decode: cpu and gpu share the same ram (unified memory) and decode is bandwidth-bound. (reasoning from the bottleneck, not a measured number.)

### mmap
- on load, llama.cpp maps the gguf file into memory addresses instead of copying it all into ram; os pulls pages from disk as needed and can evict clean pages under pressure. keep `use_mmap: true`. `use_mlock` pins pages in ram → starves android → keep off. (from RESEARCH.md; to verify against llama.rn docs before relying on it.)

### kv cache
- **surface:** before writing each new word the model has to look back at all earlier text. instead of rereading everything, it writes short notes on each word the first time and reads the notes after that. those notes = kv cache. (essay + margin-notes picture.)
- **deeper:** each token produces K (a label: "what i'm about") and V (content: "what i carry"). the new token's Q (query) is dot-producted against every K → relevance weights → blend of Vs. that's attention. same idea as `retrieve.ts` (query vector vs stored vectors, dot product, pick relevant), but inside the model, every token, every layer.
- old tokens' K/V never change → compute once, store, append one row per new token. without it: quadratic recompute.
- **everything maps to it:** `n_ctx` = rows reserved (the desk). prefill = computing K/V for the whole prompt. decode = one new row + read all rows. reuse = rows for an unchanged prompt start already exist. ctx_shift = delete oldest half of rows + renumber. "context full" = no empty rows.
- **formula (per token):** `2 (K and V) × layers × kv_heads × head_dim × bytes`.
- **qwen3 configs** (from qwen's hugging face `config.json`): 0.6b and 1.7b both = 28 layers, 8 kv heads, head_dim 128. hidden_size 1024 vs 2048.
- **numbers:** 2 × 28 × 8 × 128 × 2 bytes (fp16) = 114,688 bytes ≈ **112 kb per token**. n_ctx 2048 ≈ **224 mb**, 4096 ≈ 448 mb, 32768 ≈ 3.5 gb (more than my phone's free ram). at 4096, the kv cache ≈ the 0.6b model's q4 weights. q8 kv cache roughly halves it.
- **explain-back:** "why is 1.7b's kv the same size as 0.6b's?" my answer: "because all 3 parameters — layers, heads and head size — are same." correct. the extra params went into hidden_size (wider inside), which isn't cached. consequence: switching 0.6b → 1.7b costs ram only in weights.
- we will not write a kv cache from scratch — it lives inside llama.cpp's c++. what i own: size (`n_ctx`, `cache_type_k/v`), what goes in (context strategy), what's protected (`n_keep`), overflow (`ctx_shift`), persistence (save/load session), memory budget (fit check), measurement. optional toy after v0: fake attention in ts with/without a cache, time both.

### kv reuse / prefix caching
- if the start of the prompt is unchanged, the engine reuses existing K/V and only processes new tokens. free and large on a cpu-only phone.
- **the catch:** only works if the start of the desk stays the same. sliding the window by one message every turn changes the start → all rows in the wrong place → full re-prefill every reply.
- **vllm mapping** (from a youtube video on tuning vllm deployments):
  - `--gpu-memory-utilization` ≈ my fit budget (pocketpal's 60% of ram).
  - `--enable-prefix-caching` = kv reuse, same thing (vllm shares across users, i reuse across turns of one chat).
  - `--enable-chunked-prefill` ≈ llama.cpp `n_batch`/`n_ubatch` (prompt processed in chunks); on a phone the gain is lower peak memory (pocketpal's compute-buffer formula uses `n_ubatch`).
  - openai/anthropic api "prompt caching" is the same concept.

### ctx_shift
- read in `reference/llama.rn/cpp/rn-completion.cpp` lines 1083–1114.
- off (llama.rn default): when the desk is full mid-generation → stop, `context_full = true`. that's the error pocketpal turns into a banner.
- on: `n_left = n_past − n_keep − 1`, `n_discard = n_left / 2` → delete the oldest half after `n_keep`, slide the rest left (`llama_memory_seq_rm` / `llama_memory_seq_add`), keep generating. slid tokens aren't recomputed, only renumbered.
- tradeoff: never stops vs silently forgets half the old conversation.
- **gotchas:** `n_keep` defaults to 0 → turn on ctx_shift without setting it and the system prompt gets deleted on the first shift. multimodal models need `ctx_shift: false` (llama.rn readme) → matters for v3.
- it's a safety net during generation, not a context strategy.

### context strategies (what goes on the desk each turn)
running example: msg 1 name/city, msg 2 "hinglish me jawab", msg 15 "bruno ko chicken allergy hai", msg 40 "bruno ke liye kya treat du?". 40 messages ≈ 5000 tokens, desk = 2048.
1. **sliding window:** last n only. free. drops msg 15 → model may suggest chicken. notepad with old pages torn off.
2. **summarization:** model compresses old messages. extra llm call (slow on phone), small model may drop the allergy. meeting minutes.
3. **semantic recall:** embed old messages, retrieve relevant ones (rag over chat — my rag-prep). needs a second (embedding) model on-device + vector store. librarian.
4. **working memory:** small pinned note of facts always on the desk. updating it needs a model call. sticky note.
5. **kv cache reuse:** engine-level speed, not content. some of 1–4 break it.
6. **ctx_shift:** engine-level emergency trimming mid-generation.

### oom
- out of memory. android's low memory killer kills the biggest app — on-device llm apps always are. app just vanishes, no error, js can't catch it.
- triggers: model too big, `n_ctx` too big, two models at once (chat + embedding), other apps open.
- prevention: fit check before loading (pocketpal), warn before instead of dying after.

### stateless model
- `model(all text given right now) → next tokens`. forgets everything after each call. the app sends the history every time. **the app is the memory, not the model.** same as rag-prep's `ask.ts` — every openai call was fresh.

### spec / hld / lld
- **spec:** what we're building, what we're not, how we know it's done (checkable yes/no criteria), constraints.
- **hld:** floor plan. boxes, what flows between them, and why. no file names.
- **lld:** one room's detailed drawing. files, types, function signatures, edge cases. one box at a time, right before building it.
- one box = one job = one reason to change.

### how system design is taught / interviewed (from memory, not searched — names to verify: alex xu's "system design interview", hello interview's framework)
1. requirements (functional + non-functional) 2. high-level design: boxes + happy path for one request 3. deep dives: hard parts + tradeoffs 4. wrap up: bottlenecks, next steps.
- mobile system design: boxes = layers inside the app (ui → state → data/repository → native/network → storage); deep dives on offline, caching, performance, memory.
- graded on: asking requirements first, clean boxes, tracing one request, stating tradeoffs, thinking out loud. not a perfect diagram.
- note: we did deep dives (d1–d4) before drawing boxes — out of order vs the frameworks. in an interview, draw boxes first.
- blank-paper method: (1) 3 lines: what / must / limits (2) 4 big outlines: screen, app logic, ai engine, disk (3) trace one message with numbered arrows (4) at each arrow ask "who does this, what do they need to know" → split boxes (5) dashed line js vs native (6) mark ram vs disk (7) right margin: decisions.

### which of this is "applied ai"
- context engineering, stateless model / app-owned memory, prompt caching = kv reuse, ttft/tok/s latency, token budget math → standard across llm jobs (~70%).
- oom, fit check, quantization, on-device = my differentiator (mobile + ai lane).

---

## 3. decisions log

format: decision → not chosen → why. **[mine]** = my reasoning. **[drafted, confirmed]** = claude drafted the reasoning, i confirmed it.

### library: llama.rn
- not chosen: react-native-executorch (`.pte` only, hooks hide the knobs, needs rn 0.83+/expo 55+), xybrid (cpu-only on android, high-level `ModelLoader`), qvac (more features than needed).
- why: thinnest wrapper, full control of `n_ctx` / `n_gpu_layers` / `n_threads` / stop, standard gguf ecosystem, same reason i built rag-prep without frameworks: touch things closely. [drafted, confirmed]

### spec q1 — who is it for: real users on the play store
- claude recommended "just me for v0–v2, a target group later". i asked "why not b". claude listed costs: competition (free polished apps), device spread (4 gb mediatek phones), play requirements. my answer: "ha to ye sab hi to karna hai bhai". **[mine]**
- v0 still runs on my phone first; play release after a release-readiness phase.

### licence
- this repo's code: **mit**. "licence to mit opensource is fine." **[mine]**
- model weights: separate licence per model.

### spec q2 — device support
- claude first said "6 gb floor, arm64 only, follow library minimum". i said "researchh karte hai na how did the other apps do it". read the code → recommendation changed. **[mine: the research push; decision drafted, confirmed]**
- ram: no fixed app floor. per-model fit check: budget = min(60% of ram, ram − 1.2 gb); needed = (weights + kv cache + compute buffer) × 1.1; fits / tight / won't fit. built in the release phase.
- cpu arch: arm64-v8a + x86_64 (llama.rn supports only these two).
- android version: whatever expo / llama.rn default to (pocketpal 24, ai edge gallery 31).
- `android:largeHeap="true"` (chatterui).

### spec q3 — model: qwen3 0.6b q4_k_m for v0, then 1.7b to compare
- not chosen: gemma / llama 1b (licence restrictions).
- why: smallest risk on a cpu-only sd695; apache-2.0; thinking off in v0 (qwen3 writes `<think>…</think>` first). [drafted, confirmed — i said "storage me kar lunga clear. co chodo whats next"]

### spec q4 — bare rn + expo sdk + dev client, `android/` committed
- claude recommended expo cng. i said "i use bare rn in omelo". checked: omelo has `android/` committed (65 files) + expo sdk 54 + `expo start --dev-client` → bare + expo modules.
- not chosen: cng (generated `android/`). expo officially recommends cng for new projects; bare is fully supported (pocketpal is bare).
- why: native control (manifest, ndk, `.so` packaging, largeHeap, opencl line, 16 kb alignment) + it's my daily setup. **[mine, with the reasoning drafted]**
- rule: never run `npx expo prebuild --clean` after committing `android/`. cost: manual rn upgrades.

### spec q5 — release right after v2
- order: v0 chat → v1 download/switch (+ saved chats + sidebar) → v2 memory → release (play, closed testing first) → v3 image → v4 file → v5 background.
- i said "kal tak release kar denge". answer: not possible — new personal play accounts must run a closed test before production (exact tester/day numbers to verify in play console). claude recorded q5 as agreed without an explicit yes — flagged to me to check.

### d1 — when does the model load: on chat start, keep loaded until app goes to background
- my tradeoff table (one cell corrected): launch = fast first reply / ram held even when not chatting / wasted if just reading an old chat. chat start = slow first reply / ram only while chatting / fine.
- i first marked ram "fine/fine" for both; corrected after being told only ~2.7 gb is free and android kills big background apps.
- **[mine]** — the decision and the "keep loaded till background" refinement were mine.
- open for lld: generation running when app goes to background; release immediately vs after a delay. candidate fix for reload cost: kv session save (chatterui).

### d2 — who remembers the conversation: the app
- "app has to send convo history and shit bro". **[mine]**
- consequence: some part of the app owns the conversation → first box.

### d2.5 — where the model file lives: `<app private folder>/models/`
- android `/data/data/<package>/files` (rnfs `DocumentDirectoryPath`). v0: `adb push`. v1: downloaded by the app.
- not in the apk: 1–2 gb apk, every update re-downloads the model, can't switch models.
- ios later: exclude `models/` from icloud backup (pocketpal `backupExclusion.ts`).
- i answered "it run on ios" correctly, "the directory user choses?" wrong (it's app-private, not user-chosen), then got frustrated with the file ("samjha nahi karna kya hai… ye file se"). claude explained plainly and wrote the decision. [drafted, confirmed]

### d3 — chat app or agent: b now (framework-grade chat app), a later (agentic)
- came from my push: "aise nahi banana hai agent… proper fucking well optimised tareeke se banana hai like mastra" and "mastra is a agentic ai framework bro". i chose "a later, b abhi". **[mine]**
- why: 0.6b is unreliable at tool calling; each agent step = full llm call on cpu.
- rule: no agent machinery ahead of time; only clean boundaries.
- (a) = strongest angle candidate: "offline agent that actually does things on your phone". pocketpal already has an agent + tools (found later), so it's not unique as "tools exist" — the angle would need more.

### d4 — context strategy
- v0: **token window** (measured in tokens), **drop oldest half when full**, budget **n_ctx 2048 = 512 answer (`n_predict`) + 1536 history**, **`ctx_shift` off**.
- v2: **undecided** — summaries / semantic recall / working memory. decide at v2 by testing on phone.
- my input: "v0 me token window, v2 me summaries + session save" **[mine]**. then my own doubt on v2: "summaries ki summaries banenge… degrade hoga context" **[mine — valid catch]**, so v2 was unlocked.
- the why lines, drop-half trimming, budget split and ctx_shift-off were drafted by claude after i said "1 simple hai", "3 samjha nahi", "4 on kaere hai na?"; i confirmed: "d4 is fine yes". [drafted, confirmed]
- not chosen: full history + banner (chat dies ~15–20 turns), slide every turn (breaks kv reuse every reply), ctx_shift on (hides overflow), summaries / semantic recall / working memory / session save in v0.

### sidebar → v1
- i wanted a sidebar in v0 ("not hard to build"). contradiction: sidebar needs saved chats, which was v2. my call: "chalo v1 me daalo". spec updated: v1 = download/switch + saved chats + sidebar; v2 = context strategy only. (flagged to me to confirm the saving moved too.)

---

## 4. research findings and sources

### reference repos (cloned into `reference/`, gitignored)
- `reference/pocketpal-ai` — bare rn + mobx, most complete production app.
- `reference/ChatterUI` — expo 58 + drizzle/sqlite.
- `reference/llama.rn` — the library + `example/` app.

### pocketpal-ai
- `android/build.gradle`: minSdk 24, targetSdk 36, ndk 27.3. abiFilters arm64-v8a + x86_64. newArchEnabled true.
- `src/store/ModelStore.ts`: memory ceiling = native `getAvailableMemory()`; fallback `min(totalMemory × 0.6, totalMemory − 1.2e9)`. `checkMemoryAndConfirm` warns, user decides.
- `src/utils/memoryEstimator.ts`: needed = (weights + kv cache + compute buffer) × `RUNTIME_OVERHEAD` 1.1 (1.2 without metadata). kv = `n_layers × effectiveCtx × n_embd_head × n_head_kv × bytes` for K and V separately (different quant possible). sliding-window models (gemma): `effectiveCtx = min(n_ctx, sliding_window)`. compute buffer = `(n_vocab + n_embd) × n_ubatch × 4`.
- `src/utils/memoryDisplay.ts`: `fits / tight / wont_fit`.
- `src/utils/deviceCapabilities.ts`: multimodal needs ≥ 5.5 gb (6 gb). `src/services/tts/constants.ts`: tts needs ≥ 4 gb.
- `src/utils/backupExclusion.ts`: ios only; `mkdir(DocumentDirectoryPath + '/models', { NSURLIsExcludedFromBackupKey: true })`.
- `src/hooks/useChatSession.ts` + `src/utils/bannerVariantResolver.ts`: full history; context-warning banner near limit; "context is full" error (ctx_shift off = llama.rn default) → context-full banner → new chat.
- `src/utils/contextInitParamsVersions.ts`: defaults `n_ctx 2048`, `cache_type_k/v 'f16'`.
- `src/utils/flashAttnCompatibility.ts`: quantized V cache needs flash attention on, else "risky".
- `src/services/agent/AgentRunner.ts` + `src/services/talents/`: agent + tools (calculate, datetime, web search, read url, render html). "embedding" hits elsewhere are tts voice embeddings / gguf metadata, not retrieval.
- "pals" = saved personas (static user-written system prompt).

### chatterui
- `app.config.js`: `largeHeap: true`. `package.json`: expo ~58.1.1.
- `lib/downloads/models.ts`: model fits if estimated runtime ≤ 60% of total ram; recommendations filtered by that.
- `lib/engine/generation/history.ts`: token-budget window, newest → oldest, counted with the tokenizer.
- `lib/summaries/compression.ts`: older history → summaries in db; consolidates summaries of summaries.
- `lib/engine/Local/preferences.ts`: `ctx_shift: true`, `context_length: 4096`.
- `lib/engine/Local/sessions.ts`: `saveSession` / `loadSession` (kv cache to/from a file); `compareSessionTokens` warns on mismatch before reuse.
- `lib/engine/DataSources/lorebookSource.ts`, `lib/state/lorebooks/schema.ts`: lorebook = user-written entries with `keys` (regex), `secondary_keys`, `scan_depth`, `constant` (always on), `recursive_scanning`, `token_budget`. keyword recall, not semantic. from the roleplay world (sillytavern "world info").

### neither app (after a proper search)
- no semantic (embedding) recall, no auto-updated working memory.

### llama.rn
- readme: android only arm64-v8a / x86_64. opencl: "qualcomm adreno 700+ devices are currently supported & tested"; "limited to qualcomm adreno gpu and q4_0 / q6_k data types". needs `<uses-native-library android:name="libOpenCL.so" android:required="false" />` + `n_gpu_layers > 0`; result exposes `gpu`, `reasonNoGPU`, `devices`. state save/load not fully supported on android with opencl → `kv_unified: true` + `flash_attn_type: 'off'`. multimodal needs `ctx_shift: false`.
- `docs/API/README.md`: `n_keep` default 0, capped at `n_ctx − 4`, "use it to keep a system prompt".
- `cpp/rn-completion.cpp` 1083–1114: ctx_shift implementation.
- agents.md: jsi-first bridge, streaming over jsi callbacks, features incl. embeddings & reranking, tool calling, session save/load, benchmarking.

### upstream llama.cpp opencl doc
- designed for qualcomm adreno first. supported: adreno 750 (8 gen 3), 810 (7s gen 3), 830 (8 elite), 840. "a6x gpus in phones are likely not supported due to the outdated driver and compiler."

### web
- google play ai-generated content policy: gen-ai chat apps need in-app reporting/flagging of offensive output — https://support.google.com/googleplay/android-developer/answer/14094294 , https://android-developers.googleblog.com/2024/06/enabling-safe-ai-experiences.html
- 16 kb page size: apps targeting android 15+ with native code must support it; updates blocked from **2027-02-01** — https://developer.android.com/guide/practices/page-sizes
- apple `increased-memory-limit` entitlement (only some devices, value varies; ~6 gb reported on a 12 gb iphone) — https://developer.apple.com/tutorials/data/documentation/bundleresources/entitlements/com.apple.developer.kernel.increased-memory-limit.md , https://developer.apple.com/forums/thread/834805
- licences: qwen3 apache-2.0; gemma custom terms with use restrictions passed to users; llama 3.2 needs a direct read (not verified) — https://ai.google.dev/gemma/terms , https://productgrowth.in/insights/ai-ml/open-weight-model-licences-commercial-use/
- galaxy a35 specs — https://m.gsmarena.com/samsung_galaxy_a35-12705.php , https://en.wikipedia.org/wiki/Samsung_Galaxy_A35
- qwen3 configs — `https://huggingface.co/Qwen/Qwen3-0.6B/raw/main/config.json`, `.../Qwen3-1.7B/...`
- loci — https://www.promptquorum.com/power-local-llm/loci-ai-review-offline-local-ai , https://alternativeto.net/software/loci/about/
- qvac — https://qvac.tether.io/compare/llama-rn ; xybrid — https://www.xybrid.ai/blog/react-native-on-device-llm
- off-grid mobile ai (only source on mali): https://www.mintlify.com/alichherawalla/off-grid-mobile-ai/technical/hardware-acceleration

---

## 5. corrections and mistakes

the honest part. both sides.

- **claude credited me with designing rag-prep.** said "before you wrote a single line, you'd decided six boxes". i corrected: "i did not, i just did what you said is next. you understand the issue?" true — claude picked the files, order and signatures; i implemented. rule changed for this project: i make the design decisions, claude only asks and reviews. saved to claude's memory.
- **claude jumped to `adb devices` after i'd set the order in the gemini session** (research → spec → hld → lld → code). i called it out: "main baate nahi padhi kya us convo me tune". order restored.
- **claude didn't read the gemini session at first** — treated the pasted header as metadata. i asked "did you even read the session". it then read the transcript + RESEARCH.md + logs.
- **claude's "6 gb ram floor"** → replaced by a per-model fit check after i pushed to research how the apps do it and the code was read.
- **claude assumed omelo = expo / recommended cng** → omelo is bare + expo modules (`android/` committed). recommendation flipped.
- **first search missed things.** claude said neither app does recall or working memory. i said "serach properly.. maybe you missed". second search found chatterui's lorebook (keyword recall + constant entries) and pocketpal's agent + tools. semantic recall still absent in both.
- **"a35 is a gpu phone"** (my assumption) → exynos 1380 + mali-g68 → cpu-only for llama.rn.
- **my quantization answer** mixed size loss with quantization loss.
- **my "1–2 din me sab"** → scoped into phases; i committed to writing every line.
- **my "release kal tak"** → play closed-testing wait makes it impossible regardless of speed.
- **my own good catches:**
  - summaries of summaries degrade context → v2 strategy left open.
  - "aise nahi banana… like mastra" → naive full history isn't the design; context strategy became d4.
  - "research karo how the oss apps do it" → changed device-support and context recommendations.
  - "is this applied ai?" → mapped every concept to where it shows up in llm jobs.
  - the kv explain-back (1.7b = 0.6b kv size) answered correctly from the formula.
  - 2026-12-07: caught a wrong line in claude's hld explainer page ("writes one token, then reads everything again"). his catch: "decode loop me to kv cache baithega na, to not read all tokens again". correct version: each step computes only the new token; it reads all weights once and reads (not recomputes) the cached k/v of old tokens. page fixed.

---

## 6. dev devices

| | moto g34 5G | samsung galaxy a35 5G |
|---|---|---|
| source | read over adb, 2026-12-07 | online specs (not yet read over adb) |
| chip | snapdragon 695 (sm6375, "holi") | exynos 1380 (5 nm) |
| cpu | 2× fast @ 2.2 ghz + 6× efficiency @ 1.8 ghz | 4× cortex-a78 @ 2.4 ghz + 4× a55 @ 2.0 ghz |
| gpu | adreno 619 | mali-g68 (mp5) |
| llama.rn gpu | no (below adreno 700; a6x phone drivers outdated) | no (mali, not adreno) |
| ram | 7.67 gb total (8 gb class), ~2.7 gb available at idle | 6 / 8 gb variants (12 gb in some regions) |
| android | 15 (sdk 35) | — |
| abis | arm64-v8a, armeabi-v7a, armeabi | — |
| page size | 4096 | — |
| storage | 3.1 gb free (98% full) | — |

- both cpu-only. 2 vs 4 fast cores → clean `n_threads` experiment.
- `n_threads` start at 2 on the moto, benchmark 2 vs 4.
- fit budget on the moto by pocketpal's formula: min(60% × 7.67, 7.67 − 1.2) ≈ 4.6 gb. qwen3 1.7b ≈ 1.2 gb weights + 224 mb kv + buffer → fits.

---

## 7. open items / parked

- hld sections left: **boxes (components)** — next, on paper; **data flow** (one message end to end); **threading** (js vs native, why ui doesn't freeze); **memory** (ram vs disk with my phone's numbers).
- lld edge cases (d1): generation running when app backgrounds; release immediately vs after a delay; kv session save as reload-cost fix.
- who talks to llama.rn: one box or several? (asked, not answered.)
- angle: deferred ("dekhenge aage jaake"). agentic is the leading candidate.
- v2 context strategy: undecided, test on phone.
- confirm in spec: q5 release order; saved chats moved to v1 with the sidebar.
- free ≥ 5 gb on the moto before brick 2.
- read the a35 over adb.
- gpu path: test on a borrowed adreno 700+ flagship or a cloud device lab (firebase test lab) at release.
- gpu users need a **q4_0** (or q6_k) model file — quant choice depends on device (v1 model selection).
- opencl + session save caveat for v2 on gpu phones.
- play closed-testing requirement: verify exact numbers for my account type.
- optional: kv cache toy in ts (after v0).
- verify against llama.rn docs before writing into hld: `use_mlock` → oom claim, `n_threads` rule, how llama.rn exposes kv reuse.

---

## 8. case study raw material

### possible hooks
- "designed the memory system of an on-device llm app from first principles — on a phone with 2.7 gb free."
- "read the source of two production on-device ai apps to make design decisions instead of guessing — and it changed two of mine."
- "why sending the full chat history is the kindergarten version, and what kv reuse has to do with it."
- "same model, two mid-range phones, 2 vs 4 fast cores: what actually limits on-device llm speed." (after brick 5)
- "i thought i'd designed my last project. i hadn't — i'd followed a brick list. this time i made every design call." (the honest angle)
- "prefix caching in vllm and kv reuse in llama.cpp are the same idea — here's why a sliding window breaks it."

### numbers available now
- qwen3 0.6b / 1.7b kv cache: 112 kb per token; 224 mb @ 2048; 448 mb @ 4096; 3.5 gb @ 32768.
- moto g34: 7.67 gb total, ~2.7 gb free at idle, fit budget ≈ 4.6 gb.
- budget split: 2048 = 512 answer + 1536 history.
- pocketpal fit formula: min(60% ram, ram − 1.2 gb); × 1.1 overhead. chatterui: 60%.
- play 16 kb deadline: 2027-02-01.

### numbers still to measure (brick 5, both phones)
- model load time (s)
- time to first token (s)
- decode speed (tokens/sec)
- peak ram (mb)
- `n_threads` 2 vs 4
- 0.6b vs 1.7b
- ttft with vs without kv reuse (window slide vs drop-half)
- speed drop after minutes of continuous generation (thermal)

---

## log — 2026-12-08 / 09: git, naming, brick 1

- **repo:** design docs committed and pushed before any app code. repo folder renamed via a long naming hunt (~40 rejected names across: quirky, product, brand words, sanskrit, sci-fi/physics, latin, sexy languages). insight on his taste from "loci is an amazing name": classical, short, hidden second meaning. picked **tokn** as working name; flagged that "Tokn" is an existing android privacy 2fa app (usetokn.app) → final product name decided before play listing. repo public at github.com/swapisticated/tokn (his call, after omelo mentions in this archive were flagged).
- **disk full during first build** (`No space left on device`, 104 MB free of 220 GB). scanned the disk: node_modules (~35 GB across omelo copies), ~/.gradle 11 GB, android ndks 9.8 GB, caches. freed to ~24 GB: ~/.cache, npm cache, dead projects (physio gig ended — `physio-backend`, `freelance`), node_modules of unused/test omelo projects. one miss: vet-review's node_modules deleted after his "don't delete" arrived late → restored from lockfile.
- **setup:** `create-expo-app` blank-typescript in `tokn/app` (expo sdk 58, rn 0.88.1, react 19.3). llama.rn 0.13.0-rc.13 (npm `latest` is an rc) pinned exactly. postinstall downloads prebuilt llama.cpp `.so` (140 MB android) + ios framework (1.3 GB, useless here; `RNLLAMA_SKIP_POSTINSTALL=1` skips it). prebuild once → `android/` committed (bare). his first native hand edits: `reactNativeArchitectures=arm64-v8a,x86_64` (llama.rn supports only these), `android:largeHeap="true"` (raises only the java heap — model weights are native memory; it's a guard for java-side spikes).
- **first build:** ~30+ min. correction from claude: llama.cpp itself is prebuilt, but llama.rn's jsi bridge (`RNLlamaJSI.cpp`) is always compiled from source per cpu variant, plus rn 0.88's own c++. build uses ndk 27.1.
- **brick 1 done (2026-12-09, 00:26):** `App.tsx` calls `getBackendDevicesInfo()` in a `useEffect`, stores it, renders it. moto g34 result: `[{backend: "CPU", type: "cpu", deviceName: "CPU", maxMemorySize: 7856398336}]` — cpu only (adreno 619 not supported, as researched); maxMemorySize = total ram (matches adb MemTotal), not free ram.
- **what he got stuck on, and what landed:** generics (`useState<T>`) — landed only via hovering `devices` before/after and seeing the type change; "how would i know to write this" → red line is where the conflict is detected, not where the cause is: ctrl+click to the origin; types vs value (`<...>` vs `(...)`); why `useEffect` can't be async (async returns a promise; react expects nothing or a cleanup fn); defined-but-not-called `load()` (same gotcha as `embed()` in june); `null` vs `[]` start (loading vs empty). claude mistake: gave 3 fixes and moved on without reading the file — rule now: read the file before every next step.
- **learning method agreed:** two skills — knowing *what* (he has it: hld) vs saying it in code (vocabulary, from reps). faded help (brick 2: steps in plain words only; brick 3: goal only), 5 things before asking (read error aloud, hover, ctrl+click, docs, grep reference apps), rewrite yesterday's code from blank at session start, pattern notebook, 15–20 min daily reps.
- **brick 2 progress (2026-12-09):** model source picked — qwen's official repo only has `Q8_0`; he pushed for **unsloth** ("very recognized") → `unsloth/Qwen3-0.6B-GGUF` `Q4_K_M`, 396,705,472 bytes, apache-2.0, magic bytes `GGUF` verified. considered gemma 4 e2b (now apache-2.0) → parked as first comparison after brick 5. learned the quant naming (bits / `_0 _1 _K IQ` method / `S M L XL UD` variants).
- **model on phone:** `adb push` → `/data/local/tmp` → `run-as com.swapisticated.tokn` mkdir + cp into `files/models/`. he said honestly "i completely used ai to find these commands" — ok for looking up commands; explain-back passed ("private folder sirf app ka, run-as se app ban ke likha"). learned: every app = its own linux user (`u0_a1285`, uid 11285 = 10000 + app 1285; adb = `shell` uid 2000); run-as only works on debuggable builds — why v1 must download in-app.
- **d11: folder structure by feature** (`src/model/`, `src/chat/`) — his reason: matches the hld.
- **brick 2 done (2026-12-10, ~01:15):** `src/model/modelLifecycle.ts` → `checkModel(): Promise<{ path, exists, size }>` (rnfs `DocumentDirectoryPath` + `exists` + `stat`). moto g34 result: `{ exists: true, path: "/data/user/0/com.swapisticated.tokn/files/models/Qwen3-0.6B-Q4_K_M.gguf", size: 396705472 }` — exact match with the download; `/data/user/0/...` = same folder as `/data/data/...` (the trap he was warned about, landed fine).
- **what he hit on the way:** snippets kept generating ui components (class / function / arrow — all three) for a logic file → "a component returns a picture, a module returns data", same kind of file as rag-prep's `embed.ts`; template literals (`` `${}` ``) and names vs quoted text; block scope (`const stats` dying at `}`) → `let size = 0` outside; ts inference again (`let size = 0` → number, assigning the stat object → red line; fix the value, not the type); `else { return 0 }` → one return shape every time; return type declared upfront = "leetcode-style contract" (his own framing) — ts then enforces it. cleanup of todo comments done by claude on request; skeleton with todos written by claude when he was blocked; all logic lines his.
- **tools:** generated html explainers (archify, visual-explainer) rejected; moved to **excalidraw** (vs code extension + the `ooiyeefei/ccc` excalidraw skill, installed globally after reading it). lesson: regenerating a file open in an auto-saving editor gets overwritten by the editor's copy.
- **first completion on device (2026-12-11/12):** new module `src/model/llm.ts` (the adapter, d5): `loadModel(path)` → `initLlama({ model, n_ctx: 2048, n_threads: 2, n_gpu_layers: 0, use_mmap: true, use_mlock: false })` → `LlamaContext`; `testCompletion(context, message)` → `context.completion({ messages, n_predict, stop, enable_thinking }, callback)` → `.text`. app wires `checkModel → loadModel → testCompletion`.
  - run 1: qwen3 answered with a `<think>` block and got cut mid-thought at `n_predict: 100` — all tokens spent thinking. his fix: raised to 500 (answer completed; thinking ~100+ tokens vs ~25 answer tokens). real fix: `enable_thinking: false` (he first set `true` = the default, caught on review). run 3: no think block, 24-token answer streamed token by token in the log.
  - readme trap: llama.rn's example uses `use_mlock: true` — we use false (android oom). copied readme example carried a bug: hardcoded `content: 'Hello!'` ignored the `message` param.
  - concepts he hit: `LlamaContext` = handle to the loaded model (load once, ask many); parameters must be typed, variables are inferred; "object" isn't a usable type; discovering a library's api: readme example = sentence, type hover = dictionary, `context.` autocomplete; the completion callback. **the callback took the longest of anything so far** — what finally landed: running a 5-line `fakeModel(callback)` in node, renaming the param to `banana` (name doesn't matter, filled by position), and the write-time vs call-time timeline. he asked for tutorials: callbacks / first-class functions / destructuring (namaste js rejected; fun fun function, will sentance hard parts, philip roberts event loop suggested).
- **streaming to the screen (2026-12-14):** `testCompletion` takes a third parameter `onToken: (token: string) => void`; `llm.ts` forwards each token to it and `App.tsx` decides what to do with it (`setReply(prev => prev + token)`). his design call, pointing at the `testCompletion(...)` line in app.tsx: "here i will give callback?" → keeps `llm.ts` free of ui. learned: `useState('')` vs `useState()` (`undefined + "Hello"`), and `prev => prev + token` vs replacing the box. he confirmed it on the moto.
