# Segurança da Aplicação, Banco de Dados e Proteção contra Ataques

## 1. Proteção de Banco de Dados (PostgreSQL)
1. **Princípio do Menor Privilégio:**
   - Criação da role dedicada `sigef_app_user` (sem `SUPERUSER`, sem `CREATEDB`, sem `CREATEROLE`), com permissão restrita de `SELECT, INSERT, UPDATE` apenas nas tabelas da aplicação.
2. **Row-Level Security (RLS):**
   - Políticas `ENABLE ROW LEVEL SECURITY` em `properties` e `engineering_calculations` filtrando por `app.current_org_id` para impedir vazamento entre escritórios/engenheiros.
3. **Prevenção contra SQL Injection:**
   - Nenhuma string do usuário é concatenada diretamente em SQL sem validação/tipagem estrita ou passagem via parâmetros/variáveis seguras.

## 2. Proteção da Aplicação Web (Frontend & Arquivos)
1. **Prevenção contra XSS (Cross-Site Scripting):**
   - Todo texto vindo de arquivos `.csv`, `.xlsx` ou campos editáveis passa por `escapeHtml()` antes de ser inserido no DOM (`innerHTML`).
2. **Content Security Policy (CSP):**
   - Tag `<meta http-equiv="Content-Security-Policy">` restringindo origens de scripts, estilos e conexões de mapa apenas aos domínios confiáveis (`self`, `unpkg.com`, `cdn.sheetjs.com`, `tile.openstreetmap.org`, `server.arcgisonline.com`).
3. **Proteção contra CSV Formula Injection & Arquivos Maliciosos:**
   - Limite de tamanho de upload (`5 MB`) e validação de extensão (`.csv`, `.txt`, `.xlsx`, `.xls`).
   - Sanitização de células iniciadas por `=`, `+`, `-`, `@`, `\t`, `\r` na exportação CSV (`'`), impedindo execução de macros/fórmulas maliciosas no Excel.
   - Validação de faixas numéricas (latitude `[-90, 90]`, longitude `[-180, 180]`, `sigma >= 0`).
