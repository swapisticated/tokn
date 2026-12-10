# spec — local ai app

> draft written by claude from swapnil's input (2026-12-07). his to edit — every line here should be something he can defend.
> lines marked `[added]` came from research, not from his input.

## problem

cloud ai apps need internet, send your data to someone's server, and cost money per use.
this app runs a model **on the phone itself** — works offline, data never leaves the device.

## who it's for

**real users, on the play store.** decided 2026-12-07 (grill q1).
v0 runs on my phone first; play release comes after the release-readiness phase below.

## licence

- **this repo's code:** MIT.
- **model weights:** separate licence per model, must allow shipping in an app → see open questions.

## end goal (his list)

- chat, image and file inference
- latency that's not off the roof
- survives app going to background
- models can be loaded / switched / downloaded
- proper memory (remembers the conversation)

all of this gets built. not at once — in phases, each one running on the phone before the next starts.

## phases

| phase | what | done when |
|---|---|---|
| **v0** | text chat, one model, offline | criteria below pass |
| v1 | model download + switch, **saved chats + sidebar** | pick a model in-app, it downloads, loads, chats. chats are saved and listed in a sidebar; survive app restart |
| v2 | memory (context strategy) | long chats keep relevant old info — strategy decided at v2 by testing (see hld d4) |
| v3 | image inference | send a photo, get an answer about it |
| v4 | file inference | send a pdf/txt, ask questions about it (rag) |
| v5 | background survival | generation keeps going / recovers when app is backgrounded |
| **release** | device spread + play compliance | runs on low-ram / non-adreno phones (model-by-ram, oom handling, cpu fallback); report-output button; 16 kb aligned `.so`; privacy policy; model licence notices → play store |

order can change. rule: one phase at a time.

## v0 — success criteria

each one is yes/no.

1. airplane mode on → send a message → get an answer. no network involved.
2. tokens stream into the ui one by one, not dumped at the end.
3. a stop button cancels generation mid-answer.
4. ui doesn't freeze while the model is generating (can scroll, can tap stop).
5. app doesn't crash on load on my phone.
6. numbers measured on my phone and written in the readme:
   - model load time: ___ s
   - time to first token: ___ s
   - decode speed: ___ tokens/sec
   - peak ram: ___ mb

blanks get filled after brick 5. no targets until we have a baseline.

## v0 — non-goals

