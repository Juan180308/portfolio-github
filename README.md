<div align="center">

<img src="./assets/hero-banner.svg" alt="Vértice OOH — Plataforma A3 Inteligente" width="100%" />

# Plataforma A3 Inteligente · Gestão Corporativa, Automações & IA

**Case de Portfólio de Soluções Corporativas em HTML/JS, Google Workspace, Governança de Dados e IA Generativa.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-FA4B00?style=for-the-badge)](./docs/index.html)
[![Stack](https://img.shields.io/badge/Stack-HTML5_·_JS_·_Apps_Script-1F2937?style=for-the-badge)](#-arquitetura-e-stack-técnica)
[![IA](https://img.shields.io/badge/IA-Gemini_API_+_MCP-4F46E5?style=for-the-badge)](#-automações-com-ia-e-orquestração)
[![Security](https://img.shields.io/badge/Security-Zero_Exfiltration_·_RBAC_·_HMAC-059669?style=for-the-badge)](./SECURITY.md)

> **Nota de Portfólio:** Todos os nomes, e-mails, indicadores, valores financeiros e a marca fictícia **Vértice OOH** exibidos neste repositório e na Live Demo são **100% sintéticos**, construídos sobre uma base demonstrativa isolada para fins de portfólio técnico.

</div>

---

## 🌐 Live Demo Interativa (HTML Estático para GitHub Pages)

Este repositório já inclui o build estático completo em [`docs/index.html`](./docs/index.html), gerado a partir do código-fonte sanitizado com um runtime simulado de `google.script.run` no navegador — **sem necessidade de backend ou login para testar**:

> Após publicar este repositório no seu GitHub e ativar o **GitHub Pages** (`Branch: main` · `Folder: /docs`), substitua `<SEU-USUARIO>` e `<NOME-DO-REPO>` abaixo pela sua URL real:
> **`https://<SEU-USUARIO>.github.io/<NOME-DO-REPO>/`**

Você também pode usar a barra flutuante **LIVE DEMO** na parte inferior da tela (ou os parâmetros de URL abaixo) para testar o controle de acesso por perfil e os temas:

| Cenário de Exploração | Parâmetro de URL | O que testar |
| :--- | :--- | :--- |
| **Visão Executiva (`GESTAO`)** | `?role=GESTAO` | Carteira completa (7 projetos), Dashboard Gerencial, Governança, Financeiro e Aprovações |
| **Visão Restrita (`LIDER`)** | `?role=LIDER` | Simulação de RBAC: restringe projetos visíveis, oculta aprovações gerenciais e aplica ACL |
| **Efetividade (Box 6)** | `?view=box6` | Matriz mensal de KPIs/Preditivas, Farol Automático com rampa e *Meta Mantida* |
| **Dashboard Gerencial** | `?view=gestao` | Health Score, Curva S, Aderência ao prazo original e Aging de atrasos |
| **Governança de Fórmulas** | `?view=governanca` | Motor isomórfico editável, simulação antes/depois e conciliação |
| **Apuração Financeira** | `?view=finance` | Premissas versionadas, apuração por natureza econômica e trilha de revisão |
| **Pulso Semanal / Chatbot IA** | `?view=pulso` / `?view=chatbot` | Resumo executivo semanal e assistente contextual com mascote pixel-art |
| **Tema Claro / Escuro** | `?theme=light` / `?theme=dark` | Alternância de tema mantendo contraste mínimo WCAG AA |

---

## 🎯 O Problema & A Solução Gerada

### O Desafio Corporativo
Em operações de médio e grande porte, projetos de melhoria contínua (**Metodologia A3 / Lean Six Sigma**) costumam ficar fragmentados entre apresentações estáticas (PPT/Slides), planilhas paralelas de plano de ação, arquivos desconexos de KPIs e cálculos financeiros sem padronização — gerando:
- **Baixa rastreabilidade** de alterações de prazo e desvios históricos;
- **Risco de dupla contagem** na apuração de ganhos financeiros entre projetos;
- **Esforço manual recorrente** para consolidar relatórios executivos semanais;
- **Vazamento ou inconsistência de dados** quando times recorrem a ferramentas externas não homologadas.

### A Solução Gerada
Uma **plataforma web corporativa unificada em HTML/CSS/JavaScript**, executando diretamente sobre a infraestrutura **Google Workspace** existente (Google Apps Script HTML Service + Google Sheets API v4), integrando em um único fluxo:
1. **Portfólio & Plano de Ação (Box 5):** Visão em Lista e Kanban, edição auditada e workflow formal de replanejamento de prazos.
2. **Efetividade & Farol Automático (Box 6):** Matriz mensal de KPIs e Medidas Preditivas com rampa progressiva de tolerância (`35% → 18% → 10%`), herança automática de *Meta Mantida* e registro separado de execução preditiva.
3. **Apuração Financeira Auditável:** Premissas versionadas e aprovadas pela Gestão antes da apuração, segregadas por natureza econômica (*Capacidade Liberada*, *Despesa Evitada*, *CAPEX Evitado*, *Receita Antecipada*).
4. **Dashboard Gerencial & Pulso Semanal:** Health Score ponderado, Curva S física/prazo, Aging de atrasos e newsletter executiva automática das movimentações e projetos em silêncio operacional.
5. **Governança Viva, IA & Orquestração MCP:** Motor de fórmulas editável sem deploy de código, Assistente Gemini AI contextual e sincronização com WorkOS externo via MCP.

**Resultado de negócio:** Eliminação de consolidações manuais em planilhas/PPTs, governança auditável ponta a ponta e **custo marginal zero de servidores ou licenças SaaS adicionais**.

---

## 🛡️ Segurança da Informação (*Enterprise Security by Design*)

Um dos principais ganhos deste desenvolvimento para a empresa é demonstrar que **automações com HTML e IA não precisam abrir mão de segurança corporativa**. Veja os controles implementados no código ([detalhes completos em `SECURITY.md`](./SECURITY.md)):

* **Zero Data Exfiltration (Soberania no Tenant):** Todo o processamento e o armazenamento ficam **100% dentro do Google Workspace da organização**, herdando políticas de MFA, IAM, DLP e auditoria corporativa — nenhuma base estratégica é replicada em bancos externos.
* **Autenticação Zero-Password + RBAC em 2 Camadas:** Sessão OAuth validada no servidor ([`src/Código.js`](src/Código.js)) + trava de domínio autorizado (`ALLOWED_DOMAINS`) + combinação de perfil global (`GESTAO` vs. `LIDER`) e ACL granular por projeto (`EDICAO` vs. `LEITURA`).
* **Aprovações Assinadas com HMAC-SHA256:** Decisões de prazo disparadas via e-mail HTML transacional carregam assinatura criptográfica verificada no servidor com `PRAZOS_HMAC_SECRET` ([`src/AprovacaoPrazo.js`](src/AprovacaoPrazo.js)), impedindo adulteração de links.
* **Cofre de Segredos & DLP em Logs/UI:** Chaves (`GEMINI_API_KEY`, tokens MCP, webhooks) ficam isoladas em `PropertiesService`, nunca vão para o navegador sem mascaramento (`govAtivaMascararSegredo_`) e passam por *redaction* automática (`Bearer [REDACTED]`) antes de qualquer log ([`src/Código.js`](src/Código.js), [`src/GovernancaAutomacao.js`](src/GovernancaAutomacao.js)).
* **Integridade Transacional, Mutex e Idempotência:** Controle otimista de concorrência (`versao`), travamento exclusivo (`LockService`), idempotência via digest **SHA-256** (`b6CheckRepeat_()` em [`src/Box6.js`](src/Box6.js)) e histórico *append-only* com `valores_antes` e `valores_depois`.
* **Isolamento Sandbox vs. Produção:** O modo demonstração ([`src/DemoConcurso.js`](src/DemoConcurso.js)) segrega propriedades com prefixo `DEMO_` em uma planilha exclusiva e bloqueia envio de e-mails reais, triggers produtivos e chamadas MCP externas.

---

## 📐 Metodologias de Gestão e Engenharia Aplicadas

1. **Ciclo Lean A3 Ponta a Ponta:** Conexão direta entre causa/ação (**Box 5**) → medição preditiva e KPI de resultado (**Box 6**) → impacto econômico validado (**Financeiro**).
2. **Motor Isomórfico (*Single Source of Truth*):** [`src/MotorGovernanca.js`](src/MotorGovernanca.js) executa exatamente a mesma lógica matemática no servidor Apps Script e no navegador do gestor, permitindo **simular alterações de pesos e fórmulas antes de publicá-las**.
3. **Gestão por Exceção & Criticidade (`N0–N3`):** Classificação automática da carteira por atrasos, aging, desvios de KPI e silêncio operacional, acionando SLAs e escalonamento apenas no que exige ação.
4. **Arquitetura Web Modular Zero-Bundler & Acessibilidade:** HTML/CSS/JS puro estruturado em parciais (`Index.html` + `include_()`), Design System com contraste WCAG AA em Dark/Light mode, navegação por teclado (`Ctrl+K` Command Palette) e suporte a `prefers-reduced-motion`.

---

## 🤖 Automações com IA e Orquestração

* **Assistente Gemini AI com Micro-RAG e Guardrails RBAC ([`src/Chatbot.js`](src/Chatbot.js) + [`src/ChatbotKB.js`](src/ChatbotKB.js)):**
  - Injeta contexto dinâmico da carteira respeitando rigorosamente as permissões do usuário autenticado;
  - Aplica *rate-limiting* por janela deslizante de 6 horas para proteção de cota;
  - Conta com fallback determinístico sobre a base de conhecimento local quando sem conectividade/chave.
* **Governança Ativa & Síntese Executiva ([`src/GovernancaAutomacao.js`](src/GovernancaAutomacao.js), [`src/PulsoSemanal.js`](src/PulsoSemanal.js)):**
  - Classifica desvios da carteira, gera resumos executivos assistidos por IA e dispara alertas estruturados para Google Chat e e-mail HTML.
* **Orquestração WorkOS via MCP — *Model Context Protocol* ([`src/FridayMcp.js`](src/FridayMcp.js), [`src/FridayIntegracao.js`](src/FridayIntegracao.js)):**
  - Sincronização bidirecional por lotes entre ações do Box 5 e quadros operacionais externos (PulseBoard MCP), com retomada resiliente de jobs e proteção em modo sandbox.

---

## 🏗️ Arquitetura de Alto Nível

```mermaid
flowchart TB
    subgraph Client["Camada Web (HTML Service / GitHub Pages Demo)"]
        UI["Index.html + Módulos Client (*.html)<br/>Portfólio · Box 5 · Box 6 · Financeiro · Gestão · Chatbot"]
        ISO_FE["MotorGovernanca.js (Preview & Simulação)"]
    end

    subgraph Security["Camada de Segurança & Contexto"]
        AUTH["OAuth Corporativo + Trava de Domínio + RBAC 2 Camadas"]
        LOCK["LockService + Versão Otimista + Idempotência SHA-256"]
        VAULT["PropertiesService (Segredos) + DLP/Redaction"]
    end

    subgraph Core["Backend Serverless (Google Apps Script)"]
        API["Código.js · Box6.js · FinanceiroAmpliado.js · Gestao.js"]
        ISO_BE["MotorGovernanca.js (Cálculo Oficial)"]
        AUTO["GovernancaAutomacao.js · AlertasA3.js · PulsoSemanal.js · AprovacaoPrazo.js"]
        DEMO["DemoConcurso.js (Sandbox Isolada DEMO_*)"]
    end

    subgraph DataAndAI["Persistência, IA e Integrações"]
        SHEETS[("Google Sheets API v4<br/>BatchGet / BatchUpdate + Histórico Append-Only")]
        GEMINI["Google Gemini API<br/>(Chatbot Micro-RAG + Síntese Executiva)"]
        MCP["PulseBoard MCP + E-mail HMAC + Google Chat"]
    end

    UI -->|google.script.run / Mock Estático| AUTH
    UI --- ISO_FE
    AUTH --> LOCK --> API
    API --- ISO_BE
    API --- DEMO
    API --> SHEETS
    AUTO --> VAULT
    AUTO --> GEMINI
    AUTO --> MCP
```

> Veja os diagramas de sequência completos e o detalhamento técnico em [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## 🚀 Como Usar Este Repositório

### 1. Testar ou Recompilar a Live Demo localmente (Node.js ≥ 18)
```bash
# Recompila src/ -> docs/index.html (bundle estático para GitHub Pages)
node scripts/build-demo.mjs
```
Depois, basta abrir `docs/index.html` diretamente no navegador ou servir a pasta `docs/` com qualquer servidor estático (`npx serve docs`).

### 2. Implantar no Google Apps Script com base fictícia (`clasp`)
1. Copie `src/.clasp.example.json` para `src/.clasp.json` e preencha o `scriptId` de um projeto Apps Script próprio.
2. Execute `clasp push` a partir da pasta `src/`.
3. No editor do Apps Script, execute `instalarDemoConcurso()` e `ativarDemoConcurso()` (em [`src/DemoConcurso.js`](src/DemoConcurso.js)) para criar automaticamente uma planilha Google Sheets sandbox com os dados fictícios.

### 3. Publicar este portfólio no seu GitHub + GitHub Pages
```bash
cd portfolio-github
git init
git add .
git commit -m "feat: publicar Plataforma A3 Inteligente (edicao portfolio white-label)"
git branch -M main
git remote add origin https://github.com/<SEU-USUARIO>/<NOME-DO-REPO>.git
git push -u origin main
```
No GitHub: acesse **Settings → Pages → Build and deployment → Source: Deploy from a branch**, selecione `main` e a pasta `/docs`, e clique em **Save**. Em ~1 minuto a Live Demo estará online!

---

## 👤 Autor

**Juan — Analista de Dados**
Especialista em automações corporativas, análise de dados, governança e soluções com IA aplicada a processos operacionais.

- GitHub: `https://github.com/<SEU-USUARIO>`
- LinkedIn: `https://www.linkedin.com/in/<SEU-PERFIL>`

---

Distribuído sob a licença [MIT](./LICENSE).
