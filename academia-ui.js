/* Academia IA — interface: casca, navegação interna, painel inicial, projetos, conversas, histórico e configurações */
'use strict';
(function () {
const A = window.Acad, h = A.esc;
A.V = {}; A.st.draft = {}; A.st.conv = {};
const dv = k => h(A.st.draft[k] || '');
A.dv = dv;
document.addEventListener('input', e => { const k = e.target && e.target.dataset && e.target.dataset.draft; if (k) A.st.draft[k] = e.target.value; });
const E = (e, c = '') => emo(e, c);
A.E = E;
const fd = iso => iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR') : '';
const fdt = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const today = () => new Date().toISOString().slice(0, 10);
const daysTo = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
A.fd = fd; A.fdt = fdt; A.today = today; A.daysTo = daysTo;
const md = t => h(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<h4>$1</h4>').replace(/^\s*[-*•]\s+/gm, '• ');
A.md = md;
const rr = () => render();
A.rr = rr;
const NAVI = [['home', '🏠', 'Página inicial'], ['projetos', '📂', 'Meus projetos'], ['temas', '💡', 'Descoberta de temas'], ['escrita', '✍️', 'Escrita inteligente'], ['editor', '✒️', 'Editor acadêmico'], ['orientador', '🎓', 'Orientador acadêmico'], ['pesquisa', '🔎', 'Pesquisa científica'], ['similaridade', '🔍', 'Similaridade e plágio'], ['analise', '📝', 'Análise de escrita'], ['humanizador', '💬', 'Humanizador acadêmico'], ['metodologia', '🧪', 'Metodologia científica'], ['biblioteca', '📚', 'Biblioteca científica'], ['normas', '📐', 'Normas acadêmicas'], ['banca', '🗣️', 'Simulador de banca'], ['integridade', '🛡️', 'Integridade científica'], ['radar', '📡', 'Radar de oportunidades'], ['historico', '🕒', 'Histórico'], ['config', '⚙️', 'Configurações acadêmicas']];
A.NAVI = NAVI;
A.proj = () => A.get('projects', A.st.pid);
const modeOf = () => A.mode(A.proj());

/* ---------- ciclo de vida ---------- */
A.boot = function () {
  if (A._booting) return; A._booting = true; A.fail = null;
  A.init().then(() => { A._booting = false; if (S.page === 'acad') rr(); A.sync.pull(true).then(n => { if (n && S.page === 'acad' && !A.editing()) rr(); }).catch(() => { }); A.timers(); })
    .catch(e => { A._booting = false; A.fail = e; console.warn('Academia IA', e); if (S.page === 'acad') rr(); });
};
A.timers = function () { if (A._tm) return; A._tm = setInterval(() => { if (S.page === 'acad' && !document.hidden && A.ready) { A.sync.pull().then(n => { if (n && !A.editing()) rr(); }).catch(() => { }); A.sync.push().catch(() => { }); } }, 60000); };
A.editing = () => { const a = document.activeElement; return !!(a && (a.id === 'acEd' || (a.matches && a.matches('textarea,input')))); };
A.view = function () {
  if (typeof isDemo === 'function' && isDemo()) return `<div class="card"><div class="empty"><b>Modo demonstração</b><span>A Academia IA não usa dados fictícios nem grava nada em modo demonstração. Saia da demonstração para usar seus projetos reais.</span></div></div>`;
  const want = (typeof Cloud !== 'undefined' && Cloud.uid) ? Cloud.uid : 'local';
  if (A.ready && A.ns !== want) A.ready = false;
  if (A.fail) return `<div class="card"><div class="empty"><b>Não foi possível abrir o armazenamento deste navegador.</b><span>${h(A.fail.message || A.fail)}. Navegação privativa pode bloquear o armazenamento. Os demais módulos continuam funcionando.</span></div></div>`;
  if (!A.ready) { A.boot(); return `<div class="card"><div class="empty"><div class="spin"></div><b>Abrindo a Academia IA…</b></div></div>`; }
  A.flushEditor();
  let body; try { body = (A.V[A.st.sec] || A.V.home)(); } catch (e) { console.error(e); body = `<div class="card"><div class="empty"><b>Algo deu errado nesta tela.</b><span>${h(e.message)}</span></div></div>`; }
  const nav = NAVI.map(([k, e, l]) => `<button class="${A.st.sec === k ? 'on' : ''}" data-act="acSec" data-v="${k}">${E(e)}<span>${l}</span></button>`).join('');
  const mnav = NAVI.map(([k, e, l]) => `<button class="${A.st.sec === k ? 'on' : ''}" data-act="acSec" data-v="${k}">${E(e)} ${l.split(' ')[0] === 'Página' ? 'Início' : l.replace(' acadêmico', '').replace(' acadêmica', '').replace(' científica', '')}</button>`).join('');
  return `<div class="ac-mnav" role="tablist">${mnav}</div><div class="ac"><nav class="ac-nav" aria-label="Academia IA"><div class="hd">Academia IA</div>${nav}</nav><div class="ac-main">${topBar()}${body}</div></div><input type="file" id="acFile" hidden multiple accept=".pdf,.docx,.txt,.md,image/*">`;
};
function topBar() {
  const ps = A.c.projects, ai = A.ai.label(), s = A.sync, st = s.usable() ? ({ ok: ['ok', 'Nuvem ✓'], busy: ['am', 'Sincronizando…'], err: ['rd', 'Nuvem: erro'] }[s.state] || ['bl', 'Nuvem']) : ['am', 'Só neste aparelho'];
  return `<div class="ac-bar"><select class="inp" data-act="acProj" aria-label="Projeto ativo" style="max-width:300px"><option value="">${ps.length ? '— sem projeto —' : 'Nenhum projeto ainda'}</option>${ps.map(p => `<option value="${p.id}" ${p.id === A.st.pid ? 'selected' : ''}>${h(p.title)}</option>`).join('')}</select>
  <select class="inp" data-act="acMode" aria-label="Modo de pesquisa" style="max-width:270px">${Object.entries(A.MODE_LABEL).map(([k, l]) => `<option value="${k}" ${modeOf() === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <span class="ac-pill ${ai ? 'ok' : 'am'}" title="${ai ? 'Modelo de IA conectado' : 'Nenhum modelo conectado'}">${ai ? '🤖 ' + h(ai) : '🤖 IA não conectada'}</span><span class="ac-pill ${st[0]}" title="${h(s.msg || '')}">${st[1]}</span></div>`;
}
A.after = function (v) {
  const ed = $('#acEd', v); if (ed && A.mountEditor) A.mountEditor(ed);
  const ch = $('.ac-chat', v); if (ch) ch.scrollTop = ch.scrollHeight;
};
CHG.acProj = el => { A.st.pid = el.value; A.setPref({ lastProject: el.value }); A.rag.reset(); rr(); };
CHG.acMode = async el => { const p = A.proj(); if (p) { p.mode = el.value; await A.put('projects', p); } else await A.setPref({ mode: el.value }); rr(); };
ACT.acSec = el => { A.st.sec = el.dataset.v; if (el.dataset.p) { A.st.pid = el.dataset.p; } go('acad'); };

/* ---------- utilidades de interface ---------- */
A.ui = {
  aiNote() { return A.ai.configured() ? '' : `<div class="ac-note am">${E('🤖')}<div><b>A IA ainda não está conectada.</b> As ferramentas que não dependem de IA (busca em bases científicas, análise de escrita, normas, biblioteca, editor, exportação) já funcionam. Para conversar com os assistentes, conecte um modelo em <button class="btn sm" data-act="acSec" data-v="config">Configurações acadêmicas</button>.</div></div>`; },
  head(aid) { const a = A.assist(aid); return `<div class="ac-card gold"><div class="ac-row"><span style="font-size:28px">${E(a.e)}</span><div style="flex:1"><h3 style="font-size:16px">${a.name}</h3><div class="ac-mu">${a.short}</div></div></div></div>${this.aiNote()}`; },
  needProject(msg) { return `<div class="ac-card"><div class="ac-note">${E('📂')}<div>${msg || 'Selecione ou crie um projeto para usar esta ferramenta com o contexto da sua pesquisa.'}<div class="ac-row" style="margin-top:8px"><button class="btn pri sm" data-act="acNewProj">${ic('plus', 's')} Novo projeto</button></div></div></div></div>`; },
  prog(pct) { return `<div class="ac-prog" role="progressbar" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`; },
  empty(t, s) { return `<div class="ac-mu" style="padding:10px 2px">${t}${s ? `<div class="ac-xs">${s}</div>` : ''}</div>`; },
};
A.progress = p => { const f = ['theme', 'problem', 'objectives', 'method', 'theory'].filter(k => String(p[k] || '').trim()).length, ch = A.by('chapters', p.id), c = ch.length ? ch.filter(x => A.wc(x.html) >= 150).length / ch.length : 0; return Math.round((f / 5 * 50) + (c * 50)); };
A.busy = (k, on) => { A.st.busy[k] = on; };
const wait = (k, fn) => async el => { if (A.st.busy[k]) return; A.busy(k, true); rr(); try { await fn(el); } catch (e) { if (String(e.message) !== 'CANCELADO') toast(A.human(e), 'err'); } A.busy(k, false); rr(); };
A.wait = wait;
const val = id => { const n = document.getElementById(id); return n ? n.value : ''; };
A.val = val;

/* ---------- Página inicial ---------- */
A.V.home = function () {
  const ps = A.c.projects, today_ = today();
  const act = ps.filter(p => p.status !== 'concluido'), docs = A.c.library.slice().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4), refs = A.c.refs.length;
  const sched = A.c.schedule.filter(s => !s.done && s.date).sort((a, b) => a.date.localeCompare(b.date)), pend = A.c.schedule.filter(s => !s.done && s.type === 'pendencia');
  const revs = A.c.reviews.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 3), convs = A.c.convs.filter(c => c.messages && c.messages.length).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  const opps = A.c.opps.filter(o => o.status !== 'descartada' && o.deadline && o.deadline >= today_).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4);
  const pname = id => (A.get('projects', id) || {}).title || '';
  return `<div class="ac-hero"><div style="flex:1;min-width:240px"><h2>${E('🎓')} Academia IA</h2><p>Sua plataforma de pesquisa: projetos, escrita, referências verificáveis e orientação — tudo com a sua autoria preservada.</p></div>
  <button class="ac-idea" data-act="acSec" data-v="temas">${E('💡')} TENHO UMA IDEIA, QUERO TRANSFORMÁ-LA EM UM ARTIGO CIENTÍFICO</button></div>
  ${A.ai.configured() ? '' : A.ui.aiNote()}
  <div class="ac-grid">
  <div class="ac-card"><h3>${E('📂')} Projetos em andamento</h3>${act.length ? act.slice(0, 4).map(p => `<button class="ac-card clk" style="padding:10px 12px" data-act="acSec" data-v="projetos" data-p="${p.id}"><b>${h(p.title)}</b><span class="ac-xs">${h(p.type || '')}${p.institution ? ' · ' + h(p.institution) : ''}</span>${A.ui.prog(A.progress(p))}</button>`).join('') : A.ui.empty('Nenhum projeto ainda.', 'Crie o primeiro ou comece pela descoberta de temas.')}<button class="btn sm" data-act="acNewProj">${ic('plus', 's')} Novo projeto</button></div>
  <div class="ac-card"><h3>${E('📈')} Progresso das pesquisas</h3>${ps.length ? ps.slice(0, 5).map(p => `<div><div class="ac-row sp"><span class="ac-xs">${h(p.title)}</span><b class="ac-xs">${A.progress(p)}%</b></div>${A.ui.prog(A.progress(p))}</div>`).join('') : A.ui.empty('O progresso aparece quando houver projetos.')}</div>
  <div class="ac-card"><h3>${E('📝')} Trabalhos acadêmicos</h3>${ps.length ? Object.entries(ps.reduce((m, p) => (m[p.type || 'Outros'] = (m[p.type || 'Outros'] || 0) + 1, m), {})).map(([t, n]) => `<div class="ac-row sp"><span>${h(t)}</span><span class="ac-pill bl">${n}</span></div>`).join('') : A.ui.empty('Sem trabalhos cadastrados.')}</div>
  <div class="ac-card"><h3>${E('📄')} Documentos recentes</h3>${docs.length ? docs.map(d => `<div class="ac-row sp"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(d.title)}</span><span class="ac-xs">${fd(new Date(d.updatedAt).toISOString())}</span></div>`).join('') : A.ui.empty('Nenhum documento na biblioteca.')}<button class="btn sm" data-act="acSec" data-v="biblioteca">Abrir biblioteca</button></div>
  <div class="ac-card"><h3>${E('🔖')} Referências científicas salvas</h3><div style="font-size:26px;font-weight:800">${refs}</div><div class="ac-mu">${refs ? A.c.refs.filter(r => r.status === 'verificada').length + ' verificadas' : 'Nenhuma ainda. Use a pesquisa científica.'}</div><button class="btn sm" data-act="acSec" data-v="pesquisa">Pesquisar referências</button></div>
  <div class="ac-card"><h3>${E('⏳')} Pendências</h3>${pend.length ? pend.slice(0, 5).map(s => `<div class="ac-row"><span>${E('▫️')}</span><span>${h(s.title)}</span></div>`).join('') : A.ui.empty('Nenhuma pendência.')}</div>
  <div class="ac-card"><h3>${E('🗓️')} Cronograma acadêmico</h3>${sched.length ? sched.slice(0, 5).map(s => { const d = daysTo(s.date); return `<div class="ac-row sp"><span>${h(s.title)}<div class="ac-xs">${h(pname(s.projectId))}</div></span><span class="ac-pill ${d < 0 ? 'rd' : d < 8 ? 'am' : 'bl'}">${fd(s.date)}</span></div>`; }).join('') : A.ui.empty('Sem prazos acadêmicos.', 'Cadastre prazos no projeto; você decide se vão para a Agenda.')}</div>
  <div class="ac-card"><h3>${E('🧾')} Últimas revisões</h3>${revs.length ? revs.map(r => `<div class="ac-row sp"><span>${h(r.docTitle || 'Documento')}</span><span class="ac-xs">${fd(new Date(r.createdAt).toISOString())}</span></div>`).join('') : A.ui.empty('Nenhuma revisão feita.')}</div>
  <div class="ac-card"><h3>${E('💬')} Histórico de conversas</h3>${convs.length ? convs.map(c => `<button class="ac-row sp" style="text-align:left" data-act="acOpenConv" data-id="${c.id}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:210px">${h(c.title)}</span><span class="ac-xs">${E((A.assist(c.assistantId) || {}).e || '💬')}</span></button>`).join('') : A.ui.empty('Nenhuma conversa ainda.')}</div>
  <div class="ac-card"><h3>${E('📡')} Oportunidades acadêmicas</h3>${opps.length ? opps.map(o => `<div class="ac-row sp"><span>${h(o.title)}</span><span class="ac-pill am">${fd(o.deadline)}</span></div>`).join('') : A.ui.empty('Nenhuma oportunidade salva.', 'O Radar mostra os portais oficiais; você salva as que interessarem.')}<button class="btn sm" data-act="acSec" data-v="radar">Abrir radar</button></div>
  </div>
  <div class="ac-card"><h3>${E('🧭')} Assistentes especializados</h3><div class="ac-chips">${A.ASSIST.map(a => `<button data-act="acSec" data-v="${a.sec}">${E(a.e)} ${a.name}</button>`).join('')}</div></div>`;
};

/* ---------- Projetos ---------- */
const TYPES = ['Mestrado', 'Doutorado', 'Dissertação', 'Tese', 'Artigo científico', 'TCC', 'Revisão de literatura', 'Relato de experiência', 'Pesquisa educacional', 'Outros'];
A.TYPES = TYPES;
A.projForm = function (id) {
  const p = id ? A.get('projects', id) : null;
  openForm({ title: p ? 'Editar projeto' : 'Novo projeto acadêmico', wide: true, submit: 'Salvar', values: p || { type: 'Artigo científico', status: 'andamento', cite: 'abnt', mode: A.pref('mode') },
    fields: [{ k: 'title', label: 'Título (pode ser provisório)', req: true }, { k: 'type', label: 'Tipo de trabalho', type: 'select', opts: TYPES, half: true }, { k: 'status', label: 'Situação', type: 'select', opts: [['andamento', 'Em andamento'], ['pausado', 'Pausado'], ['concluido', 'Concluído']], half: true },
      { k: 'institution', label: 'Instituição', half: true }, { k: 'course', label: 'Curso / programa', half: true }, { k: 'line', label: 'Linha de pesquisa', half: true }, { k: 'advisor', label: 'Orientador(a)', half: true },
      { k: 'theme', label: 'Tema', type: 'textarea' }, { k: 'problem', label: 'Problema de pesquisa', type: 'textarea' }, { k: 'objectives', label: 'Objetivos', type: 'textarea' }, { k: 'method', label: 'Metodologia', type: 'textarea' }, { k: 'theory', label: 'Referencial teórico', type: 'textarea' }, { k: 'notes', label: 'Anotações', type: 'textarea' },
      { k: 'cite', label: 'Norma de citação', type: 'select', opts: [['abnt', 'ABNT'], ['apa', 'APA'], ['vancouver', 'Vancouver']], half: true }, { k: 'mode', label: 'Modo de pesquisa', type: 'select', opts: Object.entries(A.MODE_LABEL), half: true },
      { k: 'sensitive', label: 'Este projeto envolve dados de crianças/estudantes (protege o envio de documentos à IA)', type: 'checkbox' }],
    async onSubmit(v) {
      const o = Object.assign(p || { id: A.id() }, v); await A.put('projects', o); A.st.pid = o.id; A.setPref({ lastProject: o.id });
      if (!p) { const base = ['Introdução', 'Referencial teórico', 'Metodologia', 'Resultados e discussão', 'Considerações finais']; for (let i = 0; i < base.length; i++) await A.put('chapters', { id: A.id(), projectId: o.id, title: base[i], order: i, html: '', comments: [] }); }
      $('#dlg').close(); toast(p ? 'Projeto atualizado' : 'Projeto criado'); rr();
    },
    onDelete: p ? async () => { if (await confirmBox({ title: 'Excluir este projeto?', text: 'Capítulos, documentos, referências, conversas, revisões, versões e registros deste projeto serão apagados deste aparelho e da nuvem. Não pode ser desfeito.' })) { await A.dropProject(p.id); $('#dlg').close(); toast('Projeto excluído'); rr(); } } : null });
};
A.dropProject = async id => { for (const col of A.COLS) { if (col === 'prefs' || col === 'projects') continue; for (const o of A.c[col].filter(x => x.projectId === id)) { if (o.blobId) await A.files.del(o.blobId); await A.del(col, o.id); } } await A.del('projects', id); if (A.st.pid === id) A.st.pid = (A.c.projects[0] || {}).id || ''; A.rag.reset(); };
ACT.acNewProj = () => A.projForm(); ACT.acEditProj = el => A.projForm(el.dataset.id);
A.V.projetos = function () {
  const ps = A.c.projects, p = A.proj();
  let det = '';
  if (p) {
    const tab = A.st.tab.proj || 'resumo', ch = A.by('chapters', p.id).sort((a, b) => a.order - b.order), docs = A.by('library', p.id), sc = A.by('schedule', p.id).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), vs = A.by('versions', p.id).sort((a, b) => b.createdAt - a.createdAt), coh = A.an.coherence(p);
    const tabs = [['resumo', 'Resumo'], ['cap', 'Capítulos'], ['docs', 'Documentos'], ['cron', 'Cronograma e pendências'], ['ver', 'Versões']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="acTab" data-g="proj" data-v="${k}">${l}</button>`).join('');
    let b = '';
    if (tab === 'resumo') b = `<div class="ac-grid w2"><div class="ac-card"><h3>Dados do projeto</h3>${[['Tipo', p.type], ['Instituição', p.institution], ['Curso', p.course], ['Linha de pesquisa', p.line], ['Orientador(a)', p.advisor], ['Norma', (p.cite || 'abnt').toUpperCase()], ['Modo de pesquisa', A.MODE_LABEL[A.mode(p)]]].map(([k, v]) => v ? `<div class="ac-row"><span class="ac-mu" style="min-width:120px">${k}</span><span>${h(v)}</span></div>` : '').join('')}${p.sensitive ? `<span class="ac-pill rd">${E('🧒')} Envolve crianças/estudantes</span>` : ''}</div>
      <div class="ac-card"><h3>Coerência estrutural</h3>${coh.map(c => `<div class="ac-note ${c.l}">${c.t}</div>`).join('')}</div></div>
      ${[['Tema', p.theme], ['Problema de pesquisa', p.problem], ['Objetivos', p.objectives], ['Metodologia', p.method], ['Referencial teórico', p.theory], ['Anotações', p.notes]].map(([k, v]) => `<div class="ac-card"><h3>${k}</h3><div style="white-space:pre-wrap">${v ? h(v) : '<span class="ac-mu">Ainda não preenchido.</span>'}</div></div>`).join('')}
      <div class="ac-row"><button class="btn" data-act="acEditProj" data-id="${p.id}">${ic('edit', 's')} Editar dados</button><button class="btn" data-act="acProjGoal" data-id="${p.id}">${ic('target', 's')} Criar meta no Keli Vida</button></div>`;
    else if (tab === 'cap') b = `<div class="ac-card">${ch.map((c, i) => `<div class="ac-row sp" style="padding:6px 0;border-bottom:1px solid var(--ln)"><span><b>${h(c.title)}</b> <span class="ac-xs">${A.wc(c.html)} palavras</span></span><span class="ac-row"><button class="btn sm gh" data-act="acChUp" data-id="${c.id}" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button class="btn sm gh" data-act="acChDown" data-id="${c.id}" ${i < ch.length - 1 ? '' : 'disabled'} aria-label="Descer">↓</button><button class="btn sm" data-act="acOpenCh" data-id="${c.id}">Abrir no editor</button></span></div>`).join('') || A.ui.empty('Sem capítulos.')}<button class="btn sm" data-act="acNewCh">${ic('plus', 's')} Novo capítulo</button></div>`;
    else if (tab === 'docs') b = `<div class="ac-card">${docs.map(d => `<div class="ac-row sp"><span>${h(d.title)} <span class="ac-pill">${h(d.role === 'obra' ? 'meu trabalho' : d.role === 'norma' ? 'norma' : d.kind || 'fonte')}</span></span><span class="ac-xs">${(d.pages || []).length} pág.</span></div>`).join('') || A.ui.empty('Nenhum documento neste projeto.')}<button class="btn sm" data-act="acSec" data-v="biblioteca">Abrir biblioteca</button></div>`;
    else if (tab === 'cron') b = `<div class="ac-card">${sc.map(s => `<div class="ac-row sp" style="padding:6px 0;border-bottom:1px solid var(--ln)"><label class="ac-row" style="gap:8px"><input type="checkbox" data-act="acSchedDone" data-id="${s.id}" ${s.done ? 'checked' : ''}> <span style="${s.done ? 'text-decoration:line-through;opacity:.6' : ''}">${h(s.title)}</span> ${s.date ? `<span class="ac-pill ${!s.done && daysTo(s.date) < 0 ? 'rd' : 'bl'}">${fd(s.date)}</span>` : ''}<span class="ac-pill">${s.type === 'pendencia' ? 'pendência' : 'prazo'}</span></label><span class="ac-row">${s.date && s.type !== 'pendencia' ? (s.eventId ? '<span class="ac-pill ok">na Agenda</span>' : `<button class="btn sm" data-act="acSchedAgenda" data-id="${s.id}">Adicionar à Agenda</button>`) : ''}<button class="btn sm gh" data-act="acDelSched" data-id="${s.id}" aria-label="Excluir">${ic('trash', 's')}</button></span></div>`).join('') || A.ui.empty('Nada cadastrado.', 'Prazos só vão para a Agenda quando você clicar em “Adicionar à Agenda”.')}<div class="ac-row"><button class="btn sm" data-act="acNewSched" data-t="prazo">${ic('plus', 's')} Prazo</button><button class="btn sm" data-act="acNewSched" data-t="pendencia">${ic('plus', 's')} Pendência</button></div></div>`;
    else b = `<div class="ac-card">${vs.map(v => `<div class="ac-row sp" style="padding:6px 0;border-bottom:1px solid var(--ln)"><span>${fdt(v.createdAt)} · ${h(v.label || 'Versão')} <span class="ac-xs">${(A.get('chapters', v.chapterId) || {}).title || ''} · ${v.wc || 0} palavras</span></span><button class="btn sm" data-act="acVerOpen" data-id="${v.id}">Ver / comparar</button></div>`).join('') || A.ui.empty('Nenhuma versão salva ainda.', 'Versões são criadas no editor (manual e automaticamente).')}</div>`;
    det = `<div class="ac-card gold"><div class="ac-row sp"><div><h3 style="font-size:17px">${h(p.title)}</h3><span class="ac-xs">${h(p.type || '')} ${p.status === 'concluido' ? '· concluído' : p.status === 'pausado' ? '· pausado' : ''}</span></div><b>${A.progress(p)}%</b></div>${A.ui.prog(A.progress(p))}<div class="ac-tabs">${tabs}</div></div>${b}`;
  }
  return `<div class="ac-card"><div class="ac-row sp"><h3>${E('📂')} Meus projetos</h3><button class="btn pri sm" data-act="acNewProj">${ic('plus', 's')} Novo projeto</button></div>${ps.length ? `<div class="ac-chips">${ps.map(x => `<button class="${x.id === A.st.pid ? 'on' : ''}" style="${x.id === A.st.pid ? 'border-color:var(--ac-gold)' : ''}" data-act="acPick" data-id="${x.id}">${h(x.title)}</button>`).join('')}</div>` : A.ui.empty('Você ainda não tem projetos.', 'Crie um projeto ou descubra um tema a partir de uma ideia.')}</div>${det}`;
};
ACT.acPick = el => { A.st.pid = el.dataset.id; A.setPref({ lastProject: el.dataset.id }); A.rag.reset(); rr(); };
ACT.acTab = el => { A.st.tab[el.dataset.g] = el.dataset.v; rr(); };
ACT.acNewCh = () => openForm({ title: 'Novo capítulo', fields: [{ k: 'title', label: 'Título', req: true }], async onSubmit(v) { const n = A.by('chapters', A.st.pid).length; await A.put('chapters', { id: A.id(), projectId: A.st.pid, title: v.title, order: n, html: '', comments: [] }); $('#dlg').close(); rr(); } });
ACT.acChUp = async el => A.moveCh(el.dataset.id, -1); ACT.acChDown = async el => A.moveCh(el.dataset.id, 1);
A.moveCh = async (id, d) => { const l = A.by('chapters', A.st.pid).sort((a, b) => a.order - b.order), i = l.findIndex(c => c.id === id), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; for (let k = 0; k < l.length; k++) { l[k].order = k; await A.put('chapters', l[k]); } rr(); };
ACT.acOpenCh = el => { A.st.chId = el.dataset.id; A.st.sec = 'editor'; go('acad'); };
ACT.acNewSched = el => { const pend = el.dataset.t === 'pendencia'; openForm({ title: pend ? 'Nova pendência' : 'Novo prazo acadêmico', fields: [{ k: 'title', label: 'Descrição', req: true }, ...(pend ? [] : [{ k: 'date', label: 'Data', type: 'date', req: true }])], async onSubmit(v) { await A.put('schedule', { id: A.id(), projectId: A.st.pid, type: el.dataset.t, title: v.title, date: v.date || '', done: false }); $('#dlg').close(); rr(); } }); };
ACT.acSchedDone = async el => { const s = A.get('schedule', el.dataset.id); if (s) { s.done = el.checked; await A.put('schedule', s); rr(); } };
ACT.acDelSched = async el => { if (await confirmBox({ title: 'Excluir item?', text: 'Se ele já foi para a Agenda, o evento da Agenda continua lá.' })) { await A.del('schedule', el.dataset.id); rr(); } };
/* integração controlada com Agenda e Metas: só por ação expressa */
ACT.acSchedAgenda = async el => { const s = A.get('schedule', el.dataset.id), p = A.get('projects', s.projectId); if (!s || !s.date) return; if (!await confirmBox({ title: 'Adicionar à Agenda?', text: `Será criado o evento “${s.title}” em ${fd(s.date)} na Agenda do Keli Vida.`, ok: 'Adicionar', danger: false })) return; const id = uid(); D().events.push({ id, title: (p ? p.title.slice(0, 40) + ' · ' : '') + s.title, date: s.date, time: '', cat: 'Trabalho', notes: 'Criado pela Academia IA' }); s.eventId = id; await A.put('schedule', s); commit('Evento criado na Agenda'); rr(); };
ACT.acProjGoal = async el => { const p = A.get('projects', el.dataset.id); goalForm(null, { name: 'Concluir: ' + p.title, cat: 'Carreira', unit: '%', start: 0, target: 100, cur: A.progress(p), link: '', status: 'ativa', desc: 'Meta criada a partir da Academia IA' }); };

/* ---------- Conversa com assistente ---------- */
A.ui.chat = function (aid, o = {}) {
  const a = A.assist(aid), c = A.chat.cur(aid), ai = A.ai.configured(), convs = A.c.convs.filter(x => x.projectId === (A.st.pid || '') && x.assistantId === aid && x.kind !== 'temas').sort((x, y) => y.updatedAt - x.updatedAt);
  const msgs = c ? c.messages.map(m => `<div class="ac-msg ${m.role}">${md(m.text)}${m.role === 'a' ? `<small>${h(m.model || '')} · ${A.MODE_LABEL[m.mode] ? A.MODE_LABEL[m.mode].replace(/^\S+\s/, '') : ''}${m.nDocs ? ' · ' + m.nDocs + ' trecho(s) da biblioteca' : ''}${m.nExt ? ' · ' + m.nExt + ' ref. externas' : ''}${m.cached ? ' · (resposta em cache)' : ''}${m.note ? ' · ' + h(m.note) : ''}</small><span class="ac-row" style="margin-top:6px"><button class="btn sm gh" data-act="acCopyMsg" data-c="${c.id}" data-id="${m.id}">Copiar</button><button class="btn sm gh" data-act="acToEditor" data-c="${c.id}" data-id="${m.id}">Enviar ao editor</button></span>` : ''}</div>`).join('') : '';
  return `<div class="ac-card"><div class="ac-row sp"><h3>${E('💬')} Conversa</h3><span class="ac-row">${convs.length > 1 ? `<select class="inp" data-act="acConvSel" data-a="${aid}" style="max-width:220px">${convs.map(x => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${h(x.title)}</option>`).join('')}</select>` : ''}<button class="btn sm" data-act="acNewConv" data-a="${aid}">Nova conversa</button></span></div>
  ${a.starters.length ? `<div class="ac-chips">${a.starters.map((s, i) => `<button data-act="acStart" data-a="${aid}" data-i="${i}">${h(s[0])}</button>`).join('')}</div>` : ''}
  ${a.ask.length ? `<details><summary class="ac-mu" style="cursor:pointer">Perguntas que costumo fazer para te ajudar</summary><ul style="margin:6px 0 0 18px" class="ac-mu">${a.ask.map(q => `<li>${h(q)}</li>`).join('')}</ul></details>` : ''}
  <div class="ac-chat" aria-live="polite">${msgs || `<div class="ac-mu" style="padding:8px">Escreva do seu jeito, ou use um dos atalhos acima. Você não precisa saber “prompts”.</div>`}${A.st.busy['send_' + aid] ? '<div class="ac-msg a">Pensando… <span class="spin" style="display:inline-block;vertical-align:middle"></span></div>' : ''}</div>
  <div class="ac-in"><textarea class="inp" id="acIn_${aid}" data-draft="in_${aid}" placeholder="${ai ? 'Escreva aqui o que você precisa…' : 'Conecte um modelo de IA para conversar'}" ${ai ? '' : 'disabled'}>${dv('in_' + aid)}</textarea>
  ${A.pref('voice') ? `<button class="btn ac-mic" data-act="acMic" data-t="acIn_${aid}" aria-label="Ditar por voz" title="Ditar por voz">${E('🎙️')}</button>` : ''}<button class="btn pri" data-act="acSend" data-a="${aid}" ${ai && !A.st.busy['send_' + aid] ? '' : 'disabled'}>Enviar</button></div></div>`;
};
ACT.acSend = async el => { const aid = el.dataset.a, t = val('acIn_' + aid).trim(); if (!t || A.st.busy['send_' + aid]) return; A.st.draft['in_' + aid] = ''; A.busy('send_' + aid, true); rr(); try { await A.chat.send(aid, t, A.st.chatOpt && A.st.chatOpt[aid] || {}); } catch (e) { toast(A.human(e), 'err'); } A.busy('send_' + aid, false); rr(); };
ACT.acStart = el => { const s = A.assist(el.dataset.a).starters[+el.dataset.i]; A.st.draft['in_' + el.dataset.a] = s[1]; rr(); setTimeout(() => { const n = document.getElementById('acIn_' + el.dataset.a); if (n) n.focus(); }, 30); };
ACT.acNewConv = async el => { await A.chat.fresh(el.dataset.a); rr(); };
CHG.acConvSel = el => { A.st.conv[(A.st.pid || '') + '|' + el.dataset.a] = el.value; rr(); };
ACT.acOpenConv = el => { const c = A.get('convs', el.dataset.id); if (!c) return; if (c.projectId) A.st.pid = c.projectId; if (c.kind === 'temas') A.st.temaId = c.id; A.st.conv[(c.projectId || '') + '|' + c.assistantId] = c.id; A.st.sec = (A.assist(c.assistantId) || { sec: 'home' }).sec; go('acad'); };
const msgOf = el => { const c = A.get('convs', el.dataset.c); return c && c.messages.find(m => m.id === el.dataset.id); };
ACT.acCopyMsg = el => { const m = msgOf(el); if (m) navigator.clipboard.writeText(m.text).then(() => toast('Copiado'), () => toast('Não foi possível copiar', 'err')); };
ACT.acToEditor = async el => { const m = msgOf(el); if (!m) return; const ch = A.by('chapters', A.st.pid).sort((a, b) => a.order - b.order)[0]; if (!A.st.pid || !ch) return toast('Crie um projeto com capítulos primeiro.', 'err'); A.st.chId = A.st.chId && A.get('chapters', A.st.chId) ? A.st.chId : ch.id; A.st.insert = { text: m.text, logId: m.logId }; A.st.sec = 'editor'; go('acad'); };
ACT.acMic = el => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Este navegador não oferece ditado por voz. No iPhone, use o microfone do teclado.', 'err');
  if (A._rec) { A._rec.stop(); return; } const r = A._rec = new SR(); r.lang = 'pt-BR'; r.interimResults = false; r.continuous = true; el.classList.add('on');
  r.onresult = ev => { const t = [...ev.results].slice(ev.resultIndex).map(x => x[0].transcript).join(' '); const n = document.getElementById(el.dataset.t); if (n) { n.value = (n.value ? n.value + ' ' : '') + t.trim(); n.dispatchEvent(new Event('input', { bubbles: true })); } };
  r.onend = () => { A._rec = null; el.classList.remove('on'); }; r.onerror = e => { toast('Ditado indisponível: ' + (e.error === 'not-allowed' ? 'permita o microfone.' : e.error), 'err'); };
  try { r.start(); toast('Ouvindo… toque no microfone de novo para parar.'); } catch (e) { A._rec = null; }
};

/* ---------- upload de documentos (PDF, DOCX, TXT, imagem) ---------- */
ACT.acUpload = el => { A.st.upRole = el.dataset.role || 'fonte'; A.st.upCb = el.dataset.cb || ''; const i = document.getElementById('acFile'); if (i) i.click(); };
document.addEventListener('change', async e => {
  if (!e.target || e.target.id !== 'acFile') return; const files = [...e.target.files]; e.target.value = ''; if (!files.length || !A.ready) return;
  for (const f of files) {
    if (f.size > 40 * 1024 * 1024) { toast(f.name + ': arquivo acima de 40 MB.', 'err'); continue; }
    toast('Lendo ' + f.name + '…');
    try {
      let ex = await A.txt.extract(f); let ocrNote = '';
      if (ex.scanned && (ex.img || ex._pdf)) { if (await confirmBox({ title: 'Documento sem texto selecionável', text: 'Parece uma digitalização (imagem). Posso tentar OCR no próprio aparelho (leva alguns minutos; baixa o reconhecimento de português na primeira vez). Fazer OCR?', ok: 'Fazer OCR', danger: false })) { try { const o = await A.txt.ocr(f, ex, { onProgress: (i, n) => toast(`OCR ${i}/${n}…`) }); ex = Object.assign(ex, o); ocrNote = 'OCR'; } catch (er) { toast('OCR falhou: ' + er.message, 'err'); } } }
      const id = A.id(); await A.files.put('f_' + id, f);
      let pages = ex.pages.filter(p => p.text); let total = pages.reduce((a, p) => a + p.text.length, 0); let trunc = false;
      if (total > 800000) { let acc = 0; pages = pages.filter(p => (acc += p.text.length) <= 800000); trunc = true; }
      const role = A.st.upRole || 'fonte';
      const d = { id, projectId: A.st.pid || '', role, kind: ex.kind, title: f.name.replace(/\.[^.]+$/, ''), fileName: f.name, size: f.size, blobId: 'f_' + id, pages, numPages: ex.numPages || pages.length, tags: [], notes: '', ocr: !!ocrNote, truncated: trunc, own: role === 'obra' };
      await A.put('library', d); A.rag.reset(); A.st.libSel = id; toast(d.title + ': ' + (pages.length ? total.toLocaleString('pt-BR') + ' caracteres extraídos' : 'sem texto extraído') + (trunc ? ' (texto truncado em 800 mil caracteres para caber na nuvem)' : '')); A.log({ projectId: d.projectId, type: 'documento adicionado', doc: d.title, note: role });
    } catch (er) { toast(f.name + ': ' + A.human(er), 'err'); }
  }
  rr();
});

/* ---------- Histórico ---------- */
A.V.historico = function () {
  const pid = A.st.pid, convs = A.c.convs.filter(c => c.messages && c.messages.length && (!pid || c.projectId === pid || A.st.tab.histAll)).sort((a, b) => b.updatedAt - a.updatedAt), revs = A.c.reviews.filter(r => !pid || r.projectId === pid).sort((a, b) => b.createdAt - a.createdAt);
  return `<div class="ac-card"><div class="ac-row sp"><h3>${E('🕒')} Histórico</h3><label class="ac-row ac-mu"><input type="checkbox" data-act="acHistAll" ${A.st.tab.histAll ? 'checked' : ''}> mostrar todos os projetos</label></div></div>
  <div class="ac-card"><h3>Conversas</h3>${convs.map(c => `<div class="ac-row sp" style="padding:5px 0;border-bottom:1px solid var(--ln)"><button style="text-align:left" data-act="acOpenConv" data-id="${c.id}">${E((A.assist(c.assistantId) || {}).e || '💬')} <b>${h(c.title)}</b> <span class="ac-xs">${c.messages.length} msg · ${fdt(c.updatedAt)}${(A.get('projects', c.projectId) || {}).title ? ' · ' + h(A.get('projects', c.projectId).title) : ''}</span></button><button class="btn sm gh" data-act="acDelConv" data-id="${c.id}" aria-label="Excluir conversa">${ic('trash', 's')}</button></div>`).join('') || A.ui.empty('Nenhuma conversa.')}</div>
  <div class="ac-card"><h3>Revisões</h3>${revs.map(r => `<div class="ac-row sp" style="padding:5px 0;border-bottom:1px solid var(--ln)"><button style="text-align:left" data-act="acOpenRev" data-id="${r.id}"><b>${h(r.docTitle || 'Documento')}</b> <span class="ac-xs">${fdt(r.createdAt)} · ${h(r.model || 'análise local')}</span></button></div>`).join('') || A.ui.empty('Nenhuma revisão.')}</div>`;
};
ACT.acHistAll = el => { A.st.tab.histAll = el.checked; rr(); };
ACT.acDelConv = async el => { if (await confirmBox({ title: 'Excluir conversa?', text: 'A conversa será apagada deste aparelho e da nuvem. O registro de integridade das consultas à IA é mantido.' })) { await A.del('convs', el.dataset.id); rr(); } };

/* ---------- Configurações acadêmicas ---------- */
A.V.config = function () {
  const c = A.ai.cfg(), q = A.ai.quota(), s = A.sync;
  return `<div class="ac-card gold"><h3>${E('🤖')} Conexão com a inteligência artificial</h3>
  <div class="ac-note">${E('🔐')}<div>Nenhuma chave de API fica no aplicativo, no GitHub nem neste aparelho. A IA é chamada por um <b>backend seguro próprio</b> (modelo pronto em <code>worker/ai-proxy.js</code>, passo a passo em <code>ACADEMIA.md</code>) que guarda as chaves como segredo e confere o seu login. Assinaturas do Claude ou do ChatGPT <b>não</b> incluem acesso por API.</div></div>
  <div class="ac-f"><label class="ac-lbl">Como conectar</label><select class="inp" id="acProv" data-draft="cfg_prov"><option value="none" ${c.provider === 'none' ? 'selected' : ''}>Não conectar (usar só as ferramentas sem IA)</option><option value="proxy" ${c.provider === 'proxy' ? 'selected' : ''}>Backend seguro próprio (Gemini, Claude ou OpenAI)</option><option value="ollama" ${c.provider === 'ollama' ? 'selected' : ''}>Modelo local (Ollama neste computador)</option></select></div>
  <div class="ac-grid"><div class="ac-f"><label class="ac-lbl">Endereço do backend (https://…)</label><input class="inp" id="acUrl" value="${h(c.url)}" placeholder="https://academia-ia.seu-usuario.workers.dev"></div><div class="ac-f"><label class="ac-lbl">Provedor no backend</label><select class="inp" id="acAiProv"><option value="gemini" ${c.aiProv === 'gemini' ? 'selected' : ''}>Google Gemini (tem camada gratuita)</option><option value="anthropic" ${c.aiProv === 'anthropic' ? 'selected' : ''}>Claude (Anthropic API, paga)</option><option value="openai" ${c.aiProv === 'openai' ? 'selected' : ''}>OpenAI (API paga)</option></select></div><div class="ac-f"><label class="ac-lbl">Modelo (opcional)</label><input class="inp" id="acModel" value="${h(c.model)}" placeholder="padrão do backend"></div></div>
  <div class="ac-grid"><div class="ac-f"><label class="ac-lbl">Ollama — endereço</label><input class="inp" id="acOUrl" value="${h(c.ollamaUrl)}"></div><div class="ac-f"><label class="ac-lbl">Ollama — modelo instalado</label><input class="inp" id="acOModel" value="${h(c.ollamaModel)}" placeholder="ex.: llama3.1"></div></div>
  <div class="ac-row"><button class="btn pri" data-act="acSaveAI">Salvar</button><button class="btn" data-act="acTestAI" ${A.st.busy.test ? 'disabled' : ''}>Testar conexão</button><span class="ac-mu">Hoje: ${q.used}/${q.limit} consultas</span></div></div>
  <div class="ac-card"><h3>${E('🔄')} Modo de pesquisa padrão</h3><div class="ac-mu">Cada projeto pode ter o seu. Todos os assistentes respeitam o modo.</div>${Object.entries(A.MODE_LABEL).map(([k, l]) => `<label class="ac-row"><input type="radio" name="acDefMode" data-act="acDefMode" data-v="${k}" ${A.pref('mode') === k ? 'checked' : ''}> ${l}</label>`).join('')}</div>
  <div class="ac-card"><h3>${E('🔒')} Privacidade</h3><label class="ac-row"><input type="checkbox" data-act="acPrefChk" data-k="allowDocs" ${A.pref('allowDocs') ? 'checked' : ''}> Permitir enviar trechos dos meus documentos à IA sem perguntar a cada sessão</label><label class="ac-row"><input type="checkbox" data-act="acPrefChk" data-k="voice" ${A.pref('voice') ? 'checked' : ''}> Mostrar botão de ditado por voz</label>
  <label class="ac-row"><input type="checkbox" data-act="acPrefChk" data-k="anonymize" ${A.pref('anonymize') ? 'checked' : ''}> Anonimizar antes de enviar à IA (oculta CPF, e-mail, telefone e nomes de alunos)</label>
  <div class="ac-f"><label class="ac-lbl">Outros nomes a ocultar sempre (separe por vírgula: alunos, escola, colegas)</label><input class="inp" id="acAnon" value="${h(A.pref('anonNames') || '')}"><button class="btn sm" data-act="acSaveAnon" style="align-self:flex-start">Salvar nomes</button></div>
  <div class="ac-note am">${E('⚠️')}<div><b>Privacidade da IA (Google Gemini, camada gratuita):</b> o Google pode revisar e usar o que é enviado para melhorar seus produtos. Não envie dados de crianças/estudantes, documentos sigilosos nem informações pessoais. O aplicativo só envia ao Gemini o trecho necessário de cada pedido, e os documentos só entram quando você autoriza. O backend não grava os seus textos.</div></div>
  <div class="ac-xs">Dados acadêmicos ficam em users/{seu usuário}/acad_* no Firestore do Keli Vida (privado). Arquivos PDF/DOCX ficam só neste aparelho (IndexedDB); o texto extraído é sincronizado. Marque “crianças/estudantes” no projeto para reforçar os avisos. Antes de enviar a um provedor externo, o aplicativo avisa se detectar CPF, e-mail, telefone ou nome de aluno(a).</div></div>
  <div class="ac-card"><h3>${E('☁️')} Sincronização e dados</h3><div class="ac-row"><span class="ac-pill ${s.usable() ? 'ok' : 'am'}">${s.usable() ? 'Conectado à nuvem' : 'Somente neste aparelho'}</span>${s.last ? `<span class="ac-xs">última: ${fdt(s.last)}</span>` : ''}<span class="ac-xs">Gravações hoje: ${A.meta.writes.day === A.day() ? A.meta.writes.n : 0} de ~12.000 reservadas (limite Spark: 20.000/dia)</span></div>${s.msg ? `<div class="ac-note am">${h(s.msg)}</div>` : ''}
  <div class="ac-note">${E('⚠️')}<div><b>Armazenamento local não é backup em nuvem.</b> Arquivos PDF/DOCX e a cópia local não saem do aparelho; baixe o backup abaixo periodicamente. Plano Spark: sem Storage de arquivos e sem backups agendados.</div></div>
  <div class="ac-row"><button class="btn" data-act="acSyncNow" ${A.st.busy.sync ? 'disabled' : ''}>Sincronizar agora</button><button class="btn" data-act="acExportAll">${ic('download', 's')} Exportar todos os dados acadêmicos (JSON)</button><button class="btn dng" data-act="acWipe">${ic('trash', 's')} Apagar todos os dados acadêmicos</button></div></div>
  <div class="ac-card"><h3>${E('✅')} O que está operacional</h3>${A.ui.status()}</div>`;
};
A.ui.status = () => {
  const ai = A.ai.configured(), rows = [['Projetos, capítulos, editor, versões, exportação DOCX/PDF/TXT/BibTeX/RIS', 'ok', 'funciona sem IA'], ['Busca em OpenAlex, Crossref, Semantic Scholar, ERIC, DOAJ, PubMed, BDTD', 'ok', 'APIs públicas; Semantic Scholar pode limitar o uso'], ['Verificação de DOI/título (Crossref/OpenAlex)', 'ok', 'localizada ≠ verificada'], ['Leitura de PDF/DOCX/TXT e OCR de imagens', 'ok', 'bibliotecas carregadas da internet sob demanda'], ['Análise de escrita, similaridade preliminar, normas, coerência', 'ok', 'cálculo local'], ['Conversa e redação com IA nos 13 assistentes', ai ? 'ok' : 'am', ai ? 'conectado: ' + A.ai.label() : 'depende de conectar um backend/modelo'], ['Radar de oportunidades com atualização automática', 'am', 'não há API oficial única: portais oficiais + painel manual'], ['Alertas/notificações de editais', 'rd', 'ainda não operacional'], ['Similaridade profissional (Turnitin etc.)', 'rd', 'não integrada; o verificador é preliminar'], ['SciELO, Google Acadêmico, CAPES, RCAAP, ORCID', 'am', 'apenas links de busca manual (sem API utilizável no navegador)']];
  return rows.map(([t, k, n]) => `<div class="ac-row" style="align-items:flex-start"><span class="ac-pill ${k}" style="min-width:74px;justify-content:center">${k === 'ok' ? 'operacional' : k === 'am' ? 'parcial' : 'não'}</span><span>${t}<div class="ac-xs">${n}</div></span></div>`).join('');
};
ACT.acSaveAI = async () => { const prov = val('acProv'), url = val('acUrl').trim(); if (prov === 'proxy' && !/^https:\/\/[^\s]+$/.test(url)) return toast('Informe o endereço do backend começando com https://', 'err'); await A.setPref({ provider: prov, proxyUrl: url, aiProv: val('acAiProv'), model: val('acModel').trim(), ollamaUrl: val('acOUrl').trim() || 'http://localhost:11434', ollamaModel: val('acOModel').trim() }); toast('Conexão salva'); rr(); };
ACT.acTestAI = wait('test', async () => { await ACT.acSaveAI(); const r = await A.ai.request({ system: 'Responda apenas com a palavra OK.', messages: [{ role: 'user', content: 'teste' }], maxTokens: 16 }); toast('Conexão funcionando (' + (r.model || 'modelo') + ')'); });
ACT.acDefMode = async el => { await A.setPref({ mode: el.dataset.v }); rr(); };
ACT.acSaveAnon = async () => { await A.setPref({ anonNames: val('acAnon') }); toast('Nomes salvos'); rr(); };
ACT.acPrefChk = async el => { await A.setPref({ [el.dataset.k]: el.checked }); rr(); };
ACT.acSyncNow = wait('sync', async () => { if (!A.sync.usable()) throw new Error('Entre na sua conta do Keli Vida para sincronizar.'); await A.sync.push(); const n = await A.sync.pull(true); toast(A.sync.state === 'ok' ? 'Sincronizado' + (n ? ' (' + n + ' atualização(ões))' : '') : (A.sync.msg || 'Falha ao sincronizar'), A.sync.state === 'ok' ? 'ok' : 'err'); });
ACT.acExportAll = () => { const o = { app: 'Keli Vida · Academia IA', exportedAt: new Date().toISOString() }; A.COLS.forEach(c => o[c] = A.c[c]); A.exp.json('academia-ia-backup-' + today(), o); A.log({ type: 'exportação de dados', note: 'JSON completo' }); toast('Backup baixado (sem os arquivos originais PDF/DOCX, que ficam neste aparelho)'); };
ACT.acWipe = () => openForm({ title: 'Apagar todos os dados acadêmicos', sub: 'Remove projetos, documentos, referências, conversas e registros da Academia IA deste aparelho e da nuvem. Não afeta nenhum outro módulo. Baixe o backup antes.', submit: 'Apagar tudo', fields: [{ k: 'w', label: 'Digite APAGAR para confirmar', req: true, check: v => v !== 'APAGAR' ? 'Digite exatamente APAGAR.' : '' }], async onSubmit() { for (const col of A.COLS) for (const o of A.c[col].slice()) { if (o.blobId) await A.files.del(o.blobId); await A.del(col, o.id); } A.st.pid = ''; A.rag.reset(); $('#dlg').close(); toast('Dados acadêmicos apagados'); rr(); } });
})();