not in v0 (they're v1+ above):

- model downloader / model picker — model gets `adb push`ed
- chat history / persistence
- image, file, voice input
- background generation
- iOS — android first
- settings screen (temperature, n_ctx sliders etc.)
- markdown rendering, themes, polish
- play store release

## constraints

- **ram:** phone has ~6–8 gb, os + other apps already use ~3 gb. model + kv cache + app must fit in what's left, or android kills the app.
- **model size:** 0.5–3b params, 4-bit quantized (Q4). fp16 doesn't fit.
- **context:** kv cache lives in ram and grows with `n_ctx` → keep it small (~2048).
- **speed:** decode is memory-bandwidth bound. a 1b Q4 model is the realistic starting point.
- **heat/battery:** long generations throttle the chip and drain battery.
- **no expo go:** llama.rn ships C++ → needs an expo dev build.
- **device (dev phone, read over adb 2026-12-07):** moto g34 5G — snapdragon 695 (SM6375), android 15 (sdk 35)
  - ram: 7.67 gb total (8 gb class), ~2.7 gb available at idle with my apps open
  - cpu: 2× fast cores @ 2.2 ghz + 6× efficiency cores @ 1.8 ghz → start `n_threads` at 2, benchmark 2 vs 4
  - gpu: adreno 619 → **below adreno 700, no opencl in llama.rn → cpu-only inference**
  - storage: 3.1 gb free (98% full) → free space before brick 2

## things that were missing  `[added]`

found in research, not in the original list. each one is real and bites later if ignored.

| # | thing | why it matters | which phase |
|---|---|---|---|
| 1 | **model licence** | not every model can ship in an app. qwen3 is apache-2.0 (simplest). gemma has its own terms with use restrictions you must pass on to users. llama needs a direct read of meta's licence. | v1 (before downloading anything for users) |
| 2 | **chat template + stop tokens** | each model family wants a different prompt format. wrong template = babbling / never stops. | v0 |
| 3 | **oom handling** | when ram runs out, android kills the app silently. need: pick model size by device ram, catch load failure, show an error instead of a crash. | v0 (basic), v1 (per-device) |
| 4 | **gpu fallback** | opencl only reliably works on adreno 700+. on mediatek / exynos it can fail → must fall back to cpu (`n_gpu_layers: 0`). | v1 |
| 5 | **storage + download size** | models are 0.5–2 gb. need: free-space check, wifi-only warning, resume broken downloads, checksum after download. | v1 |
| 6 | **16 kb page size (android)** | play store will block updates whose native libs (`.so`) aren't 16 kb aligned, from **2027-02-01**. llama.rn ships `.so` files → check alignment with apk analyzer. | before any play release |
| 7 | **play store ai policy** | generative ai chat apps must have an in-app way to report offensive output. | before any play release |
| 8 | **hallucination** | small models confidently make things up. ui should say so. no medical/legal positioning. | v0 (one line of text) |
| 9 | **thermal throttling** | speed drops after a few minutes of continuous generation. measure it, don't hide it. | v0 (note it in numbers) |
| 10 | **ios memory limit** | ios kills apps above a per-app memory budget; an entitlement (`increased-memory-limit`) raises it on some devices only. | only if/when ios |
| 11 | **privacy claim** | "data never leaves the device" must be literally true — no analytics/crash sdk sending chat text. | always |

## device support (grill q2)

researched how pocketpal, chatterui and google ai edge gallery do it (read their code, 2026-12-07).

- **ram:** no fixed floor for the app. floor is **per model**: check if a model fits before loading it.
  - budget = min(60% of ram, ram − 1.2 gb)  *(pocketpal's fallback; chatterui uses plain 60%)*
  - needed = (weights + kv cache + compute buffer) × 1.1
  - result: fits / tight / won't fit → warn, let user decide. only "smallest model won't fit" = unsupported.
  - built in the **release** phase. v0 = one model on my phone, no check.
- **cpu arch:** arm64-v8a + x86_64 (emulator). llama.rn supports only these two.
- **android version:** whatever expo/llama.rn default to. not picked by hand. (pocketpal: 24, ai edge gallery: 31)
- `android:largeHeap="true"` in manifest (chatterui does this).

## model (grill q3)

- **v0: qwen3 0.6b Q4_K_M** — smallest risk on a cpu-only sd695. then **qwen3 1.7b** as a comparison run (numbers for readme).
- licence: apache-2.0. download from qwen's own hugging face repo if one exists; check the licence on the exact gguf.
- **source decided (2026-12-09):** qwen's official repo (`Qwen/Qwen3-0.6B-GGUF`) only ships `Q8_0` (639 MB). picked **`unsloth/Qwen3-0.6B-GGUF`** (apache-2.0, well-known quantizer) — has `Q4_K_M` (396,705,472 bytes) plus every other quant from one source, so the brick 5 q4-vs-q8 comparison is fair. `Q4_0` there = the format llama.rn's opencl gpu path needs (later, for adreno 700+ users).
- **considered: gemma 4 e2b** — gemma 4 moved to apache-2.0, so the licence reason for qwen is gone. better quality, no thinking mode, but ~3× the active size on a cpu-only sd695. plan: qwen for bricks 2–5 (prove the pipeline), gemma 4 e2b as the first swap/comparison after.
- qwen3 is a thinking model (`<think>…</think>` before the answer) → **thinking off in v0** via chat template. on = v1 option.

## app setup (grill q4)

- **bare rn + expo sdk + dev client** — same as omelo's apps. `android/` committed to git, native files edited by hand.
- why: on-device inference needs direct control of manifest, ndk and native packaging (`largeHeap`, opencl line, 16 kb `.so` alignment). and it's the setup i already run daily.
- start: `create-expo-app` (latest sdk) → `npx expo prebuild` once → commit `android/`.
- **rule: never run `npx expo prebuild --clean` after that** — it regenerates `android/` and wipes hand edits.
- cost: rn upgrades are manual (rn upgrade helper diff).

## concepts to learn (in this project)

taught picture-first, when the brick needs it:

- **kv cache** — what it stores, why it grows with `n_ctx`, calculate it for my phone (brick 3 + release memory estimator)
- native modules / dev builds (brick 1)
- mmap vs loading into ram (brick 3)
- prefill vs decode (brick 5)
- chat templates + stop tokens (brick 4)
- token streaming + throttled react updates (brick 4)

## open questions

- how far can this go in utility — what makes it more than another offline chat app? (angle — decide before v1)
- how deep can it integrate with the phone's system (share sheet, assistant, notifications, launcher)?
- which first model: qwen3 (apache-2.0) vs gemma vs llama — decide by licence + speed on my phone.
