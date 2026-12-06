import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const OLLAMA_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
const buckets = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 60;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(body));
}

async function getOllamaStatus() {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) return { running: false, configured: false };
    const data = await response.json();
    const models = Array.isArray(data.models) ? data.models : [];
    const installed = models.some((item) => item.name === MODEL || item.model === MODEL);
    return { running: true, configured: installed, model: MODEL };
  } catch {
    return { running: false, configured: false, model: MODEL };
  }
}

function isRateLimited(req, res) {
  const ip = req.socket.remoteAddress || 'local';
  const now = Date.now();
  let bucket = buckets.get(ip) || { start: now, count: 0 };
  if (now - bucket.start >= WINDOW_MS) bucket = { start: now, count: 0 };
  bucket.count += 1;
  buckets.set(ip, bucket);
  if (bucket.count <= MAX_PER_WINDOW) return false;
  json(res, 429, { error: 'Too many requests. Please wait a few minutes and try again.' });
  return true;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 48 * 1024) throw new Error('Request is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('Request body must be valid JSON.');
  }
}

async function chat(req, res) {
  if (isRateLimited(req, res)) return;

  let body;
  try {
    body = await readBody(req);
  } catch (error) {
    json(res, 400, { error: error.message });
    return;
  }

  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
    json(res, 400, { error: 'Send between 1 and 20 conversation messages.' });
    return;
  }

  const messages = [];
  for (const message of body.messages) {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
      json(res, 400, { error: 'Messages must have user/assistant roles and text content.' });
      return;
    }
    const content = message.content.trim();
    if (!content || content.length > 6000) {
      json(res, 400, { error: 'Each message must be 1–6,000 characters.' });
      return;
    }
    messages.push({ role: message.role, content });
  }

  const system = 'You are NEXORA, an independent AI assistant. Be helpful, accurate, and clear. State uncertainty when needed. Do not claim to be ChatGPT or a hosted OpenAI product. ' +
    (body.creativeMode === true
      ? 'Use an imaginative, exploratory style while staying accurate.'
      : 'Use a practical, clear style.');

  const status = await getOllamaStatus();
  if (!status.running) {
    json(res, 503, { error: 'Ollama is not running. Start Ollama, then try again.' });
    return;
  }
  if (!status.configured) {
    json(res, 503, { error: `The model ${MODEL} is not installed yet. Run: ollama pull ${MODEL}` });
    return;
  }

  let upstream;
  try {
    upstream = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: system }, ...messages],
        stream: false,
        options: { num_ctx: 8192 }
      }),
      signal: AbortSignal.timeout(180000)
    });
  } catch (error) {
    const message = error.name === 'TimeoutError' || error.name === 'AbortError'
      ? 'The local model took too long to respond. Try a smaller model or a shorter prompt.'
      : 'NEXORA could not reach Ollama. Make sure Ollama is running.';
    json(res, 503, { error: message });
    return;
  }

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const details = typeof data.error === 'string' ? data.error : '';
    json(res, 502, { error: details.includes('not found')
      ? `Model ${MODEL} is not installed. Run: ollama pull ${MODEL}`
      : 'The local model could not complete this request.' });
    return;
  }

  const reply = data.message?.content;
  if (typeof reply !== 'string' || !reply.trim()) {
    json(res, 502, { error: 'The local model returned an empty response. Please retry.' });
    return;
  }
  json(res, 200, { reply: reply.trim(), model: MODEL, provider: 'ollama-local' });
}

async function staticFile(pathname, res) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  const file = path.resolve(ROOT, `.${decoded}`);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer'
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/health') {
    const status = await getOllamaStatus();
    json(res, 200, status);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/api/chat') {
    await chat(req, res);
    return;
  }
  if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
    await staticFile(url.pathname, res);
    return;
  }
  json(res, 404, { error: 'Route not found.' });
});

server.listen(PORT, HOST, () => {
  console.log(`NEXORA is running at http://${HOST}:${PORT}`);
  console.log(`Local model: ${MODEL}`);
  console.log('The web server is bound to localhost; remote devices cannot use this local AI session.');
});
