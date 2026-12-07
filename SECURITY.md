# Segurança da Informação & Governança de Dados

> **Aviso de Portfólio:** 100% dos projetos, nomes de colaboradores, e-mails, valores financeiros, links e marcas presentes neste repositório são **fictícios/sintéticos** (base demonstrativa white-label **Vértice OOH**). Nenhum dado corporativo real, segredo de API ou identificador de infraestrutura de produção faz parte deste repositório.

---

## 1. Como esta arquitetura protege os dados da empresa

Automações desenvolvidas com HTML + IA costumam falhar em auditorias corporativas quando exigem exportar planilhas estratégicas para servidores terceiros, bancos SaaS externos ou ferramentas sem controle de acesso. Esta plataforma foi desenhada sob o princípio de **Soberania de Dados (*Zero Data Exfiltration*)**:

| Camada de Segurança | Mecanismo Implementado | Referência no Código | Benefício Corporativo |
| :--- | :--- | :--- | :--- |
| **Perímetro e Soberania** | Execução integral no **Google Apps Script** e persistência exclusiva no **Google Sheets** do tenant corporativo | [src/Código.js](src/Código.js), [src/appsscript.json](src/appsscript.json) | Herda automaticamente MFA, IAM, logs de auditoria e políticas de DLP da organização, sem servidores intermediários. |
| **Autenticação Zero-Password** | Identificação via sessão OAuth corporativa (`Session.getActiveUser()`) + lista branca de domínios (`ALLOWED_DOMAINS`) | `autenticar_()` e `configuracao_()` em [src/Código.js](src/Código.js) | Elimina risco de senhas fracas, reuso de credenciais e tabelas paralelas de login. |
| **RBAC em Duas Camadas** | Perfil global (`GESTAO` vs. `LIDER`) combinado com ACL granular por projeto (`EDICAO` vs. `LEITURA`) | `autorizarProjeto_()` em [src/Código.js](src/Código.js) | Garante princípio do menor privilégio: líderes acessam apenas suas carteiras; leitura nunca executa mutações. |
| **Aprovações Assinadas (HMAC)** | Ações de aprovação/recusa de prazo via link de e-mail assinadas com **HMAC-SHA256** (`PRAZOS_HMAC_SECRET`) | [src/AprovacaoPrazo.js](src/AprovacaoPrazo.js) | Previne adulteração de parâmetros de URL, replay de decisão e aprovações forjadas fora da plataforma. |
| **Cofre de Segredos** | Tokens e chaves (`GEMINI_API_KEY`, tokens MCP, webhooks) armazenados exclusivamente em `PropertiesService` | [src/Chatbot.js](src/Chatbot.js), [src/GovernancaAutomacao.js](src/GovernancaAutomacao.js) | Zero credenciais versionadas no código-fonte ou expostas ao navegador. |
| **DLP em Logs e Interface** | Mascaramento de tokens retornados à UI (`govAtivaMascararSegredo_`) e sanitização automática de erros (`Bearer [REDACTED]`) | `sanitizarLogErro_()` em [src/Código.js](src/Código.js), `govAtivaSanitizarErro_()` em [src/GovernancaAutomacao.js](src/GovernancaAutomacao.js) | Impede vazamento acidental de chaves em stack traces, console ou mensagens de erro ao usuário. |
| **Concorrência & Integridade** | Controle otimista de versão (`versao`), exclusão mútua no servidor (`LockService`) e idempotência por hash **SHA-256** | `comBloqueio_()` em [src/Código.js](src/Código.js), `b6CheckRepeat_()` em [src/Box6.js](src/Box6.js) | Evita condição de corrida, sobrescrita silenciosa entre dois usuários e duplicidade em reenvios de rede. |
| **Auditoria Imutável** | Trilha *append-only* (`Historico` e `Box6Historico`) gravando `valores_antes`, `valores_depois`, autor, justificativa e timestamp | [src/Código.js](src/Código.js), [src/Box6.js](src/Box6.js) | Rastreabilidade completa de ponta a ponta para auditoria interna e compliance. |
| **Isolamento Sandbox/Produção** | Contexto `DEMO_*` isolado em planilha separada, com bloqueio de disparos reais de e-mail, triggers e MCP externo | [src/DemoConcurso.js](src/DemoConcurso.js), [src/FridayIntegracao.js](src/FridayIntegracao.js) | Permite demonstrações executivas e treinamentos com zero impacto em dados ou integrações produtivas. |

---

## 2. Mitigação de Riscos com IA Generativa (Gemini + MCP)

1. **Contexto minimizado e filtrado por RBAC:** Antes de enviar contexto ao modelo Gemini ([src/Chatbot.js](src/Chatbot.js)), o backend filtra os projetos e métricas estritamente pelo perfil e permissões do usuário autenticado — um usuário `LIDER` nunca recebe dados financeiros ou operacionais de projetos fora de sua ACL.
2. **Controle de Custo e Abuso (*Rate Limiting*):** O assistente aplica limite de requisições por usuário em janela deslizante de 6 horas, evitando esgotamento de cota ou uso automatizado indevido.
3. **Resiliência com Fallback Determinístico:** Quando a chave de IA não está configurada ou o endpoint externo está indisponível, o sistema responde com base na Base de Conhecimento estruturada ([src/ChatbotKB.js](src/ChatbotKB.js)), sem quebrar a operação.
4. **Minimização de PII (LGPD):** Prompts e logs analíticos utilizam identificadores de projeto/indicador e resumos operacionais, evitando exposição desnecessária de dados pessoais sensíveis.
