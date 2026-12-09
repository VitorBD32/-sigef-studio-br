# Roadmap v3 Implementado: SGL (NTGIR 3ª Ed.), Visualizador Civil 3D Web, `.ODS`, GeoPortal INCRA 2026 e PWA

## 1. Motor Exato no Sistema Geodésico Local (SGL — NTGIR 3ª Edição)
- Implementado em Ruby ([lib/sigef_engine.rb](../lib/sigef_engine.rb)) e no navegador ([assets/js/sigef-app.js](../assets/js/sigef-app.js)).
- Converte $(\varphi, \lambda, h)$ em SIRGAS 2000 (GRS80) para coordenadas geocêntricas $(X, Y, Z)$ e rotaciona para o plano topocêntrico local $(e, n, u)$ na origem da parcela.
- Exibe lado a lado a **Área Oficial SGL** e a **Área UTM**, com alerta automático se o envelope ultrapassar **50 km × 50 km**.

## 2. Auditoria Pré-SIGEF & Assistente Normativo (MT-GIR 2ª Ed. — Portaria 2.502/2022)
- Nota de prontidão **0–100%** com diagnóstico determinístico (custo US\$ 0 de IA) citando a norma violada:
  - Tolerâncias completas `LA1–LA7` ($\le 0{,}50\text{ m}$), `LN1–LN6` ($\le 3{,}00\text{ m}$), `LI1` ($\le 7{,}50\text{ m}$);
  - Compatibilidade vértice (`M`/`P`/`V`) vs. método (`PG1–PG9`, `PT1–PT8`, `PA1–PA3`, `PS1–PS2`);
  - Altitudes elipsoidais zeradas/negativas e auto-interseção topológica.

## 3. Melhorias estilo Autodesk Civil 3D (100% no Navegador — US\$ 0)
Implementado em [assets/js/civil3d-viewer.js](../assets/js/civil3d-viewer.js):
- **Superfície TIN 3D Rotacionável:** malha 3D interativa com controle de **Exagero Vertical (1x–15x)**, plano de greide 3D e estacas verticais de corte/aterro.
- **Perfil Longitudinal Topográfico (Profile View):** gráfico de estacas ao longo do perímetro com linha de Terreno Natural (verde), Greide de Projeto (azul tracejado) e áreas hachuradas de Corte (vermelho) e Aterro (âmbar).
- **Construtor de Paralela / Offset `PA1`:** gera faixa de domínio ou APP diretamente sobre o mapa Leaflet.

## 4. Planilha `.ODS` Oficial, Cartas de Anuência, GeoPortal INCRA 2026 e PWA
- **Exportação e Importação `.ODS`:** gera arquivo OpenDocument `.ods` com as duas abas exigidas (`identificacao` e `perimetro_1`) via SheetJS no navegador.
- **Gerador de Cartas de Anuência:** emite automaticamente declarações individuais para todos os confrontantes, prontas para assinatura no Cartório / gov.br.
- **Novo GeoPortal INCRA 2026 & FUNAI:** camadas WMS `geonode:sigef_geo` (`geoportal.incra.gov.br/geoserver/wms`) e `Funai:tis_poligonais` (`geoserver.funai.gov.br/geoserver/ows`) integradas ao controle de camadas do mapa.
- **PWA Offline:** [manifest.json](../manifest.json) e [sw.js](../sw.js) para uso em campo sem sinal móvel.
