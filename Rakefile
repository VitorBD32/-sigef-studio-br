# frozen_string_literal: true

require 'rake/testtask'

Rake::TestTask.new(:test) do |t|
  t.libs << 'test'
  t.test_files = FileList['test/test_*.rb']
end

desc 'Sincroniza imoveis do PostgreSQL (geo_agrimensura_br) para Jekyll _data/'
task :sync do
  sh 'ruby bin/sigef_sync.rb'
end

task default: :test
