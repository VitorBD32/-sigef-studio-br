# Plano Técnico: Análise de Inundação, Solos (Plantio & Fundações) e Engenharia de Petróleo / Pós-Graduação

## 1. Objetivo e Escopo Multidisciplinar
Expandir o **SIGEF Studio BR** para atender demandas avançadas de campo, projetos executivos e pesquisa acadêmica (Mestrado e Doutorado em Engenharia Civil, Agronômica, Geotécnica, Ambiental, Recursos Hídricos e Petróleo):

1. **Hidráulica e Análise de Inundação (Cota de Cheia 2D/3D & SCS-CN):**
   - Simulação de nível d'água ($Z_{\text{cheia}}$) comparada às altitudes elipsoidais/ortométricas dos vértices da poligonal.
   - Cálculo de **fração de área inundada ($\%$ e $\text{ha}$)**, **lâmina máxima ($h_{\max}$)**, **volume retido ($\text{m}^3$)** e escoamento direto pelo método **SCS Curve Number (USDA/NRCS)**:
     $$S = \frac{25400}{CN} - 254, \quad Q_{\text{esc}} = \frac{(P - 0{,}2 S)^2}{P + 0{,}8 S} \quad (P > 0{,}2 S)$$
   - Renderização visual dos vértices submersos no mapa e do plano d'água no **Visualizador Civil 3D Web**.

2. **Pedologia, Plantio Agrícola e Geotecnia de Fundações (Caracterização do Solo):**
   - Entrada de **Tipo de Solo** (*Arenoso, Franco-Arenoso, Argiloso, Siltoso, Laterítico, Turfoso/Saturado*), **Umidade ($\%$)**, **pH**, **Saturação por Bases atual ($V_1\%$)** e **$N_{\text{SPT}}$**.
   - **Agronomia / Plantio:** Necessidade de Calagem ($NC = \frac{(V_2 - V_1) \cdot CTC}{100}$ em $\text{t/ha}$ para $PRNT = 100\%$), Capacidade de Água Disponível ($CAD$, $\text{mm/m}$), erodibilidade ($K$ da USLE) e culturas recomendadas.
   - **Construção & Geotecnia:** Tensão admissível preliminar ($\sigma_{\text{adm}} \approx 20 \cdot N_{\text{SPT}}$ corrigida por textura e grau de saturação, em $\text{kPa}$), alerta de **potencial de liquefação/colapso** (solos arenosos fofos saturados com $N_{\text{SPT}} < 10$ e umidade alta) e recomendação de fundação (*Sapata*, *Radier* ou *Estacas Profundas*).

3. **Engenharia de Petróleo, Reservatórios e Geomecânica (Nível Pós-Graduação / Doutorado):**
   - **Cálculo Volumétrico de Hidrocarbonetos (OOIP — Original Oil In Place)** sobre a área real do bloco/polígono ($A$ em acres):
     $$OOIP\text{ (STB)} = \frac{7758 \cdot A_{\text{acres}} \cdot h_{\text{net}} \cdot \phi \cdot (1 - S_w)}{B_o}$$
   - **Escoamento Radial em Meio Poroso (Lei de Darcy Estacionária):** Índice de Produtividade $J$ ($\text{STB/d/psi}$) em função da permeabilidade efetiva ($k$, mD), espessura ($h$), viscosidade ($\mu_o$) e razão de drenagem $\ln(r_e / r_w)$.
   - **Geomecânica de Poços (Tensão Efetiva de Terzaghi & Gradiente de Fratura de Hubbert-Willis):** pressão hidrostática de poros ($P_p$), sobrecarga litostática ($\sigma_v$) e pressão mínima de fratura hidráulica ($\text{MPa}$ e $\text{psi}$).
