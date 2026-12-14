// llm — the inference adapter (HLD d5).
// the ONLY file in the app that imports llama.rn.
// no UI here: logic only, returns data.

// TODO 1: import initLlama (and the LlamaContext type) from 'llama.rn'
import { initLlama,LlamaContext } from 'llama.rn'

// loads the model file into memory and returns a "context" = your handle to the loaded model
export async function loadModel(path: string) {
  // TODO 2: call initLlama({ ... }) with these settings, await it, return the result
  const context = await initLlama({
      model: path,
      n_ctx: 2048,
      n_threads: 2,
      n_gpu_layers: 0,
      use_mmap: true,
      use_mlock: false,
  })
  //   model:        path            (what checkModel gave you)
  //   n_ctx:        2048            (d4: the desk size)
  //   n_threads:    2               (moto: 2 fast cores)
  //   n_gpu_layers: 0               (cpu only)
  //   use_mmap:     true            (map the file, don't copy it into ram)
  //   use_mlock:    false           (README example says true — don't! pins weights in ram, android kills the app)
  return context
}

// asks the loaded model one question and returns its answer as text
export async function testCompletion(context:LlamaContext, message: string, onToken: (token: string) => void) {
    const stopWords = ['</s>', '<|end|>', '<|eot_id|>', '<|end_of_text|>', '<|im_end|>', '<|EOT|>', '<|END_OF_TURN_TOKEN|>', '<|end_of_turn|>', '<|endoftext|>']
    const testResponse = context.completion(
          {
    messages: [
      {
        role: 'system',
        content: 'This is a conversation between user and assistant, a friendly chatbot.',
      },
      {
        role: 'user',
        content: message,
      },
    ],
    n_predict: 500,
    enable_thinking: false,
    stop: stopWords,
    // ...other params
  },
  (data) => {
    // This is a partial completion callback
    const { token } = data
    onToken(token)

  },
    )
  // TODO 4: call context.completion({ ... }), await it

  //   messages:  one message, role 'user', content = message
  //   n_predict: 100      (max tokens in the answer)

  return (await testResponse).text
  // TODO 5: return the answer text (the result object has a field for it — README line ~160 logs it)
}
