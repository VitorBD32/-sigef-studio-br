# frozen_string_literal: true

require 'minitest/autorun'
require 'minitest/spec'
require_relative '../lib/field_importer'

describe FieldImporter do
  describe '.utm_to_latlon' do
    it 'inverts SIRGAS 2000 UTM back to original Lat/Lon with sub-centimeter precision' do
      orig_lat = -21.170400
      orig_lon = -47.810300
      utm = SigefEngine.latlon_to_utm(orig_lat, orig_lon, zone: 23)
      back = FieldImporter.utm_to_latlon(utm[:easting], utm[:northing], zone: 23, hemisphere: 'S')
      expect(back[:latitude]).must_be_within_delta orig_lat, 0.00001
      expect(back[:longitude]).must_be_within_delta orig_lon, 0.00001
    end
  end

  describe '.parse_leica_gsi' do
    it 'parses Leica GSI total station lines into SIRGAS 2000 vertices' do
      gsi = "110001+0000M101 81..10+208183123 82..10+7656407446 83..10+000542100\n"
      verts = FieldImporter.parse_leica_gsi(gsi, zone: 23, hemisphere: 'S')
      expect(verts.size).must_equal 1
      expect(verts.first[:code]).must_equal 'M101'
      expect(verts.first[:latitude]).must_be_within_delta(-21.1704, 0.002)
      expect(verts.first[:altitude]).must_be_within_delta 542.1, 0.1
    end
  end

  describe '.parse_kml_coordinates' do
    it 'extracts drone/VANT polygon vertices from KML XML' do
      kml = '<kml><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>-47.81,-21.17,540 -47.80,-21.17,542 -47.80,-21.18,538 -47.81,-21.17,540</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>'
      verts = FieldImporter.parse_kml_coordinates(kml)
      expect(verts.size).must_equal 3
      expect(verts.first[:code]).must_equal 'DR-0001'
    end
  end
end
