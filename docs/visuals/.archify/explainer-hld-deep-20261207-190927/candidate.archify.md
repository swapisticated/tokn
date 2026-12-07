# How does one chat message move through the app? {#hld-deep}

The app has four big parts: Screen, App logic, AI engine and Disk. A message goes **down** from the Screen to the AI engine, and the answer comes **back up one token at a time**. Your HLD job is to split these four parts into smaller boxes. This page explains the four parts and the trip so you can do that split yourself.

- Screen and App logic are your TypeScript code and run on the JS thread.
- The AI engine is `llama.rn` plus `llama.cpp` and runs on a native thread, in RAM.
- Disk only holds the model file. The engine reads it once when the model loads.
- The answer crosses from native back to JS once per token. That crossing is where most design problems live.

@answer scope="local ai app · v0 · android · one model · first hld"
@meta locale=en
@source llamarn-readme title="llama.rn README (reference/llama.rn/README.md)" path=reference/llama.rn/README.md
@source llamarn-agents title="llama.rn architecture notes (reference/llama.rn/AGENTS.md)" path=reference/llama.rn/AGENTS.md
@source hld title="Your HLD decisions d1 to d4 (docs/HLD.md)" path=docs/HLD.md

## What are the four big parts? {#four-parts}

@architecture id=four-parts-map title="The four big parts and the user"
| role external | Outside the phone |
| role frontend | JS thread (your TypeScript) |
| role backend | Native thread (C++) |
| role database | Disk |
| user | User | external |
| screen | Screen | frontend |
| logic | App logic | frontend |
| engine | AI engine | backend |
| disk | Disk | database |
| user > screen | taps and types | |
| screen > logic | events | |
| logic > engine | text in, tokens out | emphasis |
| engine > disk | reads model file | dashed |

@steps id=four-parts-steps
| s-user | User | A person holding the phone. They only ever touch the Screen. They never see App logic or the engine. | four-parts-map | user |
| s-screen | Screen | Everything the user sees and taps: the chat list, the input box, the answer as it streams, the stop button. It shows state. It does not decide anything. | four-parts-map | screen |
| s-logic | App logic | Your TypeScript that decides things: what text to send, when to load or free the model, what to keep from old messages. This is where most of your d1 to d4 decisions live. | four-parts-map | logic |
| s-engine | AI engine | `llama.rn` (the bridge) and `llama.cpp` (the C++ engine). It turns text into tokens, runs the model and returns tokens. The weights and the KV cache sit in RAM here. | four-parts-map | engine |
| s-disk | Disk | The `.gguf` model file in the app's private folder. The engine maps it into memory on load (`mmap`). Nothing else talks to Disk in v0. | four-parts-map | disk |

## Why is there a dashed line between App logic and the AI engine? {#thread-line}

Your phone runs your code on one JS thread. The same thread draws the screen and handles taps. If the model ran there, every token would block it, and the app would freeze until the answer finished.

So `llama.rn` runs `llama.cpp` on a **separate native thread**.[](source:llamarn-agents) Your JS code asks for an answer, the native thread does the heavy math, and tokens come back to JS through a callback. While the native thread works, the JS thread stays free to draw and to react to the stop button.

| Above the dashed line (JS thread) | Below the dashed line (native thread) |
| --- | --- |
| Screen, App logic | AI engine |
| Your TypeScript | `llama.rn` C++ and `llama.cpp` |
| Must stay fast: draws every frame | Allowed to be slow: does the model math |
| Talks to the engine through function calls and callbacks | Sends tokens back through callbacks |

@callout level=warning title="The line is a cost, not just a border"
Every token crosses this line once. At 15 tokens per second that is 15 callbacks per second into JS.
If each callback re-renders the whole chat, the JS thread gets busy and the screen stutters.
That is why streaming design matters. You will deal with it in the LLD, not now.

## Where do RAM and Disk fit? {#ram-disk}

@facts
| Disk holds | the model file (`.gguf`), about 0.4 to 0.5 GB for Qwen3 0.6B at Q4 |
| RAM holds | the model weights while loaded, plus the KV cache (about 224 MB at `n_ctx` 2048), plus your app |
| When Disk is read | once, when the model loads (your d1: on chat start) |
| When RAM is freed | when the model is released (your d1: when the app goes to background) |
| Free RAM on the Moto G34 | about 2.7 GB with your apps open (measured over adb) |

Write **RAM** next to the AI engine on your paper and **model file** next to Disk. The arrow from engine to Disk is dashed because it is used once per load, not once per message.

The KV cache figure is 112 KB per token × 2048 tokens for Qwen3 0.6B in f16. That works out to about 224 MB.

## How does "hi" travel down and the answer come back? {#trace}

