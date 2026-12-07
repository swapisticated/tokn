# On-Device Mobile LLM Engineering — Research Study

> Reference notes for building a local AI chat app in React Native (`llama.rn` / `llama.cpp`).
> Goal: understand the hardware, memory, native bridge, and runtime tradeoffs **before** writing HLD/LLD or code.

---

## 1. The Core Bottleneck: Why Mobile LLM Inference Is Different

On a server GPU (like an H100), compute (FLOPs) often matters most. On a phone, **memory bandwidth** (how fast LPDDR5/LPDDR5X RAM can feed weights to the CPU/GPU) and **total free RAM** are the real bottlenecks.

Every generated token requires a forward pass through the model's weights:
- **Prefill (Prompt Processing):** Reading your input prompt in parallel → determines **Time to First Token (TTFT)**.
- **Decode (Token Generation):** Generating one token at a time, reading the weights every single step → determines **tokens/sec (t/s)**.

### Typical Android Speeds (CPU, `Q4_K_M`)
| Model Size | Example Models | Typical Speed (Modern SoC) | Practical Fit |
|---|---|---|---|
| **< 1B** | SmolLM2 360M, Qwen 0.6B | ~20–38 tok/s | Instant, weak reasoning |
| **1B – 2B** | Llama 3.2 1B, Qwen 1.7B, Gemma 1B | ~14–19 tok/s | Best balance for 6GB phones |
| **3B – 4B** | Llama 3.2 3B, Phi-3.5 mini | ~6–10 tok/s (25–40 w/ flagship GPU) | Sweet spot for 8GB+ phones |
| **7B – 8B** | Llama 3.1 8B | ~2–5 tok/s | 12GB+ flagships only; hits thermal throttling |

---

## 2. Two Separate Knobs: Parameter Count vs. Quantization

1. **Parameter count (1B vs 3B vs 8B)** controls **intelligence / nuance** (how much reasoning and knowledge fits in the model).
2. **Bit depth / Quantization (FP16 vs Q8 vs Q4)** controls **RAM footprint & memory bandwidth** at a small quality cost.
   - `Q4_K_M` (4-bit K-quant medium) is the mobile sweet spot: shrinks an ~6GB FP16 3B model down to ~1.5–1.9GB, cutting both RAM usage and the bytes transferred per token.
   - A 3B model struggles with deep nuance even at FP16 — that's **size loss**, not quantization loss.

---

## 3. Memory Architecture on Android (Where OOMs Happen)

Android phones use **Unified Memory** (CPU and GPU share the same physical RAM). Even on an 8GB phone, Android OS + background apps already occupy ~3–4GB.

Three memory consumers compete inside your app:
1. **Model Weights (`.gguf` file)** — ~1–2.5GB for 1B–3B Q4.
2. **KV Cache (`n_ctx`)** — Stores attention keys/values for conversation history so the model doesn't recompute past tokens.
   - Scales with `n_ctx`. Setting `n_ctx = 8192` can eat hundreds of MBs to GBs of RAM.
   - Mobile sweet spot: `n_ctx = 2048` (or quantized KV cache via `cache_type_k` / `cache_type_v` like `q8_0` if long context is needed, at a slight speed/quality tradeoff).
3. **App + JS Runtime (React Native + JVM Dalvik Heap)** — UI state, buffers, bridge overhead.

### Key Memory Controls in `llama.rn` / `llama.cpp`
- **`use_mmap: true` (KEEP ON):** Maps the `.gguf` file from flash storage into virtual address space instead of copying the whole file into heap RAM upfront. Startup is near-instant, and Android can evict/reload clean pages under memory pressure instead of killing the app.
- **`use_mlock: false` (KEEP OFF on mobile):** `mlock` pins weights into physical RAM so the OS cannot swap/evict them. On Android, this starves the OS/UI and triggers **OOM kills**.
- **`android:largeHeap="true"` in `AndroidManifest.xml`:** Does *not* expand C++ native heap, but protects the Java/RN side from Dalvik heap spikes during initialization/asset handling.

---

## 4. Threading & Hardware Acceleration

### `n_threads` (big.LITTLE Trap)
Mobile SoCs have **Performance cores (P-cores)** and **Efficiency cores (E-cores)**.
- Setting `n_threads = 8` on an 8-core phone usually makes inference **slower** due to thread contention across slow E-cores, OS scheduling noise, and faster thermal throttling.
- Rule of thumb: pin to P-core count — typically **2–4 threads** (`Math.min(4, pCores)`).

