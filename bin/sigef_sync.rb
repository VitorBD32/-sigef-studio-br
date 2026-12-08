# frozen_string_literal: true

require 'json'
require 'open3'
require 'fileutils'
require_relative '../lib/sigef_engine'

DB_HOST = ENV.fetch('PGHOST', '172.31.48.238')
DB_PORT = ENV.fetch('PGPORT', '5432')
DB_NAME = ENV.fetch('PGDATABASE', 'geo_agrimensura_br')
DB_USER = ENV.fetch('PGUSER', 'calculadora')
DB_PASS = ENV.fetch('PGPASSWORD', 'calculadora')

def psql_query_json(sql)
  env = { 'PGPASSWORD' => DB_PASS }
  cmd = ['psql', '-h', DB_HOST, '-p', DB_PORT, '-U', DB_USER, '-d', DB_NAME, '-t', '-A', '-c', sql]
  stdout, stderr, status = Open3.capture3(env, *cmd)
  raise "PostgreSQL error: #{stderr}" unless status.success?

  text = stdout.strip
  return [] if text.empty?

  JSON.parse(text, symbolize_names: true)
end

def psql_exec(sql)
  env = { 'PGPASSWORD' => DB_PASS }
  cmd = ['psql', '-h', DB_HOST, '-p', DB_PORT, '-U', DB_USER, '-d', DB_NAME, '-v', 'ON_ERROR_STOP=1', '-c', sql]
  _stdout, stderr, status = Open3.capture3(env, *cmd)
  raise "PostgreSQL exec error: #{stderr}" unless status.success?
end

def sql_escape(str)
  "'#{str.to_s.gsub("'", "''")}'"
end

properties = psql_query_json(<<~SQL)
  SELECT COALESCE(json_agg(p ORDER BY p.id), '[]'::json)
  FROM properties p;
SQL

all_vertices = psql_query_json(<<~SQL)
  SELECT COALESCE(json_agg(v ORDER BY v.property_id, v.seq_order), '[]'::json)
  FROM vertices v;
SQL

vertices_by_prop = all_vertices.group_by { |v| v[:property_id] }
exported_properties = []

properties.each do |prop|
  verts = vertices_by_prop.fetch(prop[:id], [])
  analysis = SigefEngine.analyze_property(prop, verts)

  issues_json = JSON.generate(analysis[:issues])
  psql_exec(<<~SQL)
    INSERT INTO validation_reports
      (property_id, area_m2, area_ha, area_alqueire_sp, perimeter_m, sigef_compliant, max_sigma_m, issues_json, memorial_text, generated_at)
    VALUES
      (#{prop[:id].to_i}, #{analysis[:area_m2]}, #{analysis[:area_ha]}, #{analysis[:area_alqueire_sp]}, #{analysis[:perimeter_m]}, #{analysis[:sigef_compliant]}, #{analysis[:max_sigma_m]}, #{sql_escape(issues_json)}, #{sql_escape(analysis[:memorial_text])}, CURRENT_TIMESTAMP)
    ON CONFLICT (property_id) DO UPDATE SET
      area_m2 = EXCLUDED.area_m2,
      area_ha = EXCLUDED.area_ha,
      area_alqueire_sp = EXCLUDED.area_alqueire_sp,
      perimeter_m = EXCLUDED.perimeter_m,
      sigef_compliant = EXCLUDED.sigef_compliant,
      max_sigma_m = EXCLUDED.max_sigma_m,
      issues_json = EXCLUDED.issues_json,
      memorial_text = EXCLUDED.memorial_text,
      generated_at = CURRENT_TIMESTAMP;
  SQL

  exported_properties << prop.merge(
    area_m2: analysis[:area_m2],
    area_ha: analysis[:area_ha],
    area_alqueire_sp: analysis[:area_alqueire_sp],
    perimeter_m: analysis[:perimeter_m],
    max_sigma_m: analysis[:max_sigma_m],
    sigef_compliant: analysis[:sigef_compliant],
    issues: analysis[:issues],
    vertices: analysis[:vertices],
    segments: analysis[:segments],
    memorial_text: analysis[:memorial_text]
  )
end

data_dir = File.expand_path('../_data', __dir__)
FileUtils.mkdir_p(data_dir)
File.write(File.join(data_dir, 'properties.json'), JSON.pretty_generate(exported_properties))

summary = {
  total_properties: exported_properties.size,
  compliant_count: exported_properties.count { |p| p[:sigef_compliant] },
  total_area_ha: exported_properties.sum { |p| p[:area_ha] }.round(4),
  total_vertices: exported_properties.sum { |p| p[:vertices].size },
  datum: 'SIRGAS 2000',
  synced_at: Time.now.utc.iso8601
}
File.write(File.join(data_dir, 'summary.json'), JSON.pretty_generate(summary))

puts "Sincronizacao concluida: #{exported_properties.size} imoveis processados e salvos em _data/properties.json e validation_reports."
