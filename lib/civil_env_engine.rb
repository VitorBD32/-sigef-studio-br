# frozen_string_literal: true

module CivilEnvEngine
  module_function

  # 1. Topografia: Calculo de Corte, Aterro e Empolamento a partir das cotas dos vertices
  def earthwork_volumes(area_m2:, altitudes:, target_grade_m:, swell_factor: 1.25)
    raise ArgumentError, 'Area deve ser positiva' if area_m2.to_f <= 0
    raise ArgumentError, 'Altitudes nao podem ser vazias' if altitudes.nil? || altitudes.empty?

    alts = altitudes.map(&:to_f)
    grade = target_grade_m.to_f
    cell_area = area_m2.to_f / alts.size

    cut_m3 = 0.0
    fill_m3 = 0.0
    alts.each do |z|
      diff = z - grade
      if diff >= 0
        cut_m3 += diff * cell_area
      else
        fill_m3 += diff.abs * cell_area
      end
    end

    swelled_cut_m3 = cut_m3 * swell_factor.to_f
    net_balance_m3 = swelled_cut_m3 - fill_m3

    {
      mean_altitude_m: (alts.sum / alts.size).round(2),
      cut_m3: cut_m3.round(2),
      swelled_cut_m3: swelled_cut_m3.round(2),
      fill_m3: fill_m3.round(2),
      net_balance_m3: net_balance_m3.round(2),
      status: net_balance_m3 >= 0 ? 'Sobra (Bota-fora)' : 'Emprestimo necessario'
    }
  end

  # 2. Pavimentacao (Metodo DNER/DNIT preliminar baseado em Numero N e CBR do subleito)
  def pavement_design(traffic_n:, subgrade_cbr_pct:)
    n_val = [traffic_n.to_f, 1e4].max
    cbr = [subgrade_cbr_pct.to_f, 2.0].max

    # Espessura total equivalente aproximada H_m (cm) pela formulacao DNER
    h_total_cm = (77.67 * (n_val**0.0482) * (cbr**-0.598)).round(1)
    surface_cm = n_val >= 1e7 ? 10.0 : (n_val >= 1e6 ? 7.5 : 5.0)
    base_cm = [((h_total_cm - surface_cm) * 0.45).round(1), 15.0].max
    subbase_cm = [(h_total_cm - surface_cm - base_cm).round(1), 15.0].max

    {
      total_thickness_cm: h_total_cm,
      asphalt_surface_cm: surface_cm,
      granular_base_cm: base_cm,
      subbase_cm: subbase_cm
    }
  end

  # 3. Construcao Civil: Estimativa de area edificavel, concreto e aco
  def civil_construction_estimate(area_m2:, occupancy_rate: 0.30, floors: 1)
    footprint_m2 = area_m2.to_f * occupancy_rate.to_f
    built_area_m2 = footprint_m2 * floors.to_i
    # Indice medio estrutural (laje + vigas + pilares + fundacao rasa): ~0.18 m3 concreto/m2 e 95 kg aco/m3
    concrete_m3 = (built_area_m2 * 0.18).round(2)
    steel_kg = (concrete_m3 * 95.0).round(1)

    {
      footprint_m2: footprint_m2.round(2),
      built_area_m2: built_area_m2.round(2),
      concrete_m3: concrete_m3,
      steel_kg: steel_kg
    }
  end

  # 4. Hidrologia: Metodo Racional Q = (C * i * A) / 3.6
  def rational_hydrology(area_ha:, runoff_c: 0.45, rain_intensity_mm_h: 110.0)
    area_km2 = area_ha.to_f / 100.0
    q_m3_s = ((runoff_c.to_f * rain_intensity_mm_h.to_f * area_km2) / 3.6).round(4)
    q_l_s = (q_m3_s * 1000.0).round(2)

    {
      area_km2: area_km2.round(4),
      peak_flow_m3_s: q_m3_s,
      peak_flow_l_s: q_l_s
    }
  end

  # 5. Saneamento: Vazao de esgoto/agua e diametro minimo recomendado (Manning)
  def sanitation_network(population:, per_capita_l_day: 160.0, slope_m_m: 0.005, manning_n: 0.013)
    # Coeficiente de retorno C=0.80, k1=1.2, k2=1.5
    q_l_s = ((population.to_f * per_capita_l_day.to_f * 0.80 * 1.2 * 1.5) / 86_400.0).round(3)
    q_m3_s = [q_l_s / 1000.0, 0.0015].max
    # Secao cheia simplificada para pre-dimensionamento: D = (Q * n / (0.3117 * sqrt(S)))^(3/8)
    d_m = ((q_m3_s * manning_n.to_f) / (0.3117 * Math.sqrt([slope_m_m.to_f, 0.001].max)))**(3.0 / 8.0)
    commercial_mm = [150, 200, 250, 300, 400, 500, 600, 800, 1000].find { |dn| dn >= (d_m * 1000.0 * 1.33) } || 1000

    {
      design_flow_l_s: q_l_s,
      calculated_diameter_mm: (d_m * 1000.0).round(1),
      recommended_dn_mm: commercial_mm
    }
  end

  # 6. Geologia e Geotecnia: Declividade maxima entre vertices e classificacao NBR 11682
  def geology_slope_analysis(segments_with_alts)
    return { max_slope_pct: 0.0, risk_class: 'Baixo (Terreno Plano)' } if segments_with_alts.empty?

    max_slope = segments_with_alts.map do |seg|
      dist = [seg[:distance_m].to_f, 0.01].max
      dz = (seg[:z2].to_f - seg[:z1].to_f).abs
      (dz / dist) * 100.0
    end.max.round(2)

    risk = if max_slope >= 45.0
             'Alto (APP / Encosta > 45% — NBR 11682)'
           elsif max_slope >= 20.0
             'Moderado (Requer contencao/drenagem)'
           else
             'Baixo (Estavel para implantacao)'
           end

    {
      max_slope_pct: max_slope,
      risk_class: risk
    }
  end
end
