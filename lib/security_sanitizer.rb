# frozen_string_literal: true

require 'cgi'

module SecuritySanitizer
  FORMULA_PREFIXES = ['=', '+', '-', '@', "\t", "\r"].freeze

  module_function

  # Protege contra XSS em renderizacoes HTML/server-side
  def escape_html(value)
    CGI.escapeHTML(value.to_s)
  end

  # Protege contra CSV Formula Injection (DDE / Excel macro injection)
  def sanitize_csv_cell(value)
    str = value.to_s
    return "'#{str}" if !str.empty? && FORMULA_PREFIXES.include?(str[0])

    str
  end

  # Valida limites geograficos e precisao para impedir dados malformados
  def valid_coordinate?(lat, lon, sigma_x = 0.0, sigma_y = 0.0)
    lat_f = Float(lat)
    lon_f = Float(lon)
    sx_f = Float(sigma_x)
    sy_f = Float(sigma_y)

    lat_f.between?(-90.0, 90.0) &&
      lon_f.between?(-180.0, 180.0) &&
      sx_f >= 0.0 && sy_f >= 0.0
  rescue ArgumentError, TypeError
    false
  end

  # Valida nome de disciplina permitido (whitelist contra SQL/command injection)
  def allowed_discipline?(discipline)
    %w[terraplenagem pavimentacao construcao hidrologia saneamento geologia].include?(discipline.to_s)
  end
end