@sequence id=hi-trip title="One message: hi, then stop"
| actor user | User | external |
| actor screen | Screen | frontend |
| actor logic | App logic | frontend |
| actor engine | AI engine | backend |
| phase | Send (down) |
| user | screen | 1. types hi, taps send |
| screen | logic | 2. new message |
| logic | engine | 3. text to answer from | emphasis |
| phase | Stream back (up, repeats per token) |
| engine | logic | 4. one token | return |
| logic | screen | 5. answer so far | return |
| screen | user | 6. new words appear | return |
| phase | Stop (down again) |
| user | screen | 7. taps stop |
| screen | logic | 8. stop |
| logic | engine | 9. cancel generation |

@steps id=trip-steps
| t1 | 1. types hi, taps send | The user only talks to the Screen. Nothing has reached the model yet. | hi-trip | user |
| t2 | 2. new message | The Screen hands the text to App logic. The Screen does not decide what happens next. | hi-trip | screen |
| t3 | 3. text to answer from | App logic builds what the model will read and sends it across the dashed line. The model is stateless, so this is more than just "hi" (your d2). What exactly goes in is your d4 decision. | hi-trip | logic |
| t4 | 4. one token | The engine produces one token and hands it back through a callback. This arrow repeats for every token, often hundreds of times. | hi-trip | engine |
| t5 | 5. answer so far | App logic adds the token to the answer and tells the Screen. This is the busy path: it runs once per token. | hi-trip | logic |
| t6 | 6. new words appear | The Screen redraws the answer bubble. The user sees the answer grow word by word. | hi-trip | screen |
| t7 | 7. taps stop | Stop is possible only because the JS thread stayed free while the engine worked. | hi-trip | user |
| t8 | 8. stop | The Screen passes the stop request to App logic. | hi-trip | screen |
| t9 | 9. cancel generation | App logic tells the engine to stop the loop. The tokens already shown stay on the screen. | hi-trip | logic |

## Why does step 4 repeat? {#token-loop}

The model does not write the whole answer at once. It writes **one token at a time**. For each new token it computes only that token, and looks back at the **cached K and V of all old tokens** instead of reprocessing them. This is the decode loop.

@workflow id=decode-loop title="What the engine does for each token"
| lane native | Native thread |
| lane js | JS thread |
| step | Run model on new token | backend | native |
| pick | Pick next token | backend | native |
| send | Send token through callback | backend | native |
| show | Add token, redraw | frontend | js |
| done | Stop token, limit or cancel? | backend | native |
| step > pick | | |
| pick > send | | |
| send > show | crosses the line | emphasis |
| show > done | | |
| done > step | no | |

@steps id=loop-steps
| l1 | Run model on the new token | The new token passes through all the weights once. It reads the KV cache of old tokens but does not recompute them. | decode-loop | step |
| l2 | Pick next token | The model scores every possible token, and the sampler picks one. | decode-loop | pick |
| l3 | Send token through callback | The token crosses the dashed line into JS. | decode-loop | send |
| l4 | Add token, redraw | Your code adds it to the answer and the Screen redraws. | decode-loop | show |
| l5 | Stop token, limit or cancel? | The loop ends on a stop token, on the `n_predict` limit (512 in your d4 budget), or when the user taps stop. Otherwise it runs again. | decode-loop | done |

## What will you split in step 4? {#your-turn}

The four big parts are too big. App logic in particular does many different jobs. Your task is to split them, one job per box.

| Question (from your decision) | Splits out of | Your box name |
| --- | --- | --- |
| Who owns the conversation? (d2) | App logic | ? |
| Who loads the model on chat start and frees it on background? (d1) | App logic | ? |
| Who knows where model files are? (d2.5) | App logic | ? |
| Who decides what goes on the desk each turn? (d4) | App logic | ? |
| Who shows the chat, input, streaming text and stop? | Screen | ? |
| Who actually talks to `llama.rn`: one box or many? | App logic | ? |

@callout level=note title="How to judge your own split"
One box does one job and has one reason to change.
Ask: if I change the model, which boxes change? If I change the context strategy, which boxes change? A good split changes as few boxes as possible.
Two questions can share one box. Write one line saying why.

## What should be on your paper? {#checklist}

- [ ] Three lines at the top: what, must, limits.
- [ ] A phone outline with Screen, App logic, AI engine and Disk inside, the user outside.
- [ ] A dashed line between App logic and the AI engine, labelled JS above and native below.
- [ ] RAM written next to the AI engine and model file next to Disk.
- [ ] Nine numbered arrows for hi, with step 4 marked "repeats per token".
- [ ] Small boxes inside Screen and App logic with your own names and one-line jobs.
- [ ] One line on whether one box or many talk to `llama.rn`, and why.
