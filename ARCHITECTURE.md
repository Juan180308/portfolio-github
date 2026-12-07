# Arquitetura Técnica da Plataforma A3 Inteligente

## 1. Visão Modular (HTML Service + Backend Google Apps Script)

A aplicação combina um backend modular em Google Apps Script (ES6/V8) com uma interface web responsiva composta por parciais HTML/CSS/JS carregadas via `Index.html`, sem dependência de bundlers em produção.

```
portfolio-github/
├── docs/                   # Live Demo estática compilada para GitHub Pages
│   ├── index.html          # Bundle HTML único com mock de google.script.run
│   └── .nojekyll
├── scripts/
│   └── build-demo.mjs      # Compila src/ -> docs/index.html para GitHub Pages
└── src/                    # Código-fonte sanitizado pronto para Apps Script (clasp)
    ├── Index.html          # Shell principal, SVG sprites e inclusão de módulos
    ├── Styles.html         # Design tokens (Dark/Light WCAG AA) e layout
    ├── Client.html         # Portfólio, Plano de Ação (Lista/Kanban) e Histórico
    ├── Box6Client.html     # Matriz mensal de KPIs, Preditivas e Farol
    ├── FinanceClient.html  # Premissas versionadas e apurações financeiras
    ├── GestaoClient.html   # Dashboard Gerencial (Health Score, Curva S, Aging)
    ├── GovernancaPainel.html   # Parametrização viva, simulação e conciliação
    ├── PulsoSemanalClient.html # Newsletter executiva semanal
    ├── AprovacaoPrazoClient.html # Drawer de aprovações de prazo
    ├── FridayClient.html   # Painel de sincronização PulseBoard (MCP)
    ├── ChatbotClient.html  # Assistente IA embarcado + sprites do mascote
    ├── MotorGovernanca.js  # Motor isomórfico (roda idêntico no servidor e browser)
    └── *.js                # Módulos de backend, Sheets API v4, IA, MCP e Sandbox
```

---

## 2. Motor Isomórfico de Governança (`MotorGovernanca.js`)

Um dos principais diferenciais de engenharia do projeto é o arquivo [`src/MotorGovernanca.js`](src/MotorGovernanca.js), escrito como módulo UMD/isomórfico (`__criarMotorGovernancaA3__`):
- **No servidor (Apps Script):** calcula Saúde do Portfólio, Aderência de Prazo, Cobertura do Box 6, Efetividade e Regras de Criticidade (`N0–N3`) durante consolidações e gravações na planilha.
- **No navegador (Client-side):** o painel de Governança injeta o mesmo motor para executar **simulações em tempo real (antes/depois)** quando gestores ajustam pesos, tolerâncias ou fórmulas, garantindo **100% de paridade matemática** entre a prévia da UI e o cálculo oficial persistido.

---

## 3. Pipeline de Persistência e Performance (Sheets API v4)

Para superar a latência tradicional de planilhas como banco de dados:
- **Leituras em Lote (`Sheets.Spreadsheets.Values.batchGet`):** tabelas são carregadas em uma única chamada RPC por requisição e mantidas em cache efêmero por execução (`CACHE_TABELAS_EXEC_`), com telemetria interna (`METRICAS_LEITURA_EXEC_`).
- **Escritas Atômicas (`Sheets.Spreadsheets.batchUpdate`):** atualização da linha operacional + registro de histórico *append-only* acontecem na mesma requisição em lote dentro de um `LockService`.
- **Idempotência no Box 6:** cada mutação gera um hash SHA-256 do payload e verifica chave repetida via `CacheService` e histórico (`b6CheckRepeat_()`), impedindo duplicações por clique duplo ou reconexão.

---

## 4. Fluxos Críticos (Diagramas de Sequência)

### 4.1 Escrita Auditada com Controle Otimista e Lock
```mermaid
sequenceDiagram
    autonumber
    actor User as Usuário (GESTAO / LIDER)
    participant UI as HTML Client (google.script.run)
    participant Auth as Auth & RBAC (Código.js)
    participant Lock as LockService + Sheets API v4
    participant Audit as Aba Historico (Append-only)

    User->>UI: Edita ação / KPI + justificativa
    UI->>Auth: Envia payload + versao esperada
    Auth->>Auth: Valida sessão Google, domínio e ACL
    Auth->>Lock: Adquire lock exclusivo
    Lock->>Lock: Confere versao atual == versao esperada
    alt Versão divergente (conflito)
        Lock-->>UI: Erro CONFLITO + botão Recarregar
    else Versão íntegra
        Lock->>Audit: Grava valores_antes, valores_depois, autor, timestamp
        Lock-->>UI: Retorna DTO atualizado + nova versão
    end
```

### 4.2 Aprovação de Replanejamento via E-mail Assinado (HMAC-SHA256)
```mermaid
sequenceDiagram
    autonumber
    actor Lider as Líder de Projeto
    participant App as AprovacaoPrazo.js
    participant Mail as E-mail Transacional
    actor Gestor as Gestor da Carteira

    Lider->>App: Solicita novo prazo + justificativa
    App->>App: Gera token assinado HMAC-SHA256 (PRAZOS_HMAC_SECRET)
    App->>Mail: Envia card HTML com botões Aprovar / Recusar
    Gestor->>App: Clica na decisão pelo e-mail ou Drawer
    App->>App: Verifica assinatura HMAC e status PENDENTE
    App->>App: Atualiza prazo da ação + grava trilha em Historico
```

### 4.3 Governança Ativa, IA Generativa e Orquestração MCP
```mermaid
flowchart LR
    A[MotorGovernanca.js<br/>Classificação N0–N3] --> B{Criticidade >= N2?}
    B -->|Sim| C[GovernancaAutomacao.js<br/>Enriquecimento Gemini AI]
    C --> D[PulseBoard MCP<br/>FridayMcp.js]
    C --> E[Alertas Google Chat / E-mail]
    A --> F[PulsoSemanal.js<br/>Resumo Executivo Semanal]
    G[Chatbot.js + ChatbotKB.js] -->|RBAC + Rate Limit| H[Gemini API]
```
