// SIGEF Studio BR — Mapa 3D Real do Terreno (MapLibre GL JS + AWS Elevation Tiles Terrarium + Satélite Esri)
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
      zoom: 15.2,
      pitch: 62,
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
            paint: { 'background-color': '#0b192c' }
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

      // Ativa relevo 3D real AWS Terrarium apos o mapa base carregar
      try {
        map3d.setTerrain({ source: 'awsTerrain', exaggeration: 1.6 });
      } catch (_e) { /* fallback para 3D inclinado sem DEM se WebGL limitar */ }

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
          'fill-opacity': 0.24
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
      if (pendingProp) updateParcel(pendingProp, true);
    });

    map3d.on('error', (e) => {
      // Se tiles de terreno falharem por rede/WebGL, desativa terrain para manter satelite 3D visivel
      if (e && e.sourceId === 'awsTerrain') {
        try { map3d.setTerrain(null); } catch (_err) { /* ignore */ }
      }
    });
  }

  function updateParcel(prop, fly = false) {
    pendingProp = prop;
    if (!map3d || !map3dReady || !prop || !prop.vertices || prop.vertices.length < 3) return;
    const src = map3d.getSource('sigef-parcel');
    if (src) src.setData(buildGeoJson(prop));
    if (fly) {
      map3d.flyTo({
        center: centroidOf(prop),
        zoom: 15.5,
        pitch: 62,
        bearing: -20,
        duration: 1200
      });
    }
  }

  function flyToGround1m(prop) {
    const target = prop || pendingProp;
    if (!map3d || !target || !target.vertices || target.vertices.length === 0) return;
    map3d.flyTo({
      center: centroidOf(target),
      zoom: 20.5,
      pitch: 78,
      bearing: 25,
      duration: 1800
    });
  }

  window.Map3DTerrain = {
    open(prop) {
      pendingProp = prop;
      if (!map3d) {
        setTimeout(() => initMap3D(prop), 60);
      } else {
        setTimeout(() => {
          map3d.resize();
          updateParcel(prop, true);
        }, 60);
      }
    },
    update(prop) {
      updateParcel(prop, false);
    },
    fly1m(prop) {
      flyToGround1m(prop);
    }
  };
})();
