# hld — local ai app

> designed by swapnil, one decision at a time. claude only asks questions and reviews.
> status: in progress. decisions d1–d10 done; module split done (2026-12-08, ~1 am).
> **diagrams:** `docs/visuals/` — excalidraw files (`.excalidraw`, open in vs code). old archify/html drafts deleted 2026-12-10.
> **status: hld done** — review pass marked passed by him (2026-12-08). next: git init + first commit of docs → brick 1.
> parked for brick 4: react re-render + react compiler — learn it by watching `console.log` counts, not by reading.

## what the app does (user flow)

- app opens → landing screen (claude-like). sidebar with saved chats = **v1** (needs saving chats)
- user starts a new chat from the text input at the bottom
- type → send → wait → respond
- while waiting: answer **streams** in word by word (screen keeps updating as pieces arrive)
- user can tap **stop** mid-generation

## decisions

### d1 — when does the model load?

**decision:** load on chat start, keep loaded until the app goes to background.

| | load on app launch | load on chat start |
|---|---|---|
| first reply | fast | slow (pays load time) |
| ram | held even when not chatting — risky with ~2.7 gb free | only used while chatting |
| user opens app just to read an old chat | wasted | fine |

**why:** don't pay the ram cost until the user actually chats; give it back when they leave.

**background during generation (decided 2026-12-07):**
- **v0 = best effort:** don't stop on background. let the answer keep generating, release the model after it finishes. android may still kill the app for short answers it usually won't. measure how often it survives on both dev phones.
- **v5 = guaranteed:** android foreground service (persistent "generating…" notification) + "response complete" notification, like claude's app.
- why the claude app doesn't need this: its generation runs on anthropic's servers. here the phone *is* the server.
- app background events reach js through rn's `AppState` (`'background'` / `'active'`).

**open for lld:**
- user leaves for 5 s and comes back → release immediately, or after a delay? (candidate fix: kv session save, see d4)

### d2 — who remembers the conversation?

**the model is stateless** — `model(all text given right now) → next tokens`. it forgets everything after each call.

**decision:** the app sends the full conversation history with every message. **the app is the memory, not the model.**

**consequence:** some part of the app owns the conversation (every message, in order, who said it, what gets sent next). → first box.

**open:** history keeps growing, `n_ctx` is fixed (~2048 tokens). what happens when the conversation is longer than that? → see d4.

### d2.5 — where does the model file live?

**decision:** `<app private folder>/models/` (rnfs `DocumentDirectoryPath` — android: `/data/data/<package>/files`). v0: put there with `adb push`. v1: downloaded there by the app.

**why not inside the apk:** 1–2 gb apk, every app update re-downloads the model, can't switch models.

**ios only (later):** ios backs up the documents folder to icloud → exclude `models/` from backup (pocketpal: `src/utils/backupExclusion.ts`).

### d2.6 — file system library

**decision:** **`@dr.pogodin/react-native-fs`** (maintained fork of `react-native-fs`). not `expo-file-system`.

**why:** plain string paths — same format llama.rn takes (no `file://` stripping). `hash(path, 'sha256')` built in for the v1 download checksum. pocketpal uses it for multi-gb models in production (`exists` ×66, `downloadFile` ×9, `hash` ×4).

**not chosen:** `expo-file-system` — already in the expo sdk and has pause/resume downloads, but uses `file://` uris; sha256 support unverified.

**check at v1:**
- download pause/resume on android with rnfs (check docs).
- saf (android storage access framework): load a model the user already has (e.g. in Downloads) through a file descriptor, **without copying it** into app storage — saves 0.5–2 gb. neither library does it out of the box; chatterui forked rnfs (`@vali98/react-native-fs`: `getContentFd`, `copyFileSAF`, `persistContentPermission`) for it. decide at v1 if this feature is wanted.

### d3 — chat app or agent?

**decision:** **(b) now** — a chat app with framework-grade internals (clean layers like mastra: memory module, model layer, pipeline). **(a) later** — agentic (model uses tools on the phone).

