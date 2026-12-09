// SIGEF Studio BR — Módulo Civil 3D Web (Superfície TIN 3D + Perfil Longitudinal com Zoom, Pan e Rótulos Inteligentes)
(function () {
  let rotZ = 0.65;
  let rotX = 0.85;
  let zoom3d = 1.0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragMode = 'rotate';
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
    const scale = ((Math.min(w, h) * 0.56) / span) * zoom3d;

    function project(e, n, z) {
      const x0 = (e - cx) * scale;
      const y0 = (n - cy) * scale;
      const z0 = (z - cz) * scale * exag;

      const xr = x0 * Math.cos(rotZ) - y0 * Math.sin(rotZ);
      const yr = x0 * Math.sin(rotZ) + y0 * Math.cos(rotZ);
      const yp = yr * Math.cos(rotX) - z0 * Math.sin(rotX);
      const zp = yr * Math.sin(rotX) + z0 * Math.cos(rotX);
      const persp = 680 / Math.max(120, 680 + zp * 0.3);

      return {
        sx: w / 2 + panX + xr * persp,
        sy: h / 2 + panY - yp * persp,
        depth: zp
      };
    }

    // Plano 3D do Greide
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

    // Plano 3D de Inundacao
    if (showFlood && !Number.isNaN(floodWl)) {
      const floodPts = verts.map((v) => project(v.easting, v.northing, floodWl));
      ctx.beginPath();
      floodPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Triangulacao TIN
    const meanAlt = alts.reduce((a, b) => a + b, 0) / alts.length;
    const centerP = project(cx, cy, meanAlt);
    const terrainPts = verts.map((v) => project(v.easting, v.northing, Number(v.altitude || 0)));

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

    // Estacas verticais e rotulos deslocados radialmente para fora (evita sobreposicao)
    const placedLabels = [];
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

      const vx = tp.sx - centerP.sx;
      const vy = tp.sy - centerP.sy;
      const vLen = Math.hypot(vx, vy) || 1;
      let lx = tp.sx + (vx / vLen) * 14;
      let ly = tp.sy + (vy / vLen) * 14;

      // Evita sobreposicao com rotulos anteriores
      const tooClose = placedLabels.some((pl) => Math.abs(pl.x - lx) < 55 && Math.abs(pl.y - ly) < 12);
      if (!tooClose || zoom3d >= 1.5) {
        placedLabels.push({ x: lx, y: ly });
        ctx.fillStyle = '#e6edf3';
        ctx.font = '10.5px monospace';
        const txt = `${verts[i].code} (${Number(verts[i].altitude || 0).toFixed(1)}m)`;
        ctx.fillText(txt, lx - (vx < 0 ? 48 : 0), ly);
      }
    });

    ctx.fillStyle = '#91a4b7';
    ctx.font = '11px sans-serif';
    ctx.fillText(`Superfície TIN 3D · Zoom: ${zoom3d.toFixed(1)}x · Exagero: ${exag}x · Scroll: Zoom | Arraste: Girar | Shift+Arraste: Mover`, 12, 18);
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

    const stations = [];
    let accDist = 0;
    verts.forEach((v, i) => {
      stations.push({ code: v.code, dist: accDist, z: Number(v.altitude || 0) });
      accDist += Number((segs[i] && segs[i].distance_m) || 0);
    });
    stations.push({ code: verts[0].code, dist: accDist, z: Number(verts[0].altitude || 0) });

    const padL = 52;
    const padR = 20;
    const padT = 28;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const zVals = stations.map((s) => s.z).concat([grade, showFlood ? floodWl : grade]);
    const midZ = (Math.min(...zVals) + Math.max(...zVals)) / 2;
    const halfSpanZ = Math.max((Math.max(...zVals) - Math.min(...zVals)) / 2 + 2, 2.5) / Math.max(0.6, Math.min(zoom3d, 3));
    const minZ = midZ - halfSpanZ;
    const maxZ = midZ + halfSpanZ;
    const totalD = Math.max(accDist, 1);

    const toX = (d) => padL + (d / totalD) * plotW;
    const toY = (z) => padT + plotH - ((z - minZ) / Math.max(maxZ - minZ, 0.5)) * plotH;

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

    ctx.beginPath();
    ctx.moveTo(padL, yGrade);
    ctx.lineTo(w - padR, yGrade);
    ctx.strokeStyle = '#38bdf8';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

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
      ctx.fillText(`Cheia ${floodWl.toFixed(1)}m`, w - padR - 82, yFlood - 5);
    }

    ctx.beginPath();
    stations.forEach((s, i) => (i === 0 ? ctx.moveTo(toX(s.dist), toY(s.z)) : ctx.lineTo(toX(s.dist), toY(s.z))));
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    let lastLabelX = -100;
    stations.forEach((s, i) => {
      const x = toX(s.dist);
      const y = toY(s.z);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (i < stations.length - 1 && x - lastLabelX >= 36) {
        lastLabelX = x;
        ctx.fillStyle = '#91a4b7';
        ctx.font = '10px monospace';
        ctx.fillText(`${Math.round(s.dist)}m`, x - 10, h - 10);
      }
    });

    ctx.fillStyle = '#e6edf3';
    ctx.font = '11px sans-serif';
    ctx.fillText(`Perfil Longitudinal (Zoom ${zoom3d.toFixed(1)}x) · Verde: Terreno | Azul: Greide | Vermelho: Corte`, padL, 16);
  }

  function redrawAll() {
    if (!currentProp) return;
    render3DTerrain(currentProp);
    renderProfileView(currentProp);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas-3d-terrain');
    if (canvas) {
      canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        dragMode = (e.shiftKey || e.button === 2) ? 'pan' : 'rotate';
        lastX = e.clientX;
        lastY = e.clientY;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        zoom3d = Math.min(5.0, Math.max(0.5, zoom3d * factor));
        redrawAll();
      }, { passive: false });

      window.addEventListener('mouseup', () => { isDragging = false; });
      window.addEventListener('mousemove', (e) => {
        if (!isDragging || !currentProp) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (dragMode === 'pan') {
          panX += dx;
          panY += dy;
        } else {
          rotZ += dx * 0.01;
          rotX = Math.min(1.45, Math.max(0.15, rotX + dy * 0.01));
        }
        lastX = e.clientX;
        lastY = e.clientY;
        render3DTerrain(currentProp);
      });
    }

    document.getElementById('btn-c3d-zoom-in')?.addEventListener('click', () => {
      zoom3d = Math.min(5.0, zoom3d * 1.25);
      redrawAll();
    });
    document.getElementById('btn-c3d-zoom-out')?.addEventListener('click', () => {
      zoom3d = Math.max(0.5, zoom3d * 0.8);
      redrawAll();
    });
    document.getElementById('btn-c3d-reset')?.addEventListener('click', () => {
      zoom3d = 1.0;
      panX = 0;
      panY = 0;
      rotZ = 0.65;
      rotX = 0.85;
      redrawAll();
    });
    document.getElementById('btn-c3d-expand')?.addEventListener('click', (e) => {
      const grid = document.querySelector('.c3d-grid');
      if (!grid) return;
      const expanded = grid.classList.toggle('expanded');
      e.target.textContent = expanded ? '🗗 Compactar' : '⛶ Expandir';
      const c1 = document.getElementById('canvas-3d-terrain');
      const c2 = document.getElementById('canvas-profile-2d');
      if (c1 && c2) {
        c1.width = expanded ? 920 : 540;
        c1.height = expanded ? 420 : 300;
        c2.width = expanded ? 920 : 540;
        c2.height = expanded ? 340 : 300;
        redrawAll();
      }
    });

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
