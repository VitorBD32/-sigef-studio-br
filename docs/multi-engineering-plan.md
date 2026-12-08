# Plano de Arquitetura Multi-Engenharia e Expansão (`SIGEF Studio BR`)

## 1. Profissionais Atendidos pela Plataforma

| Área Profissional | Funcionalidades Atendidas |
| :--- | :--- |
| **Engenharia Cartográfica e de Agrimensura** | Conversão SIRGAS 2000 ↔ UTM (Fusos 18S–25S), azimutes, distâncias, tolerâncias INCRA/SIGEF (`LA1/LN1/LI1`), fator combinado UTM ($k \cdot k_h$), sentido horário, Memorial Descritivo, CSV/XLSX/GeoJSON. |
| **Engenharia Ambiental** | Cálculo de **Reserva Legal Mínima** por Bioma (Lei 12.651/2012 — 20%, 35%, 80%), enquadramento em **Módulos Fiscais (CAR/SICAR)**, exportação GeoJSON para polígonos ambientais. |
| **Engenharia Civil — Topografia (Corte e Aterro)** | Cálculo de volume de terraplenagem ($m^3$ de corte, aterro, saldo e empolamento) a partir das cotas dos vértices e cota de projeto (greide). |
| **Engenharia Civil — Pavimentação** | Dimensionamento preliminar de pavimento flexível (DNER/DNIT) via Número $N$ e CBR do subleito, estimando espessura equivalente $H_{20}$ e camadas. |
| **Engenharia Civil — Construção Civil** | Estimativa de área edificável, volume de concreto ($m^3$) e taxa de aço ($kg$) para fundações/lajes sobre a poligonal. |
| **Engenharia Civil / Ambiental — Hidrologia** | Vazão de pico pelo **Método Racional** ($Q = C \cdot i \cdot A / 3.6$) usando a área real georreferenciada da bacia/propriedade. |
| **Engenharia Sanitária — Saneamento** | Vazão de projeto ($L/s$) e pré-dimensionamento hidráulico pela equação de **Manning** (diâmetro recomendado e velocidade) ao longo do perímetro/rede. |
| **Geologia e Engenharia Geotécnica** | Análise de declividade média/máxima ($\%$) entre vértices e classificação preliminar de estabilidade/risco geotécnico (NBR 11682). |

---

## 2. Arquitetura Multi-Engenheiro (Multi-Tenant & RBAC)
- **Organizações (`organizations`):** escritórios de engenharia, prefeituras ou construtoras.
- **Engenheiros (`engineers`):** usuários autenticados com registro profissional (`crea_cau`) e papel (`role`: `admin`, `cartographer`, `civil_engineer`, `environmental_engineer`, `geologist`).
- **Isolamento de Dados (Row-Level Security — RLS):** cada engenheiro só acessa imóveis e cálculos pertencentes à sua `organization_id`.
- **Trilha de Auditoria (`security_audit_logs` e `engineering_calculations`):** registra quem executou cada cálculo, quando e com quais parâmetros.
