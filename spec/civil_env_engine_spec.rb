# frozen_string_literal: true

require 'minitest/autorun'
require 'minitest/spec'
require_relative '../lib/civil_env_engine'

describe CivilEnvEngine do
  describe '.earthwork_volumes' do
    it 'calculates cut, swelled cut, fill, and net balance' do
      res = CivilEnvEngine.earthwork_volumes(
        area_m2: 10_000.0,
        altitudes: [542.0, 544.0, 538.0, 536.0],
        target_grade_m: 540.0,
        swell_factor: 1.25
      )
      expect(res[:mean_altitude_m]).must_equal 540.0
      expect(res[:cut_m3]).must_be :>, 0
      expect(res[:fill_m3]).must_be :>, 0
      expect(res[:swelled_cut_m3]).must_be :>, res[:cut_m3]
    end
  end

  describe '.pavement_design' do
    it 'estimates flexible pavement layers from N and CBR' do
      res = CivilEnvEngine.pavement_design(traffic_n: 5_000_000, subgrade_cbr_pct: 6.0)
      expect(res[:total_thickness_cm]).must_be :>, 40.0
      expect(res[:asphalt_surface_cm]).must_equal 7.5
      expect(res[:granular_base_cm]).must_be :>=, 15.0
    end
  end

  describe '.civil_construction_estimate' do
    it 'computes built area, concrete, and steel quantities' do
      res = CivilEnvEngine.civil_construction_estimate(area_m2: 1_000.0, occupancy_rate: 0.4, floors: 2)
      expect(res[:footprint_m2]).must_equal 400.0
      expect(res[:built_area_m2]).must_equal 800.0
      expect(res[:concrete_m3]).must_be :>, 100.0
      expect(res[:steel_kg]).must_be :>, 10_000.0
    end
  end

  describe '.rational_hydrology' do
    it 'computes peak discharge using the Rational Method' do
      res = CivilEnvEngine.rational_hydrology(area_ha: 100.0, runoff_c: 0.5, rain_intensity_mm_h: 72.0)
      expect(res[:area_km2]).must_equal 1.0
      expect(res[:peak_flow_m3_s]).must_be_within_delta 10.0, 0.01
      expect(res[:peak_flow_l_s]).must_be_within_delta 10_000.0, 10.0
    end
  end

  describe '.sanitation_network' do
    it 'sizes commercial pipe diameter via Manning equation' do
      res = CivilEnvEngine.sanitation_network(population: 2_500, per_capita_l_day: 160.0, slope_m_m: 0.005)
      expect(res[:design_flow_l_s]).must_be :>, 5.0
      expect(res[:recommended_dn_mm]).must_be :>=, 150
    end
  end

  describe '.geology_slope_analysis' do
    it 'classifies high slope risk above 45%' do
      res = CivilEnvEngine.geology_slope_analysis([{ distance_m: 100.0, z1: 500.0, z2: 550.0 }])
      expect(res[:max_slope_pct]).must_equal 50.0
      expect(res[:risk_class]).must_include 'Alto'
    end
  end
end
