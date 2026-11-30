# Keli Vida — checkpoint (2026-11-29)

**Estado:** publicado e validado. https://g444444444bi.github.io/keli-vida/ (repo g444444444bi/keli-vida, branch `main`, Pages na raiz).

## Infraestrutura (independente de qualquer outro app)
- Firebase `keli-vida`, plano Spark. Firestore (modo produção) + Authentication e-mail/senha. Domínio autorizado: g444444444bi.github.io.
- Regras: só `users/{uid}/**` com `request.auth.uid == uid`; leitura/escrita sem login, ou fora de `users`, retorna 403 (testado por REST).
- Usuário da titular criado direto no console; o primeiro login é feito por ela. Nenhuma senha em código, arquivos ou relatórios.
- Sem Storage e sem backups agendados do Firestore (exigem Blaze, não contratado). Backup JSON do app funciona.

## Código
- App de página única (`index.html`). Sem seeds, sem dados pessoais, sem catálogo de demonstrações.
- Armazenamento local: `kv.*`, `kelivida-files`, `kelivida-demos`.
- Módulo Apartamento usa rótulos genéricos "Construtora" e "Financiamento"; os nomes são personalizáveis em Configurações › Perfil (`settings.lblB`, `settings.lblF`), aplicados ao texto visível por `applyLabels()`.
- Visual azul-petróleo (tokens `--roxo/--bl*` ≈ #0E7C86; ações #0A5A63).

## Validações feitas (ambiente isolado: localhost + backend falso, sem tocar na conta oficial)
- 12 módulos renderizam sem erro e iniciam zerados; cadastro de teste aparece; rótulos personalizados funcionam.
- Sincronização entre dois aparelhos simulados (push/pull/mesclagem) OK.
- Celular (375 px) sem rolagem horizontal; computador OK.
- Histórico do Git sem dados pessoais; autoria via e-mail noreply do GitHub.

## Pendências
- Primeiro login real e teste de sincronização feitos pela própria usuária.

## Limpeza do histórico (2026-11-25)
- Um commit anterior continha dados pessoais embutidos em um array de código. Histórico reescrito com force push (somente neste repositório); `main` = `129be53` (+ commits posteriores de checkpoint). Auditoria do código atual: sem seeds, contratos, parcelas, valores, saúde, treinos, documentos, endereços, e-mails, senhas, tokens ou identificadores do Firebase original.
- **Referência residual:** o commit antigo ainda é acessível por SHA direto (página de commit, raw e API do GitHub), embora não esteja em branch, tag ou PR. Remoção depende do GitHub Support (texto do pedido preparado localmente em `GITHUB-SUPPORT-REQUEST.md`, não versionado). Não considerar eliminado até o Support confirmar.
- O "modo demonstração" do app usa dados fictícios gerados em memória (rotulados como exemplo); não são dados da titular.
- **GitHub Support:** chamado #5058863 aberto em 2026-11-25 (status: Aberto) pedindo a remoção do commit antigo, das referências residuais, das versões Raw/API e dos caches. Sem confirmação do GitHub até agora; **a remoção não deve ser considerada concluída** até a resposta do Support. Reverificar depois: a página do commit, o Raw e a API do commit antigo devem retornar 404.

## Academia IA (2026-11-29) — substitui a aba Patrimônio
- Menu: 🎓 Academia IA no lugar de Patrimônio; Apartamento segue acessível em Ajustes › Patrimônio (arquivo). Nenhum dado financeiro/patrimonial foi tocado; a atualização é só aditiva (novos arquivos `academia*.js/css`, `worker/`, `ACADEMIA.md`; 7 pontos de integração no `index.html`).
- Dados acadêmicos: IndexedDB `kelivida-acad-<uid|local>` + Firestore `users/{uid}/acad_*` (regras existentes já cobrem). Sem Blaze/Storage.
- Backup pré-alteração: código (git bundle + cópia do index.html) em `~/KeliVida-backup-privado/` (fora do repositório). Os dados reais da Keli ficam na conta dela e não são acessíveis daqui; o app não os altera, e há backup JSON em Configurações.
- Testado em localhost (conta isolada, dados fictícios apagados depois): 13 assistentes/telas, projetos, persistência, isolamento entre projetos, upload PDF/DOCX/TXT, busca real (OpenAlex, Crossref, ERIC, DOAJ, BDTD), verificação de DOI (real/falso), modos de pesquisa, versões, DOCX (releitura com mammoth), sincronização contra Firestore SIMULADO, fluxo de IA contra servidor SIMULADO, validação do token Firebase do Worker, celular 375 px, tema escuro.
- Não operacional: alertas de editais, similaridade profissional, SciELO/Google Acadêmico/CAPES/RCAAP/ORCID só como links de busca.
- GitHub Support #5058863 continua aberto (ver acima).

## IA ativada (2026-11-29)
- **Worker** Cloudflare (plano gratuito): https://academia-ia.kelivida-academia.workers.dev — valida o ID token do Firebase (RS256, aud/iss `keli-vida`, exp), só aceita o UID da Keli (`ALLOWED_UID`), só a origem https://g444444444bi.github.io, contador diário por usuário em KV (`RATE`, máx. 60/dia, recusa se o KV não existir), não grava textos nem faz logs. Segredos no Worker: `GEMINI_API_KEY`, `ALLOWED_UID` (nunca no Git).
- **Modelo:** Google Gemini `gemini-3.6-flash` (camada gratuita, sem faturamento), reserva `gemini-flash-latest`, tempo limite 40 s. O `gemini-2.5-flash` foi descontinuado para contas novas. Chave dedicada “Academia IA Keli Vida” no projeto de nível gratuito.
- **App:** backend e provedor já são o padrão (`A.DEFAULT_BACKEND`); só o login existente é necessário, em qualquer navegador. Aviso de privacidade (1ª vez), anonimização (CPF, e-mail, telefone, nomes de alunos e nomes informados), bloqueio em projeto com crianças se a anonimização estiver desligada.
- **Testes reais (Gemini):** os 13 assistentes responderam via Worker com login real da Keli, dados fictícios e nada gravado na conta; pesquisador usou só referências reais fornecidas e recusou inventar; similaridade recusou percentual de plágio; descoberta de temas devolveu JSON válido. Descoberto e corrigido: modelos 3.x gastam saída “pensando” (respostas cortadas) → Worker reserva 4× e avisa se truncar.
- **Chave Gemini:** a camada gratuita permite ao Google usar o conteúdo enviado para melhorar produtos; por isso o aviso e a anonimização. Se um dia precisar trocar a chave: `wrangler secret put GEMINI_API_KEY` na pasta `worker` (Node em `~/.local/node`).
