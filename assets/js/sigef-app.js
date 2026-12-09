// SIGEF Studio BR — Motor Geodésico Client-Side (SIRGAS 2000 / GRS80 / INCRA-SIGEF)
(function () {
  const GRS80_A = 6378137.0;
  const GRS80_F = 1.0 / 298.257222101;
  const GRS80_E2 = GRS80_F * (2.0 - GRS80_F);
  const GRS80_EP2 = GRS80_E2 / (1.0 - GRS80_E2);
  const UTM_K0 = 0.9996;

  const TOLERANCES = {
    LA1: 0.50, LA2: 0.50, LA3: 0.50, LA4: 0.50, LA5: 0.50, LA6: 0.50, LA7: 0.50,
    LN1: 3.00, LN2: 3.00, LN3: 3.00, LN4: 3.00, LN5: 3.00, LN6: 3.00,
    LI1: 7.50
  };

  function geodeticToEcef(latDeg, lonDeg, h = 0) {
    const lat = degToRad(latDeg);
    const lon = degToRad(lonDeg);
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const N = GRS80_A / Math.sqrt(1 - GRS80_E2 * sinLat * sinLat);
    return {
      x: (N + h) * cosLat * Math.cos(lon),
      y: (N + h) * cosLat * Math.sin(lon),
      z: (N * (1 - GRS80_E2) + h) * sinLat
    };
  }

  function computeSglMetrics(vertices) {
    if (!vertices || vertices.length < 3) return { area_m2: 0, area_ha: 0, exceeds_50km: false };
    const n = vertices.length;
    const lat0 = vertices.reduce((a, v) => a + Number(v.latitude), 0) / n;
    const lon0 = vertices.reduce((a, v) => a + Number(v.longitude), 0) / n;
    const h0 = vertices.reduce((a, v) => a + Number(v.altitude || 0), 0) / n;
    const orig = geodeticToEcef(lat0, lon0, h0);
    const phi0 = degToRad(lat0);
    const lam0 = degToRad(lon0);
    const sinP = Math.sin(phi0), cosP = Math.cos(phi0);
    const sinL = Math.sin(lam0), cosL = Math.cos(lam0);

    const enu = vertices.map((v) => {
      const p = geodeticToEcef(Number(v.latitude), Number(v.longitude), Number(v.altitude || 0));
      const dx = p.x - orig.x, dy = p.y - orig.y, dz = p.z - orig.z;
      return {
        e: -sinL * dx + cosL * dy,
        n: -sinP * cosL * dx - sinP * sinL * dy + cosP * dz
      };
    });

    let sum = 0;
    for (let i = 0; i < n; i++) {
      const p1 = enu[i];
      const p2 = enu[(i + 1) % n];
      sum += p1.e * p2.n - p2.e * p1.n;
    }
    const spanE = Math.max(...enu.map((p) => p.e)) - Math.min(...enu.map((p) => p.e));
    const spanN = Math.max(...enu.map((p) => p.n)) - Math.min(...enu.map((p) => p.n));
    const areaM2 = Number((Math.abs(sum) / 2).toFixed(2));
    return {
      area_m2: areaM2,
      area_ha: Number((areaM2 / 10000).toFixed(4)),
      exceeds_50km: spanE > 50000 || spanN > 50000
    };
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeCsvCell(str) {
    const s = String(str ?? '');
    return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  }

  function degToRad(d) { return (d * Math.PI) / 180.0; }
  function radToDeg(r) { return (r * 180.0) / Math.PI; }

  function formatDms(val, isLat) {
    const hemi = isLat ? (val >= 0 ? 'N' : 'S') : (val >= 0 ? 'E' : 'W');
    const abs = Math.abs(val);
    const d = Math.floor(abs);
    const remM = (abs - d) * 60;
    const m = Math.floor(remM);
    const s = (remM - m) * 60;
    return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${s.toFixed(2).padStart(5, '0')}"${hemi}`;
  }

  function formatAzimuthDms(az) {
    const norm = ((az % 360) + 360) % 360;
    const d = Math.floor(norm);
    const remM = (norm - d) * 60;
    const m = Math.floor(remM);
    const s = (remM - m) * 60;
    return `${String(d).padStart(3, '0')}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"`;
  }

  function latLonToUtm(latDeg, lonDeg, forcedZone) {
    const zone = forcedZone || Math.floor((lonDeg + 180) / 6) + 1;
    const lat = degToRad(latDeg);
    const lon = degToRad(lonDeg);
    const lon0 = degToRad((zone - 1) * 6 - 180 + 3);

    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const tanLat = Math.tan(lat);

    const N = GRS80_A / Math.sqrt(1 - GRS80_E2 * sinLat * sinLat);
    const T = tanLat * tanLat;
    const C = GRS80_EP2 * cosLat * cosLat;
    const A = cosLat * (lon - lon0);

    const e4 = GRS80_E2 * GRS80_E2;
    const e6 = e4 * GRS80_E2;
    const M = GRS80_A * (
      (1 - GRS80_E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * lat -
      (3 * GRS80_E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * lat) +
      (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * lat) -
      (35 * e6 / 3072) * Math.sin(6 * lat)
    );

    const easting = UTM_K0 * N * (
      A +
      ((1 - T + C) * Math.pow(A, 3)) / 6 +
      ((5 - 18 * T + T * T + 72 * C - 58 * GRS80_EP2) * Math.pow(A, 5)) / 120
    ) + 500000;

    let northing = UTM_K0 * (
      M + N * tanLat * (
        (A * A) / 2 +
        ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
        ((61 - 58 * T + T * T + 600 * C - 330 * GRS80_EP2) * Math.pow(A, 6)) / 720
      )
    );
    if (latDeg < 0) northing += 10000000;

    return {
      easting: Number(easting.toFixed(3)),
      northing: Number(northing.toFixed(3)),
      zone
    };
  }

  function utmToLatLon(easting, northing, zone = 23, hemisphere = 'S') {
    const x = Number(easting) - 500000.0;
    let y = Number(northing);
    if (String(hemisphere).toUpperCase() === 'S') y -= 10000000.0;

    const e1 = (1 - Math.sqrt(1 - GRS80_E2)) / (1 + Math.sqrt(1 - GRS80_E2));
    const M = y / UTM_K0;
    const mu = M / (GRS80_A * (1 - GRS80_E2 / 4 - (3 * GRS80_E2 * GRS80_E2) / 64 - (5 * Math.pow(GRS80_E2, 3)) / 256));
    const phi1 = mu
      + ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu)
      + ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu)
      + ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu)
      + ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

    const sinP = Math.sin(phi1);
    const cosP = Math.cos(phi1);
    const tanP = Math.tan(phi1);
    const N1 = GRS80_A / Math.sqrt(1 - GRS80_E2 * sinP * sinP);
    const T1 = tanP * tanP;
    const C1 = GRS80_EP2 * cosP * cosP;
    const R1 = (GRS80_A * (1 - GRS80_E2)) / Math.pow(1 - GRS80_E2 * sinP * sinP, 1.5);
    const D = x / (N1 * UTM_K0);

    const latRad = phi1 - ((N1 * tanP) / R1) * (
      (D * D) / 2
      - ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * GRS80_EP2) * Math.pow(D, 4)) / 24
      + ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * GRS80_EP2 - 3 * C1 * C1) * Math.pow(D, 6)) / 720
    );
    const lon0 = degToRad((Number(zone) - 1) * 6 - 180 + 3);
    const lonRad = lon0 + (
      D
      - ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6
      + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * GRS80_EP2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120
    ) / cosP;

    return {
      latitude: Number(radToDeg(latRad).toFixed(7)),
      longitude: Number(radToDeg(lonRad).toFixed(7))
    };
  }

  function parseFieldEquipmentFile(filename, text, utmZone) {
    const lower = filename.toLowerCase();
    const vertices = [];

    // 1. Leica GSI (Estacao Total)
    if (lower.endsWith('.gsi')) {
      text.split(/\r?\n/).forEach((line) => {
        const codeM = line.match(/11\d{4}[+-]([0-9A-Za-z]+)/);
        const eM = line.match(/81\.\.\d{2}([+-]\d+)/);
        const nM = line.match(/82\.\.\d{2}([+-]\d+)/);
        const zM = line.match(/83\.\.\d{2}([+-]\d+)/);
        if (!eM || !nM) return;
        const ll = utmToLatLon(parseFloat(eM[1]) / 1000, parseFloat(nM[1]) / 1000, utmZone, 'S');
        vertices.push({
          seq_order: vertices.length + 1,
          code: codeM ? codeM[1].replace(/^0+/, '') || `ET-${vertices.length + 1}` : `ET-${vertices.length + 1}`,
          latitude: ll.latitude,
          longitude: ll.longitude,
          altitude: zM ? Number((parseFloat(zM[1]) / 1000).toFixed(3)) : 0,
          sigma_x: 0.02, sigma_y: 0.02, limit_type: 'LA1',
          confrontante: 'Estação Total (Leica GSI — Local)'
        });
      });
      return vertices;
    }

    // 2. KML (Drone / DJI / Pix4D / Google Earth)
    if (lower.endsWith('.kml')) {
      const m = text.match(/<coordinates>([\s\S]*?)<\/coordinates>/i);
      if (m) {
        const pts = m[1].trim().split(/\s+/).map((tok) => {
          const [lon, lat, alt] = tok.split(',').map(Number);
          return (!Number.isNaN(lat) && !Number.isNaN(lon)) ? { lat, lon, alt: Number(alt || 0) } : null;
        }).filter(Boolean);
        if (pts.length > 3 && pts[0].lat === pts[pts.length - 1].lat && pts[0].lon === pts[pts.length - 1].lon) pts.pop();
        pts.forEach((p, idx) => {
          vertices.push({
            seq_order: idx + 1,
            code: `DR-${String(idx + 1).padStart(4, '0')}`,
            latitude: Number(p.lat.toFixed(7)),
            longitude: Number(p.lon.toFixed(7)),
            altitude: Number(p.alt.toFixed(2)),
            sigma_x: 0.08, sigma_y: 0.08, limit_type: 'LA1',
            confrontante: 'Levantamento Drone/VANT (KML — Local)'
          });
        });
      }
      return vertices;
    }

    // 3. GPX (GNSS RTK / Drone Track)
    if (lower.endsWith('.gpx')) {
      const regex = /lat="([-0-9.]+)"\s+lon="([-0-9.]+)"[^>]*>(?:[\s\S]*?<ele>([-0-9.]+)<\/ele>)?/gi;
      let match;
      while ((match = regex.exec(text)) !== null) {
        vertices.push({
          seq_order: vertices.length + 1,
          code: `GNSS-${String(vertices.length + 1).padStart(4, '0')}`,
          latitude: Number(parseFloat(match[1]).toFixed(7)),
          longitude: Number(parseFloat(match[2]).toFixed(7)),
          altitude: match[3] ? Number(parseFloat(match[3]).toFixed(2)) : 0,
          sigma_x: 0.05, sigma_y: 0.05, limit_type: 'LA1',
          confrontante: 'Levantamento GNSS/Drone (GPX — Local)'
        });
      }
      return vertices;
    }

    // 4. GeoJSON (WebODM / QGIS / DroneDeploy)
    if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
      try {
        const gj = JSON.parse(text);
        const feat = gj.type === 'FeatureCollection' ? gj.features[0] : (gj.type === 'Feature' ? gj : { geometry: gj });
        const geom = feat && feat.geometry;
        let ring = [];
        if (geom && geom.type === 'Polygon') ring = geom.coordinates[0] || [];
        else if (geom && geom.type === 'MultiPolygon') ring = (geom.coordinates[0] && geom.coordinates[0][0]) || [];
        if (ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring = ring.slice(0, -1);
        ring.forEach((c, idx) => {
          vertices.push({
            seq_order: idx + 1,
            code: `GJ-${String(idx + 1).padStart(4, '0')}`,
            latitude: Number(Number(c[1]).toFixed(7)),
            longitude: Number(Number(c[0]).toFixed(7)),
            altitude: Number(Number(c[2] || 0).toFixed(2)),
            sigma_x: 0.08, sigma_y: 0.08, limit_type: 'LA1',
            confrontante: 'GeoJSON Drone/GIS (Local)'
          });
        });
      } catch (_e) { /* invalid json */ }
      return vertices;
    }

    // 5. XYZ / PTS / TXT / CSV de Estacao Total (detecta automaticamente UTM E/N vs Lat/Lon)
    text.split(/\r?\n/).forEach((line) => {
      const clean = line.trim();
      if (!clean) return;
      const parts = clean.split(/[;,\t\s]+/).map((s) => s.replace(/^"|"$/g, ''));
      if (parts.length < 3) return;
      let code = parts[0];
      let v1 = parseFloat(parts[1]);
      let v2 = parseFloat(parts[2]);
      let alt = parseFloat(parts[3] || '0');
      if (Number.isNaN(v1) || Number.isNaN(v2)) return;

      let lat, lon;
      if (Math.abs(v1) > 180 || Math.abs(v2) > 180) {
        // Coordenadas UTM (Easting ~ 160k..840k, Northing ~ 0..10M)
        const easting = v1 < 1000000 ? v1 : v2;
        const northing = v1 < 1000000 ? v2 : v1;
        const ll = utmToLatLon(easting, northing, utmZone, 'S');
        lat = ll.latitude;
        lon = ll.longitude;
      } else {
        lat = v1;
        lon = v2;
      }
      if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        vertices.push({
          seq_order: vertices.length + 1,
          code: code || `ET-${vertices.length + 1}`,
          latitude: Number(lat.toFixed(7)),
          longitude: Number(lon.toFixed(7)),
          altitude: Number.isNaN(alt) ? 0 : Number(alt.toFixed(3)),
          sigma_x: 0.03, sigma_y: 0.03, limit_type: 'LA1',
          confrontante: 'Estação Total / Drone (Local)'
        });
      }
    });
    return vertices;
  }

  function analyzeProperty(prop, rawVertices) {
    const zone = Number(prop.utm_zone) || 23;
    const vertices = rawVertices.map((v, idx) => {
      const lat = Number(v.latitude);
      const lon = Number(v.longitude);
      const utm = latLonToUtm(lat, lon, zone);
      const sx = Number(v.sigma_x || 0.15);
      const sy = Number(v.sigma_y || 0.15);
      const sigmaH = Number(Math.hypot(sx, sy).toFixed(3));
      const limitType = (v.limit_type || 'LA1').toUpperCase();
      const maxTol = TOLERANCES[limitType] || 0.50;
      return {
        ...v,
        seq_order: v.seq_order || idx + 1,
        latitude: lat,
        longitude: lon,
        altitude: Number(v.altitude || 0),
        easting: utm.easting,
        northing: utm.northing,
        sigma_x: sx,
        sigma_y: sy,
        sigma_h: sigmaH,
        limit_type: limitType,
        max_tolerance_m: maxTol,
        within_tolerance: sigmaH <= maxTol,
        lat_dms: formatDms(lat, true),
        lon_dms: formatDms(lon, false)
      };
    });

    const segments = vertices.map((v1, i) => {
      const v2 = vertices[(i + 1) % vertices.length];
      const de = v2.easting - v1.easting;
      const dn = v2.northing - v1.northing;
      const dist = Math.hypot(de, dn);
      const az = ((radToDeg(Math.atan2(de, dn)) % 360) + 360) % 360;
      return {
        from_code: v1.code,
        to_code: v2.code,
        distance_m: Number(dist.toFixed(2)),
        azimuth_deg: Number(az.toFixed(4)),
        azimuth_dms: formatAzimuthDms(az),
        limit_type: v1.limit_type,
        confrontante: v1.confrontante || 'Confrontante não informado'
      };
    });

    let sum = 0;
    for (let i = 0; i < vertices.length; i++) {
      const v1 = vertices[i];
      const v2 = vertices[(i + 1) % vertices.length];
      sum += v1.easting * v2.northing - v2.easting * v1.northing;
    }
    const areaM2 = vertices.length >= 3 ? Number((Math.abs(sum) / 2).toFixed(2)) : 0;
    const areaHa = Number((areaM2 / 10000).toFixed(4));
    const areaAlq = Number((areaM2 / 24200).toFixed(4));
    const perimeterM = Number(segments.reduce((acc, s) => acc + s.distance_m, 0).toFixed(2));

    const issues = [];
    if (vertices.length < 3) issues.push('Polígono exige no mínimo 3 vértices.');
    vertices.forEach((v) => {
      if (!v.within_tolerance) {
        issues.push(`Vértice ${v.code} excede tolerância ${v.limit_type} (${v.sigma_h}m > ${v.max_tolerance_m}m).`);
      }
    });

    const memorialLines = [];
    if (vertices.length > 0) {
      const first = vertices[0];
      memorialLines.push(
        `MEMORIAL DESCRITIVO — GEORREFERENCIAMENTO DE IMÓVEL RURAL (INCRA / SIGEF)\n` +
        `Imóvel: ${prop.name} | SNCR: ${prop.sncr_code}\n` +
        `Matrícula: ${prop.matricula}\n` +
        `Município/UF: ${prop.municipality}/${prop.state_uf}\n` +
        `Proprietário(a): ${prop.owner_name}\n` +
        `Responsável Técnico: ${prop.rt_name} (${prop.rt_crea})\n` +
        `Sistema Geodésico: ${prop.datum || 'SIRGAS 2000'} | Projeção UTM Fuso ${zone}${prop.hemisphere || 'S'}\n` +
        `Área Total: ${areaHa.toFixed(4)} ha (${areaM2.toFixed(2)} m²) | Perímetro: ${perimeterM.toFixed(2)} m\n`
      );
      let desc = `Inicia-se a descrição deste perímetro no vértice ${first.code}, de coordenadas N ${first.northing.toFixed(3)} m e E ${first.easting.toFixed(3)} m (Lat ${first.lat_dms}, Lon ${first.lon_dms}, Alt ${first.altitude.toFixed(2)} m);`;
      segments.forEach((seg, idx) => {
        const dest = vertices[(idx + 1) % vertices.length];
        const conn = idx === segments.length - 1 ? 'fechando assim o perímetro no vértice inicial' : 'até o vértice';
        desc += ` deste, segue confrontando com ${seg.confrontante}, com azimute plano de ${seg.azimuth_dms} e distância de ${seg.distance_m.toFixed(2)} m, ${conn} ${dest.code} (N ${dest.northing.toFixed(3)} m, E ${dest.easting.toFixed(3)} m);`;
      });
      desc += ' Todas as coordenadas aqui descritas encontram-se georreferenciadas ao Sistema Geodésico Brasileiro (SIRGAS 2000).';
      memorialLines.push(desc);
    }

    return {
      ...prop,
      vertices,
      segments,
      area_m2: areaM2,
      area_ha: areaHa,
      area_alqueire_sp: areaAlq,
      perimeter_m: perimeterM,
      sigef_compliant: issues.length === 0,
      issues,
      memorial_text: memorialLines.join('\n')
    };
  }

  const I18N = {
    pt: {
      brand_sub: 'Engenharia Cartográfica e de Agrimensura · SIRGAS 2000 · INCRA/SIGEF',
      kpi_props: 'Imóveis no Banco (PostgreSQL)',
      kpi_compliant: 'Conformes INCRA/SIGEF',
      kpi_area: 'Área Total Georreferenciada',
      kpi_vertices: 'Vértices Auditados (SIRGAS 2000)',
      sec_props: 'Imóveis Rurais (PostgreSQL)',
      sec_sim: 'Simulador / Importador CSV e Excel',
      sim_hint: 'Importe uma planilha .csv ou .xlsx, ou edite os vértices abaixo no formato:',
      btn_upload: '📂 Importar .CSV ou .XLSX',
      lbl_prop_name: 'Nome do Imóvel',
      lbl_utm_zone: 'Fuso UTM (Brasil: 18–25)',
      btn_calc: 'Calcular UTM, Área & Validar SIGEF',
      m_area_sgl: 'Área Oficial SGL (NTGIR 3ª)',
      m_area_ha: 'Área UTM',
      m_area_km2: 'Área em km²',
      m_area_alq: 'Área (Alqueire SP)',
      m_perim: 'Perímetro',
      m_score: 'Nota Pré-SIGEF',
      m_status: 'Status INCRA/SIGEF',
      lbl_area_unit: 'Unidade de Medida da Área',
      sec_adv: 'Auditoria Geodésica & Ambiental Avançada (NBR 13.133 · Código Florestal)',
      lbl_biome: 'Bioma (Reserva Legal — Lei 12.651/2012)',
      lbl_mf: 'Módulo Fiscal do Município (ha)',
      adv_k: 'Fator Combinado UTM (k·kh)',
      adv_ppm: 'Deformação Linear (Estação Total)',
      adv_topo: 'Topologia & Sentido INCRA',
      adv_rl: 'Reserva Legal Mínima',
      adv_mf: 'Enquadramento (Módulos Fiscais)',
      sec_table: 'Planilha de Vértices, Azimutes e Tolerâncias (GRS80 / SIRGAS 2000)',
      th_v: 'Vértice', th_e: 'Este (E)', th_n: 'Norte (N)', th_alt: 'Alt',
      th_prec: 'Precisão (σh)', th_az: 'Azimute', th_dist: 'Distância', th_conf: 'Confrontante',
      sec_mem: 'Memorial Descritivo Automático',
      btn_copy: 'Copiar Memorial', btn_txt: 'Baixar .TXT', btn_csv: 'Planilha SIGEF .CSV', btn_geojson: 'Exportar GeoJSON',
      status_ok: 'APROVADO INCRA/SIGEF', status_err: 'PENDÊNCIA DE PRECISÃO',
      topo_self: 'AUTO-INTERSEÇÃO', topo_cw: 'OK · SENTIDO HORÁRIO', topo_ccw: 'ANTI-HORÁRIO (INVERTER)',
      mf_small: 'Pequena (≤ 4 MF)', mf_med: 'Média (4–15 MF)', mf_large: 'Grande (> 15 MF)',
      sec_multi: 'Suíte Multi-Engenharia (Civil · Ambiental · Hidrologia · Saneamento · Geologia)',
      tab_earthwork: 'Topografia (Corte/Aterro)', tab_pavement: 'Pavimentação (DNIT)', tab_civil: 'Construção Civil',
      tab_hydro: 'Hidrologia', tab_sanitation: 'Saneamento', tab_geology: 'Geologia/Geotecnia',
      lbl_grade: 'Cota de Projeto / Greide (m)', lbl_swell: 'Fator de Empolamento',
      out_cut: 'Volume de Corte', out_fill: 'Volume de Aterro', out_balance: 'Saldo (c/ Empolamento)',
      lbl_n: 'Tráfego Equivalente (Número N)', lbl_cbr: 'CBR do Subleito (%)',
      out_pav_total: 'Espessura Total (DNER)', out_pav_surf: 'Revestimento CBUQ', out_pav_base: 'Base Granular / Sub-base',
      lbl_occ: 'Taxa de Ocupação (0.01–0.90)', lbl_floors: 'Pavimentos',
      out_built: 'Área Construída Estimada', out_concrete: 'Concreto Estrutural', out_steel: 'Aço Estimado (CA-50)',
      lbl_runoff: 'Coeficiente de Escoamento (C)', lbl_rain: 'Intensidade Chuva (mm/h)',
      out_q_m3: 'Vazão de Pico (Método Racional)', out_q_l: 'Vazão em Litros/seg',
      lbl_pop: 'População Atendida (hab)', lbl_slope: 'Declividade da Rede (m/m)',
      out_san_q: 'Vazão de Projeto (Esgoto)', out_san_dn: 'Diâmetro Comercial (Manning)',
      out_geo_slope: 'Declividade Máxima (Vértices)', out_geo_risk: 'Risco Geotécnico (NBR 11682)',
      map_drag_lbl: 'Arrastar vértices no mapa (atualiza Lat/Lon e todos os cálculos)',
      btn_draw: '✏️ Desenhar Nova Área', btn_undo: '↩ Desfazer Ponto', btn_finish: '✓ Concluir Área',
      sec_doctoral: 'Inundação, Solos (Plantio & Fundações) e Engenharia de Petróleo / Pós-Graduação',
      dtab_flood: '🌊 Análise de Inundação (2D/3D)', dtab_soil: '🌱 Solo: Plantio & Fundações', dtab_petro: '🛢️ Petróleo & Geomecânica (PhD)',
      lbl_flood_wl: "Cota de Cheia / Nível d'Água (m)", lbl_flood_rain: 'Chuva Extrema (mm)', lbl_flood_cn: 'Curve Number (SCS-CN: 30–98)',
      lbl_flood_3d: 'Exibir lâmina de inundação no Mapa e no Visualizador 3D',
      out_flood_area: 'Área / Fração Inundada', out_flood_depth: 'Lâmina Máx. & Volume', out_flood_scs: 'Escoamento SCS-CN', out_flood_risk: 'Risco de Inundação',
      lbl_soil_type: 'Textura / Característica do Solo', lbl_soil_moist: 'Umidade do Solo (%)', lbl_soil_ph: 'pH do Solo (H₂O)', lbl_soil_v1: 'Saturação por Bases V₁ (%)', lbl_soil_spt: 'Sondagem N_SPT (golpes)',
      out_soil_bear: 'Tensão Admissível (σ_adm)', out_soil_found: 'Fundação & Liquefação', out_soil_lime: 'Calagem & Água Disponível (CAD)', out_soil_crops: 'Aptidão de Plantio',
      lbl_petro_h: 'Espessura Net Pay h (m)', lbl_petro_phi: 'Porosidade Efetiva φ (%)', lbl_petro_k: 'Permeabilidade k (mD)', lbl_petro_sw: 'Saturação de Água Sw (%)', lbl_petro_depth: 'Profundidade Reservatório (m)',
      out_petro_ooip: 'Volume Original — OOIP (SPE)', out_petro_pi: 'Índice Produtividade Darcy (J)', out_petro_pp: 'Pressão de Poros (P_p)', out_petro_frac: 'Gradiente Fratura (Hubbert-Willis)',
      sec_weather: '🌦️ Clima em Tempo Real (Impacto em Hidrologia, Inundação, Obra, VANT e Agronomia)',
      lgpd_title: '🔒 Aviso de Privacidade e Consentimento (LGPD — Lei nº 13.709/2018)',
      lgpd_intro: 'Antes de acessar o GPS do seu dispositivo, informamos de forma transparente como sua localização será utilizada:',
      lgpd_p1: 'Finalidade específica (Art. 6º, I): centralizar o mapa no seu local de trabalho, identificar o município e obter o clima local para os cálculos de engenharia e agronomia.',
      lgpd_p2: 'Processamento Local-First (Minimização): sua posição GPS não é salva em banco de dados nem usada para rastreamento.',
      lgpd_p3: 'Controle e Revogação (Art. 8º, §5º): o uso é opcional e você pode revogar o consentimento a qualquer momento.',
      lgpd_remember: 'Manter consentimento apenas durante esta sessão do navegador',
      lgpd_deny: 'Recusar (Usar sem GPS)',
      lgpd_accept: '✅ Autorizar Localização (LGPD)'
    },
    en: {
      brand_sub: 'Cartographic & Surveying Engineering · SIRGAS 2000 · INCRA/SIGEF',
      kpi_props: 'Properties in Database (PostgreSQL)',
      kpi_compliant: 'INCRA/SIGEF Compliant',
      kpi_area: 'Total Georeferenced Area',
      kpi_vertices: 'Audited Vertices (SIRGAS 2000)',
      sec_props: 'Rural Properties (PostgreSQL)',
      sec_sim: 'CSV & Excel Simulator / Importer',
      sim_hint: 'Import a .csv or .xlsx spreadsheet, or edit vertices below in format:',
      btn_upload: '📂 Import .CSV or .XLSX',
      lbl_prop_name: 'Property Name',
      lbl_utm_zone: 'UTM Zone (Brazil: 18–25)',
      btn_calc: 'Compute UTM, Area & Validate SIGEF',
      m_area_sgl: 'Official SGL Area (NTGIR 3rd)',
      m_area_ha: 'UTM Area',
      m_area_km2: 'Area in km²',
      m_area_alq: 'Area (Alqueire SP)',
      m_perim: 'Perimeter',
      m_score: 'Pre-SIGEF Score',
      m_status: 'INCRA/SIGEF Status',
      lbl_area_unit: 'Area Measurement Unit',
      sec_adv: 'Advanced Geodetic & Environmental Audit (NBR 13.133 · Forest Code)',
      lbl_biome: 'Biome (Legal Reserve — Law 12.651/2012)',
      lbl_mf: 'Municipal Fiscal Module (ha)',
      adv_k: 'Combined UTM Scale Factor (k·kh)',
      adv_ppm: 'Linear Distortion (Total Station)',
      adv_topo: 'Topology & INCRA Winding',
      adv_rl: 'Minimum Legal Reserve',
      adv_mf: 'Land Size (Fiscal Modules)',
      sec_table: 'Vertices, Azimuths & Tolerances Table (GRS80 / SIRGAS 2000)',
      th_v: 'Vertex', th_e: 'Easting (E)', th_n: 'Northing (N)', th_alt: 'Elev',
      th_prec: 'Accuracy (σh)', th_az: 'Azimuth', th_dist: 'Distance', th_conf: 'Neighbor / Boundary',
      sec_mem: 'Automated Technical Memorial',
      btn_copy: 'Copy Memorial', btn_txt: 'Download .TXT', btn_csv: 'SIGEF Sheet .CSV', btn_geojson: 'Export GeoJSON',
      status_ok: 'INCRA/SIGEF APPROVED', status_err: 'ACCURACY ISSUE',
      topo_self: 'SELF-INTERSECTION', topo_cw: 'OK · CLOCKWISE', topo_ccw: 'COUNTER-CLOCKWISE (REVERSE)',
      mf_small: 'Small (≤ 4 FM)', mf_med: 'Medium (4–15 FM)', mf_large: 'Large (> 15 FM)',
      sec_multi: 'Multi-Engineering Suite (Civil · Environmental · Hydrology · Sanitation · Geology)',
      tab_earthwork: 'Topography (Cut/Fill)', tab_pavement: 'Pavement (DNIT)', tab_civil: 'Civil Construction',
      tab_hydro: 'Hydrology', tab_sanitation: 'Sanitation', tab_geology: 'Geology/Geotechnics',
      lbl_grade: 'Target Design Grade (m)', lbl_swell: 'Swell Factor',
      out_cut: 'Cut Volume', out_fill: 'Fill Volume', out_balance: 'Net Balance (Swelled)',
      lbl_n: 'Equivalent Traffic (N)', lbl_cbr: 'Subgrade CBR (%)',
      out_pav_total: 'Total Thickness (DNER)', out_pav_surf: 'Asphalt Surface', out_pav_base: 'Base / Sub-base',
      lbl_occ: 'Occupancy Rate (0.01–0.90)', lbl_floors: 'Floors',
      out_built: 'Estimated Built Area', out_concrete: 'Structural Concrete', out_steel: 'Estimated Steel (Rebar)',
      lbl_runoff: 'Runoff Coefficient (C)', lbl_rain: 'Rainfall Intensity (mm/h)',
      out_q_m3: 'Peak Flow (Rational Method)', out_q_l: 'Peak Flow (Liters/sec)',
      lbl_pop: 'Population Served', lbl_slope: 'Sewer Slope (m/m)',
      out_san_q: 'Design Flow (Sewage)', out_san_dn: 'Commercial Pipe (Manning)',
      out_geo_slope: 'Max Slope (Vertices)', out_geo_risk: 'Geotechnical Risk (NBR 11682)',
      map_drag_lbl: 'Drag vertices on map (updates Lat/Lon and all calculations)',
      btn_draw: '✏️ Draw New Area', btn_undo: '↩ Undo Point', btn_finish: '✓ Finish Area',
      sec_doctoral: 'Flood Analysis, Soil (Agronomy & Foundations) & Petroleum Engineering / PhD',
      dtab_flood: '🌊 Flood Analysis (2D/3D)', dtab_soil: '🌱 Soil: Agronomy & Foundations', dtab_petro: '🛢️ Petroleum & Geomechanics (PhD)',
      lbl_flood_wl: 'Flood Water Elevation (m)', lbl_flood_rain: 'Extreme Rainfall (mm)', lbl_flood_cn: 'Curve Number (SCS-CN: 30–98)',
      lbl_flood_3d: 'Display flood water plane on Map and 3D Viewer',
      out_flood_area: 'Flooded Area / Fraction', out_flood_depth: 'Max Depth & Volume', out_flood_scs: 'SCS-CN Runoff', out_flood_risk: 'Flood Risk',
      lbl_soil_type: 'Soil Texture / Type', lbl_soil_moist: 'Soil Moisture (%)', lbl_soil_ph: 'Soil pH (H₂O)', lbl_soil_v1: 'Base Saturation V₁ (%)', lbl_soil_spt: 'SPT Blow Count (N_SPT)',
      out_soil_bear: 'Allowable Bearing (σ_adm)', out_soil_found: 'Foundation & Liquefaction', out_soil_lime: 'Liming & Water Holding (AWC)', out_soil_crops: 'Recommended Crops',
      lbl_petro_h: 'Net Pay Thickness h (m)', lbl_petro_phi: 'Effective Porosity φ (%)', lbl_petro_k: 'Permeability k (mD)', lbl_petro_sw: 'Water Saturation Sw (%)', lbl_petro_depth: 'Reservoir Depth (m)',
      out_petro_ooip: 'Original Oil In Place — OOIP', out_petro_pi: 'Darcy Productivity Index (J)', out_petro_pp: 'Pore Pressure (P_p)', out_petro_frac: 'Fracture Gradient (Hubbert-Willis)',
      sec_weather: '🌦️ Real-Time Weather (Hydrology, Flood, Construction, Drone & Agronomy Impact)',
      lgpd_title: '🔒 Privacy Notice & Location Consent (LGPD — Law 13.709/2018)',
      lgpd_intro: 'Before accessing your device GPS, here is transparently how your location will be used:',
      lgpd_p1: 'Specific Purpose: center the map on your job site, identify the municipality, and fetch local weather for engineering calculations.',
      lgpd_p2: 'Local-First Processing: your GPS coordinates are never saved to any database or used for tracking.',
      lgpd_p3: 'Control & Revocation: GPS access is completely optional and can be revoked anytime in 1 click.',
      lgpd_remember: 'Remember consent only for this browser session',
      lgpd_deny: 'Decline (Continue without GPS)',
      lgpd_accept: '✅ Authorize Location (LGPD)'
    },
    es: {
      brand_sub: 'Ingeniería Cartográfica y Agrimensura · SIRGAS 2000 · INCRA/SIGEF',
      kpi_props: 'Inmuebles en Base (PostgreSQL)',
      kpi_compliant: 'Conformes INCRA/SIGEF',
      kpi_area: 'Área Total Georreferenciada',
      kpi_vertices: 'Vértices Auditados (SIRGAS 2000)',
      sec_props: 'Inmuebles Rurales (PostgreSQL)',
      sec_sim: 'Simulador / Importador CSV y Excel',
      sim_hint: 'Importe una hoja .csv o .xlsx, o edite los vértices abajo en formato:',
      btn_upload: '📂 Importar .CSV o .XLSX',
      lbl_prop_name: 'Nombre del Inmueble',
      lbl_utm_zone: 'Huso UTM (Brasil: 18–25)',
      btn_calc: 'Calcular UTM, Área y Validar SIGEF',
      m_area_sgl: 'Área Oficial SGL (NTGIR 3ª)',
      m_area_ha: 'Área UTM',
      m_area_km2: 'Área en km²',
      m_area_alq: 'Área (Alqueire SP)',
      m_perim: 'Perímetro',
      m_score: 'Nota Pre-SIGEF',
      m_status: 'Estado INCRA/SIGEF',
      lbl_area_unit: 'Unidad de Medida de Área',
      sec_adv: 'Auditoría Geodésica y Ambiental Avanzada (NBR 13.133 · Código Forestal)',
      lbl_biome: 'Bioma (Reserva Legal — Ley 12.651/2012)',
      lbl_mf: 'Módulo Fiscal Municipal (ha)',
      adv_k: 'Factor Combinado UTM (k·kh)',
      adv_ppm: 'Deformación Lineal (Estación Total)',
      adv_topo: 'Topología y Sentido INCRA',
      adv_rl: 'Reserva Legal Mínima',
      adv_mf: 'Clasificación (Módulos Fiscales)',
      sec_table: 'Tabla de Vértices, Acimutes y Tolerancias (GRS80 / SIRGAS 2000)',
      th_v: 'Vértice', th_e: 'Este (E)', th_n: 'Norte (N)', th_alt: 'Alt',
      th_prec: 'Precisión (σh)', th_az: 'Acimut', th_dist: 'Distancia', th_conf: 'Colindante',
      sec_mem: 'Memoria Descriptiva Automática',
      btn_copy: 'Copiar Memoria', btn_txt: 'Descargar .TXT', btn_csv: 'Planilla SIGEF .CSV', btn_geojson: 'Exportar GeoJSON',
      status_ok: 'APROBADO INCRA/SIGEF', status_err: 'ERROR DE PRECISIÓN',
      topo_self: 'AUTO-INTERSECCIÓN', topo_cw: 'OK · SENTIDO HORARIO', topo_ccw: 'ANTIHORARIO (INVERTIR)',
      mf_small: 'Pequeña (≤ 4 MF)', mf_med: 'Media (4–15 MF)', mf_large: 'Grande (> 15 MF)',
      sec_multi: 'Suite Multi-Ingeniería (Civil · Ambiental · Hidrología · Saneamiento · Geología)',
      tab_earthwork: 'Topografía (Corte/Relleno)', tab_pavement: 'Pavimentación (DNIT)', tab_civil: 'Construcción Civil',
      tab_hydro: 'Hidrología', tab_sanitation: 'Saneamiento', tab_geology: 'Geología/Geotecnia',
      lbl_grade: 'Cota de Proyecto (m)', lbl_swell: 'Factor de Esponjamiento',
      out_cut: 'Volumen de Corte', out_fill: 'Volumen de Relleno', out_balance: 'Saldo (Esponjado)',
      lbl_n: 'Tráfico Equivalente (N)', lbl_cbr: 'CBR Subrasante (%)',
      out_pav_total: 'Espesor Total (DNER)', out_pav_surf: 'Carpeta Asfáltica', out_pav_base: 'Base / Sub-base',
      lbl_occ: 'Tasa de Ocupación (0.01–0.90)', lbl_floors: 'Pisos',
      out_built: 'Área Construida Estimada', out_concrete: 'Hormigón Estructural', out_steel: 'Acero Estimado',
      lbl_runoff: 'Coeficiente Escorrentía (C)', lbl_rain: 'Intensidad Lluvia (mm/h)',
      out_q_m3: 'Caudal Pico (Método Racional)', out_q_l: 'Caudal (Litros/seg)',
      lbl_pop: 'Población Servida', lbl_slope: 'Pendiente Colector (m/m)',
      out_san_q: 'Caudal de Diseño', out_san_dn: 'Diámetro Comercial (Manning)',
      out_geo_slope: 'Pendiente Máxima (Vértices)', out_geo_risk: 'Riesgo Geotécnico (NBR 11682)',
      map_drag_lbl: 'Arrastrar vértices en el mapa (actualiza Lat/Lon y cálculos)',
      btn_draw: '✏️ Dibujar Nueva Área', btn_undo: '↩ Deshacer Punto', btn_finish: '✓ Finalizar Área',
      sec_doctoral: 'Inundación, Suelos (Cultivo y Cimentaciones) e Ingeniería Petrolera / Doctorado',
      dtab_flood: '🌊 Análisis de Inundación (2D/3D)', dtab_soil: '🌱 Suelo: Cultivo y Cimentación', dtab_petro: '🛢️ Petróleo y Geomecánica (PhD)',
      lbl_flood_wl: 'Cota de Inundación (m)', lbl_flood_rain: 'Lluvia Extrema (mm)', lbl_flood_cn: 'Curve Number (SCS-CN: 30–98)',
      lbl_flood_3d: 'Mostrar lámina de agua en Mapa y Visor 3D',
      out_flood_area: 'Área / Fracción Inundada', out_flood_depth: 'Lámina Máx. y Volumen', out_flood_scs: 'Escorrentía SCS-CN', out_flood_risk: 'Riesgo de Inundación',
      lbl_soil_type: 'Textura / Tipo de Suelo', lbl_soil_moist: 'Humedad del Suelo (%)', lbl_soil_ph: 'pH del Suelo (H₂O)', lbl_soil_v1: 'Saturación de Bases V₁ (%)', lbl_soil_spt: 'Sondeo N_SPT (golpes)',
      out_soil_bear: 'Tensión Admisible (σ_adm)', out_soil_found: 'Cimentación y Licuefacción', out_soil_lime: 'Encalado y Agua Disponible', out_soil_crops: 'Aptitud de Cultivo',
      lbl_petro_h: 'Espesor Net Pay h (m)', lbl_petro_phi: 'Porosidad Efectiva φ (%)', lbl_petro_k: 'Permeabilidad k (mD)', lbl_petro_sw: 'Saturación de Agua Sw (%)', lbl_petro_depth: 'Profundidad Yacimiento (m)',
      out_petro_ooip: 'Petróleo Original — OOIP', out_petro_pi: 'Índice Productividad Darcy (J)', out_petro_pp: 'Presión de Poros (P_p)', out_petro_frac: 'Gradiente Fractura (Hubbert-Willis)',
      sec_weather: '🌦️ Clima en Tiempo Real (Impacto en Hidrología, Inundación, Obra, Dron y Agronomía)',
      lgpd_title: '🔒 Aviso de Privacidad y Consentimiento (LGPD — Ley 13.709/2018)',
      lgpd_intro: 'Antes de acceder al GPS de su dispositivo, informamos cómo se utilizará su ubicación:',
      lgpd_p1: 'Finalidad específica: centrar el mapa en su lugar de trabajo, identificar el municipio y consultar el clima local para los cálculos.',
      lgpd_p2: 'Procesamiento Local-First: su posición GPS no se guarda en ninguna base de datos ni se usa para rastreo.',
      lgpd_p3: 'Control y Revocación: el uso es opcional y puede revocar su consentimiento en cualquier momento.',
      lgpd_remember: 'Mantener consentimiento solo durante esta sesión',
      lgpd_deny: 'Rechazar (Usar sin GPS)',
      lgpd_accept: '✅ Autorizar Ubicación (LGPD)'
    }
  };

  let currentLang = localStorage.getItem('sigef_lang') || 'pt';
  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.pt[key] || key;
  }

  function applyLanguage(lang) {
    currentLang = I18N[lang] ? lang : 'pt';
    localStorage.setItem('sigef_lang', currentLang);
    document.querySelectorAll('.lang-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === currentLang);
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    if (activeProp) renderProperty(activeProp);
  }

  // Carrega imoveis do PostgreSQL + imoveis customizados salvos localmente pelo usuario
  const baseProperties = (window.SIGEF_PROPERTIES || []).map((p) => ({ ...p, property_type: p.property_type || 'rural', is_custom: false }));
  let savedCustomProps = [];
  try {
    savedCustomProps = JSON.parse(localStorage.getItem('sigef_saved_properties') || '[]');
  } catch (_e) { savedCustomProps = []; }
  const properties = [...baseProperties, ...savedCustomProps];
  let activeProp = properties[0] || null;
  let activeFilter = 'all';

  function persistCustomProperties() {
    try {
      const customs = properties.filter((p) => p.is_custom);
      localStorage.setItem('sigef_saved_properties', JSON.stringify(customs));
    } catch (_e) { /* ignore quota */ }
  }

  function renderPropertyList() {
    const listEl = document.getElementById('property-list');
    if (!listEl) return;
    const filtered = properties.filter((p) => activeFilter === 'all' || (p.property_type || 'rural') === activeFilter);
    listEl.innerHTML = filtered.map((p) => {
      const pType = (p.property_type || 'rural').toLowerCase();
      const typeBadge = pType === 'urbano'
        ? '<span class="status-badge badge-urban">🏙️ URBANO</span>'
        : '<span class="status-badge badge-rural">🌾 RURAL</span>';
      const statusBadge = p.sigef_compliant
        ? '<span class="status-badge status-ok">SIGEF OK</span>'
        : '<span class="status-badge status-err">PENDÊNCIA</span>';
      const isActive = activeProp && activeProp.slug === p.slug ? ' active' : '';
      return `<button class="property-btn${isActive}" data-slug="${escapeHtml(p.slug)}" data-type="${escapeHtml(pType)}">
        <div class="property-title">${escapeHtml(p.name)}</div>
        <div class="property-meta">${escapeHtml(p.municipality || 'Brasil')}/${escapeHtml(p.state_uf || 'BR')} · Fuso ${p.utm_zone}${p.hemisphere || 'S'} · ${Number(p.area_ha || 0).toFixed(4)} ha</div>
        ${typeBadge} ${statusBadge}
      </button>`;
    }).join('');

    listEl.querySelectorAll('.property-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = properties.find((p) => p.slug === btn.dataset.slug);
        if (found) renderProperty(found);
      });
    });
  }

  function updateTerritorialAndConfrontantes(prop, geoInfo = null) {
    if (!prop) return;
    const pType = (prop.property_type || document.getElementById('property-zone-type')?.value || 'rural').toLowerCase();
    const city = (geoInfo && geoInfo.city) || prop.municipality || 'Município não identificado';
    const state = (geoInfo && geoInfo.state) || prop.state_uf || 'UF';
    const country = (geoInfo && geoInfo.country) || 'Brasil';

    const elMun = document.getElementById('terr-municipal');
    const elMunLaw = document.getElementById('terr-municipal-law');
    const elSt = document.getElementById('terr-state');
    const elStLaw = document.getElementById('terr-state-law');
    const elFed = document.getElementById('terr-federal');
    const elFedLaw = document.getElementById('terr-federal-law');

    if (elMun) elMun.textContent = `${city} — ${pType === 'urbano' ? 'Perímetro Urbano (IPTU)' : 'Zona Rural (ITR)'}`;
    if (elMunLaw) {
      elMunLaw.textContent = pType === 'urbano'
        ? 'Lei Federal nº 6.766/79 · Estatuto da Cidade (Lei 10.257/01) · Plano Diretor e Código de Obras Municipal'
        : 'Cadastro Rural Municipal · Acesso Vicinal / Servidão · Limites de Divisa Municipal';
    }
    if (elSt) elSt.textContent = `${state} (${country})`;
    if (elStLaw) {
      elStLaw.textContent = pType === 'urbano'
        ? 'Normas Estaduais de Parcelamento, Bombeiros (AVCB) e Licenciamento Ambiental Estadual'
        : 'Órgão Ambiental Estadual (CAR/SEMA) · Cartório de Registro de Imóveis (Corregedoria Estadual)';
    }
    if (elFed) elFed.textContent = `${country} — ${pType === 'urbano' ? 'Domínio Urbano / SPU (se costa/rio federal)' : 'Jurisdição INCRA / SIGEF · IBAMA · FUNAI'}`;
    if (elFedLaw) {
      elFedLaw.textContent = pType === 'urbano'
        ? 'Verificar Faixa de Marinha / Terreno da União (SPU) e Faixas de Domínio DNIT/ANTT'
        : 'Lei nº 10.267/2001 (SIGEF) · Decreto 12.689/25 · Código Florestal (Lei 12.651/12) · FUNAI/ICMBio';
    }

    // Agrupa confrontantes por nome somando extensao de divisa
    const confGrid = document.getElementById('confrontantes-grid');
    if (confGrid && prop.segments) {
      const grouped = {};
      prop.segments.forEach((s) => {
        const key = s.confrontante || 'Confrontante não informado';
        if (!grouped[key]) grouped[key] = { totalDist: 0, count: 0, types: new Set(), firstAz: s.azimuth_dms };
        grouped[key].totalDist += Number(s.distance_m || 0);
        grouped[key].count += 1;
        grouped[key].types.add(s.limit_type || 'LA1');
      });
      const entries = Object.entries(grouped);
      confGrid.innerHTML = entries.length > 0
        ? entries.map(([name, info]) => `
            <div class="confrontante-chip">
              <strong>${escapeHtml(name)}</strong>
              <span>Extensão: ${info.totalDist.toFixed(2)} m · ${info.count} trecho(s) · Azimute inicial: ${escapeHtml(info.firstAz)} · Limite: ${escapeHtml([...info.types].join('/'))}</span>
            </div>
          `).join('')
        : '<div class="confrontante-chip"><strong>Nenhum confrontante cadastrado</strong><span>Edite os confrontantes no CSV ou na tabela.</span></div>';
    }
  }
  let map = null;
  let polygonLayer = null;
  let markersLayer = null;
  const SOIL_PROFILES = {
    arenoso: { ctc: 4.5, cad: 60, coh: 0.80, crops: 'Amendoim, Mandioca, Citros, Eucalipto, Pastagem irrigada' },
    franco: { ctc: 8.5, cad: 120, coh: 1.00, crops: 'Soja, Milho, Algodão, Café, Hortaliças' },
    argiloso: { ctc: 12.0, cad: 165, coh: 1.15, crops: 'Soja, Cana-de-Açúcar, Milho Safrinha, Trigo, Café' },
    siltoso: { ctc: 7.5, cad: 135, coh: 0.75, crops: 'Pastagem manejada, Silvicultura com terraceamento' },
    lateritico: { ctc: 6.0, cad: 100, coh: 1.30, crops: 'Cana-de-Açúcar, Eucalipto, Soja (c/ correção P)' },
    turfoso: { ctc: 22.0, cad: 220, coh: 0.35, crops: 'Arroz Irrigado ou Preservação (APP / Várzea)' }
  };

  let isDrawing = false;
  let drawnPoints = [];
  let drawPreviewLayer = null;
  let offsetLayer = null;
  let floodLayer = null;

  function initMap() {
    if (!window.L) return;
    map = L.map('map').setView([-18.5, -48.5], 5);
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    });
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Esri World Imagery'
    });
    const incraSigef2026 = L.tileLayer.wms('https://geoportal.incra.gov.br/geoserver/wms', {
      layers: 'geonode:sigef_geo',
      format: 'image/png',
      transparent: true,
      attribution: 'INCRA GeoPortal 2026 (SIGEF)'
    });
    const funaiTi = L.tileLayer.wms('https://geoserver.funai.gov.br/geoserver/ows', {
      layers: 'Funai:tis_poligonais',
      format: 'image/png',
      transparent: true,
      attribution: 'FUNAI GeoServer'
    });
    sat.addTo(map);
    L.control.layers(
      { 'Satélite (Esri)': sat, 'Mapa (OSM)': osm },
      { 'INCRA SIGEF 2026 (GeoPortal)': incraSigef2026, 'FUNAI Terras Indígenas': funaiTi }
    ).addTo(map);
    polygonLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
    drawPreviewLayer = L.layerGroup().addTo(map);
    offsetLayer = L.layerGroup().addTo(map);
    floodLayer = L.layerGroup().addTo(map);

    map.on('mousemove', (e) => {
      const hud = document.getElementById('map-cursor-coords');
      if (!hud) return;
      const lat = e.latlng.lat;
      const lon = e.latlng.lng;
      const utm = latLonToUtm(lat, lon);
      const hemi = lat < 0 ? 'S' : 'N';
      hud.textContent = `Lat: ${lat.toFixed(7)}° | Lon: ${lon.toFixed(7)}° | UTM ${utm.zone}${hemi}: E ${utm.easting.toFixed(3)} | N ${utm.northing.toFixed(3)}`;
    });

    map.on('click', (e) => {
      if (!isDrawing) return;
      const lat = Number(e.latlng.lat.toFixed(7));
      const lon = Number(e.latlng.lng.toFixed(7));
      const idx = drawnPoints.length + 1;
      drawnPoints.push({
        seq_order: idx,
        code: `P-${String(idx).padStart(4, '0')}`,
        latitude: lat,
        longitude: lon,
        altitude: 500.0,
        sigma_x: 0.05,
        sigma_y: 0.05,
        limit_type: 'LA1',
        confrontante: 'Levantamento Manual no Mapa'
      });
      renderDrawPreview();
    });
  }

  function renderDrawPreview() {
    if (!drawPreviewLayer) return;
    drawPreviewLayer.clearLayers();
    if (drawnPoints.length === 0) return;

    const latlngs = drawnPoints.map((p) => [p.latitude, p.longitude]);
    if (latlngs.length >= 3) {
      L.polygon(latlngs, { color: '#38bdf8', weight: 3, dashArray: '6,4', fillOpacity: 0.2 }).addTo(drawPreviewLayer);
    } else if (latlngs.length === 2) {
      L.polyline(latlngs, { color: '#38bdf8', weight: 3, dashArray: '6,4' }).addTo(drawPreviewLayer);
    }
    drawnPoints.forEach((p) => {
      L.circleMarker([p.latitude, p.longitude], {
        radius: 6, color: '#ffffff', weight: 2, fillColor: '#38bdf8', fillOpacity: 1
      }).bindTooltip(p.code, { permanent: true, direction: 'top' }).addTo(drawPreviewLayer);
    });
  }

  function setDrawingMode(active) {
    isDrawing = active;
    const mapEl = document.getElementById('map');
    const btnDraw = document.getElementById('btn-draw-mode');
    const btnUndo = document.getElementById('btn-undo-point');
    const btnFinish = document.getElementById('btn-finish-draw');
    if (mapEl) mapEl.classList.toggle('drawing-mode', active);
    if (btnUndo) btnUndo.style.display = active ? 'inline-block' : 'none';
    if (btnFinish) btnFinish.style.display = active ? 'inline-block' : 'none';
    if (btnDraw) btnDraw.classList.toggle('btn-primary', active);
    if (active) {
      drawnPoints = [];
      polygonLayer?.clearLayers();
      markersLayer?.clearLayers();
      drawPreviewLayer?.clearLayers();
    }
  }

  function segmentsIntersect(a, b, c, d) {
    function ccw(p1, p2, p3) {
      return (p3.northing - p1.northing) * (p2.easting - p1.easting) >
             (p2.northing - p1.northing) * (p3.easting - p1.easting);
    }
    return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
  }

  function hasSelfIntersection(vertices) {
    const n = vertices.length;
    if (n < 4) return false;
    for (let i = 0; i < n; i++) {
      const a = vertices[i];
      const b = vertices[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const c = vertices[j];
        const d = vertices[(j + 1) % n];
        if (segmentsIntersect(a, b, c, d)) return true;
      }
    }
    return false;
  }

  function updateAdvancedAudit(prop) {
    if (!prop || !prop.vertices || prop.vertices.length === 0) return;
    const verts = prop.vertices;
    const n = verts.length;

    // Centróide UTM e altitude média
    const meanE = verts.reduce((acc, v) => acc + v.easting, 0) / n;
    const meanAlt = verts.reduce((acc, v) => acc + Number(v.altitude || 0), 0) / n;
    const R = 6371000.0;
    const dE = meanE - 500000.0;
    const kUtm = UTM_K0 * (1.0 + (dE * dE) / (2.0 * R * R));
    const kElev = R / (R + meanAlt);
    const kComb = kUtm * kElev;
    const ppm = (kComb - 1.0) * 1e6;
    const cmPerKm = (kComb - 1.0) * 100000.0;

    // Sentido horário vs anti-horário (Shoelace com sinal)
    let signedSum = 0;
    for (let i = 0; i < n; i++) {
      const v1 = verts[i];
      const v2 = verts[(i + 1) % n];
      signedSum += v1.easting * v2.northing - v2.easting * v1.northing;
    }
    const isClockwise = signedSum < 0;
    const selfIntersects = hasSelfIntersection(verts);

    const biomePct = parseFloat(document.getElementById('biome-select')?.value || '0.20');
    const mfSize = Math.max(1, parseFloat(document.getElementById('fiscal-module-ha')?.value || '20'));
    const areaHa = Number(prop.area_ha || 0);
    const rlHa = areaHa * biomePct;
    const numMf = areaHa / mfSize;

    let mfClass = t('mf_small');
    if (numMf > 15) mfClass = t('mf_large');
    else if (numMf > 4) mfClass = t('mf_med');

    document.getElementById('adv-scale-factor').textContent = kComb.toFixed(6);
    document.getElementById('adv-ppm').textContent = `${ppm >= 0 ? '+' : ''}${ppm.toFixed(0)} ppm (${cmPerKm >= 0 ? '+' : ''}${cmPerKm.toFixed(1)} cm/km)`;
    document.getElementById('adv-topology').innerHTML = selfIntersects
      ? `<span class="status-badge status-err">${t('topo_self')}</span>`
      : (isClockwise
        ? `<span class="status-badge status-ok">${t('topo_cw')}</span>`
        : `<span class="status-badge status-err">${t('topo_ccw')}</span>`);
    const rlUnit = document.getElementById('area-unit-select')?.value || 'ha';
    document.getElementById('adv-rl').textContent = `${formatAreaFromM2(rlHa * 10000, rlUnit)} (${Math.round(biomePct * 100)}%)`;
    document.getElementById('adv-mf').textContent = `${numMf.toFixed(2)} MF · ${mfClass}`;
    updateMultiEngineering(prop);
  }

  function updateMultiEngineering(prop) {
    if (!prop || !prop.vertices || prop.vertices.length === 0) return;
    const verts = prop.vertices;
    const segs = prop.segments || [];
    const areaM2 = Number(prop.area_m2 || 0);
    const areaHa = Number(prop.area_ha || 0);

    // 1. Topografia: Corte e Aterro
    const gradeInput = document.getElementById('eng-grade');
    const meanAlt = verts.reduce((a, v) => a + Number(v.altitude || 0), 0) / verts.length;
    if (gradeInput && !gradeInput.dataset.userEdited) {
      gradeInput.value = meanAlt.toFixed(1);
    }
    const grade = parseFloat(gradeInput?.value || meanAlt);
    const swell = Math.max(1.0, parseFloat(document.getElementById('eng-swell')?.value || '1.25'));
    const cellArea = areaM2 / verts.length;
    let cutM3 = 0;
    let fillM3 = 0;
    verts.forEach((v) => {
      const diff = Number(v.altitude || 0) - grade;
      if (diff >= 0) cutM3 += diff * cellArea;
      else fillM3 += Math.abs(diff) * cellArea;
    });
    const balance = cutM3 * swell - fillM3;
    document.getElementById('out-cut').textContent = `${cutM3.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m³`;
    document.getElementById('out-fill').textContent = `${fillM3.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m³`;
    document.getElementById('out-balance').textContent = `${balance >= 0 ? '+' : ''}${balance.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m³`;

    // 2. Pavimentacao (DNER/DNIT)
    const nVal = Math.max(1e4, parseFloat(document.getElementById('eng-traffic-n')?.value || '5000000'));
    const cbr = Math.max(2, parseFloat(document.getElementById('eng-cbr')?.value || '6'));
    const hTotal = 77.67 * Math.pow(nVal, 0.0482) * Math.pow(cbr, -0.598);
    const surf = nVal >= 1e7 ? 10.0 : (nVal >= 1e6 ? 7.5 : 5.0);
    const base = Math.max(15.0, (hTotal - surf) * 0.45);
    const subbase = Math.max(15.0, hTotal - surf - base);
    document.getElementById('out-pav-total').textContent = `${hTotal.toFixed(1)} cm`;
    document.getElementById('out-pav-surf').textContent = `${surf.toFixed(1)} cm`;
    document.getElementById('out-pav-base').textContent = `${base.toFixed(1)} cm / ${subbase.toFixed(1)} cm`;

    // 3. Construcao Civil
    const occ = Math.min(0.9, Math.max(0.01, parseFloat(document.getElementById('eng-occ')?.value || '0.15')));
    const floors = Math.max(1, parseInt(document.getElementById('eng-floors')?.value || '1', 10));
    const builtM2 = areaM2 * occ * floors;
    const concreteM3 = builtM2 * 0.18;
    const steelKg = concreteM3 * 95.0;
    document.getElementById('out-built').textContent = `${builtM2.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m²`;
    document.getElementById('out-concrete').textContent = `${concreteM3.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m³`;
    document.getElementById('out-steel').textContent = `${(steelKg / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} t`;

    // 4. Hidrologia (Metodo Racional)
    const runoffC = Math.min(0.95, Math.max(0.1, parseFloat(document.getElementById('eng-c')?.value || '0.45')));
    const rain = Math.max(10, parseFloat(document.getElementById('eng-rain')?.value || '110'));
    const qM3s = (runoffC * rain * (areaHa / 100.0)) / 3.6;
    document.getElementById('out-q-m3').textContent = `${qM3s.toFixed(3)} m³/s`;
    document.getElementById('out-q-l').textContent = `${(qM3s * 1000).toFixed(1)} L/s`;

    // 5. Saneamento (Manning)
    const pop = Math.max(10, parseFloat(document.getElementById('eng-pop')?.value || '2500'));
    const slope = Math.max(0.001, parseFloat(document.getElementById('eng-slope')?.value || '0.005'));
    const qSanLs = (pop * 160.0 * 0.80 * 1.2 * 1.5) / 86400.0;
    const qSanM3s = Math.max(qSanLs / 1000.0, 0.0015);
    const dM = Math.pow((qSanM3s * 0.013) / (0.3117 * Math.sqrt(slope)), 3.0 / 8.0);
    const dn = [150, 200, 250, 300, 400, 500, 600, 800, 1000].find((d) => d >= dM * 1000 * 1.33) || 1000;
    document.getElementById('out-san-q').textContent = `${qSanLs.toFixed(2)} L/s`;
    document.getElementById('out-san-dn').textContent = `DN ${dn} mm`;

    // 6. Geologia e Geotecnia
    let maxSlopePct = 0;
    verts.forEach((v1, idx) => {
      const v2 = verts[(idx + 1) % verts.length];
      const dist = Math.max(0.01, (segs[idx] && segs[idx].distance_m) || 1.0);
      const slopePct = (Math.abs(Number(v2.altitude || 0) - Number(v1.altitude || 0)) / dist) * 100.0;
      if (slopePct > maxSlopePct) maxSlopePct = slopePct;
    });
    const geoRisk = maxSlopePct >= 45
      ? '<span class="status-badge status-err">ALTO (&gt;45% NBR 11682)</span>'
      : (maxSlopePct >= 20
        ? '<span class="status-badge status-err">MODERADO (20–45%)</span>'
        : '<span class="status-badge status-ok">BAIXO (&lt;20%)</span>');
    document.getElementById('out-geo-slope').textContent = `${maxSlopePct.toFixed(2)} %`;
    document.getElementById('out-geo-risk').innerHTML = geoRisk;
    updateDoctoralModules(prop);
    if (window.Civil3DViewer) window.Civil3DViewer.update(prop);
  }

  function updateDoctoralModules(prop) {
    if (!prop || !prop.vertices || prop.vertices.length === 0) return;
    const verts = prop.vertices;
    const areaM2 = Number(prop.area_m2 || 0);
    const selectedUnit = document.getElementById('area-unit-select')?.value || 'ha';

    // 1. Inundacao (Cota de Cheia + SCS-CN)
    const wlInput = document.getElementById('flood-wl');
    const minAlt = Math.min(...verts.map((v) => Number(v.altitude || 0)));
    const maxAlt = Math.max(...verts.map((v) => Number(v.altitude || 0)));
    if (wlInput && !wlInput.dataset.userEdited) {
      wlInput.value = ((minAlt + maxAlt) / 2).toFixed(1);
    }
    const wl = parseFloat(wlInput?.value || String(minAlt));
    const fRain = Math.max(0, parseFloat(document.getElementById('flood-rain')?.value || '120'));
    const fCn = Math.min(98, Math.max(30, parseFloat(document.getElementById('flood-cn')?.value || '78')));
    const showFlood = document.getElementById('flood-show-3d')?.checked !== false;

    const submerged = verts.filter((v) => Number(v.altitude || 0) < wl);
    const ratio = submerged.length / verts.length;
    const floodedM2 = areaM2 * ratio;
    const maxDepth = submerged.length > 0 ? wl - Math.min(...submerged.map((v) => Number(v.altitude || 0))) : 0;
    const meanDepth = submerged.length > 0
      ? submerged.reduce((a, v) => a + (wl - Number(v.altitude || 0)), 0) / submerged.length
      : 0;
    const volM3 = floodedM2 * meanDepth;

    const sMm = 25400.0 / fCn - 254.0;
    const ia = 0.2 * sMm;
    const scsQ = fRain > ia ? Math.pow(fRain - ia, 2) / (fRain + 0.8 * sMm) : 0;

    const elFloodArea = document.getElementById('out-flood-area');
    if (elFloodArea) elFloodArea.textContent = `${formatAreaFromM2(floodedM2, selectedUnit)} (${(ratio * 100).toFixed(0)}%)`;
    const elFloodDepth = document.getElementById('out-flood-depth');
    if (elFloodDepth) elFloodDepth.textContent = `${maxDepth.toFixed(2)} m · ${volM3.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} m³`;
    const elFloodScs = document.getElementById('out-flood-scs');
    if (elFloodScs) elFloodScs.textContent = `${scsQ.toFixed(1)} mm`;
    const elFloodRisk = document.getElementById('out-flood-risk');
    if (elFloodRisk) {
      elFloodRisk.innerHTML = (ratio >= 0.5 || maxDepth >= 1.5)
        ? '<span class="status-badge status-err">CRÍTICO (CHEIA SEVERA)</span>'
        : (ratio > 0
          ? '<span class="status-badge status-err">ALAGAMENTO PARCIAL</span>'
          : '<span class="status-badge status-ok">SEGURO (ACIMA DA CHEIA)</span>');
    }

    if (floodLayer && map) {
      floodLayer.clearLayers();
      if (showFlood && submerged.length > 0) {
        submerged.forEach((v) => {
          const d = (wl - Number(v.altitude || 0)).toFixed(2);
          L.circleMarker([Number(v.latitude), Number(v.longitude)], {
            radius: 13, color: '#38bdf8', weight: 2, fillColor: '#0284c7', fillOpacity: 0.45
          }).bindPopup(`<strong>🌊 Vértice Submerso: ${escapeHtml(v.code)}</strong><br>Lâmina d'água: ${d} m`).addTo(floodLayer);
        });
      }
    }

    // 2. Solo: Plantio Agricola & Fundacoes
    const sKey = document.getElementById('soil-type')?.value || 'franco';
    const prof = SOIL_PROFILES[sKey] || SOIL_PROFILES.franco;
    const moist = Math.min(95, Math.max(1, parseFloat(document.getElementById('soil-moist')?.value || '22')));
    const ph = Math.min(9.5, Math.max(3, parseFloat(document.getElementById('soil-ph')?.value || '5.4')));
    const v1 = Math.min(95, Math.max(5, parseFloat(document.getElementById('soil-v1')?.value || '42')));
    const spt = Math.min(60, Math.max(1, parseInt(document.getElementById('soil-spt')?.value || '12', 10)));

    let liming = Math.max(0, ((70.0 - v1) * prof.ctc) / 100.0);
    if (ph < 5.2) liming += 1.0;

    const moistPen = moist > 30 ? Math.max(0.4, 1.0 - (moist - 30) * 0.012) : 1.0;
    const bearKpa = 20.0 * spt * prof.coh * moistPen;
    const liq = (sKey === 'arenoso' || sKey === 'siltoso') && moist >= 28 && spt <= 10;
    let foundTxt = 'Sapata Isolada / Rasa';
    if (sKey === 'turfoso' || bearKpa < 120 || liq) foundTxt = 'Estacas Profundas (Hélice/Raiz)';
    else if (bearKpa < 220) foundTxt = 'Radier ou Sapata Corrida';

    const elBear = document.getElementById('out-soil-bear');
    if (elBear) elBear.textContent = `${bearKpa.toFixed(1)} kPa`;
    const elFound = document.getElementById('out-soil-found');
    if (elFound) {
      elFound.innerHTML = liq
        ? `<span class="status-badge status-err">LIQUEFAÇÃO · ${escapeHtml(foundTxt)}</span>`
        : `<span class="status-badge status-ok">${escapeHtml(foundTxt)}</span>`;
    }
    const elLime = document.getElementById('out-soil-lime');
    if (elLime) elLime.textContent = `${liming.toFixed(2)} t/ha · CAD ${prof.cad} mm/m`;
    const elCrops = document.getElementById('out-soil-crops');
    if (elCrops) elCrops.textContent = prof.crops;

    // 3. Engenharia de Petroleo & Reservatorios (OOIP + Darcy + Geomecanica ajustada pelo clima local)
    const netH = Math.max(0.1, parseFloat(document.getElementById('petro-h')?.value || '25'));
    const phi = Math.min(0.45, Math.max(0.01, parseFloat(document.getElementById('petro-phi')?.value || '22') / 100.0));
    const kMd = Math.max(0.01, parseFloat(document.getElementById('petro-k')?.value || '180'));
    const sw = Math.min(0.95, Math.max(0.02, parseFloat(document.getElementById('petro-sw')?.value || '25') / 100.0));
    const depth = Math.max(100, parseFloat(document.getElementById('petro-depth')?.value || '2800'));

    const surfTemp = latestWeather ? latestWeather.temp : 25.0;
    const surfPressMpa = latestWeather ? (latestWeather.pressure / 10000.0) : 0.1013;
    const resTempC = surfTemp + 0.025 * depth; // gradiente geotermico ~25 C/km
    // Viscosidade efetiva (cP) reduzida em reservatorios mais quentes
    const muOil = Math.max(0.45, 1.8 - (resTempC - 60.0) * 0.01);

    const acres = areaM2 / 4046.8564224;
    const hFt = netH * 3.28084;
    const bo = 1.25;
    const ooipStb = (7758.0 * acres * hFt * phi * (1.0 - sw)) / bo;
    const ooipM3 = ooipStb * 0.1589873;
    const piDarcy = (0.00708 * kMd * hFt) / (muOil * bo * 7.5);
    const ppMpa = surfPressMpa + depth * 0.0102;
    const svMpa = surfPressMpa + depth * 0.0230;
    const fracMpa = (svMpa - ppMpa) / 3.0 + ppMpa;

    const elOoip = document.getElementById('out-petro-ooip');
    if (elOoip) elOoip.textContent = `${(ooipStb / 1e6).toFixed(2)} MMbbl (${(ooipM3 / 1e3).toFixed(1)} mil m³)`;
    const elPi = document.getElementById('out-petro-pi');
    if (elPi) elPi.textContent = `${piDarcy.toFixed(2)} STB/d/psi (T_res ${resTempC.toFixed(0)}°C)`;
    const elPp = document.getElementById('out-petro-pp');
    if (elPp) elPp.textContent = `${ppMpa.toFixed(2)} MPa (${(ppMpa * 145.038).toFixed(0)} psi)`;
    const elFrac = document.getElementById('out-petro-frac');
    if (elFrac) elFrac.textContent = `${fracMpa.toFixed(2)} MPa (${(fracMpa * 145.038).toFixed(0)} psi)`;
  }

  const AREA_UNITS = {
    ha: { factor: 10000.0, suffix: 'ha', decimals: 4 },
    km2: { factor: 1000000.0, suffix: 'km²', decimals: 6 },
    m2: { factor: 1.0, suffix: 'm²', decimals: 2 },
    alq_sp: { factor: 24200.0, suffix: 'alq SP', decimals: 4 },
    alq_mg: { factor: 48400.0, suffix: 'alq MG/GO', decimals: 4 },
    alq_norte: { factor: 27225.0, suffix: 'alq N', decimals: 4 },
    tarefa_ba: { factor: 4356.0, suffix: 'tar BA', decimals: 4 },
    acre: { factor: 4046.8564224, suffix: 'ac', decimals: 4 }
  };

  function formatAreaFromM2(areaM2, unitKey) {
    const unit = AREA_UNITS[unitKey] || AREA_UNITS.ha;
    const val = Number(areaM2 || 0) / unit.factor;
    return `${val.toLocaleString('pt-BR', { minimumFractionDigits: unit.decimals, maximumFractionDigits: unit.decimals })} ${unit.suffix}`;
  }

  // Seguranca: nenhuma chave de API hardcoded no repositorio publico.
  // Prioridade: 1) Cloudflare Worker Proxy (SIGEF_WEATHER_PROXY_URL) | 2) BYOK localStorage | 3) Open-Meteo (gratuito, sem chave)
  let latestWeather = null;

  async function fetchPlaceDetails(lat, lon) {
    const geoCacheKey = `sigef_geo2_${lat.toFixed(3)}_${lon.toFixed(3)}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(geoCacheKey) || 'null');
      if (cached) return cached;
    } catch (_e) { /* ignore */ }

    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(5)}&longitude=${lon.toFixed(5)}&localityLanguage=pt`;
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const g = await resp.json();
      const info = {
        city: g.city || g.locality || '',
        state: g.principalSubdivision || '',
        country: g.countryName || 'Brasil',
        label: [g.city || g.locality, g.principalSubdivision, g.countryName].filter(Boolean).join(', ')
      };
      try { sessionStorage.setItem(geoCacheKey, JSON.stringify(info)); } catch (_e) { /* ignore */ }
      return info;
    } catch (_e) {
      return null;
    }
  }

  async function fetchLiveWeather(prop, forceRefresh = false) {
    if (!prop || !prop.vertices || prop.vertices.length === 0) return;
    const verts = prop.vertices;
    const meanLat = verts.reduce((a, v) => a + Number(v.latitude), 0) / verts.length;
    const meanLon = verts.reduce((a, v) => a + Number(v.longitude), 0) / verts.length;
    await fetchWeatherForCoords(meanLat, meanLon, prop.name || 'Área Selecionada', forceRefresh, prop);
  }

  async function fetchWeatherForCoords(meanLat, meanLon, areaLabel, forceRefresh = false, propRef = null) {
    const cacheKey = `sigef_wx_${meanLat.toFixed(3)}_${meanLon.toFixed(3)}`;
    const summaryEl = document.getElementById('weather-summary');

    if (!forceRefresh) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (cached && (Date.now() - cached.ts) < 15 * 60 * 1000) {
          renderWeatherPanel(cached.data, meanLat, meanLon, cached.source, cached.place || areaLabel);
          applyWeatherToCalculations();
          return;
        }
      } catch (_e) { /* ignore cache parse error */ }
    }

    if (summaryEl) summaryEl.textContent = `Consultando clima local para ${areaLabel} (${meanLat.toFixed(5)}, ${meanLon.toFixed(5)})...`;

    const proxyUrl = (window.SIGEF_WEATHER_PROXY_URL || localStorage.getItem('sigef_wx_proxy') || '').trim().replace(/\/$/, '');
    const byokKey = (localStorage.getItem('sigef_vc_key') || '').trim();

    let url = '';
    let source = 'Open-Meteo';
    if (proxyUrl) {
      url = `${proxyUrl}?lat=${meanLat.toFixed(5)}&lon=${meanLon.toFixed(5)}`;
      source = 'Visual Crossing (Proxy)';
    } else if (byokKey) {
      url = `https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/${meanLat.toFixed(5)},${meanLon.toFixed(5)}/today?unitGroup=metric&include=current,days&key=${encodeURIComponent(byokKey)}&contentType=json`;
      source = 'Visual Crossing (BYOK)';
    } else {
      url = `https://api.open-meteo.com/v1/forecast?latitude=${meanLat.toFixed(5)}&longitude=${meanLon.toFixed(5)}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,surface_pressure&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=auto&forecast_days=1`;
      source = 'Open-Meteo (Tempo Real)';
    }

    try {
      const [resp, geoDetails] = await Promise.all([fetch(url), fetchPlaceDetails(meanLat, meanLon)]);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const raw = await resp.json();
      const normalized = normalizeWeatherPayload(raw, source);
      const resolvedPlace = (geoDetails && geoDetails.label) || '';
      const placeDisplay = resolvedPlace || areaLabel;
      if (propRef) {
        if (geoDetails && geoDetails.city && (propRef.municipality === 'Brasil' || !propRef.municipality)) {
          propRef.municipality = geoDetails.city;
          propRef.state_uf = geoDetails.state || propRef.state_uf;
          renderPropertyList();
        }
        updateTerritorialAndConfrontantes(propRef, geoDetails);
        if (resolvedPlace) {
          const titleEl = document.getElementById('prop-title');
          if (titleEl) titleEl.textContent = `${propRef.name} (${geoDetails.city || propRef.municipality}/${geoDetails.state || propRef.state_uf})`;
        }
      }
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: normalized, source, place: placeDisplay }));
      } catch (_e) { /* ignore storage quota */ }
      renderWeatherPanel(normalized, meanLat, meanLon, source, placeDisplay);
      applyWeatherToCalculations();
    } catch (err) {
      if (summaryEl) summaryEl.textContent = `Clima offline ou indisponível (${err.message}). Usando parâmetros manuais.`;
    }
  }

  function normalizeWeatherPayload(data, source) {
    if (source.startsWith('Open-Meteo') && data && data.current) {
      const cur = data.current;
      const d = data.daily || {};
      const temp = Number(cur.temperature_2m ?? 25);
      return {
        temp,
        tMax: Number((d.temperature_2m_max && d.temperature_2m_max[0]) ?? temp + 4),
        tMin: Number((d.temperature_2m_min && d.temperature_2m_min[0]) ?? temp - 4),
        hum: Number(cur.relative_humidity_2m ?? 65),
        precip: Number((d.precipitation_sum && d.precipitation_sum[0]) ?? cur.precipitation ?? 0),
        precipProb: Number((d.precipitation_probability_max && d.precipitation_probability_max[0]) ?? 0),
        wind: Number(cur.wind_speed_10m ?? 10),
        pressure: Number(cur.surface_pressure ?? 1013),
        cond: 'Tempo Real (Open-Meteo)'
      };
    }
    const day = (data && data.days && data.days[0]) || {};
    const cur = (data && data.currentConditions) || day;
    const temp = Number(cur.temp ?? day.temp ?? 25);
    return {
      temp,
      tMax: Number(day.tempmax ?? temp + 4),
      tMin: Number(day.tempmin ?? temp - 4),
      hum: Number(cur.humidity ?? day.humidity ?? 65),
      precip: Number(day.precip ?? cur.precip ?? 0),
      precipProb: Number(day.precipprob ?? cur.precipprob ?? 0),
      wind: Number(cur.windspeed ?? day.windspeed ?? 10),
      pressure: Number(cur.pressure ?? day.pressure ?? 1013),
      cond: cur.conditions || day.conditions || 'Visual Crossing'
    };
  }

  function renderWeatherPanel(w, lat, lon, source = '', placeLabel = '') {
    const { temp, tMax, tMin, hum, precip, precipProb, wind, pressure, cond } = w;

    // Evapotranspiracao de Referencia (Hargreaves-Samani simplificada, mm/dia)
    const td = Math.max(1, tMax - tMin);
    const raApprox = 15.0; // radiacao extraterrestre media Brasil (~15 mm/dia eq.)
    const et0 = 0.0023 * (temp + 17.8) * Math.sqrt(td) * raApprox;

    latestWeather = { temp, tMax, tMin, hum, precip, precipProb, wind, pressure, et0, cond };

    const summaryEl = document.getElementById('weather-summary');
    if (summaryEl) {
      const locTxt = placeLabel ? `📍 ${placeLabel} ` : '';
      summaryEl.textContent = `${locTxt}(${lat.toFixed(5)}, ${lon.toFixed(5)}) · ${source || cond} · Tmáx ${tMax.toFixed(1)}°C / Tmín ${tMin.toFixed(1)}°C · Balanço Hídrico: ${(precip - et0).toFixed(1)} mm`;
    }
    const elTemp = document.getElementById('w-temp');
    if (elTemp) elTemp.textContent = `${temp.toFixed(1)}°C · UR ${hum.toFixed(0)}%`;
    const elPrecip = document.getElementById('w-precip');
    if (elPrecip) elPrecip.textContent = `${precip.toFixed(1)} mm (${precipProb.toFixed(0)}%)`;
    const elWind = document.getElementById('w-wind');
    if (elWind) elWind.textContent = `${wind.toFixed(1)} km/h · ${pressure.toFixed(0)} hPa`;
    const elEt0 = document.getElementById('w-et0');
    if (elEt0) elEt0.textContent = `${et0.toFixed(2)} mm/dia`;

    const elStatus = document.getElementById('w-field-status');
    if (elStatus) {
      let badge = '<span class="status-badge status-ok">APTO: OBRA, GNSS &amp; VANT</span>';
      if (precip >= 15 || precipProb >= 80) {
        badge = '<span class="status-badge status-err">CHUVA: PROTEGER CONCRETO/ATERRO</span>';
      } else if (wind >= 35) {
        badge = '<span class="status-badge status-err">VENTO FORTE: EVITAR DRONE/VANT</span>';
      } else if (tMax >= 32) {
        badge = '<span class="status-badge status-err">CALOR &gt;32°C: CURA ÚMIDA NBR 14931</span>';
      }
      elStatus.innerHTML = badge;
    }
  }

  function applyWeatherToCalculations() {
    if (!latestWeather || !activeProp) return;
    // 1. Inundacao (SCS-CN com ajuste de umidade antecedente AMC I/II/III)
    const floodRainEl = document.getElementById('flood-rain');
    if (floodRainEl) floodRainEl.value = Math.max(20, Math.round(latestWeather.precip > 0 ? latestWeather.precip * 3.0 : 45));
    const floodCnEl = document.getElementById('flood-cn');
    if (floodCnEl) {
      const amcCn = latestWeather.precip >= 20 || latestWeather.hum >= 82 ? 86 : (latestWeather.hum <= 45 ? 68 : 78);
      floodCnEl.value = amcCn;
    }

    // 2. Hidrologia (Metodo Racional)
    const hydroRainEl = document.getElementById('eng-rain');
    if (hydroRainEl) hydroRainEl.value = Math.max(35, Math.round(60 + latestWeather.precip * 2.2));

    // 3. Solo: Plantio & Fundacoes (umidade superficial influenciada por UR e chuva real)
    const soilMoistEl = document.getElementById('soil-moist');
    if (soilMoistEl) {
      const estMoist = Math.min(85, Math.max(8, Math.round((latestWeather.hum * 0.35) + (latestWeather.precip * 0.65))));
      soilMoistEl.value = estMoist;
    }

    // 4. Terraplenagem / Corte e Aterro (empolamento maior em solo umido)
    const swellEl = document.getElementById('eng-swell');
    if (swellEl) {
      swellEl.value = (latestWeather.precip >= 15 || latestWeather.hum >= 80) ? '1.30' : '1.25';
    }

    updateMultiEngineering(activeProp);
  }

  function renderProperty(prop, options = {}) {
    if (!prop) return;
    activeProp = prop;

    const selectedUnit = document.getElementById('area-unit-select')?.value || 'ha';
    const areaM2 = Number(prop.area_m2 || 0);
    const sgl = computeSglMetrics(prop.vertices);
    document.getElementById('prop-title').textContent = `${prop.name} (${prop.municipality}/${prop.state_uf})`;
    document.getElementById('prop-subtitle').textContent = `${prop.sncr_code} · ${prop.matricula} · Fuso ${prop.utm_zone}${prop.hemisphere || 'S'} (${prop.datum || 'SIRGAS 2000'})`;
    const sglEl = document.getElementById('m-area-sgl');
    if (sglEl) sglEl.textContent = formatAreaFromM2(sgl.area_m2, selectedUnit);
    document.getElementById('m-area-ha').textContent = formatAreaFromM2(areaM2, selectedUnit);
    document.getElementById('m-area-alq').textContent = formatAreaFromM2(sgl.area_m2, 'km2');
    document.getElementById('m-perimeter').textContent = `${Number(prop.perimeter_m).toFixed(2)} m`;
    document.getElementById('m-status').innerHTML = prop.sigef_compliant
      ? `<span class="status-badge status-ok">${t('status_ok')}</span>`
      : `<span class="status-badge status-err">${t('status_err')}</span>`;

    // Auditoria Pre-SIGEF (MT-GIR 2a Ed. / NTGIR 3a Ed.) + Nota de Prontidao
    const normNotes = [];
    let score = 100;
    if (!prop.sigef_compliant) {
      score -= 35;
      normNotes.push('MT-GIR 2ª Ed. (Portaria 2.502/2022): Há vértices excedendo σh admissível (LA ≤ 0,50 m | LN ≤ 3,00 m | LI ≤ 7,50 m).');
    }
    if (sgl.exceeds_50km) {
      score -= 15;
      normNotes.push('ABNT / SGL: Poligonal ultrapassa envelope de 50 km × 50 km; verifique efeito de curvatura terrestre no plano local.');
    }
    if (prop.vertices.some((v) => Number(v.altitude || 0) <= 0)) {
      score -= 10;
      normNotes.push('NTGIR 3ª Ed.: Há vértice(s) com altitude elipsoidal (h) zerada ou negativa.');
    }
    if (hasSelfIntersection(prop.vertices)) {
      score -= 30;
      normNotes.push('Topologia SIGEF: Auto-interseção detectada — a planilha .ODS será rejeitada na validação geométrica.');
    }
    score = Math.max(0, score);
    const scoreEl = document.getElementById('m-score');
    if (scoreEl) scoreEl.textContent = `${score}/100`;
    const normBox = document.getElementById('normative-box');
    if (normBox) {
      const diffSglUtm = Math.abs(sgl.area_ha - Number(prop.area_ha || 0));
      normBox.innerHTML = normNotes.length > 0
        ? `<strong>Assistente Normativo MT-GIR / NTGIR:</strong> ${escapeHtml(normNotes.join(' '))}`
        : `<strong>Assistente Normativo MT-GIR / NTGIR (Pronto para SIGEF — ${score}/100):</strong> Área oficial SGL (${sgl.area_ha.toFixed(4)} ha) difere ${diffSglUtm.toFixed(4)} ha da projeção UTM (${Number(prop.area_ha).toFixed(4)} ha). Sem bloqueios de precisão ou topologia.`;
    }

    const issuesEl = document.getElementById('issues-box');
    if (prop.issues && prop.issues.length > 0) {
      issuesEl.innerHTML = `<ul class="alert-list">${prop.issues.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
    } else {
      issuesEl.innerHTML = '';
    }

    // Tabela de vértices e segmentos (protegida contra XSS via escapeHtml)
    const tbody = document.getElementById('vertices-tbody');
    tbody.innerHTML = prop.vertices.map((v, idx) => {
      const seg = prop.segments[idx] || {};
      const badge = v.within_tolerance
        ? '<span class="status-badge status-ok">OK</span>'
        : '<span class="status-badge status-err">EXCEDE</span>';
      return `<tr>
        <td><strong>${escapeHtml(v.code)}</strong></td>
        <td>${Number(v.easting).toFixed(3)}</td>
        <td>${Number(v.northing).toFixed(3)}</td>
        <td>${Number(v.altitude).toFixed(2)} m</td>
        <td>${escapeHtml(v.limit_type)} (σ=${Number(v.sigma_h).toFixed(2)}m) ${badge}</td>
        <td>${escapeHtml(seg.azimuth_dms || '-')}</td>
        <td>${seg.distance_m ? `${Number(seg.distance_m).toFixed(2)} m` : '-'}</td>
        <td>${escapeHtml(v.confrontante)}</td>
      </tr>`;
    }).join('');

    document.getElementById('memorial-output').textContent = prop.memorial_text;
    updateAdvancedAudit(prop);
    fetchLiveWeather(prop, false);
    const map3dVisible = document.getElementById('map-3d')?.style.display === 'block';
    if (window.Map3DTerrain) window.Map3DTerrain.update(prop, map3dVisible && !options.skipFitBounds);

    // Preencher editor CSV com os vértices atuais
    const csvLines = prop.vertices.map((v) =>
      `${v.code},${v.latitude},${v.longitude},${v.altitude},${v.sigma_x},${v.sigma_y},${v.limit_type},${v.confrontante}`
    );
    document.getElementById('csv-input').value = csvLines.join('\n');
    document.getElementById('custom-name').value = prop.name;
    document.getElementById('custom-zone').value = prop.utm_zone;
    const typeSel = document.getElementById('property-zone-type');
    if (typeSel) typeSel.value = prop.property_type || 'rural';

    updateTerritorialAndConfrontantes(prop);
    renderPropertyList();

    // Atualizar mapa com vértices arrastáveis (se habilitado)
    if (map && prop.vertices.length > 0) {
      polygonLayer.clearLayers();
      markersLayer.clearLayers();
      const latlngs = prop.vertices.map((v) => [Number(v.latitude), Number(v.longitude)]);
      const poly = L.polygon(latlngs, {
        color: prop.sigef_compliant ? '#10b981' : '#ef4444',
        weight: 3,
        fillOpacity: 0.22
      }).addTo(polygonLayer);

      const canDrag = document.getElementById('toggle-drag-map')?.checked !== false;

      prop.vertices.forEach((v, vIdx) => {
        const icon = L.divIcon({
          className: 'vertex-div-icon',
          html: `<div style="width:12px;height:12px;border-radius:50%;background:${v.within_tolerance ? '#10b981' : '#ef4444'};"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        const marker = L.marker([Number(v.latitude), Number(v.longitude)], {
          icon,
          draggable: canDrag
        })
          .bindPopup(`<strong>${escapeHtml(v.code)}</strong><br>Lat: ${Number(v.latitude).toFixed(6)} | Lon: ${Number(v.longitude).toFixed(6)}<br>E: ${v.easting} | N: ${v.northing}<br>σh: ${v.sigma_h}m (${escapeHtml(v.limit_type)})<br>${escapeHtml(v.confrontante)}`)
          .addTo(markersLayer);

        if (canDrag) {
          marker.on('drag', (evt) => {
            const pos = evt.target.getLatLng();
            latlngs[vIdx] = [pos.lat, pos.lng];
            poly.setLatLngs(latlngs);
          });

          marker.on('dragend', (evt) => {
            const pos = evt.target.getLatLng();
            const updatedVertices = activeProp.vertices.map((item, idx) =>
              idx === vIdx
                ? { ...item, latitude: Number(pos.lat.toFixed(6)), longitude: Number(pos.lng.toFixed(6)) }
                : item
            );
            const updatedProp = analyzeProperty({
              ...activeProp,
              name: document.getElementById('custom-name').value || activeProp.name,
              utm_zone: Number(document.getElementById('custom-zone').value) || activeProp.utm_zone
            }, updatedVertices);
            renderProperty(updatedProp, { skipFitBounds: true });
          });
        }
      });

      if (!options.skipFitBounds) {
        map.fitBounds(poly.getBounds(), { padding: [30, 30] });
      }
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMap();
    applyLanguage(currentLang);

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });

    document.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeFilter = pill.dataset.filter || 'all';
        renderPropertyList();
      });
    });

    // Renomeacao em tempo real + classificacao Rural/Urbano
    document.getElementById('custom-name')?.addEventListener('input', (e) => {
      if (!activeProp) return;
      const newName = e.target.value.trim();
      if (!newName) return;
      activeProp.name = newName;
      document.getElementById('prop-title').textContent = `${activeProp.name} (${activeProp.municipality}/${activeProp.state_uf})`;
      if (activeProp.is_custom) persistCustomProperties();
      renderPropertyList();
    });

    document.getElementById('property-zone-type')?.addEventListener('change', (e) => {
      if (!activeProp) return;
      activeProp.property_type = e.target.value;
      updateTerritorialAndConfrontantes(activeProp);
      if (activeProp.is_custom) persistCustomProperties();
      renderPropertyList();
    });

    document.getElementById('btn-save-property')?.addEventListener('click', () => {
      if (!activeProp) return;
      const typedName = (document.getElementById('custom-name')?.value || '').trim() || activeProp.name;
      const pType = document.getElementById('property-zone-type')?.value || 'rural';
      activeProp.name = typedName;
      activeProp.property_type = pType;
      activeProp.is_custom = true;
      if (!properties.some((p) => p.slug === activeProp.slug)) {
        properties.unshift(activeProp);
      }
      persistCustomProperties();
      renderPropertyList();
      alert(`"${typedName}" (${pType.toUpperCase()}) salvo na sua lista local!`);
    });

    renderPropertyList();

    function parseAndRecalculate(rawText) {
      const raw = (rawText || '').trim();
      if (!raw) return;
      const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const parsedVertices = lines.map((line, idx) => {
        const sep = line.includes(';') && !line.includes(',') ? ';' : ',';
        const parts = line.split(sep).map((s) => s.trim().replace(/^"|"$/g, ''));
        return {
          seq_order: idx + 1,
          code: parts[0] || `V-${idx + 1}`,
          latitude: parseFloat(parts[1]),
          longitude: parseFloat(parts[2]),
          altitude: parseFloat(parts[3] || '0'),
          sigma_x: parseFloat(parts[4] || '0.15'),
          sigma_y: parseFloat(parts[5] || '0.15'),
          limit_type: (parts[6] || 'LA1').toUpperCase(),
          confrontante: parts.slice(7).join(', ') || 'Confrontante'
        };
      }).filter((v) =>
        !Number.isNaN(v.latitude) &&
        !Number.isNaN(v.longitude) &&
        v.latitude >= -90 && v.latitude <= 90 &&
        v.longitude >= -180 && v.longitude <= 180
      );

      if (parsedVertices.length === 0) return;

      const base = activeProp || {
        slug: 'simulacao-custom',
        sncr_code: 'SIMULACAO-001',
        matricula: 'Em Processamento',
        municipality: 'Brasil',
        state_uf: 'BR',
        owner_name: 'Produtor Rural',
        rt_name: 'Eng. Cartógrafo',
        rt_crea: 'CREA-BR',
        datum: 'SIRGAS 2000',
        hemisphere: 'S'
      };
      const updated = analyzeProperty({
        ...base,
        name: document.getElementById('custom-name').value || base.name,
        utm_zone: Number(document.getElementById('custom-zone').value) || 23
      }, parsedVertices);
      renderProperty(updated);
    }

    document.getElementById('btn-recalc').addEventListener('click', () => {
      parseAndRecalculate(document.getElementById('csv-input').value);
    });

    const fileInput = document.getElementById('csv-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          alert('Arquivo excede o limite de segurança de 5 MB.');
          fileInput.value = '';
          return;
        }
        const cleanName = file.name.replace(/\.(csv|txt|xlsx|xls|ods)$/i, '');
        const isSpreadsheet = /\.(xlsx|xls|ods)$/i.test(file.name);
        const reader = new FileReader();
        reader.onload = (evt) => {
          let content = '';
          if (isSpreadsheet && window.XLSX) {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const targetName = workbook.SheetNames.find((s) => /perimetro/i.test(s)) || workbook.SheetNames[0];
            content = XLSX.utils.sheet_to_csv(workbook.Sheets[targetName]);
          } else {
            content = String(evt.target.result || '');
          }
          document.getElementById('custom-name').value = cleanName;
          document.getElementById('csv-input').value = content.trim();
          parseAndRecalculate(content);
        };
        if (isSpreadsheet) {
          reader.readAsArrayBuffer(file);
        } else {
          reader.readAsText(file, 'UTF-8');
        }
        fileInput.value = '';
      });
    }

    document.getElementById('biome-select')?.addEventListener('change', () => updateAdvancedAudit(activeProp));
    document.getElementById('fiscal-module-ha')?.addEventListener('input', () => updateAdvancedAudit(activeProp));
    document.getElementById('area-unit-select')?.addEventListener('change', () => {
      if (activeProp) renderProperty(activeProp, { skipFitBounds: true });
    });

    document.querySelectorAll('.tab-btn:not(.doc-tab-btn)').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn:not(.doc-tab-btn)').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane:not(.doc-tab-pane)').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab)?.classList.add('active');
      });
    });

    const gradeEl = document.getElementById('eng-grade');
    if (gradeEl) {
      gradeEl.addEventListener('input', () => {
        gradeEl.dataset.userEdited = '1';
        updateMultiEngineering(activeProp);
      });
    }
    ['eng-swell', 'eng-traffic-n', 'eng-cbr', 'eng-occ', 'eng-floors', 'eng-c', 'eng-rain', 'eng-pop', 'eng-slope'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => updateMultiEngineering(activeProp));
    });

    document.querySelectorAll('.doc-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.doc-tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.doc-tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.doctab)?.classList.add('active');
      });
    });

    const floodWlEl = document.getElementById('flood-wl');
    if (floodWlEl) {
      floodWlEl.addEventListener('input', () => {
        floodWlEl.dataset.userEdited = '1';
        updateMultiEngineering(activeProp);
      });
    }
    ['flood-rain', 'flood-cn', 'flood-show-3d', 'soil-type', 'soil-moist', 'soil-ph', 'soil-v1', 'soil-spt', 'petro-h', 'petro-phi', 'petro-k', 'petro-sw', 'petro-depth'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => updateMultiEngineering(activeProp));
        el.addEventListener('change', () => updateMultiEngineering(activeProp));
      }
    });

    document.getElementById('toggle-drag-map')?.addEventListener('change', () => {
      if (activeProp) renderProperty(activeProp, { skipFitBounds: true });
    });

    document.getElementById('btn-draw-mode')?.addEventListener('click', () => {
      setDrawingMode(!isDrawing);
      if (!isDrawing && activeProp) {
        drawPreviewLayer?.clearLayers();
        renderProperty(activeProp, { skipFitBounds: true });
      }
    });

    document.getElementById('btn-undo-point')?.addEventListener('click', () => {
      if (!isDrawing || drawnPoints.length === 0) return;
      drawnPoints.pop();
      renderDrawPreview();
    });

    document.getElementById('btn-finish-draw')?.addEventListener('click', () => {
      if (drawnPoints.length < 3) {
        alert('Clique em pelo menos 3 pontos no mapa para fechar a poligonal.');
        return;
      }
      const meanLon = drawnPoints.reduce((a, p) => a + p.longitude, 0) / drawnPoints.length;
      const autoZone = Math.floor((meanLon + 180) / 6) + 1;
      const typedCustomName = (document.getElementById('custom-name')?.value || '').trim();
      const customName = (typedCustomName && !properties.some((p) => p.name === typedCustomName))
        ? typedCustomName
        : `Área Demarcada (${new Date().toLocaleTimeString('pt-BR')})`;
      const pType = document.getElementById('property-zone-type')?.value || 'rural';
      const uniqueSlug = `area-${Date.now()}`;
      document.getElementById('custom-name').value = customName;
      document.getElementById('custom-zone').value = String(autoZone);
      const newProp = analyzeProperty({
        slug: uniqueSlug,
        name: customName,
        property_type: pType,
        is_custom: true,
        sncr_code: pType === 'urbano' ? 'CADASTRO-URBANO-MUN' : 'LEVANTAMENTO-CAMPO',
        matricula: pType === 'urbano' ? 'Lote Urbano Demarcado no Mapa' : 'Poligonal Rural Demarcada no Mapa',
        municipality: 'Brasil',
        state_uf: 'BR',
        owner_name: 'Proprietário',
        rt_name: 'Eng. Responsável',
        rt_crea: 'CREA-BR',
        datum: 'SIRGAS 2000',
        utm_zone: autoZone,
        hemisphere: drawnPoints[0].latitude < 0 ? 'S' : 'N'
      }, drawnPoints);
      properties.unshift(newProp);
      persistCustomProperties();
      setDrawingMode(false);
      drawPreviewLayer?.clearLayers();
      renderProperty(newProp);
    });

    document.getElementById('btn-copy-memorial').addEventListener('click', async () => {
      if (!activeProp) return;
      await navigator.clipboard.writeText(activeProp.memorial_text);
      const btn = document.getElementById('btn-copy-memorial');
      btn.textContent = 'Copiado!';
      setTimeout(() => { btn.textContent = 'Copiar Memorial'; }, 1800);
    });

    document.getElementById('btn-export-memorial').addEventListener('click', () => {
      if (!activeProp) return;
      downloadFile(`${activeProp.slug || 'imovel'}-memorial.txt`, activeProp.memorial_text, 'text/plain;charset=utf-8');
    });

    // Gerador de Cartas de Anuencia (Confrontantes — pronto para Cartorio / gov.br)
    document.getElementById('btn-export-anuencia')?.addEventListener('click', () => {
      if (!activeProp) return;
      const uniqueNeighbors = [...new Set(activeProp.vertices.map((v) => v.confrontante).filter(Boolean))];
      const sgl = computeSglMetrics(activeProp.vertices);
      const doc = uniqueNeighbors.map((neighbor, idx) => (
        `====================================================================\n` +
        `CARTA DE ANUÊNCIA E DECLARAÇÃO DE RESPEITO DE LIMITES (${idx + 1}/${uniqueNeighbors.length})\n` +
        `====================================================================\n` +
        `Confrontante: ${neighbor}\n` +
        `Imóvel Georreferenciado: ${activeProp.name} | SNCR: ${activeProp.sncr_code}\n` +
        `Matrícula: ${activeProp.matricula} | Município/UF: ${activeProp.municipality}/${activeProp.state_uf}\n` +
        `Proprietário(a): ${activeProp.owner_name}\n` +
        `Área Oficial (SGL/SIRGAS 2000): ${sgl.area_ha.toFixed(4)} ha | Perímetro: ${Number(activeProp.perimeter_m).toFixed(2)} m\n` +
        `Responsável Técnico: ${activeProp.rt_name} (${activeProp.rt_crea})\n\n` +
        `Declaro, para os devidos fins junto ao Cartório de Registro de Imóveis e ao INCRA/SIGEF, que reconheço e concordo com os limites, marcos e coordenadas SIRGAS 2000 descritos no memorial técnico do imóvel acima identificado, nada tendo a opor quanto à certificação e retificação de área.\n\n` +
        `Local e Data: ${activeProp.municipality}/${activeProp.state_uf}, ____/____/______.\n\n` +
        `_____________________________________________________\n` +
        `Assinatura do Confrontante (ou Assinatura Eletrônica gov.br)\n` +
        `CPF/CNPJ: _________________________\n\n`
      )).join('\n');
      downloadFile(`${activeProp.slug || 'imovel'}-cartas-anuencia.txt`, doc, 'text/plain;charset=utf-8');
    });

    // Exportacao Oficial Planilha .ODS (2 abas: identificacao + perimetro_1)
    document.getElementById('btn-export-ods')?.addEventListener('click', () => {
      if (!activeProp || !window.XLSX) return;
      const sgl = computeSglMetrics(activeProp.vertices);
      const wb = XLSX.utils.book_new();
      const wsId = XLSX.utils.aoa_to_sheet([
        ['CAMPO', 'VALOR'],
        ['Natureza do Serviço', 'Particular — Georreferenciamento (Lei 10.267/2001)'],
        ['Denominação do Imóvel', activeProp.name],
        ['Código INCRA / SNCR', activeProp.sncr_code],
        ['Matrícula', activeProp.matricula],
        ['Município / UF', `${activeProp.municipality}/${activeProp.state_uf}`],
        ['Proprietário / Detentor', activeProp.owner_name],
        ['Responsável Técnico', `${activeProp.rt_name} (${activeProp.rt_crea})`],
        ['Sistema Geodésico', 'SIRGAS 2000 (SGL — NTGIR 3ª Ed.)'],
        ['Área Oficial SGL (ha)', sgl.area_ha]
      ]);
      const perimRows = [
        ['Vértice', 'Longitude', 'Sigma_Lon (m)', 'Latitude', 'Sigma_Lat (m)', 'Altitude (m)', 'Sigma_h (m)', 'Método', 'Limite', 'Confrontante']
      ];
      activeProp.vertices.forEach((v) => {
        const method = /-V-|^V-/i.test(v.code) ? 'PA1' : 'PG1';
        perimRows.push([
          sanitizeCsvCell(v.code), v.longitude, v.sigma_x, v.latitude, v.sigma_y,
          v.altitude, v.sigma_h, method, sanitizeCsvCell(v.limit_type), sanitizeCsvCell(v.confrontante)
        ]);
      });
      const wsPerim = XLSX.utils.aoa_to_sheet(perimRows);
      XLSX.utils.book_append_sheet(wb, wsId, 'identificacao');
      XLSX.utils.book_append_sheet(wb, wsPerim, 'perimetro_1');
      XLSX.writeFile(wb, `${activeProp.slug || 'imovel'}-sigef.ods`, { bookType: 'ods' });
    });

    // Construtor de Paralela / Offset PA1 (Civil 3D) exato em UTM + feedback visual e exportacao CSV
    let lastPa1Vertices = [];
    document.getElementById('btn-apply-offset')?.addEventListener('click', () => {
      if (!activeProp || !activeProp.vertices || activeProp.vertices.length < 3) return;
      const offsetM = Math.max(0.5, parseFloat(document.getElementById('c3d-offset-m')?.value || '15'));
      const verts = activeProp.vertices;
      const zone = Number(activeProp.utm_zone || 23);
      const hemi = activeProp.hemisphere || 'S';

      const meanE = verts.reduce((a, v) => a + Number(v.easting), 0) / verts.length;
      const meanN = verts.reduce((a, v) => a + Number(v.northing), 0) / verts.length;

      const pa1Verts = verts.map((v, idx) => {
        const de = Number(v.easting) - meanE;
        const dn = Number(v.northing) - meanN;
        const distToCenter = Math.hypot(de, dn) || 1;
        const shift = Math.min(offsetM, distToCenter * 0.85);
        const newE = Number((Number(v.easting) - (de / distToCenter) * shift).toFixed(3));
        const newN = Number((Number(v.northing) - (dn / distToCenter) * shift).toFixed(3));
        const ll = utmToLatLon(newE, newN, zone, hemi);
        return {
          code: `V-PA1-${String(idx + 1).padStart(4, '0')}`,
          easting: newE,
          northing: newN,
          latitude: ll.latitude,
          longitude: ll.longitude,
          altitude: Number(v.altitude || 0),
          method: 'PA1'
        };
      });
      lastPa1Vertices = pa1Verts;

      // Calcula area interna remanescente e area da faixa PA1 (Shoelace UTM)
      let sumPa1 = 0;
      let perimPa1 = 0;
      for (let i = 0; i < pa1Verts.length; i++) {
        const p1 = pa1Verts[i];
        const p2 = pa1Verts[(i + 1) % pa1Verts.length];
        sumPa1 += p1.easting * p2.northing - p2.easting * p1.northing;
        perimPa1 += Math.hypot(p2.easting - p1.easting, p2.northing - p1.northing);
      }
      const remAreaM2 = Math.abs(sumPa1) / 2;
      const stripAreaM2 = Math.max(0, Number(activeProp.area_m2 || 0) - remAreaM2);
      const unitKey = document.getElementById('area-unit-select')?.value || 'ha';

      // Plota no Mapa 2D
      if (map && offsetLayer) {
        offsetLayer.clearLayers();
        const offsetLatLngs = pa1Verts.map((p) => [p.latitude, p.longitude]);
        const pa1Poly = L.polygon(offsetLatLngs, {
          color: '#f59e0b',
          weight: 3,
          dashArray: '8,5',
          fillColor: '#f59e0b',
          fillOpacity: 0.14
        }).bindPopup(`<strong>Faixa Paralela PA1 (Offset ${offsetM} m)</strong><br>Área da Faixa/APP: ${formatAreaFromM2(stripAreaM2, unitKey)}<br>Área Remanescente: ${formatAreaFromM2(remAreaM2, unitKey)}`).addTo(offsetLayer);
        pa1Verts.forEach((p) => {
          L.circleMarker([p.latitude, p.longitude], {
            radius: 4.5, color: '#ffffff', weight: 1.5, fillColor: '#f59e0b', fillOpacity: 1
          }).bindTooltip(p.code, { direction: 'top' }).addTo(offsetLayer);
        });
        pa1Poly.openPopup();
      }

      // Exibe painel de resultado imediato no Civil 3D com botoes de acao
      const box = document.getElementById('pa1-result-box');
      if (box) {
        box.style.display = 'block';
        const previewLines = pa1Verts.map((p) => `${p.code}: E ${p.easting.toFixed(3)} | N ${p.northing.toFixed(3)} (${p.latitude}, ${p.longitude})`).join(' · ');
        box.innerHTML = `
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.4rem;">
            <strong>✅ Paralela Virtual PA1 (${offsetM} m) gerada com ${pa1Verts.length} vértices!</strong>
            <span class="toolbar" style="margin:0;">
              <button id="btn-pa1-goto-map" type="button" class="btn" style="padding:0.25rem 0.6rem;font-size:0.76rem;">🗺️ Ver no Mapa</button>
              <button id="btn-pa1-csv" type="button" class="btn btn-primary" style="padding:0.25rem 0.6rem;font-size:0.76rem;">📥 Baixar Vértices PA1 (.CSV)</button>
            </span>
          </div>
          <div><strong>Área da Faixa/APP:</strong> ${escapeHtml(formatAreaFromM2(stripAreaM2, unitKey))} · <strong>Área Remanescente:</strong> ${escapeHtml(formatAreaFromM2(remAreaM2, unitKey))} · <strong>Perímetro PA1:</strong> ${perimPa1.toFixed(2)} m</div>
          <div style="margin-top:0.35rem;font-family:monospace;font-size:0.74rem;color:var(--muted);">${escapeHtml(previewLines)}</div>
        `;
        document.getElementById('btn-pa1-goto-map')?.addEventListener('click', () => {
          document.getElementById('map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        document.getElementById('btn-pa1-csv')?.addEventListener('click', () => {
          const header = 'vertice,latitude,longitude,easting_utm,northing_utm,altitude_m,metodo';
          const rows = lastPa1Vertices.map((p) =>
            `${sanitizeCsvCell(p.code)},${p.latitude},${p.longitude},${p.easting},${p.northing},${p.altitude},PA1`
          );
          downloadFile(`${activeProp.slug || 'imovel'}-paralela-pa1-${offsetM}m.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
        });
      }
    });

    function updateLgpdUi() {
      const granted = sessionStorage.getItem('sigef_lgpd_gps') === 'granted';
      const statusEl = document.getElementById('lgpd-status-text');
      const revokeBtn = document.getElementById('btn-lgpd-revoke');
      if (statusEl) {
        statusEl.textContent = granted
          ? '🔓 LGPD (Lei 13.709/2018): GPS autorizado nesta sessão (processamento local, sem gravação em banco).'
          : '🔒 LGPD (Lei 13.709/2018): Localização GPS não coletada.';
      }
      if (revokeBtn) revokeBtn.style.display = granted ? 'inline-block' : 'none';
    }

    function requestGpsWithLocation() {
      if (!navigator.geolocation) {
        alert('Geolocalização GPS não suportada neste navegador.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          if (map) map.setView([lat, lon], 15);
          fetchWeatherForCoords(lat, lon, 'Sua Localização Atual (GPS)', true);
        },
        (err) => alert(`Não foi possível obter a localização GPS (${err.message}).`),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }

    updateLgpdUi();

    const lgpdModal = document.getElementById('lgpd-modal');
    document.getElementById('btn-gps-location')?.addEventListener('click', () => {
      if (sessionStorage.getItem('sigef_lgpd_gps') === 'granted') {
        requestGpsWithLocation();
      } else if (lgpdModal) {
        lgpdModal.classList.add('open');
      }
    });

    document.getElementById('btn-lgpd-deny')?.addEventListener('click', () => {
      sessionStorage.removeItem('sigef_lgpd_gps');
      if (lgpdModal) lgpdModal.classList.remove('open');
      updateLgpdUi();
    });

    document.getElementById('btn-lgpd-accept')?.addEventListener('click', () => {
      const remember = document.getElementById('lgpd-remember-session')?.checked;
      if (remember) sessionStorage.setItem('sigef_lgpd_gps', 'granted');
      if (lgpdModal) lgpdModal.classList.remove('open');
      updateLgpdUi();
      requestGpsWithLocation();
    });

    document.getElementById('btn-lgpd-revoke')?.addEventListener('click', () => {
      sessionStorage.removeItem('sigef_lgpd_gps');
      updateLgpdUi();
      if (activeProp) fetchLiveWeather(activeProp, false);
    });

    let is3DMapActive = false;
    document.getElementById('btn-toggle-3d-map')?.addEventListener('click', () => {
      is3DMapActive = !is3DMapActive;
      const map2dEl = document.getElementById('map');
      const map3dEl = document.getElementById('map-3d');
      const btn3d = document.getElementById('btn-toggle-3d-map');
      const btnFly1m = document.getElementById('btn-fly-1m');
      if (map2dEl) map2dEl.style.display = is3DMapActive ? 'none' : 'block';
      if (map3dEl) map3dEl.style.display = is3DMapActive ? 'block' : 'none';
      if (btnFly1m) btnFly1m.style.display = is3DMapActive ? 'inline-block' : 'none';
      if (btn3d) btn3d.textContent = is3DMapActive ? '🗺️ Voltar ao Mapa 2D' : '🏔️ Terreno 3D Real (Zoom 1m)';
      if (is3DMapActive && window.Map3DTerrain) {
        window.Map3DTerrain.open(activeProp);
      } else if (map) {
        setTimeout(() => map.invalidateSize(), 100);
      }
    });

    document.getElementById('btn-fly-1m')?.addEventListener('click', () => {
      if (window.Map3DTerrain) window.Map3DTerrain.fly1m(activeProp);
    });

    const legalModal = document.getElementById('legal-import-modal');
    const fieldFileInput = document.getElementById('field-file-input');

    document.getElementById('btn-field-import')?.addEventListener('click', () => {
      if (legalModal) legalModal.classList.add('open');
    });

    document.getElementById('btn-legal-cancel')?.addEventListener('click', () => {
      if (legalModal) legalModal.classList.remove('open');
    });

    document.getElementById('btn-legal-confirm')?.addEventListener('click', () => {
      const checked = document.getElementById('legal-accept-check')?.checked;
      if (!checked) {
        alert('Marque a declaração de sigilo e conformidade legal brasileira antes de importar os dados.');
        return;
      }
      if (legalModal) legalModal.classList.remove('open');
      if (fieldFileInput) fieldFileInput.click();
    });

    fieldFileInput?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        alert('Arquivo excede o limite de segurança de 5 MB.');
        fieldFileInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        const content = String(evt.target.result || '');
        const zone = Number(document.getElementById('custom-zone')?.value || '23');
        const verts = parseFieldEquipmentFile(file.name, content, zone);
        if (verts.length < 3) {
          alert('Não foram encontrados pelo menos 3 vértices válidos no arquivo de Estação Total / Drone.');
          return;
        }
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        const meanLon = verts.reduce((a, v) => a + v.longitude, 0) / verts.length;
        const autoZone = Math.floor((meanLon + 180) / 6) + 1;
        document.getElementById('custom-name').value = cleanName;
        document.getElementById('custom-zone').value = String(autoZone);
        const importedProp = analyzeProperty({
          slug: 'levantamento-sigiloso-local',
          name: `${cleanName} (Sigiloso Local)`,
          sncr_code: 'PROCESSAMENTO-LOCAL-LGPD',
          matricula: 'Estação Total / Drone — Zero-Upload',
          municipality: 'Brasil',
          state_uf: 'BR',
          owner_name: 'Sigiloso (Processado Localmente)',
          rt_name: 'Eng. Responsável (CREA/ART)',
          rt_crea: 'CREA-BR',
          datum: 'SIRGAS 2000',
          utm_zone: autoZone,
          hemisphere: verts[0].latitude < 0 ? 'S' : 'N'
        }, verts);
        renderProperty(importedProp);
      };
      reader.readAsText(file, 'UTF-8');
      fieldFileInput.value = '';
    });

    document.getElementById('btn-wipe-private')?.addEventListener('click', () => {
      sessionStorage.clear();
      if (properties[0]) {
        renderProperty(properties[0]);
      }
      alert('Dados sigilosos e cache de sessão removidos da memória do navegador.');
    });

    document.getElementById('btn-fetch-weather')?.addEventListener('click', () => {
      if (activeProp) fetchLiveWeather(activeProp, true);
    });
    document.getElementById('btn-apply-weather')?.addEventListener('click', () => {
      applyWeatherToCalculations();
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    document.getElementById('btn-export-csv').addEventListener('click', () => {
      if (!activeProp) return;
      const header = 'vertice,latitude,longitude,easting_utm,northing_utm,altitude_m,sigma_h_m,tipo_limite,confrontante';
      const rows = activeProp.vertices.map((v) =>
        `${sanitizeCsvCell(v.code)},${v.latitude},${v.longitude},${v.easting},${v.northing},${v.altitude},${v.sigma_h},${sanitizeCsvCell(v.limit_type)},"${sanitizeCsvCell(v.confrontante).replace(/"/g, '""')}"`
      );
      downloadFile(`${activeProp.slug || 'imovel'}-sigef.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    });

    document.getElementById('btn-export-geojson').addEventListener('click', () => {
      if (!activeProp || activeProp.vertices.length < 3) return;
      const coords = activeProp.vertices.map((v) => [Number(v.longitude), Number(v.latitude)]);
      coords.push(coords[0]);
      const geojson = {
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          properties: {
            name: activeProp.name,
            sncr_code: activeProp.sncr_code,
            datum: activeProp.datum,
            utm_zone: activeProp.utm_zone,
            area_ha: activeProp.area_ha,
            perimeter_m: activeProp.perimeter_m,
            sigef_compliant: activeProp.sigef_compliant
          },
          geometry: { type: 'Polygon', coordinates: [coords] }
        }]
      };
      downloadFile(`${activeProp.slug || 'imovel'}.geojson`, JSON.stringify(geojson, null, 2), 'application/geo+json');
    });
  });
})();
