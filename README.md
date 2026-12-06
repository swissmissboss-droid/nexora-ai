# NEXORA AI

NEXORA is an independent AI workspace interface. The repository contains a static website and a small Node.js server that keeps the OpenAI API key on the server rather than exposing it in browser JavaScript.

## Live website

**[Open NEXORA AI](https://swissmissboss-droid.github.io/nexora-ai/)** — the GitHub Pages deployment completed successfully. The current live version is the interface only; its status indicator will say the AI backend is not deployed until the Node service is hosted and configured.

## Current deployment paths

- **GitHub Pages:** publishes only the static `index.html` interface. GitHub Pages cannot execute the Node server, so AI chat requests remain unavailable on the Pages URL until the separate Node backend is deployed.
- **Combined Node deployment (recommended for the API-backed version):** deploy the repository as a Node web service. The included `render.yaml` is a deployment blueprint for Render. The Node server serves the website and `/api/chat` from the same origin.

## Real AI responses

The backend calls the OpenAI Responses API. It does not use a ChatGPT subscription or sign in to a user's ChatGPT account. API usage is billed separately from ChatGPT subscriptions.

Before enabling the backend, configure these private environment variables in the hosting provider:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Server-only OpenAI API credential. Never put this in `index.html` or a `VITE_`/browser variable. |
| `NEXORA_ACCESS_CODE` | Private beta access code required by the server for chat requests. Use a unique random value and share it only with intended testers. |
| `OPENAI_MODEL` | Optional model name. Defaults to `gpt-6-luna`. |

Do not commit `.env` files or real secrets. `.env.example` is only a template.

The server applies a basic in-memory IP rate limit (12 requests per 10 minutes), limits request size and message length, and requires the beta access code. This is a starter protection layer, not a replacement for a production user-account system, durable abuse prevention, or a security review. Keep the AI backend private while testing.

## Run locally

Requires Node.js 20 or newer.

```bash
cp .env.example .env
# Edit .env locally with credentials supplied/managed by the project owner.
npm start
```

Then open `http://localhost:3000`. The calculator and local chat history work without the AI backend; live model replies require both server variables `OPENAI_API_KEY` and `NEXORA_ACCESS_CODE`.

## ChatGPT sign-in / using a ChatGPT plan

NEXORA does **not** currently offer Sign in with ChatGPT or use a visitor's ChatGPT plan. OpenAI's published guidance limits ChatGPT-plan usage through the open-source integration to tools and personal projects that run locally; remotely hosted apps must request approval first. Website identity sign-in is also currently a limited partner integration. Do not add a fake sign-in button or claim that ChatGPT plan usage is active.

Relevant OpenAI guidance:

- [Sign in with ChatGPT quickstart](https://developers.openai.com/siwc/quickstart)
- [Open-source app integration](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)
- [Sign in with ChatGPT terms](https://openai.com/policies/sign-in-with-chatgpt-terms/)

## Privacy notes

- Conversation history is saved in the visitor's browser using local storage.
- When the visitor sends a message with the backend configured, its text and recent conversation context are sent to the server and then to the configured model provider.
- The current attachment control records file names only. File contents are not uploaded or processed.
- No account database or ChatGPT sign-in is included.