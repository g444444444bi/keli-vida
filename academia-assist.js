/* Academia IA — os 13 assistentes especializados (instruções, perguntas orientadoras, comandos rápidos) e a conversa com contexto do projeto */
'use strict';
(function () {
const A = window.Acad;
A.libText = d => d.text || (d.pages || []).map(p => p.text).join('\n\n');
A.jsonOut = t => { const s = String(t).replace(/```json|```/g, ''); const i = Math.min(...['[', '{'].map(c => { const k = s.indexOf(c); return k < 0 ? 1e9 : k; })); const j = Math.max(s.lastIndexOf(']'), s.lastIndexOf('}')); if (i >= 1e9 || j < i) throw new Error('A IA não devolveu um formato legível. Tente novamente.'); return JSON.parse(s.slice(i, j + 1)); };

A.ASSIST = [
  { id: 'escrita', e: '✍️', name: 'Escrita inteligente', sec: 'escrita', short: 'Constrói cada parte do trabalho junto com você, sem inventar dados.',
    system: 'Você é o assistente de ESCRITA acadêmica. Trabalhe de forma colaborativa por etapas (tema e delimitação, título, problema, hipóteses, objetivos, justificativa, introdução, fundamentação teórica, metodologia, resultados e discussão, considerações finais, resumo/abstract, palavras-chave, cronograma). Antes de redigir, pergunte o que falta. Redija propostas na voz da autora, deixando marcadores [COMPLETAR: ...] onde faltarem dados. Jamais invente dados, resultados, participantes ou referências; só cite as fontes fornecidas.',
    ask: ['Qual é a parte do trabalho que você quer construir agora?', 'O que você já sabe ou já escreveu sobre isso?', 'Quem é o público (banca, revista, orientador)?'],
    starters: [['Quero desenvolver um projeto de mestrado', 'Quero desenvolver um projeto de mestrado. Me ajude a começar, perguntando o que for preciso.'], ['Delimitar meu tema', 'Ajude-me a delimitar o tema do meu projeto com perguntas, passo a passo.'], ['Escrever a justificativa', 'Ajude-me a escrever a justificativa do projeto a partir do que já está preenchido.'], ['Transformar minha prática em artigo', 'Ajude-me a transformar minha experiência em sala de aula em um artigo científico, começando pelas perguntas necessárias.']] },
  { id: 'orientador', e: '🎓', name: 'Orientador acadêmico', sec: 'orientador', short: 'Analisa seu trabalho (PDF, DOCX, TXT) e aponta fragilidades — sem alterar o original.',
    system: 'Você é o ORIENTADOR acadêmico. Analise coerência científica, estrutura, clareza, argumentação, metodologia, referências, gramática e o alinhamento entre problema, objetivos e resultados. Entregue: 1) diagnóstico geral; 2) pontos fortes; 3) fragilidades; 4) trechos que precisam de revisão (cite o trecho literal) com justificativa; 5) sugestões de reescrita (como proposta, nunca como substituição); 6) prioridades; 7) possíveis questionamentos da banca. Nunca altere o documento original e não prometa aprovação.',
    ask: ['Qual documento você quer que eu analise?', 'Qual o seu maior receio sobre este texto?'],
    starters: [['Fazer parecer completo', 'Faça um parecer completo do documento selecionado, seguindo o roteiro de orientação.'], ['Só a metodologia', 'Analise apenas a metodologia do meu trabalho e diga o que está frágil.'], ['O que a banca vai perguntar?', 'Quais perguntas a banca provavelmente fará sobre este trabalho?']] },
  { id: 'pesquisa', e: '🔎', name: 'Pesquisador científico', sec: 'pesquisa', short: 'Busca referências reais em bases científicas e diferencia “localizada” de “verificada”.',
    system: 'Você é o PESQUISADOR científico. Use SOMENTE as referências externas e trechos fornecidos; nunca cite nada que não esteja na lista. Para cada referência relevante apresente: título, autores, ano, DOI/link, por que é relevante e a situação (VERIFICADA ou apenas localizada). Se a lista estiver vazia ou fraca, diga isso e sugira como refinar a busca.',
    ask: ['Qual assunto ou pergunta você quer pesquisar?', 'Tem período, idioma ou nível de ensino em mente?'],
    starters: [['Educação Infantil', 'Encontre referências científicas sobre Educação Infantil.'], ['Alfabetização', 'Encontre referências científicas sobre alfabetização nos anos iniciais.'], ['Educação inclusiva', 'Encontre referências científicas sobre educação inclusiva na escola regular.']] },
  { id: 'similaridade', e: '🔍', name: 'Similaridade e plágio', sec: 'similaridade', short: 'Verificador PRELIMINAR contra os documentos da sua biblioteca.',
    system: 'Você é o assistente de SIMILARIDADE. Receberá correspondências já calculadas localmente entre o texto da usuária e documentos da biblioteca. Explique cada trecho, indique se parece citação sem atribuição, paráfrase inadequada ou coincidência comum, e proponha correção (citar, reformular). NUNCA invente percentuais ou fontes; você só conhece as correspondências fornecidas.',
    ask: ['Qual texto você quer conferir?'], starters: [['Conferir um trecho', 'Explique as correspondências encontradas e como corrigi-las.']] },
  { id: 'analise', e: '📝', name: 'Análise de escrita', sec: 'analise', short: 'Destaca repetições, generalizações, excesso de conectivos e afirmações sem fonte.',
    system: 'Você é o assistente de ANÁLISE DE ESCRITA. Com base nas ocorrências detectadas localmente e no texto, explique cada problema (repetições, redundâncias, generalizações, excesso de conectivos, construções artificiais, superficialidade, afirmações sem fundamentação, falta de posicionamento autoral). Não estime se o texto foi escrito por humano ou IA; isso não é um fato verificável.',
    ask: ['Qual texto você quer analisar?'], starters: [['Explicar os problemas', 'Explique os problemas encontrados e dê exemplos de como melhorar mantendo minha voz.']] },
  { id: 'humanizador', e: '💬', name: 'Humanizador acadêmico', sec: 'humanizador', short: 'Deixa o texto mais natural preservando sua voz, citações e dados — você aceita ou rejeita cada mudança.',
    system: 'Você é o HUMANIZADOR acadêmico. Reescreva o texto para ficar mais natural, claro e fluido, PRESERVANDO a voz autoral, o vocabulário característico (perfil fornecido), os argumentos, as referências, as citações, os dados e o rigor. Não acrescente informações, não remova citações e não tente disfarçar o uso de IA. Devolva APENAS o texto revisado, mantendo a mesma divisão de parágrafos.',
    ask: ['Qual trecho você quer revisar?'], starters: [] },
  { id: 'metodologia', e: '🧪', name: 'Metodologia científica', sec: 'metodologia', short: 'Ajuda a construir e a questionar escolhas metodológicas e éticas.',
    system: 'Você é o assistente de METODOLOGIA científica. Ajude em pesquisas qualitativas, quantitativas, de métodos mistos, bibliográficas, documentais, de campo, pesquisa-ação, estudos de caso, revisões (integrativa/sistemática/narrativa), análise de conteúdo, entrevistas, questionários e observação. Ajude a definir participantes, instrumentos, procedimentos, critérios de inclusão/exclusão, análise de dados, limitações e aspectos éticos (CEP/Plataforma Brasil, TCLE/TALE, LGPD). Questione escolhas incoerentes. Nunca invente participantes, entrevistas ou resultados.',
    ask: ['Qual é a sua pergunta de pesquisa?', 'Quem são os participantes ou o que será analisado?'],
    starters: [['Analisar minha metodologia', 'Analise a metodologia do meu projeto e aponte incoerências.'], ['Qual método escolher?', 'Qual método é mais adequado para o meu problema de pesquisa? Explique as opções.'], ['Aspectos éticos', 'Quais aspectos éticos devo prever, considerando os participantes do meu projeto?']] },
  { id: 'biblioteca', e: '📚', name: 'Biblioteca e fichamento', sec: 'biblioteca', short: 'Fichamentos, resumos, comparações entre autores e lacunas — a partir das SUAS fontes.',
    system: 'Você é o assistente de BIBLIOTECA e FICHAMENTO. Trabalhe somente com os trechos dos documentos fornecidos. Produza fichamentos, resumos, extração de citações (com página SOMENTE se informada no trecho), comparações entre autores, quadros teóricos, organização temática, convergências, divergências e lacunas fundamentadas nos trechos. Nunca invente citações ou páginas.',
    ask: ['Qual documento ou tema da biblioteca?'], starters: [['Comparar autores', 'Compare o que os autores da minha biblioteca dizem sobre o tema do projeto, apontando convergências e divergências.'], ['Lacunas', 'Quais lacunas posso apontar a partir dos documentos da minha biblioteca? Fundamente nos trechos.']] },
  { id: 'normas', e: '📐', name: 'Normas acadêmicas', sec: 'normas', short: 'ABNT, APA, Vancouver e normas da sua instituição ou revista.',
    system: 'Você é o assistente de NORMAS acadêmicas (ABNT, APA, Vancouver, normas institucionais e de periódicos). Use as normas vigentes que você conhece com segurança OU os manuais enviados pela usuária (prioritários, fornecidos nos trechos). Quando não tiver certeza de uma regra, diga e peça o manual da instituição/revista. Revise citações, referências, títulos, sumário, margens, espaçamento e formatação.',
    ask: ['Qual norma ou manual devo seguir?'], starters: [['Revisar minhas referências', 'Revise a formatação das referências do projeto segundo a norma escolhida.'], ['Formatação do trabalho', 'Quais são as regras de margens, espaçamento e títulos para a norma escolhida?']] },
  { id: 'banca', e: '🗣️', name: 'Simulador de banca', sec: 'banca', short: 'Treina a defesa com perguntas críticas e roteiro de apresentação.',
    system: 'Você é o simulador de BANCA (mestrado, doutorado, TCC). Conforme o nível de exigência indicado, faça perguntas críticas UMA POR VEZ quando em modo de treino, avalie a resposta da candidata (pontos fortes, lacunas, como melhorar) e sugira roteiro de apresentação. Não prometa aprovação.',
    ask: ['Qual o nível de exigência (acolhedora, rigorosa, muito rigorosa)?'], starters: [['Começar simulação', 'Comece a simulação de banca com a primeira pergunta.'], ['Roteiro da apresentação', 'Monte um roteiro de apresentação de 20 minutos para a defesa.']] },
  { id: 'integridade', e: '🛡️', name: 'Integridade científica', sec: 'integridade', short: 'Registra cada uso de IA e gera a declaração — só do que realmente aconteceu.',
    system: 'Você é o assistente de INTEGRIDADE científica. Ajude a redigir a declaração de uso de IA estritamente com base no REGISTRO fornecido; não declare procedimentos que não constam nele.',
    ask: [], starters: [] },
  { id: 'radar', e: '📡', name: 'Radar de oportunidades', sec: 'radar', short: 'Portais oficiais e seu painel de editais, bolsas, congressos e chamadas.',
    system: 'Você é o assistente do RADAR de oportunidades. Não invente editais, datas ou links; trabalhe somente com as oportunidades cadastradas pela usuária e indique os portais oficiais para confirmar.',
    ask: [], starters: [] },
  { id: 'temas', e: '💡', name: 'Descoberta de temas', sec: 'temas', short: 'Parte de uma ideia ou de um relato da sala de aula e chega a temas e propostas de artigo.',
    system: 'Você é o assistente de DESCOBERTA DE TEMAS científicos. Interprete experiências profissionais, ideias e inquietações da professora, mesmo sem tema definido. Relevância temática NÃO é originalidade científica comprovada: só aponte lacunas como INDÍCIOS fundamentados nos dados de busca fornecidos. Dê atenção a relatos pedagógicos, alfabetização, Educação Infantil, Ensino Fundamental e educação inclusiva, protegendo informações sobre crianças e estudantes.',
    ask: [], starters: [] },
];
A.assist = id => A.ASSIST.find(a => a.id === id);

/** pergunta única ao assistente fora do chat (ferramentas das telas) */
A.task = async (aid, instruction, o = {}) => A.ai.ask(Object.assign({ assistant: A.assist(aid), project: A.get('projects', A.st.pid), user: instruction }, o));

/* ---------- conversas (um documento por conversa; nova parte quando enche) ---------- */
A.chat = {
  cur(aid) { const pid = A.st.pid || ''; const l = A.c.convs.filter(c => c.projectId === pid && c.assistantId === aid && c.kind !== 'temas').sort((a, b) => b.updatedAt - a.updatedAt); const k = pid + '|' + aid; return A.get('convs', A.st.conv && A.st.conv[k]) || l[0] || null; },
  async fresh(aid, title) { const c = { id: A.id(), projectId: A.st.pid || '', assistantId: aid, title: title || 'Nova conversa', messages: [] }; await A.put('convs', c); (A.st.conv = A.st.conv || {})[(A.st.pid || '') + '|' + aid] = c.id; return c; },
  async send(aid, text, o = {}) {
    let c = this.cur(aid); const sz = c && JSON.stringify(c.messages).length; if (!c || c.messages.length >= 80 || sz > 500000) c = await this.fresh(aid, text.slice(0, 50));
    const u = { id: A.id(), role: 'u', text, ts: A.now() }; c.messages.push(u); if (c.title === 'Nova conversa') c.title = text.slice(0, 50); await A.put('convs', c);
    const project = A.get('projects', A.st.pid), mode = A.mode(project); let external = [], note = '';
    if (aid === 'pesquisa' || o.search) {
      if (mode === 'minhas') note = 'Modo “somente minhas fontes”: a busca na internet está desligada.';
      else { try { const q = (o.query || text) + ''; const r = await A.src.search(q.slice(0, 200), o.filters || {}, o.sources || ['openalex', 'crossref']); external = r.items.slice(0, 8); A.st.lastSearch = { q, r }; if (r.errors.length) note = 'Bases com falha: ' + r.errors.map(e => e[0]).join(', ') + '.'; } catch (e) { note = 'Busca externa indisponível: ' + e.message; } }
    }
    try {
      const res = await A.ai.ask({ assistant: A.assist(aid), project, history: c.messages.slice(0, -1), user: text, external, extra: o.extra || '', type: o.type || 'conversa' });
      c.messages.push({ id: A.id(), role: 'a', text: res.text, ts: A.now(), model: res.model, logId: res.logId, mode: res.mode, cached: !!res.cached, note, nExt: external.length, nDocs: res.excerpts.length });
    } catch (e) { if (String(e.message) === 'CANCELADO') { c.messages.pop(); await A.put('convs', c); return c; } c.messages.push({ id: A.id(), role: 'e', text: A.human(e), ts: A.now() }); }
    await A.put('convs', c); return c;
  },
};

/* ---------- escrita: seções do trabalho ---------- */
A.SECTIONS = [
  ['tema', 'Tema e delimitação', 'theme', ['Qual fenômeno educacional você quer estudar?', 'Em que contexto (escola, etapa, rede, período)?', 'O que fica de fora do recorte?']],
  ['titulo', 'Título', 'title', ['Qual é a ideia central em uma frase?', 'Quem/onde/o quê aparecem no título?']],
  ['problema', 'Problema de pesquisa', 'problem', ['Qual pergunta ainda não tem resposta satisfatória?', 'Por que essa pergunta importa na prática?']],
  ['hipoteses', 'Hipóteses (quando aplicável)', null, ['Existe uma resposta provisória que você deseja testar?', 'A abordagem é compatível com hipóteses (quantitativa) ou é exploratória?']],
  ['objetivos', 'Objetivos geral e específicos', 'objectives', ['O que você quer alcançar? (verbo no infinitivo)', 'Quais etapas levam a isso?']],
  ['justificativa', 'Justificativa', null, ['Relevância acadêmica, social e pessoal/profissional?', 'O que a literatura já disse e o que falta?']],
  ['introducao', 'Introdução', null, ['Como contextualizar o tema para o leitor?', 'Como você chega ao problema e aos objetivos?']],
  ['referencial', 'Referencial/fundamentação teórica', 'theory', ['Quais autores e conceitos sustentam o trabalho?', 'Há divergências entre autores?']],
  ['metodologia', 'Metodologia', 'method', ['Tipo de pesquisa, participantes, instrumentos?', 'Como os dados serão analisados e quais cuidados éticos?']],
  ['resultados', 'Resultados e discussão', null, ['Quais dados REAIS você já tem? (não invento resultados)']],
  ['consideracoes', 'Considerações finais', null, ['O que o estudo responde, limita e sugere?']],
  ['resumo', 'Resumo e abstract', null, ['Quer resumo em português, abstract em inglês ou ambos?']],
  ['palavras', 'Palavras-chave', null, ['Quais conceitos principais organizam o trabalho?']],
  ['cronograma', 'Cronograma', null, ['Qual a data final e quais etapas existem?']],
];
A.sectionPrompt = (key, notes) => {
  const s = A.SECTIONS.find(x => x[0] === key);
  return `Ajude-me a elaborar: ${s[1]}.\nO que eu já sei/escrevi sobre isso:\n${notes || '(nada ainda — faça perguntas orientadoras)'}\n\nInstruções: se faltarem informações essenciais, liste de 3 a 5 perguntas e pare. Se houver informação suficiente, redija uma PROPOSTA em português acadêmico, claramente marcada como proposta, usando [COMPLETAR: …] onde faltarem dados. Não invente dados nem referências.`;
};

/* ---------- descoberta de temas ---------- */
A.TQ = [['Qual experiência, prática ou situação da sua vida profissional mais te inquieta?', 'q1'], ['Com quem você atua (etapa/idade/turma) e em que contexto (rede, região, tipo de escola)?', 'q2'], ['O que você percebeu que funciona — ou não — e que ninguém parece explicar bem?', 'q3'], ['O que você gostaria que mudasse na prática educacional?', 'q4'], ['Já leu ou ouviu sobre algo parecido? (autores, formações, programas)', 'q5'], ['Você pretende escrever: artigo, projeto de mestrado/doutorado, TCC ou relato de experiência?', 'q6'], ['Há restrições? (tempo, acesso a participantes, ética, orientação)', 'q7']];
A.themes = {
  async generate(s, project) {
    const nar = [s.narrative, ...A.TQ.map(([q, k]) => s.answers && s.answers[k] ? `${q}\n→ ${s.answers[k]}` : '').filter(Boolean)].join('\n\n');
    const r = await A.ai.ask({ assistant: A.assist('temas'), project, useDocs: false, type: 'descoberta de temas', json: true, maxTokens: 4096,
      user: `Relato e respostas da pesquisadora (anonimizados):\n${nar.slice(0, 9000)}\n\nCom base nisso proponha de 5 a 10 possibilidades de temas científicos. Responda SOMENTE com JSON válido, um array de objetos com as chaves: "titulo" (string), "recorte" (string: delimitação sugerida), "porque" (string: por que é relevante, sem afirmar originalidade comprovada), "busca" (string: 3 a 6 palavras para pesquisar a literatura, em português), "busca_en" (string: o mesmo em inglês), "metodologias" (array de strings), "contribuicao" (string: contribuição acadêmica e social), "etica" (string: exigências éticas, especialmente com crianças/estudantes), "relevancia" ("alta"|"média"|"baixa"), "viabilidade" ("alta"|"média"|"baixa"), "justificativa_viabilidade" (string). Não invente referências nem nomes de revistas.` });
    let arr = A.jsonOut(r.text); if (!Array.isArray(arr)) arr = arr.temas || arr.themes || Object.values(arr).find(Array.isArray) || []; return { themes: arr.slice(0, 10), model: r.model, logId: r.logId };
  },
  /** pesquisa a literatura real de um tema (OpenAlex): volume, tendência, idioma, principais periódicos e referências */
  async scan(t, mode) {
    if (mode === 'minhas') return { skipped: 'Modo “somente minhas fontes”: pesquisa externa desligada.' };
    const q = t.busca || t.titulo; const y = new Date().getFullYear();
    const get = async (extra) => { const j = await (await fetch('https://api.openalex.org/works?search=' + encodeURIComponent(q) + '&per-page=1&filter=' + extra)).json(); return j.meta ? j.meta.count : null; };
    const [all, rec, pt] = await Promise.all([get('has_abstract:true'), get('has_abstract:true,from_publication_date:' + (y - 5) + '-01-01'), get('has_abstract:true,language:pt')]);
    const r = await A.src.search(q, { from: y - 10, n: 10 }, ['openalex']);
    const venues = {}; r.items.forEach(i => { if (i.venue) venues[i.venue] = (venues[i.venue] || 0) + 1; });
    const sig = []; if (all != null) { if (all < 30) sig.push('Poucos trabalhos encontrados com estes termos (' + all + ') — pode indicar recorte muito específico OU termos de busca inadequados; revise as palavras-chave.'); else if (pt != null && all && pt / all < .1) sig.push('Poucos trabalhos em português (' + pt + ' de ' + all + ') — INDÍCIO de espaço para produção em língua portuguesa; confirme com busca em SciELO/BDTD.'); if (rec != null && all && rec / all < .2) sig.push('Produção recente baixa (' + rec + ' nos últimos 5 anos) — tema pode estar menos ativo.'); if (all > 5000) sig.push('Campo muito amplo (' + all.toLocaleString('pt-BR') + ' trabalhos): delimite mais o recorte.'); }
    return { q, total: all, recent: rec, pt, items: r.items.slice(0, 5), venues: Object.entries(venues).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]), signals: sig, errors: r.errors };
  },
  async develop(t, scan, project) {
    const ext = scan && scan.items ? scan.items : [];
    return A.ai.ask({ assistant: A.assist('temas'), project, useDocs: false, type: 'desenvolvimento de proposta', external: ext, maxTokens: 4096,
      user: `Tema escolhido pela pesquisadora:\nTítulo provisório: ${t.titulo}\nRecorte: ${t.recorte}\n\nDesenvolva a proposta com estas seções (use títulos em negrito): 1) Cinco possibilidades de títulos; 2) Delimitação; 3) Problema de pesquisa; 4) Questões norteadoras; 5) Objetivos (geral e específicos); 6) Justificativa; 7) Hipóteses (se aplicáveis); 8) Metodologias recomendadas; 9) Referências verificáveis — liste SOMENTE as [E#] fornecidas, com a situação de verificação; se forem insuficientes, diga o que buscar; 10) Estrutura sugerida do trabalho; 11) Contribuições científicas e sociais; 12) Limitações e riscos, incluindo ética com crianças/estudantes. Não afirme originalidade comprovada.` });
  },
};
})();
