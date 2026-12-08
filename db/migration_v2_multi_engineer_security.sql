-- SIGEF Studio BR — Migração v2: Arquitetura Multi-Engenheiro, RBAC, Auditoria e Segurança (RLS)

CREATE TABLE IF NOT EXISTS organizations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  cnpj VARCHAR(24) UNIQUE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS engineers (
  id SERIAL PRIMARY KEY,
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(180) UNIQUE NOT NULL,
  crea_cau VARCHAR(60) NOT NULL,
  specialty VARCHAR(60) NOT NULL CHECK (specialty IN ('cartografia', 'agrimensura', 'civil', 'ambiental', 'geologia', 'saneamento')),
  role VARCHAR(30) NOT NULL DEFAULT 'engineer' CHECK (role IN ('admin', 'engineer', 'viewer')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS organization_id INTEGER REFERENCES organizations(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS engineering_calculations (
  id SERIAL PRIMARY KEY,
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  engineer_id INTEGER NOT NULL REFERENCES engineers(id) ON DELETE RESTRICT,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  discipline VARCHAR(40) NOT NULL CHECK (discipline IN ('terraplenagem', 'pavimentacao', 'construcao', 'hidrologia', 'saneamento', 'geologia')),
  inputs_json TEXT NOT NULL,
  results_json TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  organization_id INTEGER,
  engineer_id INTEGER,
  action VARCHAR(80) NOT NULL,
  target_table VARCHAR(80),
  details TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed organizacao e engenheiros multi-especialidade (idempotente)
INSERT INTO organizations (id, name, cnpj)
VALUES (1, 'GeoBrasil Engenharia Integrada Ltda.', '12.345.678/0001-90')
ON CONFLICT (cnpj) DO NOTHING;

UPDATE properties SET organization_id = 1 WHERE organization_id IS NULL;

INSERT INTO engineers (organization_id, full_name, email, crea_cau, specialty, role) VALUES
(1, 'Eng. Cart. Vitor de Brito', 'vitordebrito23@gmail.com', 'CREA-SP 5069123450', 'cartografia', 'admin'),
(1, 'Eng. Civil Mariana Costa', 'mariana.civil@geobrasil.eng.br', 'CREA-SP 5078891120', 'civil', 'engineer'),
(1, 'Eng. Amb. Lucas Andrade', 'lucas.amb@geobrasil.eng.br', 'CREA-MG 1902234410', 'ambiental', 'engineer'),
(1, 'Geól. Fernanda Lima', 'fernanda.geo@geobrasil.eng.br', 'CREA-RS 2201198830', 'geologia', 'engineer')
ON CONFLICT (email) DO NOTHING;

-- Role de menor privilegio para a aplicacao (sem SUPERUSER / CREATEDB)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sigef_app_user') THEN
    CREATE ROLE sigef_app_user LOGIN PASSWORD 'SigefApp!2026#Secure' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO sigef_app_user;
GRANT SELECT, INSERT, UPDATE ON properties, vertices, validation_reports, organizations, engineers, engineering_calculations, security_audit_logs TO sigef_app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sigef_app_user;

-- Row-Level Security (RLS) para isolamento por organizacao
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE engineering_calculations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS properties_org_isolation ON properties;
CREATE POLICY properties_org_isolation ON properties
  USING (
    current_setting('app.current_org_id', true) IS NULL
    OR current_setting('app.current_org_id', true) = ''
    OR organization_id = current_setting('app.current_org_id', true)::INTEGER
  );

DROP POLICY IF EXISTS calc_org_isolation ON engineering_calculations;
CREATE POLICY calc_org_isolation ON engineering_calculations
  USING (
    current_setting('app.current_org_id', true) IS NULL
    OR current_setting('app.current_org_id', true) = ''
    OR organization_id = current_setting('app.current_org_id', true)::INTEGER
  );
