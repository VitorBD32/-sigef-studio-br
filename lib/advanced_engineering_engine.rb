# frozen_string_literal: true

module AdvancedEngineeringEngine
  SOIL_PROFILES = {
    'arenoso' => {
      label: 'Solo Arenoso (Quartzarenito / Neossolo)',
      ctc: 4.5, cad_mm_m: 60.0, usle_k: 0.045, cohesion_factor: 0.80,
      crops: 'Amendoim, Mandioca, Citros, Eucalipto, Pastagem irrigada'
    },
    'franco' => {
      label: 'Solo Franco-Arenoso / Franco (Equilibrado)',
      ctc: 8.5, cad_mm_m: 120.0, usle_k: 0.030, cohesion_factor: 1.00,
      crops: 'Soja, Milho, Algodão, Café, Hortaliças'
    },
    'argiloso' => {
      label: 'Solo Argiloso (Latossolo / Nitossolo)',
      ctc: 12.0, cad_mm_m: 165.0, usle_k: 0.018, cohesion_factor: 1.15,
      crops: 'Soja, Cana-de-Açúcar, Milho Safrinha, Trigo, Café'
    },
    'siltoso' => {
      label: 'Solo Siltoso (Cambissolo — Alta Erodibilidade)',
      ctc: 7.5, cad_mm_m: 135.0, usle_k: 0.055, cohesion_factor: 0.75,
      crops: 'Pastagem manejada, Silvicultura com terraceamento'
    },
    'lateritico' => {
      label: 'Solo Laterítico Compacto (Excelente Subleito)',
      ctc: 6.0, cad_mm_m: 100.0, usle_k: 0.015, cohesion_factor: 1.30,
      crops: 'Cana-de-Açúcar, Eucalipto, Soja (com correção de fósforo)'
    },
    'turfoso' => {
      label: 'Solo Turfoso / Orgânico Saturado (Várzea)',
      ctc: 22.0, cad_mm_m: 220.0, usle_k: 0.025, cohesion_factor: 0.35,
      crops: 'Arroz Irrigado ou Preservação (APP / Área Úmida)'
    }
  }.freeze

  module_function

  # 1. Analise de Inundacao (Cota de Cheia + Escoamento SCS-CN)
  def flood_analysis(area_m2:, altitudes:, water_level_m:, rainfall_mm: 120.0, curve_number: 78.0)
    raise ArgumentError, 'Area invalida' if area_m2.to_f <= 0
    raise ArgumentError, 'Altitudes vazias' if altitudes.nil? || altitudes.empty?

    alts = altitudes.map(&:to_f)
    wl = water_level_m.to_f
    submerged = alts.select { |z| z < wl }
    flooded_ratio = submerged.size.to_f / alts.size
    flooded_area_m2 = area_m2.to_f * flooded_ratio
    max_depth_m = submerged.empty? ? 0.0 : (wl - submerged.min).round(2)
    mean_depth_m = submerged.empty? ? 0.0 : (submerged.sum { |z| wl - z } / submerged.size)
    flood_volume_m3 = (flooded_area_m2 * mean_depth_m).round(2)

    cn = [[curve_number.to_f, 30.0].max, 98.0].min
    s_mm = (25_400.0 / cn) - 254.0
    p_mm = [rainfall_mm.to_f, 0.0].max
    ia = 0.2 * s_mm
    runoff_mm = p_mm > ia ? ((p_mm - ia)**2) / (p_mm + 0.8 * s_mm) : 0.0

    risk = if flooded_ratio >= 0.5 || max_depth_m >= 1.5
             'Crítico (Inundação Severa)'
           elsif flooded_ratio > 0.0
             'Moderado (Alagamento Parcial)'
           else
             'Seguro (Acima da Cota de Cheia)'
           end

    {
      flooded_ratio_pct: (flooded_ratio * 100.0).round(1),
      flooded_area_ha: (flooded_area_m2 / 10_000.0).round(4),
      max_depth_m: max_depth_m,
      flood_volume_m3: flood_volume_m3,
      scs_runoff_mm: runoff_mm.round(2),
      risk_level: risk
    }
  end

  # 2. Analise de Solo: Plantio Agricola + Geotecnia de Fundacoes
  def soil_agronomy_and_foundation(soil_type:, moisture_pct:, ph:, base_sat_v1_pct: 40.0, spt_n: 12)
    key = SOIL_PROFILES.key?(soil_type.to_s.downcase) ? soil_type.to_s.downcase : 'franco'
    profile = SOIL_PROFILES[key]
    moist = [[moisture_pct.to_f, 1.0].max, 95.0].min
    n_spt = [[spt_n.to_i, 1].max, 60].min
    ph_val = [[ph.to_f, 3.0].max, 9.5].min

    # Agronomia: Necessidade de Calagem (meta V2 = 70%)
    v1 = [[base_sat_v1_pct.to_f, 5.0].max, 95.0].min
    liming_t_ha = [((70.0 - v1) * profile[:ctc]) / 100.0, 0.0].max
    liming_t_ha += 1.0 if ph_val < 5.2

    # Geotecnia: Tensao Admissivel (kPa) reduzida por alta umidade/saturacao
    moisture_penalty = moist > 30.0 ? [1.0 - ((moist - 30.0) * 0.012), 0.40].max : 1.0
    allowable_kpa = (20.0 * n_spt * profile[:cohesion_factor] * moisture_penalty).round(1)

    liquefaction_risk = (key == 'arenoso' || key == 'siltoso') && moist >= 28.0 && n_spt <= 10
    foundation = if key == 'turfoso' || allowable_kpa < 120.0 || liquefaction_risk
                   'Estacas Profundas (Hélice Contínua / Raiz)'
                 elsif allowable_kpa < 220.0
                   'Radier Estruturado ou Sapata Corrida'
                 else
                   'Sapata Isolada / Fundação Direta Rasa'
                 end

    {
      soil_label: profile[:label],
      liming_t_ha: liming_t_ha.round(2),
      water_holding_mm_m: profile[:cad_mm_m],
      recommended_crops: profile[:crops],
      allowable_bearing_kpa: allowable_kpa,
      liquefaction_alert: liquefaction_risk,
      recommended_foundation: foundation
    }
  end

  # 3. Engenharia de Petroleo & Reservatorios (OOIP + Darcy + Geomecanica)
  def petroleum_reservoir_analysis(area_m2:, net_pay_m:, porosity_pct:, permeability_md:, water_sat_pct: 25.0, depth_m: 2500.0, bo: 1.25)
    area_acres = area_m2.to_f / 4046.8564224
    h_ft = [net_pay_m.to_f, 0.1].max * 3.28084
    phi = [[porosity_pct.to_f / 100.0, 0.01].max, 0.45].min
    sw = [[water_sat_pct.to_f / 100.0, 0.02].max, 0.95].min
    bo_val = [bo.to_f, 1.01].max
    k_md = [permeability_md.to_f, 0.01].max
    depth = [depth_m.to_f, 100.0].max

    # Formula volumetrica classica SPE: N (STB) = 7758 * A(acres) * h(ft) * phi * (1 - Sw) / Bo
    ooip_stb = (7758.0 * area_acres * h_ft * phi * (1.0 - sw)) / bo_val
    ooip_m3 = ooip_stb * 0.1589873

    # Indice de Produtividade Radial de Darcy: J = (0.00708 * k * h_ft) / (mu_o * Bo * ln(re/rw))
    # Assumindo mu_o = 1.5 cP e ln(re/rw) = 7.5
    productivity_index = (0.00708 * k_md * h_ft) / (1.5 * bo_val * 7.5)

    # Geomecanica: Pressao de Poros Hidrostatica (~0.010 MPa/m) e Tensao Litostatica (~0.023 MPa/m)
    pore_pressure_mpa = depth * 0.0102
    overburden_mpa = depth * 0.0230
    # Hubbert-Willis simplificado (nu = 0.25 -> K0 = 1/3): P_frac = (sigma_v - Pp)/3 + Pp
    fracture_pressure_mpa = ((overburden_mpa - pore_pressure_mpa) / 3.0) + pore_pressure_mpa

    {
      ooip_stb: ooip_stb.round(0),
      ooip_m3: ooip_m3.round(1),
      productivity_index_stb_d_psi: productivity_index.round(3),
      pore_pressure_mpa: pore_pressure_mpa.round(2),
      fracture_pressure_mpa: fracture_pressure_mpa.round(2)
    }
  end
end
