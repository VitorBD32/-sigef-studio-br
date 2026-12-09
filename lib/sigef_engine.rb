# frozen_string_literal: true

module SigefEngine
  # Parametros oficiais do elipsoide GRS80 (SIRGAS 2000 - IBGE)
  GRS80_A = 6_378_137.0
  GRS80_F = 1.0 / 298.257222101
  GRS80_E2 = GRS80_F * (2.0 - GRS80_F)
  GRS80_EP2 = GRS80_E2 / (1.0 - GRS80_E2)
  UTM_K0 = 0.9996

  # Tolerancias INCRA SIGEF (MT-GIR 2a Edicao — Portaria 2.502/2022)
  SIGEF_LIMIT_TOLERANCES = {
    'LA1' => { label: 'Limite Artificial — Cerca', max_sigma_m: 0.50 },
    'LA2' => { label: 'Limite Artificial — Muro', max_sigma_m: 0.50 },
    'LA3' => { label: 'Limite Artificial — Estrada', max_sigma_m: 0.50 },
    'LA4' => { label: 'Limite Artificial — Vala', max_sigma_m: 0.50 },
    'LA5' => { label: 'Limite Artificial — Canal', max_sigma_m: 0.50 },
    'LA6' => { label: 'Limite Artificial — Linha Ideal', max_sigma_m: 0.50 },
    'LA7' => { label: 'Limite Artificial — Nao Tipificado', max_sigma_m: 0.50 },
    'LN1' => { label: 'Limite Natural — Corpo dAgua', max_sigma_m: 3.00 },
    'LN2' => { label: 'Limite Natural — Linha de Cumeada', max_sigma_m: 3.00 },
    'LN3' => { label: 'Limite Natural — Grota', max_sigma_m: 3.00 },
    'LN4' => { label: 'Limite Natural — Crista de Encosta', max_sigma_m: 3.00 },
    'LN5' => { label: 'Limite Natural — Pe de Encosta', max_sigma_m: 3.00 },
    'LN6' => { label: 'Limite Natural — Nao Tipificado', max_sigma_m: 3.00 },
    'LI1' => { label: 'Limite Inacessivel', max_sigma_m: 7.50 }
  }.freeze

  DIRECT_METHODS = %w[PG1 PG2 PG3 PG4 PG5 PG6 PG7 PG8 PG9 PT1 PT2 PT3 PT4 PT5 PT6 PT7 PT8].freeze
  INDIRECT_METHODS = %w[PA1 PA2 PA3 PS1 PS2].freeze

  module_function

  def deg_to_rad(deg)
    deg * Math::PI / 180.0
  end

  def rad_to_deg(rad)
    rad * 180.0 / Math::PI
  end

  def format_dms(decimal_deg, is_lat: true)
    hemi = if is_lat
             decimal_deg >= 0 ? 'N' : 'S'
           else
             decimal_deg >= 0 ? 'E' : 'W'
           end
    abs_val = decimal_deg.abs
    d = abs_val.floor
    rem_min = (abs_val - d) * 60.0
    m = rem_min.floor
    s = (rem_min - m) * 60.0
    format('%02d°%02d\'%05.2f"%s', d, m, s, hemi)
  end

  def format_azimuth_dms(az_deg)
    norm = az_deg % 360.0
    d = norm.floor
    rem = (norm - d) * 60.0
    m = rem.floor
    s = (rem - m) * 60.0
    format('%03d°%02d\'%04.1f"', d, m, s)
  end

  # Converte Latitude/Longitude (SIRGAS 2000) para coordenadas UTM (E, N)
  def latlon_to_utm(lat_deg, lon_deg, zone: nil)
    zone ||= ((lon_deg + 180.0) / 6.0).floor + 1
    lat = deg_to_rad(lat_deg)
    lon = deg_to_rad(lon_deg)
    lon0 = deg_to_rad((zone - 1) * 6.0 - 180.0 + 3.0)

    sin_lat = Math.sin(lat)
    cos_lat = Math.cos(lat)
    tan_lat = Math.tan(lat)

    n = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sin_lat**2)
    t = tan_lat**2
    c = GRS80_EP2 * cos_lat**2
    a_coef = cos_lat * (lon - lon0)

    e4 = GRS80_E2**2
    e6 = GRS80_E2**3
    m = GRS80_A * (
      (1.0 - GRS80_E2 / 4.0 - 3.0 * e4 / 64.0 - 5.0 * e6 / 256.0) * lat -
      (3.0 * GRS80_E2 / 8.0 + 3.0 * e4 / 32.0 + 45.0 * e6 / 1024.0) * Math.sin(2.0 * lat) +
      (15.0 * e4 / 256.0 + 45.0 * e6 / 1024.0) * Math.sin(4.0 * lat) -
      (35.0 * e6 / 3072.0) * Math.sin(6.0 * lat)
    )

    easting = UTM_K0 * n * (
      a_coef +
      (1.0 - t + c) * (a_coef**3) / 6.0 +
      (5.0 - 18.0 * t + t**2 + 72.0 * c - 58.0 * GRS80_EP2) * (a_coef**5) / 120.0
    ) + 500_000.0

    northing = UTM_K0 * (
      m + n * tan_lat * (
        (a_coef**2) / 2.0 +
        (5.0 - t + 9.0 * c + 4.0 * c**2) * (a_coef**4) / 24.0 +
        (61.0 - 58.0 * t + t**2 + 600.0 * c - 330.0 * GRS80_EP2) * (a_coef**6) / 720.0
      )
    )
    northing += 10_000_000.0 if lat_deg < 0

    {
      easting: easting.round(3),
      northing: northing.round(3),
      zone: zone,
      hemisphere: lat_deg < 0 ? 'S' : 'N'
    }
  end

  # Calcula azimute plano (graus, sentido horario a partir do Norte) e distancia (m) entre dois pontos UTM
  def segment_metrics(v1, v2)
    de = v2[:easting] - v1[:easting]
    dn = v2[:northing] - v1[:northing]
    distance = Math.hypot(de, dn)
    azimuth_rad = Math.atan2(de, dn)
    azimuth_deg = (rad_to_deg(azimuth_rad) + 360.0) % 360.0
    {
      from_code: v1[:code],
      to_code: v2[:code],
      distance_m: distance.round(2),
      azimuth_deg: azimuth_deg.round(4),
      azimuth_dms: format_azimuth_dms(azimuth_deg),
      limit_type: v1[:limit_type],
      confrontante: v1[:confrontante]
    }
  end

  # Converte (lat, lon, h) SIRGAS 2000 para Cartesianas Geocentricas (X, Y, Z)
  def geodetic_to_ecef(lat_deg, lon_deg, h_m = 0.0)
    lat = deg_to_rad(lat_deg)
    lon = deg_to_rad(lon_deg)
    sin_lat = Math.sin(lat)
    cos_lat = Math.cos(lat)
    n_rad = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sin_lat**2)

    {
      x: (n_rad + h_m) * cos_lat * Math.cos(lon),
      y: (n_rad + h_m) * cos_lat * Math.sin(lon),
      z: (n_rad * (1.0 - GRS80_E2) + h_m) * sin_lat
    }
  end

  # Sistema Geodesico Local (SGL — NTGIR 3a Edicao INCRA): area exata sem deformacao UTM
  def compute_sgl_metrics(vertices)
    return { area_m2: 0.0, area_ha: 0.0, perimeter_m: 0.0, exceeds_50km: false } if vertices.size < 3

    lat0 = vertices.sum { |v| v[:latitude].to_f } / vertices.size
    lon0 = vertices.sum { |v| v[:longitude].to_f } / vertices.size
    h0 = vertices.sum { |v| v[:altitude].to_f } / vertices.size
    origin = geodetic_to_ecef(lat0, lon0, h0)

    phi0 = deg_to_rad(lat0)
    lam0 = deg_to_rad(lon0)
    sin_p = Math.sin(phi0)
    cos_p = Math.cos(phi0)
    sin_l = Math.sin(lam0)
    cos_l = Math.cos(lam0)

    enu = vertices.map do |v|
      p = geodetic_to_ecef(v[:latitude].to_f, v[:longitude].to_f, v[:altitude].to_f)
      dx = p[:x] - origin[:x]
      dy = p[:y] - origin[:y]
      dz = p[:z] - origin[:z]
      {
        e: -sin_l * dx + cos_l * dy,
        n: -sin_p * cos_l * dx - sin_p * sin_l * dy + cos_p * dz,
        u: cos_p * cos_l * dx + cos_p * sin_l * dy + sin_p * dz
      }
    end

    sum = 0.0
    perim = 0.0
    enu.each_with_index do |p1, idx|
      p2 = enu[(idx + 1) % enu.size]
      sum += (p1[:e] * p2[:n]) - (p2[:e] * p1[:n])
      perim += Math.hypot(p2[:e] - p1[:e], p2[:n] - p1[:n])
    end

    span_e = enu.map { |p| p[:e] }.max - enu.map { |p| p[:e] }.min
    span_n = enu.map { |p| p[:n] }.max - enu.map { |p| p[:n] }.min
    area_m2 = (sum.abs / 2.0).round(2)

    {
      area_m2: area_m2,
      area_ha: (area_m2 / 10_000.0).round(4),
      perimeter_m: perim.round(2),
      exceeds_50km: span_e > 50_000.0 || span_n > 50_000.0
    }
  end

  # Valida compatibilidade Vertice (M/P/V) vs Metodo (PG/PT/PA/PS) segundo MT-GIR 2a Ed.
  def valid_vertex_method?(code, method_code)
    return true if method_code.nil? || method_code.to_s.strip.empty?

    m = method_code.to_s.upcase
    c = code.to_s.upcase
    if c.include?('-V-') || c.start_with?('V-')
      INDIRECT_METHODS.include?(m)
    else
      DIRECT_METHODS.include?(m)
    end
  end

  # Area pelo metodo de Gauss (Shoelace) em coordenadas UTM (m2, ha, alqueire paulista)
  def polygon_area_m2(utm_vertices)
    return 0.0 if utm_vertices.size < 3

    sum = 0.0
    utm_vertices.each_with_index do |v1, idx|
      v2 = utm_vertices[(idx + 1) % utm_vertices.size]
      sum += (v1[:easting] * v2[:northing]) - (v2[:easting] * v1[:northing])
    end
    (sum.abs / 2.0)
  end

  # Analise completa de um imovel rural para o padrao INCRA/SIGEF
  def analyze_property(property, vertices)
    zone = property[:utm_zone].to_i
    enriched = vertices.sort_by { |v| v[:seq_order].to_i }.map do |v|
      utm = latlon_to_utm(v[:latitude].to_f, v[:longitude].to_f, zone: zone)
      sigma_h = Math.hypot(v[:sigma_x].to_f, v[:sigma_y].to_f).round(3)
      limit_info = SIGEF_LIMIT_TOLERANCES.fetch(v[:limit_type].to_s, SIGEF_LIMIT_TOLERANCES['LA1'])
      within_tolerance = sigma_h <= limit_info[:max_sigma_m]

      v.merge(
        easting: utm[:easting],
        northing: utm[:northing],
        sigma_h: sigma_h,
        max_tolerance_m: limit_info[:max_sigma_m],
        within_tolerance: within_tolerance,
        lat_dms: format_dms(v[:latitude].to_f, is_lat: true),
        lon_dms: format_dms(v[:longitude].to_f, is_lat: false)
      )
    end

    segments = enriched.each_with_index.map do |v1, idx|
      v2 = enriched[(idx + 1) % enriched.size]
      segment_metrics(v1, v2)
    end

    area_m2 = polygon_area_m2(enriched).round(2)
    area_ha = (area_m2 / 10_000.0).round(4)
    area_alqueire_sp = (area_m2 / 24_200.0).round(4)
    perimeter_m = segments.sum { |s| s[:distance_m] }.round(2)

    issues = []
    issues << 'Poligono exige no minimo 3 vertices.' if enriched.size < 3
    enriched.each do |v|
      next if v[:within_tolerance]

      issues << "Vertice #{v[:code]} excede tolerancia #{v[:limit_type]} (#{v[:sigma_h]}m > #{v[:max_tolerance_m]}m)."
    end

    max_sigma = enriched.map { |v| v[:sigma_h] }.max || 0.0
    sigef_compliant = issues.empty?

    memorial = build_memorial(property, enriched, segments, area_m2, area_ha, perimeter_m)

    {
      vertices: enriched,
      segments: segments,
      area_m2: area_m2,
      area_ha: area_ha,
      area_alqueire_sp: area_alqueire_sp,
      perimeter_m: perimeter_m,
      max_sigma_m: max_sigma,
      sigef_compliant: sigef_compliant,
      issues: issues,
      memorial_text: memorial
    }
  end

  def build_memorial(property, vertices, segments, area_m2, area_ha, perimeter_m)
    return 'Vertices insuficientes para gerar memorial descritivo.' if vertices.empty?

    first = vertices.first
    header = <<~TEXT.strip
      MEMORIAL DESCRITIVO — GEORREFERENCIAMENTO DE IMOVEL RURAL (INCRA / SIGEF)
      Imovel: #{property[:name]} | SNCR: #{property[:sncr_code]}
      Matricula: #{property[:matricula]}
      Municipio/UF: #{property[:municipality]}/#{property[:state_uf]}
      Proprietario(a): #{property[:owner_name]}
      Responsavel Tecnico: #{property[:rt_name]} (#{property[:rt_crea]})
      Sistema Geodesico de Referencia: #{property[:datum]} | Projecao UTM Fuso #{property[:utm_zone]}#{property[:hemisphere]}
      Area Total: #{format('%.4f', area_ha)} ha (#{format('%.2f', area_m2)} m²) | Perimetro: #{format('%.2f', perimeter_m)} m
    TEXT

    body_lines = [
      "Inicia-se a descricao deste perimetro no vertice #{first[:code]}, de coordenadas N #{format('%.3f', first[:northing])} m e E #{format('%.3f', first[:easting])} m (Lat #{first[:lat_dms]}, Lon #{first[:lon_dms]}, Alt #{format('%.2f', first[:altitude].to_f)} m);"
    ]

    segments.each_with_index do |seg, idx|
      dest = vertices[(idx + 1) % vertices.size]
      connector = idx == segments.size - 1 ? 'fechando assim o perimetro no vertice inicial' : 'ate o vertice'
      body_lines << "deste, segue confrontando com #{seg[:confrontante]}, com azimute plano de #{seg[:azimuth_dms]} e distancia de #{format('%.2f', seg[:distance_m])} m, #{connector} #{dest[:code]} (N #{format('%.3f', dest[:northing])} m, E #{format('%.3f', dest[:easting])} m);"
    end

    "#{header}\n\n#{body_lines.join(' ')} Todas as coordenadas aqui descritas encontram-se georreferenciadas ao Sistema Geodesico Brasileiro (SIRGAS 2000)."
  end
end
