# Importação Direta de Estação Total e Drone (VANT) — Sigilo e Conformidade Legal Brasileira

## 1. Formatos Suportados (100% Local no Navegador)
- **Estação Total (Leica, Topcon, Trimble, Ruide, GeoMax):**
  - **`.gsi`** (Leica GSI-8 / GSI-16: códigos `11`, `81` Este, `82` Norte, `83` Cota);
  - **`.xyz` / `.pts` / `.txt` / `.csv`** em coordenadas **UTM (E, N, Z)** com conversão inversa exata **GRS80 / SIRGAS 2000 → Lat/Lon** no fuso selecionado (`18S–25S`).
- **Drone / VANT & GNSS RTK (DJI Pilot, Pix4D, WebODM, Agisoft, QGIS):**
  - **`.kml`** (polígonos e pontos de controle GCP);
  - **`.gpx`** (waypoints e tracks RTK/GNSS);
  - **`.geojson` / `.json`** (polígonos vetoriais);
  - **`.csv` / `.xlsx` / `.ods`** (planilhas de pontos de controle).

## 2. Arquitetura de Sigilo e Privacidade (LGPD — Lei nº 13.709/2018)
- **Processamento 100% Local-First (Zero-Upload):** nenhum arquivo de Estação Total, Drone, matrícula ou coordenada privada é enviado a servidores externos ou gravado em banco de dados. Todo o parsing ocorre exclusivamente na memória volátil (RAM) do navegador do usuário.
- **Limpeza Imediata de Memória:** o botão **🧹 Limpar Dados Sigilosos** apaga da memória e do `sessionStorage` qualquer levantamento importado em 1 clique.

## 3. Salvaguardas de Conformidade com a Legislação Brasileira
Antes de importar dados de campo, o usuário declara ciência e compromisso legal com:
- **Lei nº 10.267/2001 e Normas INCRA/SIGEF (NTGIR 3ª Ed. / MT-GIR 2ª Ed.):** vedada adulteração de vértices, sigmas ou confrontantes;
- **Lei nº 12.651/2012 (Código Florestal / CAR):** vedada omissão ou supressão ilegal de APP e Reserva Legal;
- **Lei nº 5.194/1966 (CONFEA/CREA):** cálculos e memoriais requerem validação e ART de profissional legalmente habilitado;
- **Regulamentos ANAC (RBAC-E nº 94) e DECEA (SARPAS):** levantamentos com Drones/VANTs devem respeitar homologação e autorização de espaço aéreo.
