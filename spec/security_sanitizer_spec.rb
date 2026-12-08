# frozen_string_literal: true

require 'minitest/autorun'
require 'minitest/spec'
require_relative '../lib/security_sanitizer'

describe SecuritySanitizer do
  describe '.escape_html' do
    it 'neutralizes XSS script payloads' do
      escaped = SecuritySanitizer.escape_html('<script>alert("xss")</script>')
      expect(escaped).wont_include '<script>'
      expect(escaped).must_include '&lt;script&gt;'
    end
  end

  describe '.sanitize_csv_cell' do
    it 'prefixes dangerous Excel formula characters' do
      expect(SecuritySanitizer.sanitize_csv_cell('=CMD|"/C calc"!A0')).must_equal "'=CMD|\"/C calc\"!A0"
      expect(SecuritySanitizer.sanitize_csv_cell('+SUM(A1:A2)')).must_equal "'+SUM(A1:A2)"
      expect(SecuritySanitizer.sanitize_csv_cell('Fazenda Boa Vista')).must_equal 'Fazenda Boa Vista'
    end
  end

  describe '.valid_coordinate?' do
    it 'accepts valid coordinates and rejects out-of-range or injected values' do
      expect(SecuritySanitizer.valid_coordinate?(-21.17, -47.81, 0.12, 0.14)).must_equal true
      expect(SecuritySanitizer.valid_coordinate?(120.0, -47.81, 0.12, 0.14)).must_equal false
      expect(SecuritySanitizer.valid_coordinate?('DROP TABLE', -47.81)).must_equal false
      expect(SecuritySanitizer.valid_coordinate?(-21.17, -47.81, -0.5, 0.1)).must_equal false
    end
  end

  describe '.allowed_discipline?' do
    it 'enforces strict whitelist against SQL injection' do
      expect(SecuritySanitizer.allowed_discipline?('hidrologia')).must_equal true
      expect(SecuritySanitizer.allowed_discipline?('hidrologia; DROP TABLE properties;--')).must_equal false
    end
  end
end
