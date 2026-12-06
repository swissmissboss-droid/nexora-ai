import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";
let generator = null;
let generatorPromise = null;
let queue = Promise.resolve();

async function loadGenerator(requestId, preferredDevice) {
  if (generator) return generator;
  if (generatorPromise) return generatorPromise;

  generatorPromise = (async () => {
    let device = preferredDevice === "webgpu" ? "webgpu" : "wasm";

    if (device === "webgpu") {
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) device = "wasm";
      } catch {
        device = "wasm";
      }
    }

    self.postMessage({
      type: "status",
      id: requestId,
      status: device === "webgpu" ? "PREPARING WEBGPU" : "PREPARING CPU MODEL"
    });

    try {
      generator = await pipeline("text-generation", MODEL_ID, {
        dtype: device === "webgpu" ? "q4f16" : "q4",
        device,
        progress_callback: (progress) => {
          self.postMessage({
            type: "progress",
            id: requestId,
            status: progress && progress.status,
            progress: progress && progress.progress,
            file: progress && progress.file
          });
        }
      });
    } catch (firstError) {
      if (device !== "webgpu") throw firstError;
      self.postMessage({
        type: "status",
        id: requestId,
        status: "SWITCHING TO CPU MODE"
      });
      device = "wasm";
      generator = await pipeline("text-generation", MODEL_ID, {
        dtype: "q4",
        device,
        progress_callback: (progress) => {
          self.postMessage({
            type: "progress",
            id: requestId,
            status: progress && progress.status,
            progress: progress && progress.progress,
            file: progress && progress.file
          });
        }
      });
    }

    self.postMessage({ type: "ready", id: requestId, device });
    return generator;
  })().catch((error) => {
    generator = null;
    generatorPromise = null;
    throw error;
  });

  return generatorPromise;
}

async function handleGenerate(data) {
  const id = data.id;
  try {
    const model = await loadGenerator(id, data.device);
    self.postMessage({ type: "status", id, status: "GENERATING RESPONSE" });

    const systemText = data.creativeMode
      ? "You are NEXORA, an independent on-device AI assistant. You are not ChatGPT and must not claim to be ChatGPT or an OpenAI model. Be imaginative, thoughtful, and helpful. Give clear, original answers."
      : "You are NEXORA, an independent on-device AI assistant. You are not ChatGPT and must not claim to be ChatGPT or an OpenAI model. Be helpful, accurate, clear, and concise. Be honest when you are unsure.";

    const safeHistory = Array.isArray(data.messages)
      ? data.messages.filter((message) =>
          message &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string"
        ).slice(-12)
      : [];

    const messages = [
      { role: "system", content: systemText },
      ...safeHistory
    ];

    const output = await model(messages, {
      max_new_tokens: 256,
      do_sample: true,
      temperature: data.creativeMode ? 0.9 : 0.65,
      top_p: 0.9,
      repetition_penalty: 1.08
    });

    const generated = output && output[0] && output[0].generated_text;
    const lastMessage = Array.isArray(generated) ? generated[generated.length - 1] : generated;
    const reply = typeof lastMessage === "string"
      ? lastMessage
      : lastMessage && typeof lastMessage.content === "string"
        ? lastMessage.content
        : "";

    if (!reply.trim()) throw new Error("The model returned an empty response.");
    self.postMessage({ type: "response", id, reply: reply.trim() });
  } catch (error) {
    self.postMessage({
      type: "error",
      id,
      error: error && error.message ? error.message : "The browser could not run the local model."
    });
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "generate") return;
  queue = queue.then(() => handleGenerate(data));
});
