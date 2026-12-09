// SIGEF Studio BR — Módulo Civil 3D Web (Superfície TIN 3D + Perfil Longitudinal + Offset PA1)
(function () {
  let rotZ = 0.65;
  let rotX = 0.85;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let currentProp = null;

  function render3DTerrain(prop) {
    const canvas = document.getElementById('canvas-3d-terrain');
    if (!canvas || !prop || !prop.vertices || prop.vertices.length < 3) return;
    currentProp = prop;

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Fundo engenharia CAD escuro
    ctx.fillStyle = '#070c12';
    ctx.fillRect(0, 0, w, h);

    const verts = prop.vertices;
    const exag = parseFloat(document.getElementById('c3d-exag')?.value || '6');
    const grade = parseFloat(document.getElementById('eng-grade')?.value || '540');
    const showFlood = document.getElementById('flood-show-3d')?.checked !== false;
    const floodWl = parseFloat(document.getElementById('flood-wl')?.value || String(grade));

    const minE = Math.min(...verts.map((v) => v.easting));
    const maxE = Math.max(...verts.map((v) => v.easting));
    const minN = Math.min(...verts.map((v) => v.northing));
    const maxN = Math.max(...verts.map((v) => v.northing));
    const alts = verts.map((v) => Number(v.altitude || 0));
    const minZ = Math.min(...alts, grade, showFlood ? floodWl : grade);
    const maxZ = Math.max(...alts, grade, showFlood ? floodWl : grade);

    const cx = (minE + maxE) / 2;
    const cy = (minN + maxN) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxE - minE, maxN - minN, 1);
    const scale = (Math.min(w, h) * 0.56) / span;

    function project(e, n, z) {
      const x0 = (e - cx) * scale;
      const y0 = (n - cy) * scale;
      const z0 = (z - cz) * scale * exag;

      // Rotacao em Z (azimute)
      const xr = x0 * Math.cos(rotZ) - y0 * Math.sin(rotZ);
      const yr = x0 * Math.sin(rotZ) + y0 * Math.cos(rotZ);
      // Inclinacao em X (elevacao)
      const yp = yr * Math.cos(rotX) - z0 * Math.sin(rotX);
      const zp = yr * Math.sin(rotX) + z0 * Math.cos(rotX);
      const persp = 650 / (650 + zp * 0.35);

      return {
        sx: w / 2 + xr * persp,
        sy: h / 2 - yp * persp,
        depth: zp
      };
    }

    // Grade de referencia 3D na cota de projeto (Greide Civil 3D)
    const gradePts = verts.map((v) => project(v.easting, v.northing, grade));
    ctx.beginPath();
    gradePts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Plano 3D de Inundacao / Lamina d'Agua (azul translúcido)
    if (showFlood && !Number.isNaN(floodWl)) {
      const floodPts = verts.map((v) => project(v.easting, v.northing, floodWl));
      ctx.beginPath();
      floodPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.26)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Centroide para triangulacao TIN (fan triangulation)
    const meanAlt = alts.reduce((a, b) => a + b, 0) / alts.length;
    const centerP = project(cx, cy, meanAlt);
    const terrainPts = verts.map((v) => project(v.easting, v.northing, Number(v.altitude || 0)));

    // Triangulos TIN com cor por corte/aterro em relacao ao greide
    for (let i = 0; i < verts.length; i++) {
      const next = (i + 1) % verts.length;
      const p1 = terrainPts[i];
      const p2 = terrainPts[next];
      const triAvgZ = (Number(verts[i].altitude || 0) + Number(verts[next].altitude || 0) + meanAlt) / 3;
      const isCut = triAvgZ >= grade;

      ctx.beginPath();
      ctx.moveTo(centerP.sx, centerP.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.closePath();
      ctx.fillStyle = isCut ? 'rgba(16, 185, 129, 0.28)' : 'rgba(245, 158, 11, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Estacas verticais (cota terreno -> greide) e rotulos dos vertices
    terrainPts.forEach((tp, i) => {
      const gp = gradePts[i];
      const dz = Number(verts[i].altitude || 0) - grade;
      ctx.beginPath();
      ctx.moveTo(gp.sx, gp.sy);
      ctx.lineTo(tp.sx, tp.sy);
      ctx.strokeStyle = dz >= 0 ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tp.sx, tp.sy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#e6edf3';
      ctx.font = '11px monospace';
      ctx.fillText(`${verts[i].code} (${Number(verts[i].altitude || 0).toFixed(1)}m)`, tp.sx + 7, tp.sy - 4);
    });

    // Legenda HUD Civil 3D
    ctx.fillStyle = '#91a4b7';
    ctx.font = '11px sans-serif';
    ctx.fillText(`Superfície TIN 3D · Exagero Vertical: ${exag}x · Greide: ${grade.toFixed(1)}m · Arraste para rotacionar`, 12, 20);
  }

  function renderProfileView(prop) {
    const canvas = document.getElementById('canvas-profile-2d');
    if (!canvas || !prop || !prop.vertices || prop.vertices.length < 2) return;

    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070c12';
    ctx.fillRect(0, 0, w, h);

    const verts = prop.vertices;
    const segs = prop.segments || [];
    const grade = parseFloat(document.getElementById('eng-grade')?.value || '540');
    const showFlood = document.getElementById('flood-show-3d')?.checked !== false;
    const floodWl = parseFloat(document.getElementById('flood-wl')?.value || String(grade));

    // Distancias acumuladas (estacas) fechando o perimetro
    const stations = [];
    let accDist = 0;
    verts.forEach((v, i) => {
      stations.push({ code: v.code, dist: accDist, z: Number(v.altitude || 0) });
      accDist += Number((segs[i] && segs[i].distance_m) || 0);
    });
    stations.push({ code: verts[0].code, dist: accDist, z: Number(verts[0].altitude || 0) });

    const padL = 52;
    const padR = 20;
    const padT = 26;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const zVals = stations.map((s) => s.z).concat([grade, showFlood ? floodWl : grade]);
    const minZ = Math.min(...zVals) - 2;
    const maxZ = Math.max(...zVals) + 2;
    const totalD = Math.max(accDist, 1);

    const toX = (d) => padL + (d / totalD) * plotW;
    const toY = (z) => padT + plotH - ((z - minZ) / Math.max(maxZ - minZ, 1)) * plotH;

    // Grade de fundo
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const zTick = minZ + ((maxZ - minZ) * i) / 4;
      const y = toY(zTick);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#91a4b7';
      ctx.font = '10px monospace';
      ctx.fillText(`${zTick.toFixed(1)}m`, 6, y + 3);
    }

    // Hachura Corte (vermelho) e Aterro (ambar) entre terreno e greide
    const yGrade = toY(grade);
    for (let i = 0; i < stations.length - 1; i++) {
      const s1 = stations[i];
      const s2 = stations[i + 1];
      const isCut = (s1.z + s2.z) / 2 >= grade;
      ctx.beginPath();
      ctx.moveTo(toX(s1.dist), toY(s1.z));
      ctx.lineTo(toX(s2.dist), toY(s2.z));
      ctx.lineTo(toX(s2.dist), yGrade);
      ctx.lineTo(toX(s1.dist), yGrade);
      ctx.closePath();
      ctx.fillStyle = isCut ? 'rgba(239, 68, 68, 0.22)' : 'rgba(245, 158, 11, 0.22)';
      ctx.fill();
    }

    // Linha do Greide (azul tracejada)
    ctx.beginPath();
    ctx.moveTo(padL, yGrade);
    ctx.lineTo(w - padR, yGrade);
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Linha de Cota de Inundacao (ciano solido com preenchimento azul)
    if (showFlood && !Number.isNaN(floodWl)) {
      const yFlood = toY(floodWl);
      ctx.beginPath();
      ctx.moveTo(padL, yFlood);
      ctx.lineTo(w - padR, yFlood);
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.font = '10px monospace';
      ctx.fillText(`Cheia ${floodWl.toFixed(1)}m`, w - padR - 82, yFlood - 4);
    }

    // Linha do Terreno Natural (verde)
    ctx.beginPath();
    stations.forEach((s, i) => (i === 0 ? ctx.moveTo(toX(s.dist), toY(s.z)) : ctx.lineTo(toX(s.dist), toY(s.z))));
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Estacas no eixo X
    stations.forEach((s, i) => {
      const x = toX(s.dist);
      const y = toY(s.z);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (i < stations.length - 1) {
        ctx.fillStyle = '#91a4b7';
        ctx.font = '10px monospace';
        ctx.fillText(`${Math.round(s.dist)}m`, x - 10, h - 10);
      }
    });

    ctx.fillStyle = '#e6edf3';
    ctx.font = '11px sans-serif';
    ctx.fillText('Perfil Longitudinal (Civil 3D) · Verde: Terreno Natural | Azul: Greide | Vermelho: Corte | Âmbar: Aterro', padL, 16);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas-3d-terrain');
    if (canvas) {
      canvas.addEventListener('mousedown', (e) => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
      window.addEventListener('mouseup', () => { isDragging = false; });
      window.addEventListener('mousemove', (e) => {
        if (!isDragging || !currentProp) return;
        rotZ += (e.clientX - lastX) * 0.01;
        rotX = Math.min(1.45, Math.max(0.15, rotX + (e.clientY - lastY) * 0.01));
        lastX = e.clientX;
        lastY = e.clientY;
        render3DTerrain(currentProp);
      });
    }
    document.getElementById('c3d-exag')?.addEventListener('input', () => {
      if (currentProp) render3DTerrain(currentProp);
    });
  });

  window.Civil3DViewer = {
    update(prop) {
      render3DTerrain(prop);
      renderProfileView(prop);
    }
  };
})();
