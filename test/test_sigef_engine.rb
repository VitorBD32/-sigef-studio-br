# frozen_string_literal: true

require 'minitest/autorun'
require_relative '../lib/sigef_engine'

class TestSigefEngine < Minitest::Test
  def test_latlon_to_utm_sirgas2000_zone_23s
    utm = SigefEngine.latlon_to_utm(-21.170400, -47.810300, zone: 23)
    assert_equal 23, utm[:zone]
    assert_equal 'S', utm[:hemisphere]
    assert_in_delta 208_183.0, utm[:easting], 150.0
    assert_in_delta 7_656_407.45, utm[:northing], 5.0
  end

  def test_segment_azimuth_and_distance
    v1 = { code: 'M-1', easting: 100.0, northing: 200.0, limit_type: 'LA1', confrontante: 'Estrada' }
    v2 = { code: 'M-2', easting: 200.0, northing: 200.0, limit_type: 'LA1', confrontante: 'Vizinho' }
    seg = SigefEngine.segment_metrics(v1, v2)
    assert_in_delta 100.0, seg[:distance_m], 0.01
    assert_in_delta 90.0, seg[:azimuth_deg], 0.01
  end

  def test_analyze_property_area_and_sigef_compliance
    property = {
      name: 'Fazenda Teste',
      sncr_code: '000.000.000-0',
      matricula: 'Mat. 100',
      municipality: 'Ribeirao Preto',
      state_uf: 'SP',
      owner_name: 'Teste',
      rt_name: 'Eng. Teste',
      rt_crea: 'CREA-SP 123',
      datum: 'SIRGAS 2000',
      utm_zone: 23,
      hemisphere: 'S'
    }
    vertices = [
      { seq_order: 1, code: 'M-01', latitude: -21.1700, longitude: -47.8100, altitude: 540, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'A' },
      { seq_order: 2, code: 'M-02', latitude: -21.1700, longitude: -47.8090, altitude: 540, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'B' },
      { seq_order: 3, code: 'M-03', latitude: -21.1710, longitude: -47.8090, altitude: 540, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'C' },
      { seq_order: 4, code: 'M-04', latitude: -21.1710, longitude: -47.8100, altitude: 540, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'D' }
    ]

    result = SigefEngine.analyze_property(property, vertices)
    assert result[:sigef_compliant]
    assert result[:area_ha] > 1.0
    assert result[:perimeter_m] > 400.0
    assert_includes result[:memorial_text], 'SIRGAS 2000'
    assert_includes result[:memorial_text], 'M-01'
  end

  def test_sigef_tolerance_failure_for_la1
    property = {
      name: 'Fazenda Erro',
      sncr_code: '000',
      matricula: 'Mat. 200',
      municipality: 'Goiania',
      state_uf: 'GO',
      owner_name: 'Teste',
      rt_name: 'Eng.',
      rt_crea: 'CREA',
      datum: 'SIRGAS 2000',
      utm_zone: 22,
      hemisphere: 'S'
    }
    vertices = [
      { seq_order: 1, code: 'M-01', latitude: -16.680, longitude: -49.255, altitude: 700, sigma_x: 0.45, sigma_y: 0.45, limit_type: 'LA1', confrontante: 'A' },
      { seq_order: 2, code: 'M-02', latitude: -16.680, longitude: -49.254, altitude: 700, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'B' },
      { seq_order: 3, code: 'M-03', latitude: -16.681, longitude: -49.254, altitude: 700, sigma_x: 0.10, sigma_y: 0.10, limit_type: 'LA1', confrontante: 'C' }
    ]

    result = SigefEngine.analyze_property(property, vertices)
    refute result[:sigef_compliant]
    assert_match(/M-01/, result[:issues].first)
  end

  def test_sgl_area_and_vertex_method_compatibility
    verts = [
      { latitude: -21.1700, longitude: -47.8100, altitude: 540.0 },
      { latitude: -21.1700, longitude: -47.8090, altitude: 540.0 },
      { latitude: -21.1710, longitude: -47.8090, altitude: 540.0 },
      { latitude: -21.1710, longitude: -47.8100, altitude: 540.0 }
    ]
    sgl = SigefEngine.compute_sgl_metrics(verts)
    assert sgl[:area_ha] > 1.0
    refute sgl[:exceeds_50km]

    assert SigefEngine.valid_vertex_method?('B6A-M-0001', 'PG1')
    refute SigefEngine.valid_vertex_method?('B6A-M-0001', 'PA1')
    assert SigefEngine.valid_vertex_method?('B6A-V-0001', 'PA1')
    refute SigefEngine.valid_vertex_method?('B6A-V-0001', 'PG1')
  end
end
