-- SIGEF Studio BR — Dados Iniciais (Imóveis Rurais Brasileiros - SIRGAS 2000)

TRUNCATE TABLE validation_reports, vertices, properties RESTART IDENTITY CASCADE;

INSERT INTO properties (slug, name, sncr_code, matricula, municipality, state_uf, owner_name, rt_name, rt_crea, datum, utm_zone, hemisphere) VALUES
('fazenda-santa-helena-sp', 'Fazenda Santa Helena', '624.081.019.442-0', 'Matrícula 18.492 — 1º CRI Ribeirão Preto', 'Ribeirão Preto', 'SP', 'Agropecuária Santa Helena Ltda.', 'Eng. Cart. Vitor de Brito', 'CREA-SP 5069123450', 'SIRGAS 2000', 23, 'S'),
('sitio-serra-dourada-go', 'Sítio Serra Dourada', '931.114.002.871-4', 'Matrícula 7.310 — CRI Goiânia', 'Goiânia', 'GO', 'Maria Clara Mendonça', 'Eng. Agrim. Rafael Nogueira', 'CREA-GO 1018452210', 'SIRGAS 2000', 22, 'S'),
('estancia-pampa-sul-rs', 'Estância Pampa Sul', '852.004.519.103-8', 'Matrícula 24.901 — CRI Bagé', 'Bagé', 'RS', 'Cooperativa Campos do Sul', 'Eng. Cart. Camila Ferreira', 'CREA-RS 2190441180', 'SIRGAS 2000', 21, 'S');

-- 1) Fazenda Santa Helena (Zona 23S - Ribeirão Preto/SP)
INSERT INTO vertices (property_id, seq_order, code, latitude, longitude, altitude, sigma_x, sigma_y, sigma_z, limit_type, confrontante) VALUES
(1, 1, 'B6A-M-0001', -21.170400, -47.810300, 542.10, 0.12, 0.14, 0.22, 'LA1', 'Fazenda Boa Vista (Mat. 12.104) e Estrada Municipal RP-04'),
(1, 2, 'B6A-M-0002', -21.170200, -47.804500, 545.80, 0.11, 0.13, 0.20, 'LA1', 'Fazenda Boa Vista (Mat. 12.104)'),
(1, 3, 'B6A-M-0003', -21.174800, -47.803900, 538.40, 0.18, 0.16, 0.28, 'LA1', 'Córrego das Pedras (Limite Natural)'),
(1, 4, 'B6A-P-0004', -21.175300, -47.809800, 534.90, 0.85, 0.92, 1.40, 'LN1', 'Córrego das Pedras e Sítio São João (Mat. 9.882)'),
(1, 5, 'B6A-M-0005', -21.172600, -47.811200, 540.00, 0.14, 0.12, 0.21, 'LA1', 'Estrada Municipal RP-04');

-- 2) Sítio Serra Dourada (Zona 22S - Goiânia/GO)
INSERT INTO vertices (property_id, seq_order, code, latitude, longitude, altitude, sigma_x, sigma_y, sigma_z, limit_type, confrontante) VALUES
(2, 1, 'G9C-M-0101', -16.680100, -49.255000, 748.20, 0.10, 0.11, 0.18, 'LA1', 'Rodovia GO-020 (Faixa de Domínio)'),
(2, 2, 'G9C-M-0102', -16.679500, -49.250800, 752.40, 0.13, 0.12, 0.19, 'LA1', 'Chácara Ipê Amarelo (Mat. 4.211)'),
(2, 3, 'G9C-M-0103', -16.683200, -49.250100, 744.10, 0.15, 0.14, 0.25, 'LA1', 'Fazenda Ouro Verde (Mat. 11.500)'),
(2, 4, 'G9C-M-0104', -16.683800, -49.254600, 741.60, 0.12, 0.13, 0.22, 'LA1', 'Fazenda Ouro Verde e Rodovia GO-020');

-- 3) Estância Pampa Sul (Zona 21S - Bagé/RS)
INSERT INTO vertices (property_id, seq_order, code, latitude, longitude, altitude, sigma_x, sigma_y, sigma_z, limit_type, confrontante) VALUES
(3, 1, 'R2P-M-0201', -31.330200, -54.105000, 212.50, 0.16, 0.15, 0.26, 'LA1', 'Estrada Vicinal Coxilha Alta'),
(3, 2, 'R2P-M-0202', -31.328900, -54.095500, 218.90, 0.14, 0.14, 0.24, 'LA1', 'Estância Santa Inês (Mat. 19.302)'),
(3, 3, 'R2P-P-0203', -31.336400, -54.094200, 205.30, 1.25, 1.18, 1.80, 'LN1', 'Arroio Piraí (Limite Natural)'),
(3, 4, 'R2P-M-0204', -31.337500, -54.104800, 208.70, 0.15, 0.17, 0.27, 'LA1', 'Campos da Serra Ltda. (Mat. 8.019)');
