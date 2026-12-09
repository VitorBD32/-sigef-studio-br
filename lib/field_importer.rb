# frozen_string_literal: true

require 'json'
require_relative 'sigef_engine'

module FieldImporter
  module_function

  # Conversao inversa exata UTM (SIRGAS 2000 / GRS80) -> Latitude/Longitude
  def utm_to_latlon(easting, northing, zone: 23, hemisphere: 'S')
    a = SigefEngine::GRS80_A
    e2 = SigefEngine::GRS80_E2
    ep2 = SigefEngine::GRS80_EP2
    k0 = SigefEngine::UTM_K0

    x = easting.to_f - 500_000.0
    y = northing.to_f
    y -= 10_000_000.0 if hemisphere.to_s.upcase == 'S'

    e1 = (1.0 - Math.sqrt(1.0 - e2)) / (1.0 + Math.sqrt(1.0 - e2))
    m = y / k0
    mu = m / (a * (1.0 - e2 / 4.0 - 3.0 * (e2**2) / 64.0 - 5.0 * (e2**3) / 256.0))

    phi1 = mu +
           (3.0 * e1 / 2.0 - 27.0 * (e1**3) / 32.0) * Math.sin(2.0 * mu) +
           (21.0 * (e1**2) / 16.0 - 55.0 * (e1**4) / 32.0) * Math.sin(4.0 * mu) +
           (151.0 * (e1**3) / 96.0) * Math.sin(6.0 * mu) +
           (1097.0 * (e1**4) / 512.0) * Math.sin(8.0 * mu)

    sin_p = Math.sin(phi1)
    cos_p = Math.cos(phi1)
    tan_p = Math.tan(phi1)

    n1 = a / Math.sqrt(1.0 - e2 * (sin_p**2))
    t1 = tan_p**2
    c1 = ep2 * (cos_p**2)
    r1 = a * (1.0 - e2) / ((1.0 - e2 * (sin_p**2))**1.5)
    d = x / (n1 * k0)

    lat_rad = phi1 - (n1 * tan_p / r1) * (
      (d**2) / 2.0 -
      (5.0 + 3.0 * t1 + 10.0 * c1 - 4.0 * (c1**2) - 9.0 * ep2) * (d**4) / 24.0 +
      (61.0 + 90.0 * t1 + 298.0 * c1 + 45.0 * (t1**2) - 252.0 * ep2 - 3.0 * (c1**2)) * (d**6) / 720.0
    )

    lon0 = SigefEngine.deg_to_rad((zone.to_i - 1) * 6.0 - 180.0 + 3.0)
    lon_rad = lon0 + (
      d -
      (1.0 + 2.0 * t1 + c1) * (d**3) / 6.0 +
      (5.0 - 2.0 * c1 + 28.0 * t1 - 3.0 * (c1**2) + 8.0 * ep2 + 24.0 * (t1**2)) * (d**5) / 120.0
    ) / cos_p

    {
      latitude: SigefEngine.rad_to_deg(lat_rad).round(7),
      longitude: SigefEngine.rad_to_deg(lon_rad).round(7)
    }
  end

  # Parser Leica GSI (Estacao Total: 11....=codigo, 81....=Este mm, 82....=Norte mm, 83....=Alt mm)
  def parse_leica_gsi(content, zone: 23, hemisphere: 'S')
    vertices = []
    content.each_line do |line|
      code_m = line.match(/11\d{4}[+-]([0-9A-Za-z]+)/)
      e_m = line.match(/81\.\.\d{2}([+-]\d+)/)
      n_m = line.match(/82\.\.\d{2}([+-]\d+)/)
      z_m = line.match(/83\.\.\d{2}([+-]\d+)/)
      next unless e_m && n_m

      easting = e_m[1].to_f / 1000.0
      northing = n_m[1].to_f / 1000.0
      alt = z_m ? (z_m[1].to_f / 1000.0) : 0.0
      ll = utm_to_latlon(easting, northing, zone: zone, hemisphere: hemisphere)

      vertices << {
        seq_order: vertices.size + 1,
        code: code_m ? code_m[1].sub(/^0+/, '') : "ET-#{vertices.size + 1}",
        latitude: ll[:latitude],
        longitude: ll[:longitude],
        altitude: alt.round(3),
        sigma_x: 0.02,
        sigma_y: 0.02,
        limit_type: 'LA1',
        confrontante: 'Estacao Total (Leica GSI)'
      }
    end
    vertices
  end

  # Parser KML (Drone / DJI / Pix4D / Google Earth)
  def parse_kml_coordinates(content)
    match = content.match(/<coordinates>(.*?)<\/coordinates>/m)
    return [] unless match

    coords = match[1].strip.split(/\s+/).map do |tuple|
      lon, lat, alt = tuple.split(',').map(&:to_f)
      next if lat.nil? || lon.nil?

      { latitude: lat.round(7), longitude: lon.round(7), altitude: (alt || 0.0).round(2) }
    end.compact

    coords.pop if coords.size > 3 && coords.first[:latitude] == coords.last[:latitude] && coords.first[:longitude] == coords.last[:longitude]

    coords.each_with_index.map do |c, i|
      c.merge(
        seq_order: i + 1,
        code: format('DR-%04d', i + 1),
        sigma_x: 0.08,
        sigma_y: 0.08,
        limit_type: 'LA1',
        confrontante: 'Levantamento Drone/VANT (KML)'
      )
    end
  end
end
