# Plano de Execução e Diagnóstico Técnico

## 1. Diagnóstico do Ambiente Atual (`Ubuntu 24.04.5 LTS` / WSL)
- **Diretório do projeto:** `/home/vitor/.gemini/antigravity/scratch/amplify-your-ideas-challenge`
- **Ferramentas instaladas:**
  - `ruby 3.2.3` (`/usr/bin/ruby`), `bundler 2.4.19`
  - `git` (`/usr/bin/git`) configurado para `Vitor de Brito <vitordebrito23@gmail.com>`
  - `psql` (`/usr/bin/psql`)
- **Ferramentas ausentes (necessárias para o deploy oficial no AWS Amplify e GitHub):**
  - `node` / `npm` (Node.js 22.12+ e npm 10+ são pré-requisitos do AWS Agent Toolkit / Amplify)
  - `aws` CLI v2 (para `aws agent-toolkit add-skill --skill-name aws-amplify` e deploy)
  - `gh` CLI / chave SSH / credenciais do GitHub para criar e enviar ao repositório `VitorBD32`

## 2. Pontos de Atenção Técnicos (Decisões Necessárias)
1. **Ruby vs. AWS Amplify Hosting:**
   - O **AWS Amplify Hosting** é projetado para aplicações web estáticas e frameworks JS/TS Full-Stack/SSR (Next.js, React/Vite, Nuxt, Astro, etc.) e integra nativamente com os recursos do Amplify (Auth, Data, Functions).
   - Ele **não** executa um servidor Ruby dinâmico (Rails/Sinatra) diretamente no runtime do Amplify Hosting.
   - **Caminhos possíveis:**
     - **Opção A (Recomendada para o Hackathon):** Frontend moderno (Next.js / React) implantado no **AWS Amplify** (usando a skill `aws-amplify` do AWS Agent Toolkit) + opcionalmente um backend/API Ruby (ex.: script/API ou serviço separado) ou tudo em Amplify Full-Stack para cumprir 100% do requisito "criado no nível gratuito do Amplify".
     - **Opção B:** Site estático gerado com **Ruby (Jekyll)** + build no AWS Amplify + API externa.
2. **Banco de Dados PostgreSQL (`psi_imposto` em `172.31.48.238:5432`):**
   - O servidor respondeu na rede, porém retornou:
     `FATAL: password authentication failed for user "calculadora"` com a senha `62679421Vb*`.
   - Além disso, `172.31.48.238` é um IP privado (rede local/WSL). Um aplicativo hospedado na URL pública do AWS Amplify não conseguirá acessar um banco local privado sem um túnel/hospedagem na nuvem (como AWS Amplify Data / DynamoDB ou Amazon RDS).

## 3. Fases do Projeto
- [x] **Fase 1:** Levantar requisitos oficiais do hackathon e diagnosticar o ambiente local (`docs/requirements.md` e `docs/plan.md`).
- [ ] **Fase 2:** Definir ideia do aplicativo, categoria e arquitetura (Ruby + Amplify / PostgreSQL).
- [ ] **Fase 3:** Configurar banco de dados e credenciais (PostgreSQL / AWS Amplify).
- [ ] **Fase 4:** Implementar a aplicação completa com testes e `README.md`.
- [ ] **Fase 5:** Configurar GitHub (`VitorBD32`), AWS CLI + AWS Agent Toolkit (`aws-amplify` skill) e publicar no AWS Amplify Free Tier.
- [ ] **Fase 6:** Preparar roteiro do vídeo (< 3 min) e artigo (> 500 palavras) em `docs/`.