### GPU Acceleration on Android (OpenCL) vs iOS (Metal)
- **iOS:** Uses Apple **Metal** reliably out of the box.
- **Android:** `llama.rn` supports **OpenCL** primarily targeting **Qualcomm Adreno 700+ GPUs** (plus experimental Hexagon NPU on Snapdragon 8 Gen 1+ / SM8450+).
  - Requires `<uses-native-library android:name="libOpenCL.so" android:required="false" />` in `AndroidManifest.xml`.
  - Controlled via `n_gpu_layers > 0` in `initLlama()`.
  - **Gotcha:** Non-Adreno GPUs (e.g., MediaTek/Exynos Mali) often have buggy or missing OEM OpenCL drivers — production apps **must fall back cleanly to CPU** (`n_gpu_layers: 0`) if GPU init fails.

---

## 5. React Native ↔ C++ Architecture (`llama.rn` & PocketPal AI)

### Why `llama.rn` Uses JSI (Not the Old RN Bridge)
- **Old RN Bridge:** Serializes JSON asynchronously across a queue. Too slow and allocation-heavy for 20–40 tokens/sec streaming.
- **JSI (JavaScript Interface):** Exposes C++ functions directly to the JS engine (Hermes). `llama.rn` uses a minimal TurboModule (`NativeRNLlama`) to install JSI bindings (`installJsi()`), then runs `llama.cpp` on a **background native thread** while streaming tokens back via JSI callbacks (`onToken`).

### Why Expo Go Doesn't Work
Expo Go is a prebuilt binary with a fixed set of native libraries. `llama.rn` compiles C++ (`llama.cpp` vendored under `vendor/`) into native `.so` / `.xcframework` binaries. You **must** use an **Expo Development Build** (`npx expo prebuild` / `eas build` / `npx expo run:android`) with the New Architecture enabled.

### UI Thread Bottleneck During Streaming
Even with JSI, calling `setState` on **every single token** at 25–40 tok/s triggers 25–40 React re-renders per second + Markdown parsing + ScrollView layout passes → **JS thread jank**.
- **Fix:** Buffer incoming tokens in JS and flush to React state on a throttle (e.g., every **50–100ms** or every 3–5 tokens).

### What Existing Open-Source Apps Do (PocketPal AI Reference)
`a-ghorbani/pocketpal-ai` (React Native + `@pocketpalai/llama.rn`) separates:
- **UI & State:** MobX stores (chat, models, benchmark, settings) + WatermelonDB for local persistence.
- **Inference Service:** Wraps `initLlama`, context lifecycle/cleanup (`release()`), chat template formatting, and `onToken` streaming.
- **Built-in Benchmark Suite:** Measures **TTFT**, **Tokens/sec**, and **Load time** directly on the user's device.

---

## 6. Library Comparison Summary

| Option | Underlying Engine | Model Format | Control Level | Android GPU |
|---|---|---|---|---|
| **`llama.rn`** | `llama.cpp` (C++ + JSI) | Any `.gguf` | Low-level (`n_ctx`, `n_gpu_layers`, `n_threads`, `use_mmap`, stop tokens) | OpenCL (Adreno 700+), exp. NPU |
| **`react-native-executorch`** | PyTorch ExecuTorch | `.pte` only | High-level React hooks (`useLLMChatSession`) | Vulkan |
| **`Xybrid`** | Rust SDK (`llama.cpp` + ONNX) | Registry / GGUF | High-level (`ModelLoader`) | CPU only |

**Why `llama.rn` fits this project:** Thin wrapper, full control over the exact knobs (`n_ctx`, `n_threads`, `n_gpu_layers`, `use_mmap`), standard `.gguf` ecosystem, and matches how production apps like PocketPal are built.

---

## 7. Open Questions to Lock Before HLD / LLD

1. **Test device specs:** Phone model, SoC (Snapdragon / MediaTek / Exynos), and total RAM?
2. **Project angle:** What makes this stand out in interviews beyond "offline chat"?
   - *Option A:* **Mobile Inference + Benchmark Lab** (systematic measurements: TTFT, tok/s, peak RAM across 2–3 quantizations/models + CPU vs OpenCL).
   - *Option B:* **On-device RAG** (connects your `rag-prep` engine to local phone inference).
3. **v0 non-goals:** Confirm we cut model downloader, chat DB, settings UI, and multi-model switcher until v0 runs end-to-end on your phone with measured numbers.
