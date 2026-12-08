# frozen_string_literal: true

require 'rake/testtask'

Rake::TestTask.new(:test) do |t|
  t.libs << 'test'
  t.test_files = FileList['test/test_*.rb']
end

Rake::TestTask.new(:spec) do |t|
  t.libs << 'spec'
  t.test_files = FileList['spec/*_spec.rb']
end

desc 'Sincroniza imoveis do PostgreSQL (geo_agrimensura_br) para Jekyll _data/'
task :sync do
  sh 'ruby bin/sigef_sync.rb'
end

task default: :test