**why:** base first. small models (0.6b) are unreliable at tool calling, and every agent step = a full llm call on a cpu-only phone.

**rule:** no agent machinery built ahead of time (no tool registry for tools that don't exist). only keep boundaries clean so tools can plug in later.

**note:** (a) is the strongest angle candidate — "offline agent that actually does things on your phone". loci / pocketpal don't.

### d5 — who calls llama.rn?

**decision:** **only one module** in the whole app calls llama.rn (`initLlama`, `completion`, `stopCompletion`, `release`). name: **`llm`** — pattern: **inference adapter** (wraps a library behind the app's own small interface). not a "factory" (factory = creates objects).

**why (his words):** "to keep things arranged, neat, tidy — no cross mess."
**why (interview version):** swap or upgrade llama.rn → one file changes. all native quirks (context object, stop, release) live in one place. the module can be faked in tests without a real model.

**not chosen:** any file calls llama.rn where it needs it → a library swap touches every file.

### d6 — is "when to load/release" in the same module as llama.rn?

**decision:** **separate module** — `modelLifecycle` (pattern: lifecycle manager). listens to chat start and rn `AppState`, tells `llm` "load" / "release". `llm` never imports `AppState`.

**why:** the timing rule will change (best effort now → maybe "release after 30 s in background" → v5 foreground service). how to run the model won't. different reasons to change → different modules.

**how it was decided:** first instinct was "not a big deal to keep it in the same init file". after d1's background decision made "when" real logic, he picked separate but said "i don't know". reason came from the change test: "if only the timing rule changes, should `llm` change?" → no.

**not chosen:** timing inside `llm` → every timing change edits the adapter, and the adapter has to know about app background events.

### d7 — storing messages vs picking what the model sees

**decision:** **separate modules.**
- `chatStore` (pattern: **store / repository**) — saves every message in order, lists them. same in v0 and v2.
- `contextBuilder` (pattern: **context builder**) — `messages in → what goes on the desk out`. v0: token window (d4). v2: changes.

**why:** they change for different reasons (storing never changes, picking changes in v2). in v2, semantic recall makes the picker import `llm` (embeddings) — storage must not depend on the ai engine. the picker is a pure function → testable alone with a fake 100-message list.

**how it was decided:** first said "same is fine", while his own reason ("storing stays same, the way it's given to context changes") argued for separate. pushed back with "what if i never touch the save function" — valid: the accidental-edit argument is weak. real arguments are dependency direction, testability, size. alternative "same now, split at v2" was also defensible. picked separate.

**not chosen:** one module for both → storage depends on the ai engine in v2; picking logic not testable on its own.

### d8 — who knows where model files are? (v0)

**decision:** **inside `modelLifecycle` for v0.** one constant path + one `RNFS.exists` check.

**why:** "it's a simple if check" — a module for two lines is ceremony.

**split trigger (write it down so it doesn't grow silently):** at v1, when downloads / list / delete / switch / checksum / fit check arrive → move into its own module (`modelRegistry` or similar, pattern: **registry**).

### d9 — who runs the send flow?

**the flow:** save user message (`chatStore`) → make sure model is loaded (`modelLifecycle`) → pick messages (`contextBuilder`) → generate token by token (`llm`) → each token updates the screen → when done, save the answer (`chatStore`).

**decision:** **a separate orchestrator** — custom hook **`useChat`** (pattern: **orchestrator / controller**). the screen only calls `send(text)` / `stop()` and renders the state `useChat` gives it.

**why (his words):** "chat screen has only one thing — to show chat — not control how it works behind the scenes."
**why (more):** change test — a new step in the flow (regenerate button, fit check before load, v5 "done" notification) changes `useChat`, not the screen. reuse — regenerate / notification actions call the same `send`.

**correction on the way:** his first reason was "the screen would mess up the js thread if it ran the pipeline; we'll use async". wrong: a hook runs on the **same js thread** as the screen, and `async` doesn't move work to another thread (js has one thread; `await` only waits while something else works). the heavy work is already off the js thread because `llm` → llama.rn runs generation on a native thread, no matter who calls it. the orchestrator runs the steps **on the js thread**; only generation is in the background.

**not chosen:** pipeline inside the screen's `onSend` → screen knows about 5 modules and their order; every flow change edits ui code.

### d10 — how is the screen split?

**jobs:** (6) chat bubbles, (7) input + send, (8) answer growing token by token (~15 updates/s), (9) stop button.

**decision:** jobs 6, 7, 9 in one component; **job 8 (streaming answer) in its own component.** same file is fine — separate functions (react components are functions).

**why:** every token is a job on the js thread. if one component held everything, each token would re-render every bubble → long js jobs → slow taps, slow stop button. isolate the thing that changes 15×/s.

**open for lld — where the streaming state lives:** splitting components isn't enough. if the streaming text is state in the parent screen, every token re-renders the parent and (by default) all its children. options: keep streaming state inside the streaming component, or memoize old bubbles (`React.memo`, `FlatList`), or throttle updates (research doc: flush every 50–100 ms).

**react compiler (his catch: "react.memo ka koi new alternative aaya tha"):** react compiler v1.0, stable 2025-10-07, works on react native. adds memoization at build time → manual `React.memo` / `useMemo` / `useCallback` mostly unnecessary. expo sdk 54+ enables it by default for new projects (verify the toggle in brick 1). it skips children whose props didn't change, but the parent holding `streamingText` still re-runs per token → keeping fast state low is still the design. needs code that follows the rules of react (expo eslint config has the compiler lint rules from sdk 55).

### d11 — folder structure (lld)

**decision:** **by feature**, under `app/src/`:
```
app/
  index.ts, App.tsx        ← entry (unchanged)
  src/
    model/  llm.ts  modelLifecycle.ts
    chat/   useChat.ts  chatStore.ts  contextBuilder.ts  ChatScreen.tsx  StreamingAnswer.tsx
```
**why (his words):** "by feature, matches the hld." adding v3 (image) = a new `image/` folder; one feature's files live together.

**not chosen:** flat `src/` (fine at ~10 files, messy at 40); by type — `components/ hooks/ services/ store/` like pocketpal (one feature spread across 4 folders). chatterui is closer to by-feature (`lib/engine`, `lib/state`).

### d4 — context strategy (what gets sent to the model each turn)

options: sliding window · summarization · semantic recall · working memory · kv cache reuse (engine level)

**decision (v0): token window**, measured in tokens (not message count).

- **why window, not full history:** with full history (pocketpal) the chat hits "context full" after ~15–20 turns and the user must start a new chat. with a window the chat never stops; only the oldest messages fall off.
- **trimming: drop the oldest half when full**, not slide every turn.
  why: kv cache is tied to position. sliding by one message every turn changes the start of the prompt → kv reuse breaks → every reply re-prefills everything → slow on a cpu-only phone. dropping half at once = slow reply only occasionally.
- **budget:** `n_ctx 2048 = 512 for the answer (n_predict) + 1536 for history` → the desk never overflows.
- **`ctx_shift`: off.** if it overflows, my budget math has a bug and i want to see it, not hide it.

**decision (v2): undecided.** candidates: summaries / semantic recall / working memory.
concern: summaries of summaries degrade context, worse with small models. decide at v2 by testing on my phone.

**not chosen (v0):**

| option | why not |
|---|---|
| full history + "context full" banner (pocketpal) | chat dies after ~15–20 turns |
| slide window every turn | breaks kv reuse every reply → slow |
| `ctx_shift: on` | hides overflow silently |
| summaries in v0 | extra slow llm call; summaries-of-summaries degrade |
| semantic recall in v0 | second (embedding) model in ram + vector store |
| working memory in v0 | updating it needs extra model calls |
| kv session save in v0 | optimisation — v0 must work first (candidate fix for d1's reload cost) |

**reference:** chatterui does token window + hierarchical summaries + lorebook (keyword recall) + `ctx_shift: true` + kv session save/load. pocketpal does full history + context-full banner, `n_ctx 2048`, kv quantization option.
