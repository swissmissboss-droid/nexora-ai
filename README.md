# NEXORA AI

NEXORA is a browser-based AI chat website designed to work on an iPad in Safari. It uses a compact open model that runs directly on the device through Transformers.js and WebGPU when available.

## Open the website

**[Launch NEXORA](https://swissmissboss-droid.github.io/nexora-ai/)**

No terminal, desktop app, Ollama installation, API key, or paid AI service is required.

## First use

1. Open NEXORA in an up-to-date version of Safari on your iPad.
2. Send your first message.
3. NEXORA downloads the Qwen2.5-0.5B-Instruct model from Hugging Face. The WebGPU model download is about 500 MB; Wi-Fi is recommended.
4. The model runs in the browser on your device. Your prompts are not sent to a NEXORA AI server. The browser may cache model files for later visits.

Safari 26 and iPadOS 26 support WebGPU. If WebGPU is unavailable, NEXORA attempts a slower CPU fallback, which uses a larger quantized model file. On older or lower-memory iPads, the model may be slow or may not load successfully. Close other tabs and retry if Safari reports that the page ran out of memory.

## Important: this is not ChatGPT

NEXORA is an independent AI wrapper using Qwen2.5-0.5B-Instruct. It is not the ChatGPT service, does not connect to a ChatGPT account, and does not use OpenAI models. The small on-device model is less capable than ChatGPT, but it can generate genuine AI replies without API billing.

A hosted GitHub Pages site cannot directly spend a visitor's ChatGPT subscription allowance. OpenAI's documented open-source ChatGPT-plan integration uses a local app runtime, which is not suitable for a browser-only iPad website. ChatGPT subscriptions and API billing are separate.

References:
- [Transformers.js: WebGPU inference](https://huggingface.co/docs/transformers.js/main/guides/webgpu)
- [Transformers.js: quantized models](https://huggingface.co/docs/transformers.js/main/guides/dtypes)
- [OpenAI: using your ChatGPT plan in other apps and sites](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites)
- [OpenAI: ChatGPT and API billing](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform)

## Privacy and limitations

- Conversations are saved in this browser's local storage.
- The model files and inference library are downloaded from their public hosting providers.
- Prompts and responses are processed locally in the browser; there is no NEXORA AI backend.
- File attachment controls only add filenames to a prompt. File contents are not uploaded or read.
- The calculator works locally.
- Browser storage can be cleared by Safari, which may remove saved conversations or cached model files.
