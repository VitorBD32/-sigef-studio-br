# SIGEF Studio BR — Georreferenciamento de Imóveis Rurais (INCRA/SIGEF & SIRGAS 2000)

> **Categoria AWS Amplify Your Ideas:** `#workplace-efficiency`  
> **Stack:** Ruby 3.2 (Jekyll + Motor Geodésico GRS80/SIRGAS 2000) · PostgreSQL (`geo_agrimensura_br`) · Leaflet · AWS Amplify Free Tier

**SIGEF Studio BR** é uma plataforma web aberta voltada para **Engenheiros Cartógrafos, Agrimensores e Topógrafos no Brasil**. Ela elimina planilhas manuais e processos fragmentados ao automatizar:
1. Conversão geodésica **Latitude/Longitude ↔ UTM (SIRGAS 2000 / GRS80, Fusos 18S–25S)**;
2. Cálculo de **azimutes planos, distâncias, perímetro e área** (hectares, m² e alqueire paulista);
3. Auditoria automática das **tolerâncias do Manual Técnico do INCRA/SIGEF** (`LA1 <= 0,50 m`, `LN1 <= 3,00 m`, `LI1 <= 7,50 m`);
4. Geração instantânea de **Memorial Descritivo**, **Planilha SIGEF (.CSV)**, **GeoJSON** e visualização interativa em mapa de satélite.

---

## Arquitetura do Projeto

```
PostgreSQL (geo_agrimensura_br)
   ├── properties (imóveis, SNCR, matrícula, fuso UTM)
   ├── vertices (vértices, lat/lon, σx/σy/σz, tipo limite, confrontante)
   └── validation_reports (área, perímetro, status SIGEF, memorial)
          │
          ▼  (ruby bin/sigef_sync.rb)
   Motor Geodésico Ruby (lib/sigef_engine.rb)
          │
          ▼  (_data/properties.json & _data/summary.json)
   Jekyll Static Web App (index.html + assets/js/sigef-app.js + Leaflet)
          │
          ▼  (amplify.yml -> _site/)
   AWS Amplify Hosting (Free Tier — URL pública HTTPS)
```

---

## Como Executar Localmente

### Pré-requisitos
- Ruby 3.2+ e Bundler
- PostgreSQL 14+ (com `psql` no PATH)

### 1. Banco de Dados PostgreSQL
```bash
cp .env.example .env
psql -h 172.31.48.238 -p 5432 -U calculadora -d postgres -c "CREATE DATABASE geo_agrimensura_br;"
psql -h 172.31.48.238 -p 5432 -U calculadora -d geo_agrimensura_br -f db/schema.sql -f db/seed.sql
```

### 2. Testes Unitários em Ruby
```bash
ruby test/test_sigef_engine.rb
```

### 3. Sincronizar PostgreSQL -> Jekyll e Rodar Localmente
```bash
ruby bin/sigef_sync.rb
ruby -S bundle config set --local path 'vendor/bundle'
ruby -S bundle install
ruby -S bundle exec jekyll serve
```
Acesse `http://localhost:4000`.

---

## Implantação no AWS Amplify (Free Tier)

O arquivo [amplify.yml](amplify.yml) já está configurado para compilar o site Jekyll (`bundle exec jekyll build`) e publicar `_site/` no AWS Amplify Hosting. Consulte [docs/agent-toolkit-setup.md](docs/agent-toolkit-setup.md) para o passo a passo com o **AWS Agent Toolkit (`aws-amplify` skill)**.
