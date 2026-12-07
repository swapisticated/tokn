# How do I draw my first HLD on paper? {#hld-on-paper}

Start big and vague, trace one message, and split a box only when a step needs someone to do it. **You do steps 1 to 4. The boxes are yours to name.**

- Step 1 is three lines at the top of the page: what, must, limits.
- Step 2 is four big outlines inside the phone, with no detail yet.
- Step 3 traces one message, "hi", with numbered arrows.
- Step 4 asks "who does this?" at every arrow. Each new answer splits a big box.

@answer scope="local ai app · v0 · first hld · paper"
@meta locale=en

## Step 1: what goes at the top of the page? {#step-header}

@facts
| what | offline ai chat on the phone |
| must | chat, stream the answer, stop mid-answer |
| limits | offline, about 2.7 GB RAM free, CPU-only on both dev phones |

Write these three lines first. Every box you draw later must serve "must" and fit inside "limits".

## Step 2: what are the four big outlines? {#step-outlines}

@architecture id=big-outlines title="Four big outlines, no detail yet"
| role frontend | JS thread |
| role backend | Native thread |
| role database | Disk |
| role external | Outside the phone |
| user | User | external |
| screen | Screen | frontend |
| logic | App logic | frontend |
| engine | AI engine (in RAM) | backend |
| disk | Disk (model file) | database |
| user > screen | types "hi" | |
| screen > logic | send | |
| logic > engine | prompt | emphasis |
| engine > disk | reads weights | dashed |

Draw only these four boxes inside a phone outline. The user sits outside.

Draw a dashed line between App logic and AI engine. Everything above the line runs on the JS thread. Everything below it runs on a native thread. That line is why the screen does not freeze while the model works.

Mark the AI engine as RAM: the weights and the KV cache live there. Mark the model file as disk.

## Step 3: how does one message travel? {#step-trace}

@sequence id=hi-trace title="One message: hi"
| actor user | User | external |
| actor screen | Screen | frontend |
| actor logic | App logic | frontend |
| actor engine | AI engine | backend |
| phase | Send |
| user | screen | 1. types "hi", taps send |
| screen | logic | 2. new message |
| logic | engine | 3. text to generate from | emphasis |
| phase | Stream back |
| engine | logic | 4. tokens, one by one | return |
| logic | screen | 5. updated answer text | return |
| screen | user | 6. words appear | return |
| phase | Stop |
| user | screen | 7. taps stop |
| screen | logic | 8. stop request |
| logic | engine | 9. cancel generation |

Draw these arrows on your paper with the numbers. Use your pen to follow the message, not your memory.

## Step 4: who does each step? {#step-who}

At every arrow, ask "who does this, and what do they need to know?" Each answer becomes a smaller box inside one of the big outlines.

| Question (from your decision) | Splits out of | Your box name |
| --- | --- | --- |
| Who owns the conversation? (d2) | App logic | ? |
| Who loads the model on chat start and frees it on background? (d1) | App logic | ? |
| Who knows where model files are? (d2.5) | App logic | ? |
| Who decides what goes on the desk each turn? (d4) | App logic | ? |
| Who shows the chat, input, streaming text and stop button? | Screen | ? |
| Who actually talks to `llama.rn`: one box or many? | App logic | ? |

@callout level=note title="Rules for naming"
One box does one job and has one reason to change.
A rough name like `chatThing` is fine. Names change later; the split is what counts.
If two questions have the same answer, they can be one box. Say why.

## What should be on your paper when you finish? {#checklist}

- [ ] Three lines at the top: what, must, limits.
- [ ] Four big outlines inside a phone, the user outside.
- [ ] A dashed line between the JS thread and the native thread.
- [ ] RAM and disk marked.
- [ ] Nine numbered arrows for the "hi" message, including stop.
- [ ] Six small boxes with your own names, each with a one-line job.
- [ ] One line on why `llama.rn` is called by one box or by many.
