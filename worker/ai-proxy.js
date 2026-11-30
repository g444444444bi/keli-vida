/* Keli Vida · Academia IA — backend seguro de IA (Cloudflare Workers, plano gratuito)
 *
 * O QUE FAZ: recebe do aplicativo {provider, model, system, messages, ...}, confere o login do Firebase (ID token) e chama
 * o provedor de IA com a chave guardada como SEGREDO do Worker. A chave nunca vai para o navegador nem para o GitHub.
 *
 * SEGREDOS (wrangler secret put NOME — nunca escreva valores neste arquivo):
 *   GEMINI_API_KEY | ANTHROPIC_API_KEY | OPENAI_API_KEY   (configure apenas o(s) que for usar)
 *   ALLOWED_UID    (recomendado) UID do Firebase autorizado a usar o Worker; outros logins recebem 403
 * VARIÁVEIS (wrangler.toml [vars]): FIREBASE_PROJECT_ID="keli-vida", ALLOWED_ORIGIN="https://g444444444bi.github.io",
 *   DEFAULT_MODEL_GEMINI, DEFAULT_MODEL_ANTHROPIC, DEFAULT_MODEL_OPENAI, DAILY_LIMIT="60"
 * KV (binding RATE) OBRIGATÓRIO: contador diário por usuário (máx. 60). Sem ele o Worker recusa as chamadas.
 * Não grava o conteúdo das conversas em nenhum lugar e não escreve o corpo das requisições em logs.
 */
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
let jwksCache = { at: 0, keys: null };

/** valida um ID token do Firebase Auth (RS256) e devolve o payload; lança erro se inválido */
export async function verifyFirebaseToken(token, projectId, getJwks = defaultJwks, now = Date.now()) {
  const parts = String(token || '').split('.'); if (parts.length !== 3) throw new Error('token malformado');
  const head = JSON.parse(new TextDecoder().decode(b64u(parts[0]))), payload = JSON.parse(new TextDecoder().decode(b64u(parts[1])));
  if (head.alg !== 'RS256') throw new Error('algoritmo inválido');
  const keys = await getJwks(); const jwk = keys.find(k => k.kid === head.kid); if (!jwk) throw new Error('chave desconhecida');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('assinatura inválida');
  const t = Math.floor(now / 1000);
  if (payload.aud !== projectId || payload.iss !== 'https://securetoken.google.com/' + projectId) throw new Error('projeto inválido');
  if (!payload.sub || payload.exp < t || payload.iat > t + 300) throw new Error('token expirado');
  return payload;
}
async function defaultJwks() {
  if (jwksCache.keys && Date.now() - jwksCache.at < 3600e3) return jwksCache.keys;
  const r = await fetch(JWKS_URL); if (!r.ok) throw new Error('não foi possível obter as chaves do Firebase');
  jwksCache = { at: Date.now(), keys: (await r.json()).keys }; return jwksCache.keys;
}
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; const allow = env.ALLOWED_ORIGIN || 'https://g444444444bi.github.io'; return { 'Access-Control-Allow-Origin': o === allow ? o : allow, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' }; };
const json = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, h) });

