# What are the modules of the local ai app, and how does a message flow? {#hld-modules}

The app is split into **seven modules in four layers**: screen, orchestrator, app logic and one adapter. Only the adapter touches `llama.rn`, and only `llama.rn` runs on a background thread.


@answer scope="local ai app · v0 · android · decisions d1 to d10 in docs/HLD.md"
@meta locale=en style=swiss
@source hld title="HLD decisions d1 to d10" path=docs/HLD.md

## Which modules exist and who calls whom? {#module-map}

@architecture id=modules title="Modules (v0)"
| role frontend | Screen (React components) |
| role backend | App logic (TypeScript) |
| role security | Adapter (only door to llama.rn) |
| role external | Native thread (C++) |
| role database | Disk |
| chat | Chat component | frontend |
| stream | Streaming answer | frontend |
| usechat | useChat | backend |
| store | chatStore | backend |
| ctx | contextBuilder | backend |
| life | modelLifecycle | backend |
| llm | llm | security |
| rn | llama.rn + llama.cpp | external |
| gguf | Model file (.gguf) | database |
| chat > usechat | send, stop | |
| usechat > stream | tokens | |
| usechat > store | save, list | |
| usechat > ctx | pick messages | |
| usechat > life | ensure loaded | |
| life > llm | load, release | |
| usechat > llm | generate, stop | emphasis |
| llm > rn | completion | emphasis |
| rn > gguf | reads weights | dashed |

@steps id=module-steps
| m-chat | Chat component | Shows the bubbles, the input box and the stop button. Calls `send(text)` and `stop()` on `useChat`. Decides nothing (d9, d10). | modules | chat |
| m-stream | Streaming answer | Its own component because it updates about 15 times a second. Keeping it separate stops every token from re-rendering every bubble (d10). | modules | stream |
| m-usechat | useChat | The orchestrator. Runs the send flow in order on the JS thread. The only module that knows the order of the steps (d9). | modules | usechat |
| m-store | chatStore | Saves every message in order and lists them. Same code in v0 and v2 (d7). | modules | store |
| m-ctx | contextBuilder | Pure function: all messages in, what fits on the desk out. v0: token window, 1536 tokens for history, drop the oldest half when full (d4, d7). | modules | ctx |
| m-life | modelLifecycle | Decides when to load and release: load on chat start, release after the answer finishes when the app is in the background. Also holds the model path in v0 (d1, d6, d8). | modules | life |
| m-llm | llm | Inference adapter. The only module that imports `llama.rn`. Swapping or upgrading the library changes this file only (d5). | modules | llm |
| m-rn | llama.rn + llama.cpp | Not your code. Runs the model on a native thread and calls back once per token. | modules | rn |
| m-gguf | Model file (.gguf) | Lives in the app's private folder. Pushed with `adb` in v0, downloaded in v1 (d2.5). | modules | gguf |

## What happens when the user taps send? {#send-flow}

@sequence id=send-trip title="Send flow (d9)"
| actor chat | Chat component | frontend |
| actor usechat | useChat | backend |
| actor store | chatStore | backend |
| actor life | modelLifecycle | backend |
| actor ctx | contextBuilder | backend |
| actor llm | llm | security |
| phase | Prepare (JS thread, about 1 ms) |
| chat | usechat | send("hi") |
| usechat | store | save user message |
| usechat | life | ensure model loaded |
| usechat | ctx | pick messages for this turn |
| ctx | usechat | messages that fit | return |
| phase | Generate (native thread, JS stays free) |
| usechat | llm | generate(messages) | emphasis |
| llm | usechat | one token, repeats | return |
| usechat | chat | answer so far | return |
| phase | Finish |
| usechat | store | save the answer |

@steps id=flow-steps
| f1 | send("hi") | The screen hands over the text and does nothing else. | send-trip | chat |
| f2 | save user message | Saved first, so the message is not lost if generation fails. | send-trip | store |
| f3 | ensure model loaded | Loads on the first message of a chat (d1). Later messages find it already loaded. | send-trip | life |
| f4 | pick messages for this turn | The model is stateless, so the app sends history every turn. This step decides how much fits (d2, d4). | send-trip | ctx |
| f5 | generate(messages) | `llm` calls `llama.rn`, which runs the model on its own thread. The JS thread is free while it waits. | send-trip | llm |
| f6 | one token, repeats | Each token is a small JS job of a few milliseconds. Between tokens the JS thread handles taps and scrolling. | send-trip | usechat |
| f7 | save the answer | The finished answer goes into `chatStore` like any other message. | send-trip | store |

## Which thread runs what? {#threads}

| Thread | Runs |
| --- | --- |
| JS thread | all your modules: the screen components, `useChat`, `chatStore`, `contextBuilder`, `modelLifecycle`, `llm` |
| UI thread (native) | drawing pixels, receiving taps, scrolling |
| llama.rn thread (native) | the model math, one token at a time |

The JS thread stays responsive because every job on it is short. The only heavy work, generation, never runs there.

## What lives in RAM and what on disk? {#memory}

@facts
| Disk | model file, about 0.4 to 0.5 GB (Qwen3 0.6B, Q4_K_M) |
| RAM while chatting | weights + KV cache (about 224 MB at `n_ctx` 2048) + the app |
| RAM after release | the model is freed when the app is backgrounded and the answer is done (d1) |
| Budget on the Moto G34 | about 2.7 GB free with other apps open (measured over adb) |

The KV cache figure is 112 KB per token × 2048 tokens for Qwen3 0.6B in f16, about 224 MB.
