# frozen_string_literal: true

require 'minitest/autorun'
require 'minitest/spec'
require_relative '../lib/advanced_engineering_engine'

describe AdvancedEngineeringEngine do
  describe '.flood_analysis' do
    it 'computes flooded area, depth, volume, and SCS-CN runoff' do
      res = AdvancedEngineeringEngine.flood_analysis(
        area_m2: 40_000.0,
        altitudes: [534.0, 536.0, 540.0, 542.0],
        water_level_m: 538.0,
        rainfall_mm: 120.0,
        curve_number: 80.0
      )
      expect(res[:flooded_ratio_pct]).must_equal 50.0
      expect(res[:flooded_area_ha]).must_equal 2.0
      expect(res[:max_depth_m]).must_equal 4.0
      expect(res[:flood_volume_m3]).must_be :>, 0
      expect(res[:scs_runoff_mm]).must_be :>, 50.0
    end
  end

  describe '.soil_agronomy_and_foundation' do
    it 'flags liquefaction risk on wet loose sandy soil and recommends deep piles' do
      res = AdvancedEngineeringEngine.soil_agronomy_and_foundation(
        soil_type: 'arenoso',
        moisture_pct: 34.0,
        ph: 5.0,
        base_sat_v1_pct: 35.0,
        spt_n: 6
      )
      expect(res[:liquefaction_alert]).must_equal true
      expect(res[:recommended_foundation]).must_include 'Estacas'
      expect(res[:liming_t_ha]).must_be :>, 1.0
    end

    it 'recommends shallow footings on dry compact lateritic soil' do
      res = AdvancedEngineeringEngine.soil_agronomy_and_foundation(
        soil_type: 'lateritico',
        moisture_pct: 16.0,
        ph: 6.2,
        base_sat_v1_pct: 65.0,
        spt_n: 18
      )
      expect(res[:liquefaction_alert]).must_equal false
      expect(res[:allowable_bearing_kpa]).must_be :>, 300.0
      expect(res[:recommended_foundation]).must_include 'Sapata'
    end
  end

  describe '.petroleum_reservoir_analysis' do
    it 'calculates OOIP, Darcy productivity index, and fracture pressure' do
      res = AdvancedEngineeringEngine.petroleum_reservoir_analysis(
        area_m2: 350_000.0,
        net_pay_m: 25.0,
        porosity_pct: 22.0,
        permeability_md: 150.0,
        water_sat_pct: 25.0,
        depth_m: 2800.0
      )
      expect(res[:ooip_stb]).must_be :>, 100_000
      expect(res[:productivity_index_stb_d_psi]).must_be :>, 1.0
      expect(res[:fracture_pressure_mpa]).must_be :>, res[:pore_pressure_mpa]
    end
  end
end