async function callGemini(env, b, model) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, signal: AbortSignal.timeout(40000), body: JSON.stringify({ systemInstruction: { parts: [{ text: b.system }] }, contents: b.messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { temperature: b.temperature, maxOutputTokens: Math.min(Math.max(b.maxTokens * 4, 1024), 16384), responseMimeType: b.json ? 'application/json' : 'text/plain' } }) });
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'erro do Gemini'), { status: r.status });
  const c0 = (j.candidates || [])[0] || {}; let txt = ((c0.content || {}).parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (c0.finishReason === 'MAX_TOKENS' && !b.json) txt += '\n\n[Resposta interrompida pelo limite de tamanho. Peça para continuar.]';
  if (!txt) throw Object.assign(new Error('o modelo não devolveu texto (' + (c0.finishReason || 'sem motivo') + ')'), { status: 503 });
  return txt;
}
async function callAnthropic(env, b, model) {
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: b.maxTokens, temperature: b.temperature, system: b.system, messages: b.messages }) });
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'erro da Anthropic'), { status: r.status });
  return (j.content || []).map(c => c.text || '').join('');
}
async function callOpenAI(env, b, model) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.OPENAI_API_KEY }, body: JSON.stringify({ model, temperature: b.temperature, max_tokens: b.maxTokens, response_format: b.json ? { type: 'json_object' } : undefined, messages: [{ role: 'system', content: b.system }, ...b.messages] }) });
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'erro da OpenAI'), { status: r.status });
  return ((j.choices || [])[0] || { message: { content: '' } }).message.content || '';
}
let geminiPick = { at: 0, name: '' };
/** escolhe o modelo Gemini "flash" estável mais novo que a chave realmente pode usar (camada gratuita) */
async function pickGemini(env) {
  if (geminiPick.name && Date.now() - geminiPick.at < 6 * 3600e3) return geminiPick.name;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }); const j = await r.json();
    const c = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash$/.test(n));
    c.sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]));
    if (c[0]) geminiPick = { at: Date.now(), name: c[0] };
  } catch (e) { }
  return geminiPick.name || 'gemini-2.5-flash';
}
const PROV = { gemini: [callGemini, 'GEMINI_API_KEY', 'DEFAULT_MODEL_GEMINI', 'gemini-3.6-flash'], anthropic: [callAnthropic, 'ANTHROPIC_API_KEY', 'DEFAULT_MODEL_ANTHROPIC', 'claude-sonnet-5-5'], openai: [callOpenAI, 'OPENAI_API_KEY', 'DEFAULT_MODEL_OPENAI', 'gpt-4o-mini'] };

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json({ error: 'método não permitido' }, 405, h);
    { const o = req.headers.get('Origin'); if (o && o !== (env.ALLOWED_ORIGIN || 'https://g444444444bi.github.io')) return json({ error: 'origem não permitida' }, 403, h); }
    if ((req.headers.get('content-length') || 0) > 400000) return json({ error: 'requisição grande demais' }, 413, h);
    let user; try { user = await verifyFirebaseToken((req.headers.get('Authorization') || '').replace(/^Bearer /, ''), env.FIREBASE_PROJECT_ID || 'keli-vida'); } catch (e) { return json({ error: 'não autenticado' }, 401, h); }
    if (env.ALLOWED_UID && user.sub !== env.ALLOWED_UID) return json({ error: 'acesso negado' }, 403, h);
    let b; try { b = await req.json(); } catch (e) { return json({ error: 'JSON inválido' }, 400, h); }
    if (b.action === 'models') { // lista os modelos Gemini que a chave realmente pode usar (não consome a cota diária)
      if (!env.GEMINI_API_KEY) return json({ error: 'Gemini não configurado' }, 501, h);
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }); const j = await r.json();
      if (!r.ok) return json({ error: (j.error && j.error.message) || 'erro ao listar modelos', code: j.error && j.error.code }, 502, h);
      return json({ models: (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')) }, r.ok ? 200 : 502, h);
    }
    const P = PROV[b.provider]; if (!P) return json({ error: 'provedor desconhecido' }, 400, h);
    if (!env[P[1]]) return json({ error: 'provedor não configurado no backend' }, 501, h);
    if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 40) return json({ error: 'mensagens inválidas' }, 400, h);
    b = { system: String(b.system || '').slice(0, 60000), messages: b.messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 30000) })), maxTokens: Math.min(+b.maxTokens || 2048, 8192), temperature: Math.min(Math.max(+b.temperature || 0.4, 0), 1), json: !!b.json, model: b.model };
    if (!env.RATE) return json({ error: 'controle de consumo não configurado no backend' }, 503, h); // sem contador, não atende (nunca consumir sem limite)
    { const k = 'u:' + user.sub + ':' + new Date().toISOString().slice(0, 10), n = +(await env.RATE.get(k)) || 0; if (n >= Math.min(+env.DAILY_LIMIT || 60, 60)) return json({ error: 'limite diário do backend atingido' }, 429, h); await env.RATE.put(k, String(n + 1), { expirationTtl: 172800 }); }
    const model = b.model || env[P[2]] || (b.provider === 'gemini' ? await pickGemini(env) : P[3]);
    const chain = b.provider === 'gemini' ? [...new Set([model, 'gemini-3.6-flash', 'gemini-flash-latest'])] : [model]; let lastErr;
    for (const m of chain) { try { const text = await P[0](env, b, m); return json({ text, model: m }, 200, h); } catch (e) { lastErr = e; if (![429, 500, 502, 503, 504, 404].includes(e.status) && e.name !== 'TimeoutError') break; } }
    try { throw lastErr; }
    catch (e) { return json({ error: e.message || 'falha no provedor' }, e.status === 429 ? 429 : 502, h); }
  },
};
