/* Academia IA — ferramentas independentes de IA: fontes científicas, extração de texto, busca nos documentos, análises, normas e exportação */
'use strict';
(function () {
const A = window.Acad;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
A.esc = esc;
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
A.fold = fold;
const STOP = new Set('a o as os um uma uns umas de do da dos das em no na nos nas por para com sem sob sobre entre e ou mas que se como ao aos à às é são foi ser ter tem há mais muito já também seu sua seus suas este esta isso esse essa aquele aquela the of and to in for on with is are was by an at from as it be this that or'.split(' ').map(fold));
const tok = s => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w));
A.tok = tok;
const sents = t => String(t || '').replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]+["”')\]]*|[^.!?…]+$/g) || [];
A.sents = sents;
const norm = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
const sim = (a, b) => { const x = new Set(norm(a).split(' ')), y = new Set(norm(b).split(' ')); if (!x.size || !y.size) return 0; let i = 0; x.forEach(w => { if (y.has(w)) i++; }); return i / Math.max(x.size, y.size); };
A.simTitle = sim;
async function jget(url, opt) { const r = await fetch(url, opt); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); }
const cut = (s, n) => String(s || '').length > n ? String(s).slice(0, n) + '…' : String(s || '');

/* ============ FONTES CIENTÍFICAS ============ */
const RES = (o) => Object.assign({ src: '', title: '', authors: [], year: '', venue: '', doi: '', url: '', abstract: '', lang: '', oa: false, type: '', institution: '', verified: false, found: [] }, o);
const cleanDoi = d => String(d || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim().toLowerCase();
const invAbs = ii => { if (!ii) return ''; const w = []; Object.entries(ii).forEach(([k, ps]) => ps.forEach(p => w[p] = k)); return w.join(' '); };
A.src = {
  LIST: [
    ['openalex', 'OpenAlex', 'Catálogo aberto mundial (inclui SciELO, DOAJ, repositórios)'], ['crossref', 'Crossref', 'Registro oficial de DOI'], ['semantic', 'Semantic Scholar', 'Pode limitar o uso compartilhado'],
    ['eric', 'ERIC', 'Educação (EUA, em inglês)'], ['doaj', 'DOAJ', 'Revistas de acesso aberto'], ['pubmed', 'PubMed', 'Saúde e ciências biomédicas'], ['bdtd', 'BDTD', 'Teses e dissertações brasileiras'],
  ],
  async openalex(q, f) {
    const fl = ['has_abstract:true']; if (f.lang) fl.push('language:' + f.lang); if (f.from) fl.push('from_publication_date:' + f.from + '-01-01'); if (f.to) fl.push('to_publication_date:' + f.to + '-12-31'); if (f.oa) fl.push('is_oa:true'); if (f.type) fl.push('type:' + f.type);
    const j = await jget('https://api.openalex.org/works?search=' + encodeURIComponent(q) + '&per-page=' + (f.n || 15) + '&filter=' + fl.join(','));
    return { total: j.meta && j.meta.count, items: (j.results || []).map(w => RES({ src: 'OpenAlex', title: w.display_name || w.title, authors: (w.authorships || []).map(a => a.author && a.author.display_name).filter(Boolean), year: w.publication_year, venue: w.primary_location && w.primary_location.source && w.primary_location.source.display_name || '', doi: cleanDoi(w.doi), url: (w.primary_location && w.primary_location.landing_page_url) || w.doi || '', abstract: invAbs(w.abstract_inverted_index), lang: w.language, oa: !!(w.open_access && w.open_access.is_oa), type: w.type, institution: (w.authorships && w.authorships[0] && w.authorships[0].institutions[0] && w.authorships[0].institutions[0].display_name) || '' })) };
  },
  async crossref(q, f) {
    const fl = []; if (f.from) fl.push('from-pub-date:' + f.from); if (f.to) fl.push('until-pub-date:' + f.to); if (f.type) fl.push('type:' + (f.type === 'article' ? 'journal-article' : f.type));
    const j = await jget('https://api.crossref.org/works?query.bibliographic=' + encodeURIComponent(q) + '&rows=' + (f.n || 15) + (fl.length ? '&filter=' + fl.join(',') : '') + '&select=DOI,title,author,issued,container-title,URL,abstract,type,publisher');
    return { total: j.message && j.message['total-results'], items: ((j.message && j.message.items) || []).map(w => RES({ src: 'Crossref', title: (w.title || [''])[0], authors: (w.author || []).map(a => [a.family, a.given].filter(Boolean).join(', ')), year: w.issued && w.issued['date-parts'] && w.issued['date-parts'][0][0], venue: (w['container-title'] || [''])[0], doi: cleanDoi(w.DOI), url: w.URL, abstract: String(w.abstract || '').replace(/<[^>]+>/g, ' ').trim(), type: w.type, institution: w.publisher })).filter(r => r.title) };
  },
  async semantic(q, f) {
    const j = await jget('https://api.semanticscholar.org/graph/v1/paper/search?query=' + encodeURIComponent(q) + '&limit=' + (f.n || 12) + '&fields=title,authors,year,venue,externalIds,abstract,openAccessPdf,url' + (f.from ? '&year=' + f.from + '-' + (f.to || '') : '') + (f.oa ? '&openAccessPdf' : ''));
    return { total: j.total, items: (j.data || []).map(w => RES({ src: 'Semantic Scholar', title: w.title, authors: (w.authors || []).map(a => a.name), year: w.year, venue: w.venue, doi: cleanDoi(w.externalIds && w.externalIds.DOI), url: (w.openAccessPdf && w.openAccessPdf.url) || w.url, abstract: w.abstract || '', oa: !!w.openAccessPdf })) };
  },
  async eric(q, f) {
    const j = await jget('https://api.ies.ed.gov/eric/?format=json&rows=' + (f.n || 12) + '&search=' + encodeURIComponent(q + (f.from ? ' AND publicationdateyear:[' + f.from + ' TO ' + (f.to || 2100) + ']' : '')) + '&fields=id,title,author,description,publicationdateyear,source,url,peerreviewed,subject');
    const r = j.response || {};
    return { total: r.numFound, items: (r.docs || []).map(w => RES({ src: 'ERIC', title: w.title, authors: w.author || [], year: w.publicationdateyear, venue: w.source || '', url: w.url || ('https://eric.ed.gov/?id=' + w.id), abstract: w.description || '', lang: 'en', oa: true })) };
  },
  async doaj(q, f) {
    const j = await jget('https://doaj.org/api/search/articles/' + encodeURIComponent(q) + '?pageSize=' + (f.n || 12));
    return { total: j.total, items: (j.results || []).map(w => { const b = w.bibjson || {}, id = (b.identifier || []).find(i => i.type === 'doi'); return RES({ src: 'DOAJ', title: b.title, authors: (b.author || []).map(a => a.name), year: b.year, venue: b.journal && b.journal.title, doi: cleanDoi(id && id.id), url: (b.link && b.link[0] && b.link[0].url) || '', abstract: b.abstract || '', oa: true, lang: (b.journal && b.journal.language && b.journal.language[0] || '').toLowerCase() }); }).filter(r => !f.lang || !r.lang || r.lang.startsWith(f.lang)) };
  },
  async pubmed(q, f) {
    const s = await jget('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=' + (f.n || 10) + '&term=' + encodeURIComponent(q + (f.from ? ' AND ' + f.from + ':' + (f.to || 3000) + '[dp]' : '')));
    const ids = (s.esearchresult && s.esearchresult.idlist) || []; if (!ids.length) return { total: 0, items: [] };
    const j = await jget('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + ids.join(','));
    return { total: +(s.esearchresult.count || ids.length), items: ids.map(id => j.result[id]).filter(Boolean).map(w => RES({ src: 'PubMed', title: w.title, authors: (w.authors || []).map(a => a.name), year: (w.pubdate || '').slice(0, 4), venue: w.fulljournalname || w.source, doi: cleanDoi(((w.articleids || []).find(a => a.idtype === 'doi') || {}).value), url: 'https://pubmed.ncbi.nlm.nih.gov/' + w.uid + '/' })) };
  },
  async bdtd(q, f) {
    const j = await jget('https://bdtd.ibict.br/vufind/api/v1/search?lookfor=' + encodeURIComponent(q) + '&limit=' + (f.n || 12) + '&field[]=title&field[]=authors&field[]=institutions&field[]=publicationDates&field[]=urls&field[]=formats');
    return { total: j.resultCount, items: (j.records || []).map(w => RES({ src: 'BDTD', title: w.title, authors: Object.keys((w.authors && w.authors.primary) || {}), year: (w.publicationDates || [])[0] || '', institution: (w.institutions || [])[0] || '', url: (w.urls && w.urls[0] && w.urls[0].url) || '', type: 'tese/dissertação', lang: 'pt', oa: true })).filter(r => (!f.from || +r.year >= +f.from) && (!f.to || +r.year <= +f.to)) };
  },
  /** links de busca manual (bases sem API pública utilizável no navegador) — NÃO são integrações */
  manual(q) { const e = encodeURIComponent(q); return [['SciELO', 'https://search.scielo.org/?lang=pt&q=' + e], ['Google Acadêmico', 'https://scholar.google.com.br/scholar?q=' + e], ['Periódicos CAPES', 'https://www.periodicos.capes.gov.br/index.php/acervo/buscador.html?q=' + e], ['Catálogo de Teses e Dissertações CAPES', 'https://catalogodeteses.capes.gov.br/catalogo-teses/#!/'], ['RCAAP (Portugal)', 'https://www.rcaap.pt/results.jsp?search=' + e], ['ORCID (pesquisadores)', 'https://orcid.org/orcid-search/search?searchQuery=' + e]]; },
  dedup(items) {
    const out = [], idx = new Map();
    items.forEach(r => { const k = r.doi || norm(r.title).slice(0, 80); if (!k) return; const h = idx.get(k); if (h) { h.found = [...new Set([...h.found, r.src])]; if (!h.abstract && r.abstract) h.abstract = r.abstract; if (!h.doi && r.doi) h.doi = r.doi; if (!h.url && r.url) h.url = r.url; h.oa = h.oa || r.oa; } else { r.found = [r.src]; idx.set(k, r); out.push(r); } });
    return out;
  },
  /** busca nas bases escolhidas; devolve resultados e erros por base (nunca finge sucesso) */
  async search(q, f = {}, sources = ['openalex', 'crossref']) {
    const res = await Promise.allSettled(sources.map(s => this[s](q, f)));
    const items = [], errors = [], totals = {};
    res.forEach((r, i) => { if (r.status === 'fulfilled') { items.push(...r.value.items); totals[sources[i]] = r.value.total; } else errors.push([sources[i], r.reason && r.reason.status === 429 ? 'limite de uso da base (429): tente de novo em instantes' : (r.reason && /Failed to fetch|NetworkError|Load failed/i.test(r.reason.message || '') ? 'a base não respondeu (pode ser limite de uso ou bloqueio de rede)' : (r.reason && r.reason.message) || 'falhou')]); });
    return { items: this.dedup(items), errors, totals };
  },
  /** verificação: referência "localizada" só vira "verificada" se o DOI resolver no Crossref/OpenAlex e o título bater */
  async verify(r) {
    const doi = cleanDoi(r.doi);
    try {
      if (doi) {
        try { const j = await jget('https://api.crossref.org/works/' + encodeURIComponent(doi)); const t = (j.message.title || [''])[0]; if (sim(t, r.title) >= 0.6) return { ok: true, how: 'DOI confirmado no Crossref com título coincidente', title: t }; return { ok: false, how: 'O DOI existe no Crossref, mas o título é diferente (“' + cut(t, 90) + '”). Confira.' }; }
        catch (e) { if (e.status !== 404) throw e; }
        const o = await jget('https://api.openalex.org/works/doi:' + encodeURIComponent(doi)); if (sim(o.display_name, r.title) >= 0.6) return { ok: true, how: 'DOI confirmado no OpenAlex com título coincidente' }; return { ok: false, how: 'DOI encontrado, mas o título não coincide.' };
      }
      const j = await jget('https://api.crossref.org/works?rows=3&query.bibliographic=' + encodeURIComponent(r.title + ' ' + (r.authors[0] || '')) + '&select=DOI,title,issued');
      const best = (j.message.items || []).map(w => ({ w, s: sim((w.title || [''])[0], r.title) })).sort((a, b) => b.s - a.s)[0];
      if (best && best.s >= 0.85) return { ok: true, how: 'Título localizado no Crossref (DOI ' + best.w.DOI + ')', doi: best.w.DOI };
      return { ok: false, how: 'Não foi possível confirmar em Crossref. Pode existir; verifique manualmente.' };
    } catch (e) { if (e.status === 404) return { ok: false, how: 'DOI não encontrado (404): possível referência inexistente ou DOI digitado errado.' }; return { ok: null, how: 'Verificação indisponível agora (' + (e.message || 'erro de rede') + ').' }; }
  },
};

/* ============ EXTRAÇÃO DE TEXTO ============ */
const loaded = {};
function loadScript(url) { return loaded[url] || (loaded[url] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.onload = res; s.onerror = () => { delete loaded[url]; rej(new Error('Não foi possível carregar a biblioteca ' + url.split('/').pop() + ' (sem internet?).')); }; document.head.appendChild(s); })); }
const CDN = { pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', pdfw: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js', mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js' };
A.txt = {
  async pdfLib() { await loadScript(CDN.pdf); if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) { const code = await (await fetch(CDN.pdfw)).text(); window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); } return window.pdfjsLib; },
  async extract(file, { onProgress } = {}) {
    const name = file.name || '', ext = (name.split('.').pop() || '').toLowerCase();
    if (['txt', 'md', 'csv', 'bib', 'ris'].includes(ext) || file.type.startsWith('text/')) { const t = await file.text(); return { kind: 'txt', text: t, pages: [{ n: 1, text: t }], scanned: false }; }
    if (ext === 'pdf') {
      const lib = await this.pdfLib(); const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const pages = [];
      for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i); const c = await pg.getTextContent(); let line = '', y = null, out = ''; c.items.forEach(it => { const yy = it.transform[5]; if (y !== null && Math.abs(yy - y) > 4) out += line.trim() + '\n'; else if (line) out += ''; if (y === null || Math.abs(yy - y) > 4) line = ''; line += it.str + (it.hasEOL ? ' ' : ' '); y = yy; }); out += line.trim(); pages.push({ n: i, text: out.replace(/[ \t]+/g, ' ').trim() }); if (onProgress) onProgress(i, doc.numPages); }
      const text = pages.map(p => p.text).join('\n\n'); return { kind: 'pdf', text, pages, scanned: text.replace(/\s/g, '').length < 40 * Math.max(1, doc.numPages) / 2, numPages: doc.numPages, _pdf: doc };
    }
    if (ext === 'docx') { await loadScript(CDN.mammoth); const r = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() }); return { kind: 'docx', text: r.value, pages: [{ n: 1, text: r.value }], scanned: false }; }
    if (ext === 'doc') throw new Error('O formato .doc antigo não é suportado. Salve o arquivo como .docx ou PDF e envie novamente.');
    if (/^image\//.test(file.type)) return { kind: 'img', text: '', pages: [], scanned: true, img: true };
    throw new Error('Formato não suportado. Envie PDF, DOCX, TXT ou imagem (OCR).');
  },
  /** OCR local no navegador (Tesseract.js). Imagens ou as primeiras páginas de um PDF escaneado. */
  async ocr(file, ex, { maxPages = 15, onProgress } = {}) {
    await loadScript(CDN.tess); const worker = await window.Tesseract.createWorker('por'); const pages = [];
    try {
      if (ex && ex._pdf) { for (let i = 1; i <= Math.min(maxPages, ex._pdf.numPages); i++) { const pg = await ex._pdf.getPage(i), vp = pg.getViewport({ scale: 2 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; const r = await worker.recognize(cv); pages.push({ n: i, text: r.data.text.trim() }); if (onProgress) onProgress(i, Math.min(maxPages, ex._pdf.numPages)); } }
      else { const r = await worker.recognize(file); pages.push({ n: 1, text: r.data.text.trim() }); }
    } finally { await worker.terminate(); }
    return { kind: 'ocr', text: pages.map(p => p.text).join('\n\n'), pages, scanned: false };
  },
};

/* ============ BUSCA NOS DOCUMENTOS (BM25 lexical) ============ */
A.rag = {
  idx: {}, reset() { this.idx = {}; },
  chunks(d) {
    const out = [], pages = (d.pages && d.pages.length) ? d.pages : [{ n: 1, text: d.text || '' }];
    pages.forEach(p => { const ps = String(p.text || '').split(/\n{2,}|(?<=[.!?])\s{2,}/); let buf = ''; const flush = () => { if (buf.trim().length > 30) out.push({ docId: d.id, title: d.title, page: pages.length > 1 ? p.n : null, text: buf.trim() }); buf = ''; }; ps.forEach(par => { if ((buf + par).length > 900) flush(); buf += par + '\n'; }); flush(); });
    return out;
  },
  build(pid) {
    const cs = [];
    A.c.library.filter(l => l.projectId === pid && (l.text || (l.pages && l.pages.length))).forEach(d => cs.push(...this.chunks(d)));
    const df = {}; cs.forEach(c => { c.tf = {}; tok(c.text).forEach(w => c.tf[w] = (c.tf[w] || 0) + 1); c.len = Object.values(c.tf).reduce((a, b) => a + b, 0) || 1; Object.keys(c.tf).forEach(w => df[w] = (df[w] || 0) + 1); });
    const avg = cs.reduce((a, c) => a + c.len, 0) / (cs.length || 1); return (this.idx[pid] = { cs, df, avg, N: cs.length });
  },
  search(pid, q, k = 6) {
    const I = this.idx[pid] || this.build(pid); if (!I.N) return []; const qs = [...new Set(tok(q))]; if (!qs.length) return [];
    return I.cs.map(c => { let s = 0; qs.forEach(w => { const f = c.tf[w]; if (!f) return; const idf = Math.log(1 + (I.N - I.df[w] + .5) / (I.df[w] + .5)); s += idf * f * 2.2 / (f + 1.2 * (.25 + .75 * c.len / I.avg)); }); return { c, s }; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k).map(x => ({ docId: x.c.docId, title: x.c.title, page: x.c.page, text: cut(x.c.text, 1100), score: +x.s.toFixed(2) }));
  },
};

/* ============ ANÁLISES DE TEXTO ============ */
const CONN = ['portanto', 'dessa forma', 'desta forma', 'além disso', 'ademais', 'outrossim', 'por conseguinte', 'nesse sentido', 'neste sentido', 'com efeito', 'dessarte', 'assim sendo', 'em suma', 'cabe ressaltar', 'vale ressaltar', 'é importante destacar', 'é importante ressaltar', 'nesse contexto', 'diante disso', 'sendo assim', 'em última análise'];
const GEN = ['sempre', 'nunca', 'todos', 'todas', 'ninguém', 'qualquer', 'jamais', 'absolutamente', 'completamente', 'sem dúvida', 'é sabido que', 'como se sabe', 'é consenso', 'não há dúvida', 'obviamente', 'evidentemente', 'claramente', 'todo mundo', 'em geral', 'a sociedade', 'hoje em dia', 'nos dias atuais', 'cada vez mais'];
const ARTIF = ['no cenário atual', 'em um mundo cada vez mais', 'tapeçaria', 'panorama', 'multifacetado', 'ressalta-se que', 'mergulhar', 'jornada', 'desbloquear', 'em síntese,', 'em conclusão,', 'vale destacar que', 'é fundamental ressaltar', 'paradigma', 'holístico'];
const CITE = /\(([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^()]{2,60}?,?\s*\d{4}[a-z]?[^()]*)\)|\[[^\]]{1,40}\d{4}\]|\[\d+(,\s*\d+)*\]|\b[A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+\s*\(\d{4}\)/;
A.an = {
  /** análise de escrita: devolve ocorrências com trecho, tipo e explicação. NÃO estima autoria humana/IA. */
  writing(text) {
    const S = sents(text), issues = [], words = tok(text), freq = {}; words.forEach(w => freq[w] = (freq[w] || 0) + 1);
    const total = words.length || 1; let off = 0;
    const rep = Object.entries(freq).filter(([w, n]) => n >= 5 && n / total > .012 && w.length > 4).sort((a, b) => b[1] - a[1]).slice(0, 8);
    rep.forEach(([w, n]) => issues.push({ type: 'rep', label: 'Repetição', word: w, text: w, why: `A palavra “${w}” aparece ${n} vezes (${(n / total * 100).toFixed(1)}% do texto). Considere variar ou reformular.` }));
    S.forEach((s, i) => {
      const t = s.trim(), f = fold(t), wc = t.split(/\s+/).length;
      if (wc > 45) issues.push({ type: 'long', label: 'Frase muito longa', text: t, why: `Esta frase tem ${wc} palavras; frases acima de ~40 palavras costumam prejudicar a clareza. Considere dividir.` });
      CONN.forEach(c => { if (f.startsWith(fold(c)) || (f.includes(', ' + fold(c) + ','))) issues.push({ type: 'conn', label: 'Conectivo no início', text: t, why: `Uso de “${c}”. Conectivos em excesso tornam o texto mecânico; veja se a ligação entre as ideias já está clara sem ele.`, key: c }); });
      GEN.forEach(g => { if (new RegExp('\\b' + fold(g).replace(/ /g, '\\s') + '\\b').test(f)) issues.push({ type: 'gen', label: 'Generalização', text: t, why: `“${g}” generaliza sem fundamentação. Delimite (quem, onde, quando) ou sustente com fonte.`, key: g }); });
      ARTIF.forEach(g => { if (f.includes(fold(g))) issues.push({ type: 'gen', label: 'Construção artificial/clichê', text: t, why: `A expressão “${g}” é muito genérica e pode soar artificial. Prefira uma formulação específica ao seu contexto.`, key: g }); });
      if (wc > 14 && !CITE.test(t) && /\b(segundo|estudos|pesquisas|autores|especialistas|a literatura|é sabido|tem sido demonstrado|comprova|mostram que)\b/i.test(t)) issues.push({ type: 'unsup', label: 'Afirmação sem fundamentação', text: t, why: 'A frase remete a estudos/autores sem citar a fonte. Acrescente a referência ou reformule como posicionamento próprio.' });
    });
    const conn = S.filter(s => CONN.some(c => fold(s.trim()).startsWith(fold(c)))).length;
    const first = (fold(text).match(/\b(eu|minha|meu|minhas|meus|percebi|observei|vivenciei|na minha pratica)\b/g) || []).length;
    const stats = { palavras: words.length, frases: S.length, mediaPalavrasPorFrase: +(((text.match(/\S+/g) || []).length) / (S.length || 1)).toFixed(1), conectivosIniciais: conn, pctConectivos: +(conn / (S.length || 1) * 100).toFixed(0), citacoesDetectadas: (String(text).match(new RegExp(CITE.source, 'g')) || []).length, marcasDeVozAutoral: first };
    if (S.length > 8 && conn / S.length > .25) issues.unshift({ type: 'conn', label: 'Excesso de conectivos', text: '', why: `${stats.pctConectivos}% das frases começam com conectivo. Reduza para deixar a argumentação fluir.` });
    if (S.length > 12 && first === 0) issues.push({ type: 'unsup', label: 'Posicionamento autoral', text: '', why: 'Não foram encontradas marcas de posicionamento autoral (ex.: “defendo”, “a minha prática mostrou”). Em trabalhos de abordagem qualitativa isso costuma ser desejável — avalie se cabe.' });
    return { issues, stats };
  },
  /** similaridade preliminar: shingles de 5 palavras contra documentos da biblioteca. NÃO é verificador profissional. */
  similarity(text, docs) {
    const T = t => { const o = [...String(t || '').matchAll(/[\p{L}\p{N}]+/gu)].map(m => m[0]); return { o, n: o.map(fold) }; };
    const sh = (T_, n = 5) => { const m = new Map(); for (let i = 0; i + n <= T_.n.length; i++) { const k = T_.n.slice(i, i + n).join(' '); if (!m.has(k)) m.set(k, i); } return m; };
    const TA = T(text), SA = sh(TA), res = [];
    docs.forEach(d => { const TB = T(d.text || ''), SB = sh(TB); if (!SB.size) return; const hit = []; SA.forEach((pos, k) => { if (SB.has(k)) hit.push(pos); }); if (!hit.length) return; hit.sort((a, b) => a - b); const runs = []; let s = hit[0], p = hit[0]; for (let i = 1; i < hit.length; i++) { if (hit[i] - p > 3) { runs.push([s, p + 5]); s = hit[i]; } p = hit[i]; } runs.push([s, p + 5]); const cov = new Set(); runs.forEach(([a, b]) => { for (let i = a; i < b; i++) cov.add(i); });
      const pass = runs.filter(r => r[1] - r[0] >= 8).map(r => TA.o.slice(r[0], r[1]).join(' ')).slice(0, 12);
      res.push({ doc: d, coverage: cov.size / (TA.o.length || 1), passages: pass, shared: hit.length }); });
    return res.filter(r => r.passages.length).sort((a, b) => b.coverage - a.coverage);
  },
  /** diff por palavras (LCS) -> lista de partes {t:'=',v}|{t:'+',v}|{t:'-',v} */
  diff(a, b) {
    const x = String(a).split(/(\s+)/), y = String(b).split(/(\s+)/); const n = x.length, m = y.length;
    if (n * m > 4e6) return [{ t: '-', v: a }, { t: '+', v: b }];
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0; const push = (t, v) => { const l = out[out.length - 1]; if (l && l.t === t) l.v += v; else out.push({ t, v }); };
    while (i < n && j < m) { if (x[i] === y[j]) { push('=', x[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) push('-', x[i++]); else push('+', y[j++]); }
    while (i < n) push('-', x[i++]); while (j < m) push('+', y[j++]); return out;
  },
  /** agrupa o diff em alterações aceitáveis individualmente */
  hunks(a, b) { const d = this.diff(a, b), hs = []; let cur = null; d.forEach(p => { if (p.t === '=') { if (cur) { if (/^\s*$/.test(p.v) || p.v.length < 3) { cur.old += p.v; cur.neu += p.v; return; } hs.push(cur); cur = null; } hs.push({ same: p.v }); } else { cur = cur || { old: '', neu: '' }; if (p.t === '-') cur.old += p.v; else cur.neu += p.v; } }); if (cur) hs.push(cur); return hs; },
  /** perfil de escrita a partir de textos próprios (estatístico, local) */
  profile(texts) {
    const all = texts.join('\n\n'), S = sents(all), w = (all.match(/[\p{L}'-]+/gu) || []), lens = S.map(s => (s.match(/\S+/g) || []).length).sort((a, b) => a - b);
    const freq = {}; w.forEach(x => { const f = fold(x); if (f.length > 3 && !STOP.has(f)) freq[f] = (freq[f] || 0) + 1; });
    const cn = CONN.map(c => [c, (fold(all).match(new RegExp('\\b' + fold(c).replace(/ /g, '\\s') + '\\b', 'g')) || []).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    return { palavras: w.length, frases: S.length, medianaFrase: lens[Math.floor(lens.length / 2)] || 0, mediaFrase: +(w.length / (S.length || 1)).toFixed(1), vocabularioUnico: Object.keys(freq).length, tipoToken: +(Object.keys(freq).length / (w.length || 1)).toFixed(2), maisUsadas: Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]), conectivosPreferidos: cn.slice(0, 6).map(x => x[0]), primeiraPessoa: (fold(all).match(/\b(eu|minha|meu|percebi|observei)\b/g) || []).length, virgulasPorFrase: +((all.match(/,/g) || []).length / (S.length || 1)).toFixed(1), amostra: S.slice(0, 3).join(' ').slice(0, 400) };
  },
  /** coerência estrutural entre problema, objetivos e metodologia (regras explícitas; não substitui um orientador) */
  coherence(p) {
    const out = [], miss = (k, l) => { if (!String(p[k] || '').trim()) out.push({ l: 'rd', t: `Falta preencher: ${l}.` }); };
    miss('theme', 'tema'); miss('problem', 'problema de pesquisa'); miss('objectives', 'objetivos'); miss('method', 'metodologia');
    const pr = fold(p.problem), ob = fold(p.objectives), me = fold(p.method);
    if (pr && !pr.includes('?')) out.push({ l: 'am', t: 'O problema de pesquisa costuma ser formulado como pergunta (termina em “?”). Revise a formulação.' });
    if (ob) { const v = (ob.match(/\b(analisar|compreender|investigar|identificar|descrever|avaliar|verificar|discutir|mapear|caracterizar|compreender|conhecer|propor|elaborar)\b/g) || []); if (!v.length) out.push({ l: 'am', t: 'Os objetivos não parecem começar por verbo no infinitivo (ex.: analisar, compreender, identificar).' }); }
    if (pr && ob) { const a = new Set(tok(pr)), b = tok(ob).filter(w => a.has(w)); if (b.length < 2) out.push({ l: 'am', t: 'Pouca correspondência de termos entre o problema e os objetivos: verifique se os objetivos respondem à pergunta.' }); }
    if (me && /(qualitativ)/.test(me) && /(hipotese|correlac|teste estatistico|amostra probabilistica)/.test(me + ' ' + fold(p.problem))) out.push({ l: 'am', t: 'Abordagem qualitativa com hipótese/estatística inferencial: confira a coerência metodológica.' });
    if (me && /(quantitativ)/.test(me) && /(entrevista|observacao participante|narrativ)/.test(me) && !/(misto|mistos)/.test(me)) out.push({ l: 'am', t: 'Abordagem quantitativa com técnicas qualitativas: considere declarar método misto.' });
    if (p.sensitive && !/(tcle|tale|etic|comite|cep|lgpd|anonim)/.test(me + ' ' + fold(p.notes))) out.push({ l: 'rd', t: 'Projeto marcado com dados de crianças/estudantes, mas não há menção a ética (CEP/Plataforma Brasil), TCLE/TALE, anonimização ou LGPD.' });
    if (!out.length) out.push({ l: 'ok', t: 'Nenhuma incoerência estrutural detectada pelas regras automáticas. Isso não substitui a avaliação do(a) orientador(a).' });
    return out;
  },
  /** diagnóstico local de um documento: estrutura detectada e métricas */
  structure(text) {
    const f = fold(text), has = (re) => re.test(f);
    const sec = [['Resumo', /\bresumo\b/], ['Abstract', /\babstract\b/], ['Palavras-chave', /palavras[- ]chave/], ['Introdução', /\bintroducao\b/], ['Objetivos', /\bobjetivos?\b/], ['Justificativa', /\bjustificativa\b/], ['Referencial teórico', /(referencial teorico|fundamentacao teorica|revisao de literatura)/], ['Metodologia', /(metodologia|procedimentos metodologicos|percurso metodologico)/], ['Resultados/Discussão', /(resultados|analise dos dados|discussao)/], ['Considerações finais', /(consideracoes finais|conclusao|conclusoes)/], ['Referências', /\breferencias\b/]];
    return sec.map(([n, re]) => ({ n, ok: has(re) }));
  },
};

/* ============ NORMAS: formatação de referências ============ */
const up = s => String(s || '').toUpperCase();
const autABNT = a => { const p = String(a).split(','); return p.length > 1 ? up(p[0].trim()) + ',' + p.slice(1).join(',') : (() => { const w = String(a).trim().split(/\s+/); return w.length > 1 ? up(w.pop()) + ', ' + w.join(' ') : up(w[0] || ''); })(); };
const iniAPA = a => { const p = String(a).split(','); let fam, giv; if (p.length > 1) { fam = p[0].trim(); giv = p.slice(1).join(' ').trim(); } else { const w = String(a).trim().split(/\s+/); fam = w.pop(); giv = w.join(' '); } return fam + ', ' + giv.split(/\s+/).filter(Boolean).map(x => x[0].toUpperCase() + '.').join(' '); };
const iniVan = a => { const p = String(a).split(','); let fam, giv; if (p.length > 1) { fam = p[0].trim(); giv = p.slice(1).join(' ').trim(); } else { const w = String(a).trim().split(/\s+/); fam = w.pop(); giv = w.join(' '); } return fam + ' ' + giv.split(/\s+/).filter(Boolean).map(x => x[0].toUpperCase()).join(''); };
A.fmt = {
  TYPES: [['article', 'Artigo de periódico'], ['book', 'Livro'], ['chapter', 'Capítulo de livro'], ['thesis', 'Tese/dissertação'], ['web', 'Página da internet'], ['conf', 'Trabalho em evento']],
  ref(r, style) {
    const au = (r.authors || []).filter(Boolean), y = r.year || 's.d.', doi = r.doi ? ' DOI: ' + r.doi + '.' : '', url = r.url && !r.doi ? ' Disponível em: ' + r.url + '.' : '';
    if (style === 'apa') {
      const a = au.length ? (au.length > 20 ? au.slice(0, 19).map(iniAPA).join(', ') + ', … ' + iniAPA(au[au.length - 1]) : (au.length === 1 ? iniAPA(au[0]) : au.slice(0, -1).map(iniAPA).join(', ') + ', & ' + iniAPA(au[au.length - 1]))) : r.title;
      const d = r.doi ? ' https://doi.org/' + r.doi : (r.url ? ' ' + r.url : '');
      switch (r.type) { case 'book': return `${a} (${y}). ${r.title}.${r.publisher ? ' ' + r.publisher + '.' : ''}${d}`; case 'chapter': return `${a} (${y}). ${r.title}. In ${r.container || ''} (pp. ${r.pages || ''}).${r.publisher ? ' ' + r.publisher + '.' : ''}${d}`; case 'thesis': return `${a} (${y}). ${r.title} [${r.thesisType || 'Dissertação'}, ${r.institution || ''}].${d}`; case 'web': return `${a} (${y}). ${r.title}.${d}`; default: return `${a} (${y}). ${r.title}. ${r.venue || ''}${r.volume ? ', ' + r.volume : ''}${r.issue ? '(' + r.issue + ')' : ''}${r.pages ? ', ' + r.pages : ''}.${d}`; }
    }
    if (style === 'vancouver') {
      const a = au.slice(0, 6).map(iniVan).join(', ') + (au.length > 6 ? ', et al' : '');
      switch (r.type) { case 'book': return `${a}. ${r.title}. ${r.place ? r.place + ': ' : ''}${r.publisher || ''}; ${y}.`; case 'thesis': return `${a}. ${r.title} [${r.thesisType || 'dissertação'}]. ${r.institution || ''}; ${y}.`; case 'web': return `${a}. ${r.title} [Internet]. ${y}${r.url ? ' [citado em ' + new Date().toLocaleDateString('pt-BR') + ']. Disponível em: ' + r.url : ''}`; default: return `${a}. ${r.title}. ${r.venue || ''}. ${y}${r.volume ? ';' + r.volume : ''}${r.issue ? '(' + r.issue + ')' : ''}${r.pages ? ':' + r.pages : ''}.${r.doi ? ' doi: ' + r.doi : ''}`; }
    }
    const a = au.length ? (au.length > 3 ? autABNT(au[0]) + ' et al.' : au.map(autABNT).join('; ')) : up(r.title.split(' ')[0]);
    const t = au.length ? r.title : r.title.split(' ').slice(1).join(' ');
    switch (r.type) {
      case 'book': return `${a}. ${r.title}.${r.edition ? ' ' + r.edition + ' ed.' : ''} ${r.place || '[S. l.]'}: ${r.publisher || '[s. n.]'}, ${y}.`;
      case 'chapter': return `${a}. ${r.title}. In: ${r.container || ''}. ${r.place || '[S. l.]'}: ${r.publisher || '[s. n.]'}, ${y}. p. ${r.pages || ''}.`;
      case 'thesis': return `${a}. ${r.title}. ${y}. ${r.thesisType || 'Dissertação'} (${r.degree || 'Mestrado'}) – ${r.institution || ''}, ${r.place || ''}, ${y}.${url}`;
      case 'web': return `${a}. ${r.title}. ${r.publisher ? r.publisher + ', ' : ''}${y}.${url}${r.accessed ? ' Acesso em: ' + r.accessed + '.' : ''}`;
      case 'conf': return `${a}. ${r.title}. In: ${up(r.container || 'ANAIS')}. ${r.place || ''}. ${y}.${doi}`;
      default: return `${a}. ${r.title}. ${r.venue || ''}, ${r.place ? r.place + ', ' : ''}${r.volume ? 'v. ' + r.volume + ', ' : ''}${r.issue ? 'n. ' + r.issue + ', ' : ''}${r.pages ? 'p. ' + r.pages + ', ' : ''}${y}.${doi}${url}`;
    }
  },
  cite(r, style) { const au = (r.authors || []).filter(Boolean), fam = a => String(a).includes(',') ? String(a).split(',')[0].trim() : String(a).trim().split(/\s+/).pop(); const n = au.length ? (au.length > 3 || (style === 'apa' && au.length > 2) ? fam(au[0]) + ' et al.' : au.map(fam).join(style === 'apa' ? ' & ' : '; ')) : '[Autor]'; if (style === 'vancouver') return '[' + ((r.num) || '?') + ']'; return style === 'apa' ? `(${n}, ${r.year || 's.d.'})` : `(${style === 'abnt' ? up(n) : n}, ${r.year || 's.d.'})`; },
  /** conferência de uma lista de referências colada: sinaliza padrões típicos de erro (heurísticas) */
  checkRefs(text, style) {
    return String(text).split(/\n+/).map(s => s.trim()).filter(Boolean).map(line => { const p = []; if (!/\b(19|20)\d{2}\b/.test(line) && !/s\.d\./.test(line)) p.push('sem ano de publicação'); if (style === 'abnt' && !/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ' -]{2,},/.test(line)) p.push('ABNT: o sobrenome do primeiro autor deve vir em MAIÚSCULAS seguido de vírgula'); if (style === 'apa' && !/\(\d{4}[a-z]?\)|\(s\.d\.\)/.test(line)) p.push('APA: ano entre parênteses logo após os autores'); if (style === 'vancouver' && /^\d+\.\s/.test(line) === false && !/^[A-Z][a-z]+ [A-Z]{1,3}[,.]/.test(line)) p.push('Vancouver: autores como “Sobrenome INICIAIS”'); if (/https?:\/\//.test(line) && style === 'abnt' && !/Dispon[ií]vel em/i.test(line)) p.push('ABNT: use “Disponível em: …” e “Acesso em: …”'); if (/https?:\/\//.test(line) && style === 'abnt' && !/Acesso em/i.test(line)) p.push('ABNT: falta “Acesso em:” para fonte online'); if (line.length < 25) p.push('referência muito curta'); return { line, problems: p }; });
  },
  /** conferência de citações no texto vs lista de referências */
  checkCitations(text, refs) {
    const cites = []; const re = /\(([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^()]{1,60}?),?\s*((?:19|20)\d{2})[a-z]?[^()]*\)|\b([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s*\(((?:19|20)\d{2})\)/g; let m;
    while ((m = re.exec(text))) cites.push({ a: fold(((m[1] || m[3]) || '').split(/[,;&]| e /)[0].trim().split(' ').pop()), y: m[2] || m[4], raw: m[0] });
    const rl = refs.map(r => ({ r, a: fold((r.authors[0] || '').split(',')[0].trim().split(' ').pop()), y: String(r.year) }));
    const missing = cites.filter(c => !rl.some(x => x.a === c.a && x.y === c.y)), unused = rl.filter(x => !cites.some(c => c.a === x.a && c.y === x.y));
    return { total: cites.length, missing: [...new Set(missing.map(c => c.raw))], unused: unused.map(x => x.r) };
  },
};
A.refExport = {
  bibtex(refs) { return refs.map((r, i) => { const key = (fold((r.authors[0] || 'anon').split(',')[0].split(' ').pop()) || 'anon') + (r.year || 'sd') + String.fromCharCode(97 + (i % 26)); const type = { book: 'book', thesis: 'phdthesis', conf: 'inproceedings', chapter: 'incollection', web: 'misc' }[r.type] || 'article'; const f = [['author', (r.authors || []).join(' and ')], ['title', r.title], ['year', r.year], ['journal', type === 'article' ? r.venue : ''], ['booktitle', r.container], ['publisher', r.publisher], ['school', r.institution && type === 'phdthesis' ? r.institution : ''], ['volume', r.volume], ['number', r.issue], ['pages', r.pages], ['doi', r.doi], ['url', r.url]].filter(x => x[1]); return `@${type}{${key},\n` + f.map(([k, v]) => `  ${k} = {${String(v).replace(/[{}]/g, '')}}`).join(',\n') + '\n}'; }).join('\n\n'); },
  ris(refs) { return refs.map(r => { const ty = { book: 'BOOK', thesis: 'THES', conf: 'CPAPER', chapter: 'CHAP', web: 'ELEC' }[r.type] || 'JOUR'; return [`TY  - ${ty}`, ...(r.authors || []).map(a => 'AU  - ' + a), `TI  - ${r.title}`, r.venue && 'JO  - ' + r.venue, r.year && 'PY  - ' + r.year, r.volume && 'VL  - ' + r.volume, r.issue && 'IS  - ' + r.issue, r.pages && 'SP  - ' + r.pages, r.doi && 'DO  - ' + r.doi, r.url && 'UR  - ' + r.url, r.publisher && 'PB  - ' + r.publisher, 'ER  - '].filter(Boolean).join('\n'); }).join('\n\n'); },
};

/* ============ EXPORTAÇÃO ============ */
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files) { // ZIP "armazenado" (sem compressão), suficiente para DOCX
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  files.forEach(([name, data]) => { const nb = enc.encode(name), db = typeof data === 'string' ? enc.encode(data) : data, c = crc(db); const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, db.length, true); h.setUint32(22, db.length, true); h.setUint16(26, nb.length, true); parts.push(new Uint8Array(h.buffer), nb, db);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, db.length, true); e.setUint32(24, db.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true); cd.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + db.length; });
  const cdl = cd.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdl, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cd, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** converte o HTML do editor em parágrafos DOCX (títulos, negrito, itálico, listas simples, citações) */
function htmlToDocx(html) {
  const box = document.createElement('div'); box.innerHTML = html; const out = [];
  const runs = (n, st = {}) => { let r = ''; n.childNodes.forEach(c => { if (c.nodeType === 3) { if (c.nodeValue) r += `<w:r><w:rPr>${st.b ? '<w:b/>' : ''}${st.i ? '<w:i/>' : ''}${st.u ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${xe(c.nodeValue)}</w:t></w:r>`; } else if (c.nodeType === 1) { const t = c.tagName; if (t === 'BR') r += '<w:r><w:br/></w:r>'; else r += runs(c, { b: st.b || t === 'B' || t === 'STRONG', i: st.i || t === 'I' || t === 'EM', u: st.u || t === 'U' }); } }); return r; };
  const para = (n, style, ind) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${ind ? '<w:ind w:left="1134"/>' : ''}<w:jc w:val="${style ? 'left' : 'both'}"/></w:pPr>${runs(n)}</w:p>`;
  const walk = n => n.childNodes.forEach(c => { if (c.nodeType === 3) { if (c.nodeValue.trim()) out.push(`<w:p><w:r><w:t xml:space="preserve">${xe(c.nodeValue)}</w:t></w:r></w:p>`); return; } if (c.nodeType !== 1) return; const t = c.tagName; if (/^H[1-3]$/.test(t)) out.push(para(c, 'Heading' + t[1])); else if (t === 'P' || t === 'DIV') { if (c.querySelector('p,div,h1,h2,h3,ul,ol,blockquote')) walk(c); else out.push(para(c)); } else if (t === 'BLOCKQUOTE') out.push(para(c, '', true)); else if (t === 'UL' || t === 'OL') [...c.children].forEach((li, i) => out.push(`<w:p><w:pPr><w:ind w:left="567"/></w:pPr><w:r><w:t xml:space="preserve">${t === 'UL' ? '• ' : (i + 1) + '. '}</w:t></w:r>${runs(li)}</w:p>`)); else out.push(para(c)); });
  walk(box); return out.join('');
}
A.exp = {
  save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
  txt(name, text) { this.save(new Blob([text], { type: 'text/plain;charset=utf-8' }), name + '.txt'); },
  html2txt(html) { const d = document.createElement('div'); d.innerHTML = html.replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '</$1>\n').replace(/<br\s*\/?>/gi, '\n'); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); },
  docx(name, title, html, refsText) {
    const body = (title ? `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>${xe(title)}</w:t></w:r></w:p>` : '') + htmlToDocx(html) + (refsText ? `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Referências</w:t></w:r></w:p>` + refsText.split('\n').filter(Boolean).map(l => `<w:p><w:r><w:t xml:space="preserve">${xe(l)}</w:t></w:r></w:p>`).join('') : '');
    const st = (id, name, sz, b) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr>${b ? '<w:b/>' : ''}<w:sz w:val="${sz}"/></w:rPr></w:style>`;
    const files = [['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="360" w:lineRule="auto" w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${st('Title', 'Title', 36, 1)}${st('Heading1', 'heading 1', 28, 1)}${st('Heading2', 'heading 2', 26, 1)}${st('Heading3', 'heading 3', 24, 1)}</w:styles>`],
      ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1134" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`]];
    this.save(zip(files), name + '.docx');
  },
  pdf(title, html) { const w = window.open('', '_blank'); if (!w) { toast('O navegador bloqueou a janela de impressão. Permita pop-ups para exportar em PDF.', 'err'); return; } w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:3cm 2cm 2cm 3cm}body{font:12pt/1.5 "Times New Roman",serif;color:#000}h1,h2,h3{font-family:inherit}p{text-align:justify;margin:0 0 8pt;text-indent:1.25cm}blockquote{margin:8pt 0 8pt 4cm;font-size:10pt}</style><h1>${esc(title)}</h1>${html}<script>onload=()=>setTimeout(()=>print(),300)<\/script>`); w.document.close(); },
  json(name, obj) { this.save(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }), name + '.json'); },
};
A.zip = zip;
})();
