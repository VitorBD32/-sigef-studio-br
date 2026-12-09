// SIGEF Studio BR — Mapa 3D Real do Terreno (MapLibre GL JS + Satélite Esri + AWS Terrarium DEM)
(function () {
  let map3d = null;
  let map3dReady = false;
  let pendingProp = null;

  function buildGeoJson(prop) {
    if (!prop || !prop.vertices || prop.vertices.length < 3) {
      return { type: 'FeatureCollection', features: [] };
    }
    const ring = prop.vertices.map((v) => [Number(v.longitude), Number(v.latitude)]);
    ring.push(ring[0]);
    return {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { name: prop.name || 'Imóvel' },
        geometry: { type: 'Polygon', coordinates: [ring] }
      }]
    };
  }

  function centroidOf(prop) {
    const verts = prop.vertices;
    const lat = verts.reduce((a, v) => a + Number(v.latitude), 0) / verts.length;
    const lon = verts.reduce((a, v) => a + Number(v.longitude), 0) / verts.length;
    return [lon, lat];
  }

  function boundsOf(prop) {
    const lons = prop.vertices.map((v) => Number(v.longitude));
    const lats = prop.vertices.map((v) => Number(v.latitude));
    return [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)]
    ];
  }

  function safelyEnableTerrain() {
    if (!map3d || !map3dReady) return;
    try {
      map3d.setTerrain({ source: 'awsTerrain', exaggeration: 1.5 });
    } catch (_e) {
      try { map3d.setTerrain(null); } catch (_err) { /* ignore */ }
    }
  }

  function initMap3D(prop) {
    if (map3d || !window.maplibregl) return;
    const container = document.getElementById('map-3d');
    if (!container) return;

    const center = prop && prop.vertices && prop.vertices.length > 0 ? centroidOf(prop) : [-47.807, -21.172];

    map3d = new maplibregl.Map({
      container: 'map-3d',
      maxPitch: 85,
      maxZoom: 22,
      center,
      zoom: 16,
      pitch: 60,
      bearing: -20,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'Esri World Imagery'
          },
          awsTerrain: {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 14,
            attribution: 'AWS Open Data Terrain Tiles'
          }
        },
        layers: [
          {
            id: 'bg-sky',
            type: 'background',
            paint: { 'background-color': '#0d1b2a' }
          },
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite',
            minzoom: 0,
            maxzoom: 22
          }
        ]
      }
    });

    map3d.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map3d.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

    map3d.on('load', () => {
      map3dReady = true;
      map3d.resize();

      map3d.addSource('sigef-parcel', {
        type: 'geojson',
        data: buildGeoJson(pendingProp || prop)
      });
      map3d.addLayer({
        id: 'sigef-parcel-fill',
        type: 'fill',
        source: 'sigef-parcel',
        paint: {
          'fill-color': '#10b981',
          'fill-opacity': 0.25
        }
      });
      map3d.addLayer({
        id: 'sigef-parcel-outline',
        type: 'line',
        source: 'sigef-parcel',
        paint: {
          'line-color': '#34d399',
          'line-width': 3.5
        }
      });

      updateParcel(pendingProp || prop, true);
    });

    map3d.on('error', (e) => {
      if (e && e.sourceId === 'awsTerrain') {
        try { map3d.setTerrain(null); } catch (_err) { /* ignore */ }
      }
    });
  }

  function updateParcel(prop, recenter = false) {
    pendingProp = prop;
    if (!map3d || !map3dReady || !prop || !prop.vertices || prop.vertices.length < 3) return;

    const src = map3d.getSource('sigef-parcel');
    if (src) src.setData(buildGeoJson(prop));

    if (recenter) {
      // Desliga terrain antes de mover a camera para evitar bug de FBO preto no MapLibre v4
      try { map3d.setTerrain(null); } catch (_e) { /* ignore */ }
      map3d.resize();
      map3d.fitBounds(boundsOf(prop), {
        padding: 50,
        maxZoom: 18,
        pitch: 60,
        bearing: -20,
        duration: 0
      });
      // Reativa o relevo 3D somente apos os tiles de satelite estarem prontos na nova area
      map3d.once('idle', () => {
        safelyEnableTerrain();
        map3d.triggerRepaint();
      });
    }
  }

  function flyToGround1m(prop) {
    const target = prop || pendingProp;
    if (!map3d || !target || !target.vertices || target.vertices.length === 0) return;
    map3d.easeTo({
      center: centroidOf(target),
      zoom: 20.5,
      pitch: 78,
      bearing: 25,
      duration: 1200
    });
  }

  window.Map3DTerrain = {
    open(prop) {
      pendingProp = prop;
      if (!map3d) {
        requestAnimationFrame(() => setTimeout(() => initMap3D(prop), 80));
      } else {
        requestAnimationFrame(() => {
          setTimeout(() => {
            map3d.resize();
            updateParcel(prop, true);
          }, 80);
        });
      }
    },
    update(prop, recenter = false) {
      updateParcel(prop, recenter);
    },
    fly1m(prop) {
      flyToGround1m(prop);
    }
  };
})();
