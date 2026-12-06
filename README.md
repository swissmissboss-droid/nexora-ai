# NEXORA AI

NEXORA is an independent AI chat interface. The public website is a free showcase; the real, no-API-bill chat runs locally on your own computer through Ollama.

## Live website

**[Open NEXORA](https://swissmissboss-droid.github.io/nexora-ai/)**

GitHub Pages can host the interface, but it cannot run a model on your computer. The live Pages version is therefore a showcase. For real AI replies at no API cost, run NEXORA locally by following the steps below.

## Free local AI setup

This version uses [Ollama](https://ollama.com/) to run a model on your own computer. No OpenAI API key, API billing account, or hosted AI server is required.

1. Install Ollama using its [official download page](https://ollama.com/download).
2. Open a terminal and download the default model:

   ```bash
   ollama pull qwen2.5:3b
   ```

   This model download is about 1.9 GB. Model speed depends on your computer's memory and processor/GPU.

3. Download the NEXORA repository:

   ```bash
   git clone https://github.com/swissmissboss-droid/nexora-ai.git
   cd nexora-ai
   ```

4. Start the NEXORA local server:

   ```bash
   npm start
   ```

5. Open **http://127.0.0.1:3000** in your browser.

Ollama must be running before you send messages. On systems where it is not already running as a service, start it in a separate terminal with `ollama serve`. If NEXORA says the model is missing, run `ollama pull qwen2.5:3b`.

The NEXORA server binds to `127.0.0.1` by default. This keeps the local model endpoint on your own computer rather than exposing it to the internet. Chat messages are sent to the local Ollama service, not to the OpenAI API.

## Optional: OpenAI's open-weight local model

Ollama also provides **OpenAI gpt-oss:20b**. This is an OpenAI open-weight model you can run locally; it is **not the hosted ChatGPT service**, and it does not connect to a ChatGPT account. The model download is about 14 GB and Ollama says the 20B version can run on systems with as little as 16 GB of memory.

To use it instead of the default model:

```bash
ollama pull gpt-oss:20b
OLLAMA_MODEL=gpt-oss:20b npm start
```

Reference: [OpenAI gpt-oss model on Ollama](https://ollama.com/library/gpt-oss).

## Why this version does not use ChatGPT sign-in

OpenAI's ChatGPT-plan integration for open-source tools is designed for a user's local app runtime. The official example describes eligible ChatGPT Plus and Pro accounts for plan-powered requests. It is not a way to make one shared GitHub Pages website spend one person's subscription allowance for visitors. The terms require requests to be for the authenticated user's own activity and prohibit sharing or pooling subscription usage.

- [OpenAI's open-source Sign in with ChatGPT guide](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)
- [Sign in with ChatGPT terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)

A Free ChatGPT account is not documented as eligible for the Plus/Pro plan-powered flow in that guide. A browser-only ChatGPT wrapper with no backend or local model cannot safely or legitimately send prompts to ChatGPT. NEXORA will not ask for ChatGPT passwords, session cookies, or API keys.

## Configuration

The local server works without a `.env` file. Optional settings:

| Variable | Default | Purpose |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Model tag installed in Ollama |
| `HOST` | `127.0.0.1` | Local-only bind address |
| `PORT` | `3000` | NEXORA local web port |

Copy `.env.example` to `.env` if you want to change these values. Do not expose the local server to the public internet.

## Checks

```bash
npm run check
```

The check validates the Node.js server syntax. The calculator and browser chat history are available in the interface; model replies require Ollama and the selected local model.
