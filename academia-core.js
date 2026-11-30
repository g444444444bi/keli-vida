/* Academia IA — núcleo: armazenamento local (IndexedDB), sincronização Firestore (users/{uid}/acad_*), IA e registro de integridade.
   Nenhum dado pessoal vive neste arquivo. Nenhuma chave de API é usada aqui: a IA passa por um backend próprio (ver worker/ai-proxy.js). */
'use strict';
(function () {
const A = window.Acad = window.Acad || {};
const COLS = ['projects', 'convs', 'docs', 'refs', 'chapters', 'reviews', 'schedule', 'library', 'versions', 'integrity', 'prefs', 'opps'];
A.COLS = COLS;
A.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
A.now = () => Date.now();
A.day = () => new Date().toISOString().slice(0, 10);
A.c = {}; COLS.forEach(c => A.c[c] = []);
A.ready = false; A.ns = null; A.meta = { lastPull: {}, dirty: {}, writes: { day: '', n: 0 }, ai: { day: '', n: 0 } };
A.st = { sec: 'home', pid: '', tab: {}, busy: {}, docConsent: {}, listeners: [] };

/* ---------- IndexedDB ---------- */
A.db = {
  h: null,
  open(ns) {
    return new Promise((res, rej) => {
      const q = indexedDB.open('kelivida-acad-' + ns, 1);
      q.onupgradeneeded = () => { const db = q.result; COLS.forEach(n => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' }); }); ['blobs', 'meta'].forEach(n => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n); }); };
      q.onsuccess = () => { if (this.h) try { this.h.close(); } catch (e) { } this.h = q.result; res(q.result); };
      q.onerror = () => rej(q.error);
    });
  },
  tx(store, mode, fn) { return new Promise((res, rej) => { const t = this.h.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  get(s, k) { return this.tx(s, 'readonly', st => st.get(k)); },
  all(s) { return this.tx(s, 'readonly', st => st.getAll()); },
  put(s, v, k) { return this.tx(s, 'readwrite', st => k === undefined ? st.put(v) : st.put(v, k)); },
  del(s, k) { return this.tx(s, 'readwrite', st => st.delete(k)); },
};

/* ---------- inicialização (um banco por conta: isolamento por usuário) ---------- */
A.init = async function () {
  const ns = (typeof Cloud !== 'undefined' && Cloud.uid) ? Cloud.uid : 'local';
  if (A.ready && A.ns === ns) return;
  A.ready = false; A.ns = ns;
  await A.db.open(ns);
  for (const c of COLS) A.c[c] = (await A.db.all(c)).filter(x => !x.deleted);
  const m = await A.db.get('meta', 'm');
  A.meta = Object.assign({ lastPull: {}, dirty: {}, writes: { day: '', n: 0 }, ai: { day: '', n: 0 } }, m || {});
  if (ns !== 'local' && !A.meta.adopted) { try { await adoptLocal(); } catch (e) { console.warn('adopt', e); } A.meta.adopted = true; saveMeta(); }
  A.ready = true; if (A.rag) A.rag.reset();
  if (!A.st.pid || !A.get('projects', A.st.pid)) A.st.pid = A.pref('lastProject') && A.get('projects', A.pref('lastProject')) ? A.pref('lastProject') : (A.c.projects[0] || {}).id || '';
};
async function adoptLocal() { // trabalho feito sem login passa a pertencer à conta (copiado, nunca apagado do aparelho)
  const old = await new Promise((res, rej) => { const q = indexedDB.open('kelivida-acad-local', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onupgradeneeded = () => { q.transaction.abort(); res(null); }; }).catch(() => null);
  if (!old) return;
  const rd = (s) => new Promise(r => { try { const q = old.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); } catch (e) { r([]); } });
  for (const c of COLS) { for (const o of (await rd(c))) { if (o.deleted || A.get(c, o.id)) continue; A.c[c].push(o); await A.db.put(c, o); A.meta.dirty[c + '/' + o.id] = 1; } }
  try { const ks = await new Promise(r => { const q = old.transaction('blobs').objectStore('blobs').getAllKeys(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); }); for (const k of ks) { const b = await new Promise(r => { const q = old.transaction('blobs').objectStore('blobs').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (b) await A.db.put('blobs', b, k); } } catch (e) { }
  old.close();
}
let _mt; function saveMeta() { clearTimeout(_mt); _mt = setTimeout(() => { try { A.db.put('meta', A.meta, 'm'); } catch (e) { } }, 300); }
A.saveMeta = saveMeta;

/* ---------- acesso a dados ---------- */
A.get = (col, id) => A.c[col].find(x => x.id === id) || null;
A.by = (col, pid) => A.c[col].filter(x => x.projectId === pid);
A.put = async function (col, o) {
  o.updatedAt = A.now(); if (!o.createdAt) o.createdAt = o.updatedAt;
  const arr = A.c[col], i = arr.findIndex(x => x.id === o.id); if (i >= 0) arr[i] = o; else arr.push(o);
  await A.db.put(col, o); A.meta.dirty[col + '/' + o.id] = 1; saveMeta(); A.sync.queue(); return o;
};
A.del = async function (col, id) {
  A.c[col] = A.c[col].filter(x => x.id !== id);
  await A.db.put(col, { id, deleted: true, updatedAt: A.now() }); A.meta.dirty[col + '/' + id] = 1; saveMeta(); A.sync.queue();
};
A.files = {
  put: (id, blob) => A.db.put('blobs', blob, id), get: id => A.db.get('blobs', id), del: id => A.db.del('blobs', id).catch(() => { }),
};

/* ---------- preferências ---------- */
A.DEFAULT_BACKEND = 'https://academia-ia.kelivida-academia.workers.dev'; // endereço público do Worker (não é segredo); preenchido após o deploy
const PREF_DEFAULT = { id: 'main', mode: 'combinada', provider: 'proxy', proxyUrl: '', aiProv: 'gemini', model: '', anonymize: true, anonNames: '', ollamaUrl: 'http://localhost:11434', ollamaModel: '', allowDocs: false, dailyAiLimit: 60, lastProject: '', voice: true, privacyAck: false };
A.pref = k => { const p = A.c.prefs.find(x => x.id === 'main') || PREF_DEFAULT; let v = p[k] === undefined ? PREF_DEFAULT[k] : p[k]; if (k === 'proxyUrl' && !v) v = A.DEFAULT_BACKEND; return v; };
A.setPref = async obj => { const p = A.c.prefs.find(x => x.id === 'main') || Object.assign({}, PREF_DEFAULT); Object.assign(p, obj); await A.put('prefs', p); };

/* ---------- sincronização Firestore (plano Spark) ---------- */
const fsSafe = v => Array.isArray(v) ? v.map(x => Array.isArray(x) ? { __a: fsSafe(x) } : fsSafe(x)) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).filter(([k]) => k[0] !== '_').map(([k, x]) => [k, fsSafe(x)])) : v;
const unSafe = v => Array.isArray(v) ? v.map(x => (x && x.__a) ? unSafe(x.__a) : unSafe(x)) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unSafe(x)])) : v;
A.sync = {
  state: 'off', msg: '', last: 0, timer: null, busy: false, skipped: 0,
  usable() { return !!(typeof Cloud !== 'undefined' && Cloud.uid && Cloud.db && Cloud.m && Cloud.m.fs && !(typeof isDemo === 'function' && isDemo())); },
  queue() { if (!this.usable()) { this.state = 'off'; return; } clearTimeout(this.timer); this.timer = setTimeout(() => this.push().catch(() => { }), 3000); },
  budget() { const w = A.meta.writes; if (w.day !== A.day()) { w.day = A.day(); w.n = 0; } return 12000 - w.n; }, // limite Spark: 20.000 gravações/dia, divididas com os demais módulos
  async push() {
    if (!this.usable() || !A.ready || this.busy) return; this.busy = true; this.state = 'busy';
    const fs = Cloud.m.fs; let n = 0;
    try {
      for (const key of Object.keys(A.meta.dirty)) {
        if (this.budget() <= 0) { this.state = 'err'; this.msg = 'Limite diário de gravações atingido; continua amanhã (os dados ficam salvos neste aparelho).'; break; }
        const [col, id] = key.split('/'); const o = await A.db.get(col, id);
        if (!o) { delete A.meta.dirty[key]; continue; }
        const data = o.deleted ? { id, deleted: true, updatedAt: o.updatedAt } : fsSafe(o); const json = JSON.stringify(data);
        if (json.length > 900000) { this.skipped++; delete A.meta.dirty[key]; this.msg = 'Um item é grande demais para a nuvem e ficou só neste aparelho.'; continue; }
        await fs.setDoc(fs.doc(Cloud.db, 'users', Cloud.uid, 'acad_' + col, id), JSON.parse(json));
        delete A.meta.dirty[key]; A.meta.writes.n++; n++;
      }
      this.state = this.state === 'err' ? 'err' : 'ok'; this.last = A.now();
    } catch (e) { console.warn('acad push', e); this.state = 'err'; this.msg = 'Não foi possível sincronizar agora; os dados continuam neste aparelho.'; }
    finally { this.busy = false; saveMeta(); }
    return n;
  },
  async pull(force) {
    if (!this.usable() || !A.ready) return 0; if (!force && A.now() - this.lastPullAt < 60000) return 0; this.lastPullAt = A.now();
    const fs = Cloud.m.fs; let changed = 0;
    try {
      for (const col of COLS) {
        let since = A.meta.lastPull[col] || 0;
        for (let guard = 0; guard < 20; guard++) {
          const q = fs.query(fs.collection(Cloud.db, 'users', Cloud.uid, 'acad_' + col), fs.where('updatedAt', '>', since), fs.orderBy('updatedAt'), fs.limit(200));
          const snap = await fs.getDocs(q); let got = 0;
          for (const d of snap.docs) { got++; const r = unSafe(d.data()); r.id = r.id || d.id; since = Math.max(since, r.updatedAt || 0); if (await applyRemote(col, r)) changed++; }
          if (got < 200) break;
        }
        A.meta.lastPull[col] = since;
      }
      this.state = 'ok'; this.last = A.now();
    } catch (e) { console.warn('acad pull', e); this.state = 'err'; this.msg = 'Não foi possível buscar atualizações da nuvem.'; }
    saveMeta(); if (changed && A.rag) A.rag.reset(); return changed;
  },
  lastPullAt: 0,
};
async function applyRemote(col, r) {
  const loc = A.get(col, r.id), dirty = A.meta.dirty[col + '/' + r.id];
  if (loc && (loc.updatedAt || 0) >= (r.updatedAt || 0)) return false;
  if (r.deleted) { A.c[col] = A.c[col].filter(x => x.id !== r.id); await A.db.put(col, r); delete A.meta.dirty[col + '/' + r.id]; return true; }
  if (loc && dirty && col === 'chapters' && loc.html && loc.html !== r.html) { // nunca perder texto: o trecho local vira uma versão
    const v = { id: A.id(), projectId: loc.projectId, chapterId: loc.id, html: loc.html, label: 'Cópia local antes de mesclar com a nuvem', auto: true, wc: A.wc(loc.html) };
    A.c.versions.push(v); v.createdAt = v.updatedAt = A.now(); await A.db.put('versions', v); A.meta.dirty['versions/' + v.id] = 1;
  }
  const i = A.c[col].findIndex(x => x.id === r.id); if (i >= 0) A.c[col][i] = r; else A.c[col].push(r);
  await A.db.put(col, r); delete A.meta.dirty[col + '/' + r.id]; return true;
}
A.wc = html => { const t = String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim(); return t ? t.split(/\s+/).length : 0; };

/* ---------- registro de integridade científica (automático) ---------- */
A.log = async function (e) {
  const o = Object.assign({ id: A.id(), projectId: A.st.pid || '', date: new Date().toISOString(), model: '', assistant: '', type: '', doc: '', suggested: '', approved: '', sources: [], note: '' }, e);
  await A.put('integrity', o); return o;
};

/* ---------- IA: camada independente de provedor ---------- */
const BASE_RULES = `Você é um assistente acadêmico dentro do aplicativo Keli Vida, a serviço de uma professora e pesquisadora brasileira. Responda em português do Brasil, com clareza, rigor e tom acolhedor e profissional. Não exija que a usuária conheça engenharia de prompts: entenda o objetivo, faça perguntas orientadoras quando faltar informação e conduza por etapas.
REGRAS OBRIGATÓRIAS DE INTEGRIDADE:
1. Nunca invente autores, títulos, DOI, páginas, citações, dados, participantes, entrevistas ou resultados. Só cite referências que estejam nas FONTES fornecidas abaixo; se faltar fonte, diga "não consegui confirmar" e sugira como buscar.
2. Diferencie explicitamente EVIDÊNCIA (vem de fonte fornecida), INTERPRETAÇÃO (sua leitura) e SUGESTÃO (proposta a ser decidida pela autora).
3. Preserve a autoria e a voz da autora; proponha, não imponha. Nunca altere o documento original: apresente sugestões separadas.
4. Informe quando algo não puder ser confirmado. Não prometa aprovação acadêmica nem afirme originalidade científica comprovada.
5. Não apresente detectores de IA ou percentuais de plágio/autoria como prova. Não ajude a ocultar indevidamente o uso de IA.
6. Proteja crianças e estudantes: nunca peça nem repita nomes, documentos ou dados identificáveis; recomende anonimização e cuidados éticos (TCLE/TALE, comitê de ética, LGPD).
7. Respeite o MODO DE PESQUISA informado.`;
const MODE_RULES = {
  minhas: 'MODO DE PESQUISA: SOMENTE MINHAS FONTES. Use exclusivamente os trechos dos documentos da usuária fornecidos abaixo. Não use conhecimento externo como fonte nem sugira referências que não estejam nos trechos. Se a resposta não estiver neles, diga isso.',
  web: 'MODO DE PESQUISA: PESQUISA CIENTÍFICA NA INTERNET. Use apenas as referências externas verificáveis fornecidas abaixo (com DOI/link). Não use os documentos privados da usuária como fonte de evidência. Se faltar referência, diga que precisa pesquisar.',
  combinada: 'MODO DE PESQUISA: COMBINADA. Pode usar os trechos dos documentos da usuária e as referências externas fornecidas, SEMPRE indicando a origem de cada informação: [Minha biblioteca] ou [Fonte externa].',
};
A.MODE_LABEL = { minhas: '📁 Somente minhas fontes', web: '🌐 Pesquisa científica na internet', combinada: '🔄 Pesquisa combinada' };
A.mode = p => (p && p.mode) || A.pref('mode') || 'combinada';
A.ai = {
  cache: new Map(),
  cfg() { return { provider: A.pref('provider'), url: A.pref('proxyUrl'), aiProv: A.pref('aiProv'), model: A.pref('model'), ollamaUrl: A.pref('ollamaUrl'), ollamaModel: A.pref('ollamaModel') }; },
  configured() { const c = this.cfg(); return (c.provider === 'proxy' && /^https:\/\//.test(c.url)) || (c.provider === 'ollama' && !!c.ollamaModel); },
  label() { const c = this.cfg(); if (!this.configured()) return null; return c.provider === 'ollama' ? 'Ollama local · ' + c.ollamaModel : ({ gemini: 'Google Gemini', anthropic: 'Claude (Anthropic)', openai: 'OpenAI' }[c.aiProv] || c.aiProv) + (c.model ? ' · ' + c.model : ''); },
  tokens: s => Math.ceil(String(s || '').length / 3.6),
  quota() { const q = A.meta.ai; if (q.day !== A.day()) { q.day = A.day(); q.n = 0; } return { used: q.n, limit: A.pref('dailyAiLimit') }; },
  /** detecta dados pessoais óbvios antes de enviar qualquer texto a um provedor externo */
  pii(text) {
    const w = [], t = String(text || '');
    if (/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(t)) w.push('CPF');
    if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(t)) w.push('e-mail');
    if (/\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/.test(t)) w.push('telefone');
    if (/\b(aluno|aluna|estudante|criança)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+/.test(t)) w.push('nome de aluno(a)/criança');
    return w;
  },
  /** oculta dados identificáveis antes de enviar a provedor externo (CPF, e-mail, telefone, nomes de alunos e nomes informados pela usuária) */
  anon(t) {
    let s = String(t || ''); if (!A.pref('anonymize')) return s;
    s = s.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[E-MAIL]').replace(/\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, '[TELEFONE]');
    s = s.replace(/\b(aluno|aluna|estudante|criança|menino|menina)\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)(\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)?/g, '$1 [NOME]');
    String(A.pref('anonNames') || '').split(/[,;\n]/).map(x => x.trim()).filter(x => x.length > 1).forEach((n, i) => { s = s.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[NOME ' + (i + 1) + ']'); });
    return s;
  },
  async preflight({ project, text, usesDocs }) {
    if (this.cfg().provider === 'ollama') return true; // modelo local: nada sai do computador
    if (project && project.sensitive && !A.pref('anonymize')) { toast('Este projeto envolve crianças/estudantes: ative “Anonimizar antes de enviar” em Configurações acadêmicas para usar a IA.', 'err'); return false; }
    if (!A.pref('privacyAck')) { const ok = await confirmBox({ title: 'Aviso de privacidade da IA', text: 'A IA usa o Google Gemini na camada gratuita. Nessa camada, o Google pode revisar e usar os textos enviados para melhorar seus produtos. Por isso: não envie dados de crianças ou estudantes, documentos sigilosos ou informações pessoais. O aplicativo oculta CPF, e-mail, telefone e nomes de alunos antes do envio e só manda os trechos necessários. Você concorda?', ok: 'Entendi e concordo', danger: false }); if (!ok) return false; await A.setPref({ privacyAck: true }); }
    const pii = this.pii(text), sens = project && project.sensitive;
    if (usesDocs && !A.pref('allowDocs') && !A.st.docConsent[(project || {}).id || '-']) {
      const ok = await confirmBox({ title: 'Enviar trechos dos seus documentos à IA?', text: `Para responder, trechos dos documentos deste projeto serão enviados ao provedor de IA (${this.label()}) pelo backend seguro. ${sens ? 'Este projeto está marcado como contendo dados de crianças/estudantes — anonimize antes. ' : ''}${pii.length ? 'Atenção: foram detectados possíveis dados pessoais (' + pii.join(', ') + '). ' : ''}Deseja continuar nesta sessão?`, ok: 'Autorizar nesta sessão', danger: false });
      if (!ok) return false; A.st.docConsent[(project || {}).id || '-'] = true;
    } else if (pii.length) {
      const ok = await confirmBox({ title: 'Possíveis dados pessoais no texto', text: 'Foram detectados: ' + pii.join(', ') + '. Esses dados seriam enviados ao provedor de IA. Prefere cancelar e anonimizar?', ok: 'Enviar mesmo assim', danger: false });
      if (!ok) return false;
    }
    return true;
  },
  /** monta o contexto autorizado do projeto selecionado (nunca mistura projetos) */
  projectContext(p) {
    if (!p) return '';
    const L = [['Título', p.title], ['Tipo de trabalho', p.type], ['Instituição', p.institution], ['Curso', p.course], ['Linha de pesquisa', p.line], ['Orientador(a)', p.advisor], ['Tema', p.theme], ['Problema de pesquisa', p.problem], ['Objetivos', p.objectives], ['Metodologia', p.method], ['Referencial teórico', p.theory], ['Observações', p.notes]].filter(x => x[1]);
    return 'CONTEXTO DO PROJETO (autorizado):\n' + (L.map(([k, v]) => `- ${k}: ${String(v).slice(0, 1200)}`).join('\n') || '- (projeto ainda sem detalhes preenchidos)');
  },
  system({ assistant, project, mode, excerpts = [], external = [], extra = '' }) {
    let s = BASE_RULES + '\n\n' + MODE_RULES[mode] + '\n\n' + (assistant ? 'PAPEL ESPECÍFICO — ' + assistant.name + ':\n' + assistant.system + '\n\n' : '') + this.projectContext(project);
    if (mode !== 'web' && excerpts.length) s += '\n\nTRECHOS DOS DOCUMENTOS DA USUÁRIA (use como [Minha biblioteca]):\n' + excerpts.map((e, i) => `[#${i + 1}] ${e.title}${e.page ? ' (p. ' + e.page + ')' : ''}: ${e.text}`).join('\n---\n');
    else if (mode === 'minhas') s += '\n\nNão há trechos relevantes nos documentos da usuária para esta pergunta; informe isso e peça que adicione fontes à biblioteca.';
    if (mode !== 'minhas' && external.length) s += '\n\nREFERÊNCIAS EXTERNAS ENCONTRADAS EM BASES CIENTÍFICAS (use como [Fonte externa]; a situação de verificação indicada deve ser repetida):\n' + external.map((r, i) => `[E${i + 1}] ${r.authors.slice(0, 4).join('; ')} (${r.year || 's.d.'}). ${r.title}. ${r.venue || ''}${r.doi ? ' DOI: ' + r.doi : ''}${r.url ? ' ' + r.url : ''} — base(s): ${(r.found || [r.src]).join(', ')}; situação: ${r.verified ? 'VERIFICADA' : 'apenas localizada'}`).join('\n');
    if (extra) s += '\n\n' + extra;
    return s;
  },
  async request({ system, messages, maxTokens = 2048, temperature = 0.4, json = false }) {
    const c = this.cfg(); if (!this.configured()) throw new Error('IA_NAO_CONFIGURADA');
    if (c.provider !== 'ollama') { system = this.anon(system); messages = messages.map(m => ({ role: m.role, content: this.anon(m.content) })); }
    const q = this.quota(); if (q.used >= q.limit) throw new Error('Limite diário de consultas à IA atingido (' + q.limit + '). Ajuste em Configurações acadêmicas ou volte amanhã.');
    const key = JSON.stringify([c.provider, c.aiProv, c.model || c.ollamaModel, system, messages, json]); const hit = this.cache.get(key);
    if (hit && A.now() - hit.t < 30 * 60000) return Object.assign({ cached: true }, hit.v);
    let out;
    if (c.provider === 'ollama') {
      const r = await fetch(c.ollamaUrl.replace(/\/$/, '') + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: c.ollamaModel, stream: false, format: json ? 'json' : undefined, options: { temperature }, messages: [{ role: 'system', content: system }, ...messages] }) }).catch(() => { throw new Error('Não consegui falar com o Ollama em ' + c.ollamaUrl + '. Ele está aberto neste computador? (O navegador do iPhone não acessa modelos locais.)'); });
      if (!r.ok) throw new Error('Ollama respondeu com erro ' + r.status);
      const j = await r.json(); out = { text: (j.message && j.message.content) || '', model: c.ollamaModel };
    } else {
      const u = typeof Cloud !== 'undefined' && Cloud.auth && Cloud.auth.currentUser; if (!u) throw new Error('Entre na sua conta do Keli Vida para usar a IA (o backend confere o seu login).');
      const tok = await u.getIdToken();
      const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ provider: c.aiProv, model: c.model || undefined, system, messages, maxTokens, temperature, json }) }).catch(() => { throw new Error('Não consegui acessar o backend de IA. Verifique a conexão e o endereço em Configurações acadêmicas.'); });
      let j = {}; try { j = await r.json(); } catch (e) { }
      if (!r.ok) throw new Error(({ 401: 'O backend não aceitou o seu login. Entre novamente.', 403: 'Acesso negado pelo backend de IA.', 429: /limite di/i.test(j.error || '') ? 'Limite diário de consultas atingido. Volte amanhã.' : 'O serviço de IA gratuito está no limite por agora. Tente de novo em alguns minutos.' })[r.status] || ('Erro do backend de IA (' + r.status + '): ' + (j.error || '')));
      out = { text: j.text || '', model: j.model || c.model || c.aiProv };
    }
    if (!out.text) throw new Error('A IA não devolveu texto. Tente novamente.');
    A.meta.ai.n++; saveMeta(); this.cache.set(key, { t: A.now(), v: out }); if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value);
    return out;
  },
  /** chamada completa de um assistente: contexto + RAG + consentimento + registro de integridade */
  async ask({ assistant, project, history = [], user, external = [], extra = '', type = 'consulta', doc = '', json = false, maxTokens, useDocs = true }) {
    if (!this.configured()) throw new Error('IA_NAO_CONFIGURADA');
    const mode = A.mode(project); const wantDocs = useDocs && mode !== 'web';
    const excerpts = wantDocs && project ? A.rag.search(project.id, user + ' ' + ((project || {}).theme || ''), 6) : [];
    if (!(await this.preflight({ project, text: user, usesDocs: excerpts.length > 0 }))) throw new Error('CANCELADO');
    const system = this.system({ assistant, project, mode, excerpts, external, extra });
    const trimmed = system.length > 30000 ? system.slice(0, 30000) + '\n[contexto truncado por limite de tokens]' : system;
    const messages = history.slice(-12).map(m => ({ role: m.role === 'a' ? 'assistant' : 'user', content: String(m.text).slice(0, 6000) })).concat([{ role: 'user', content: String(user).slice(0, 14000) }]);
    const res = await this.request({ system: trimmed, messages, json, maxTokens });
    const entry = await A.log({ projectId: project ? project.id : '', assistant: assistant ? assistant.id : '', type, model: res.model, doc, suggested: res.text.slice(0, 600), sources: excerpts.map(e => e.title).concat(external.map(r => r.doi || r.title)).slice(0, 20), note: 'modo: ' + mode });
    return Object.assign(res, { logId: entry.id, excerpts, mode });
  },
};
A.human = e => { const m = String(e && e.message || e); return ({ IA_NAO_CONFIGURADA: 'A IA ainda não está conectada. Abra ⚙️ Configurações acadêmicas para conectar um modelo.', CANCELADO: 'Envio cancelado.' })[m] || m; };
})();
