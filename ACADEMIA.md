# Academia IA — guia técnico

Módulo do Keli Vida (aba 🎓 **Academia IA**, no lugar de Patrimônio). Arquivos: `academia.css`, `academia-core.js` (armazenamento, sincronização, IA, integridade), `academia-tools.js` (fontes científicas, extração de texto, busca, análises, normas, exportação), `academia-assist.js` (13 assistentes), `academia-ui*.js` (telas), `worker/` (backend de IA).

## Onde ficam os dados
- **Local (por conta):** IndexedDB `kelivida-acad-<uid>` (ou `kelivida-acad-local` sem login). Arquivos PDF/DOCX originais só aqui (`blobs`) — **não é backup em nuvem**.
- **Nuvem:** Firestore `users/{uid}/acad_<coleção>/{id}` (projects, convs, docs, refs, chapters, reviews, schedule, library, versions, integrity, prefs, opps). Uma coleção por tipo, um documento por item. As regras existentes (`users/{uid}/**`) já cobrem; nada precisa ser alterado no console.
- **Spark:** sincronização incremental (`updatedAt > último`), no máximo ~12.000 gravações/dia reservadas ao módulo (limite do plano: 20.000), itens > 900 KB ficam só locais, sem Storage, sem Blaze.
- Dados dos demais módulos não são lidos nem alterados (exceto Agenda/Metas, **somente** quando a usuária confirma).

## IA (backend seguro)
O aplicativo é estático (GitHub Pages); chaves de API **nunca** vão para o navegador. Por isso a IA passa por um backend próprio:
1. Crie conta gratuita na Cloudflare e instale o Wrangler (`npm i -g wrangler`).
2. Em `worker/`: `wrangler secret put GEMINI_API_KEY` (e/ou `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`) e `wrangler secret put ALLOWED_UID` (UID da Keli no Firebase Auth — só ela poderá usar).
3. `wrangler deploy`; copie o endereço `https://….workers.dev`.
4. No app: Academia IA › ⚙️ Configurações acadêmicas › “Backend seguro próprio”, cole o endereço, escolha o provedor e **Testar conexão**.
- **Custos:** o Worker tem camada gratuita; o Gemini tem camada gratuita no Google AI Studio (cotas e política de uso de dados do plano gratuito devem ser lidas antes de enviar documentos). **Assinaturas do Claude/ChatGPT não dão acesso à API**; as APIs da Anthropic e da OpenAI são pagas.
- **Alternativa sem backend:** Ollama local (`OLLAMA_ORIGINS=https://g444444444bi.github.io ollama serve`), apenas no computador; nada sai da máquina.
- O backend confere o ID token do Firebase (RS256, projeto `keli-vida`), restringe a origem e (opcional) limita consultas por dia.

## Regras de integridade (aplicadas em código)
Todos os assistentes recebem regras fixas (não inventar referências/dados, separar evidência/interpretação/sugestão, respeitar o modo de pesquisa, proteger crianças). Referências externas vêm de APIs reais e só são “verificadas” quando o DOI/título confere no Crossref/OpenAlex. Cada chamada de IA vai para o registro de integridade; a declaração de uso é gerada só desse registro. Nada altera documentos originais; textos sugeridos só entram no projeto após ação expressa.

## Limitações conhecidas
Sem alertas/notificações de editais; Radar = portais oficiais + painel manual; similaridade é preliminar (só contra a biblioteca); SciELO/Google Acadêmico/CAPES/RCAAP/ORCID só como links de busca; busca nos documentos é lexical (BM25), não semântica; OCR usa Tesseract.js carregado da internet; `.doc` antigo não é lido.
