import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.OPENAI_MODEL || 'gpt-6-luna';
const buckets = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 12;
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon' };

function json(res, status, body) { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' }); res.end(JSON.stringify(body)); }
function configured() { return Boolean(process.env.OPENAI_API_KEY && process.env.NEXORA_ACCESS_CODE); }
function codeMatches(expected, received) { if (!expected || !received) return false; const a=Buffer.from(expected); const b=Buffer.from(received); return a.length===b.length && timingSafeEqual(a,b); }
function authorized(req, res) {
  const expected=process.env.NEXORA_ACCESS_CODE;
  if (!expected) { json(res,503,{error:'The server owner has not configured the NEXORA beta access code.'}); return false; }
  if (!codeMatches(expected, req.headers['x-nexora-access-code'])) { json(res,401,{error:'The NEXORA beta access code is missing or incorrect.'}); return false; }
  const ip=(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const now=Date.now(); let bucket=buckets.get(ip) || {start:now,count:0};
  if (now-bucket.start>=WINDOW_MS) bucket={start:now,count:0};
  bucket.count++; buckets.set(ip,bucket);
  if (bucket.count>MAX_PER_WINDOW) { json(res,429,{error:'Too many requests. Please try again in a few minutes.'}); return false; }
  return true;
}
async function readBody(req) {
  const chunks=[]; let size=0;
  for await (const chunk of req) { size+=chunk.length; if(size>48*1024) throw new Error('Request is too large.'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Error('Request body must be valid JSON.'); }
}
function outputText(data) {
  if (typeof data.output_text==='string' && data.output_text.trim()) return data.output_text.trim();
  const parts=[]; for(const item of data.output || []) for(const part of item.content || []) if(part.type==='output_text' && typeof part.text==='string') parts.push(part.text);
  return parts.join('\n').trim();
}
async function chat(req,res) {
  if (!process.env.OPENAI_API_KEY) { json(res,503,{error:'The AI service is not configured on this server yet.'}); return; }
  if (!authorized(req,res)) return;
  let body; try { body=await readBody(req); } catch(e) { json(res,400,{error:e.message}); return; }
  if (!Array.isArray(body.messages) || body.messages.length<1 || body.messages.length>20) { json(res,400,{error:'Send between 1 and 20 conversation messages.'}); return; }
  const messages=[];
  for (const m of body.messages) {
    if (!m || !['user','assistant'].includes(m.role) || typeof m.content!=='string') { json(res,400,{error:'Messages must have user/assistant roles and text content.'}); return; }
    const content=m.content.trim(); if(!content || content.length>6000) { json(res,400,{error:'Each message must be 1–6,000 characters.'}); return; }
    messages.push({role:m.role,content});
  }
  const instructions='You are NEXORA, a helpful assistant in an independent third-party web app. Be accurate and clear, state uncertainty, and never claim to be ChatGPT or an official OpenAI product. ' + (body.creativeMode===true ? 'Use an imaginative and exploratory style while staying accurate.' : 'Use a practical, clear style.');
  let upstream; try {
    upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,instructions,input:messages,max_output_tokens:1200})});
  } catch { json(res,502,{error:'NEXORA could not reach the AI provider. Please retry.'}); return; }
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok) { json(res,upstream.status===429?429:502,{error:upstream.status===429?'The AI service is temporarily rate-limited.':'The AI provider rejected this request. Check server configuration.'}); return; }
  const reply=outputText(data); if(!reply) { json(res,502,{error:'The AI provider returned no text.'}); return; }
  json(res,200,{reply,model:MODEL});
}
async function staticFile(pathname,res) {
  let requested; try { requested=decodeURIComponent(pathname==='/'?'/index.html':pathname); } catch { res.writeHead(400); res.end('Bad request'); return; }
  const file=path.normalize(path.join(ROOT,requested));
  if(!file.startsWith(ROOT+path.sep) && file!==path.join(ROOT,'index.html')) { res.writeHead(403); res.end('Forbidden'); return; }
  try { const data=await readFile(file); res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()] || 'application/octet-stream','X-Content-Type-Options':'nosniff'}); res.end(data); }
  catch { res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}); res.end('Not found'); }
}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url || '/', 'http://localhost');
  if(req.method==='GET' && url.pathname==='/api/health') { json(res,200,{configured:configured(),model:MODEL}); return; }
  if(req.method==='POST' && url.pathname==='/api/chat') { await chat(req,res); return; }
  if(req.method==='GET' && !url.pathname.startsWith('/api/')) { await staticFile(url.pathname,res); return; }
  json(res,404,{error:'Route not found.'});
});
server.listen(PORT,'0.0.0.0',()=>{ console.log('NEXORA listening on port '+PORT); if(!configured()) console.log('Configure OPENAI_API_KEY and NEXORA_ACCESS_CODE to enable AI.'); });