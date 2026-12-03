import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlmendronRoute,
  CubaPlace,
  CubaProvinceMeta,
  Profile,
  Ride,
} from '../types/cubanUber';
import { CUBA_PLACES } from '../data/havanaData';
import {
  Box,
  Compass,
  Crosshair,
  Globe,
  Layers,
  Map as MapIcon,
  Minus,
  Plus,
  Radio,
} from 'lucide-react';

interface CubaNationalMapProps {
  selectedProvince: CubaProvinceMeta;
  origin: CubaPlace | null;
  destination: CubaPlace | null;
  drivers: Profile[];
  routes: AlmendronRoute[];
  selectedRouteId: string | null;
  activeRide: Ride | null;
  realRoadGeometry?: [number, number][] | null;
  alternativeGeometries?: [number, number][][];
  lowDataMode?: boolean;
  selectTarget: 'origin' | 'destination';
  onSelectPlace: (place: CubaPlace) => void;
  onSelectCustomPoint: (
    lat: number,
    lng: number,
    adminLabel?: { municipality: string; province: string }
  ) => void;
  onToggleSelectTarget: (target: 'origin' | 'destination') => void;
  onSelectProvinceByName?: (provinceName: string) => void;
  myGpsCoords: { lat: number; lng: number } | null;
  isSharingMyGps: boolean;
  onToggleShareMyGps: () => void;
}

type VectorStyleId = 'liberty' | 'bright' | 'dark' | 'offline';

const OPENFREEMAP_STYLES: Record<Exclude<VectorStyleId, 'offline'>, string> = {
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  bright: 'https://tiles.openfreemap.org/styles/bright',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

// Zero-external-network fallback style for Cubacel Offline / Low-Data Mode
const OFFLINE_BASE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  name: 'Cuba Offline DPA',
  sources: {},
  layers: [
    {
      id: 'ocean-bg',
      type: 'background',
      paint: {
        'background-color': '#0B1D30',
      },
    },
  ],
};

function toLngLatLine(latLngPts: [number, number][]): [number, number][] {
  return latLngPts.map(([lat, lng]) => [lng, lat]);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const HavanaMap: React.FC<CubaNationalMapProps> = ({
  selectedProvince,
  origin,
  destination,
  drivers,
  routes,
  selectedRouteId,
  activeRide,
  realRoadGeometry = null,
  alternativeGeometries = [],
  lowDataMode = false,
  selectTarget,
  onSelectPlace,
  onSelectCustomPoint,
  onToggleSelectTarget,
  onSelectProvinceByName,
  myGpsCoords,
  isSharingMyGps,
  onToggleShareMyGps,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [styleMode, setStyleMode] = useState<VectorStyleId>('liberty');
  const [is3D, setIs3D] = useState<boolean>(false);
  const [showDpaBorders, setShowDpaBorders] = useState<boolean>(true);
  const [styleLoadedCounter, setStyleLoadedCounter] = useState<number>(0);

  const [provincesGeo, setProvincesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [municipalitiesGeo, setMunicipalitiesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [hoveredAdmin, setHoveredAdmin] = useState<{
    municipality?: string;
    province: string;
    code?: string;
  } | null>(null);

  // Refs for fresh callbacks inside MapLibre listeners
  const tapCallbackRef = useRef(onSelectCustomPoint);
  tapCallbackRef.current = onSelectCustomPoint;

  const placeCallbackRef = useRef(onSelectPlace);
  placeCallbackRef.current = onSelectPlace;

  const selectProvRef = useRef(onSelectProvinceByName);
  selectProvRef.current = onSelectProvinceByName;

  const activeRideRef = useRef(activeRide);
  activeRideRef.current = activeRide;

  const effectiveStyle: VectorStyleId = lowDataMode ? 'offline' : styleMode;

  // Load Official Cuba DPA GeoJSON (15 Provinces + Isla de la Juventud & 168 Municipalities)
  useEffect(() => {
    Promise.all([
      fetch('./geo/cuba-provinces.json').then((r) => (r.ok ? r.json() : null)),
      fetch('./geo/cuba-municipalities.json').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([provJson, muniJson]) => {
        if (provJson) setProvincesGeo(provJson);
        if (muniJson) setMunicipalitiesGeo(muniJson);
      })
      .catch((err) => console.error('Failed to load Cuba DPA GeoJSON:', err));
  }, []);

  const effectiveOrigin = useMemo(
    () =>
      activeRide
        ? {
            lat: Number(activeRide.origin_lat),
            lng: Number(activeRide.origin_lng),
            shortName: activeRide.origin_name.split('(')[0].trim(),
          }
        : origin,
    [activeRide, origin]
  );

  const effectiveDest = useMemo(
    () =>
      activeRide
        ? {
            lat: Number(activeRide.dest_lat),
            lng: Number(activeRide.dest_lng),
            shortName: activeRide.dest_name.split('(')[0].trim(),
          }
        : destination,
    [activeRide, destination]
  );

  // 1. Initialize WebGL MapLibre GL JS Map (60fps Google-Maps vector engine!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialStyle =
      effectiveStyle === 'offline'
        ? OFFLINE_BASE_STYLE
        : OPENFREEMAP_STYLES[effectiveStyle];

    const map = new maplibregl.Map({
      container: el,
      style: initialStyle,
      center: [selectedProvince.centerLng, selectedProvince.centerLat],
      zoom: selectedProvince.zoom === 7 ? 6.4 : selectedProvince.zoom,
      minZoom: 5.5,
      maxZoom: 19,
      maxBounds: [
        [-86.2, 18.8],
        [-72.8, 24.4],
      ],
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: '© OpenFreeMap · © OpenStreetMap · DPA ONEI Cuba',
      }),
      'bottom-left'
    );

    map.on('style.load', () => {
      setStyleLoadedCounter((c) => c + 1);
    });

    // Hover municipality tooltip & click-to-set-point with exact DPA awareness
    map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
      if (!map.getLayer('cuba-muni-fill')) return;
      const feats = map.queryRenderedFeatures(e.point, {
        layers: ['cuba-muni-fill'],
      });
      if (feats.length > 0) {
        const p = feats[0].properties || {};
        setHoveredAdmin({
          municipality: p.municipality,
          province: p.province,
          code: p.code,
        });
      } else {
        setHoveredAdmin(null);
      }
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (activeRideRef.current) return;

      let adminLabel: { municipality: string; province: string } | undefined;
      if (map.getLayer('cuba-muni-fill')) {
        const feats = map.queryRenderedFeatures(e.point, {
          layers: ['cuba-muni-fill'],
        });
        if (feats.length > 0 && feats[0].properties?.province) {
          adminLabel = {
            municipality:
              feats[0].properties.municipality || feats[0].properties.province,
            province: feats[0].properties.province,
          };
        }
      }

      tapCallbackRef.current(e.lngLat.lat, e.lngLat.lng, adminLabel);
    });

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(el);

    const t1 = setTimeout(() => map.resize(), 150);
    const t2 = setTimeout(() => map.resize(), 600);

    mapRef.current = map;

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Switch Vector Style (Google Liberty / Bright / Dark / Offline DPA)
  const prevStyleRef = useRef<VectorStyleId>(effectiveStyle);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevStyleRef.current === effectiveStyle) return;
    prevStyleRef.current = effectiveStyle;

    map.setStyle(
      effectiveStyle === 'offline'
        ? OFFLINE_BASE_STYLE
        : OPENFREEMAP_STYLES[effectiveStyle]
    );
  }, [effectiveStyle]);

  // 3. Inject / Update DPA GeoJSON Layers + Exact Street Routes into WebGL whenever style loads or data updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    const isDark = effectiveStyle === 'dark' || effectiveStyle === 'offline';
    const isOffline = effectiveStyle === 'offline';

    // --- A. 168 MUNICIPALITIES SOURCE & LAYERS ---
    if (municipalitiesGeo) {
      const existingMuni = map.getSource('cuba-muni-src') as maplibregl.GeoJSONSource | undefined;
      if (existingMuni) {
        existingMuni.setData(municipalitiesGeo);
      } else {
        map.addSource('cuba-muni-src', {
          type: 'geojson',
          data: municipalitiesGeo,
        });

        map.addLayer({
          id: 'cuba-muni-fill',
          type: 'fill',
          source: 'cuba-muni-src',
          paint: {
            'fill-color': isOffline ? '#164E63' : '#F59E0B',
            'fill-opacity': isOffline ? 0.65 : 0.02,
          },
        });

        map.addLayer({
          id: 'cuba-muni-line',
          type: 'line',
          source: 'cuba-muni-src',
          minzoom: 7.5,
          layout: {
            visibility: showDpaBorders ? 'visible' : 'none',
          },
          paint: {
            'line-color': isDark ? 'rgba(251, 191, 36, 0.4)' : 'rgba(15, 23, 42, 0.35)',
            'line-width': ['interpolate', ['linear'], ['zoom'], 7.5, 0.7, 12, 1.4],
            'line-dasharray': [3, 2],
          },
        });
      }

      if (map.getLayer('cuba-muni-line')) {
        map.setLayoutProperty(
          'cuba-muni-line',
          'visibility',
          showDpaBorders ? 'visible' : 'none'
        );
      }
    }

    // --- B. 15 PROVINCES + ISLA DE LA JUVENTUD OUTER BORDERS ---
    if (provincesGeo) {
      const existingProv = map.getSource('cuba-prov-src') as maplibregl.GeoJSONSource | undefined;
      if (existingProv) {
        existingProv.setData(provincesGeo);
      } else {
        map.addSource('cuba-prov-src', {
          type: 'geojson',
          data: provincesGeo,
        });

        map.addLayer({
          id: 'cuba-prov-line',
          type: 'line',
          source: 'cuba-prov-src',
          layout: {
            visibility: showDpaBorders ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': isDark ? '#FBBF24' : '#B45309',
            'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.8, 11, 2.8],
            'line-opacity': 0.85,
          },
        });
      }

      if (map.getLayer('cuba-prov-line')) {
        map.setLayoutProperty(
          'cuba-prov-line',
          'visibility',
          showDpaBorders ? 'visible' : 'none'
        );
      }
    }

    // --- C. COLLECTIVE PIQUERA ROUTES GEOJSON ---
    const collectiveFeatures: GeoJSON.Feature[] = routes
      .filter((r) => Array.isArray(r.path_coords) && r.path_coords.length >= 2)
      .map((r) => ({
        type: 'Feature',
        properties: {
          id: r.id,
          color: r.color || '#10B981',
          selected: selectedRouteId === r.id ? 1 : 0,
        },
        geometry: {
          type: 'LineString',
          coordinates: toLngLatLine(r.path_coords),
        },
      }));

    const collectiveFc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: collectiveFeatures,
    };

    const existingColl = map.getSource('collective-routes-src') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingColl) {
      existingColl.setData(collectiveFc);
    } else {
      map.addSource('collective-routes-src', {
        type: 'geojson',
        data: collectiveFc,
      });
      map.addLayer({
        id: 'collective-routes-line',
        type: 'line',
        source: 'collective-routes-src',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 5.5, 2.5],
          'line-opacity': selectedRouteId
            ? ['case', ['==', ['get', 'selected'], 1], 0.98, 0.2]
            : 0.55,
        },
      });
    }

    // --- D. GOOGLE-MAPS NAVIGATION ROUTE + ALTERNATIVES ---
    const navFeatures: GeoJSON.Feature[] = [];
    if (
      effectiveOrigin &&
      effectiveDest &&
      Number.isFinite(effectiveOrigin.lat) &&
      Number.isFinite(effectiveOrigin.lng) &&
      Number.isFinite(effectiveDest.lat) &&
      Number.isFinite(effectiveDest.lng) &&
      !selectedRouteId
    ) {
      if (!activeRide && Array.isArray(alternativeGeometries)) {
        alternativeGeometries.forEach((altPts) => {
          if (altPts.length > 1) {
            navFeatures.push({
              type: 'Feature',
              properties: { primary: 0 },
              geometry: {
                type: 'LineString',
                coordinates: toLngLatLine(altPts),
              },
            });
          }
        });
      }

      const savedGeom = activeRide?.route_geometry;
      const roadPath =
        Array.isArray(savedGeom) && savedGeom.length > 1
          ? savedGeom
          : Array.isArray(realRoadGeometry) && realRoadGeometry.length > 1
          ? realRoadGeometry
          : null;

      let primaryLatLng: [number, number][] = [];
      if (roadPath) {
        primaryLatLng = roadPath;
      } else {
        const steps = 28;
        const dLat = effectiveDest.lat - effectiveOrigin.lat;
        const dLng = effectiveDest.lng - effectiveOrigin.lng;
        const curveOffset = Math.min(0.16, Math.hypot(dLat, dLng) * 0.11);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const arc = Math.sin(Math.PI * t) * curveOffset;
          primaryLatLng.push([
            effectiveOrigin.lat + dLat * t + arc,
            effectiveOrigin.lng + dLng * t,
          ]);
        }
      }

      navFeatures.push({
        type: 'Feature',
        properties: { primary: 1 },
        geometry: {
          type: 'LineString',
          coordinates: toLngLatLine(primaryLatLng),
        },
      });
    }

    const navFc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: navFeatures,
    };

    const existingNav = map.getSource('nav-route-src') as maplibregl.GeoJSONSource | undefined;
    if (existingNav) {
      existingNav.setData(navFc);
    } else {
      map.addSource('nav-route-src', {
        type: 'geojson',
        data: navFc,
      });

      // Alternative routes grey-blue
      map.addLayer({
        id: 'nav-route-alt',
        type: 'line',
        source: 'nav-route-src',
        filter: ['==', ['get', 'primary'], 0],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#64748B',
          'line-width': 5,
          'line-opacity': 0.65,
          'line-dasharray': [2, 2],
        },
      });

      // Primary route outer casing (Google Maps deep navy border)
      map.addLayer({
        id: 'nav-route-casing',
        type: 'line',
        source: 'nav-route-src',
        filter: ['==', ['get', 'primary'], 1],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#1E3A8A',
          'line-width': 9,
          'line-opacity': 0.9,
        },
      });

      // Primary route inner Google-Maps bright blue line
      map.addLayer({
        id: 'nav-route-main',
        type: 'line',
        source: 'nav-route-src',
        filter: ['==', ['get', 'primary'], 1],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#2563EB',
          'line-width': 5.5,
          'line-opacity': 1,
        },
      });
    }
  }, [
    styleLoadedCounter,
    provincesGeo,
    municipalitiesGeo,
    showDpaBorders,
    routes,
    selectedRouteId,
    effectiveOrigin,
    effectiveDest,
    activeRide,
    realRoadGeometry,
    alternativeGeometries,
    effectiveStyle,
  ]);

  // 4. Render Crisp HTML Markers (Origin, Destination, Verified Boteros, Landmarks & Live GPS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // A. Landmarks across all 15 provinces
    if (!activeRide) {
      CUBA_PLACES.forEach((place) => {
        if (place.id === origin?.id || place.id === destination?.id) return;
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.title = `${place.shortName} (${place.province})`;
        dot.style.cssText =
          'width:12px;height:12px;border-radius:9999px;background:#FFFFFF;border:2.5px solid #0F172A;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:pointer;';
        dot.addEventListener('click', (ev) => {
          ev.stopPropagation();
          placeCallbackRef.current(place);
        });
        const m = new maplibregl.Marker({ element: dot })
          .setLngLat([place.lng, place.lat])
          .addTo(map);
        markersRef.current.push(m);
      });
    }

    // B. Online Boteros / Drivers across all Cuba
    drivers
      .filter(
        (d) =>
          d.is_online &&
          d.role !== 'passenger' &&
          Number.isFinite(Number(d.lat)) &&
          Number.isFinite(Number(d.lng))
      )
      .forEach((drv) => {
        const el = document.createElement('div');
        el.style.cssText =
          'width:26px;height:26px;border-radius:9999px;background:#171412;border:2.5px solid #FBBF24;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.55);cursor:pointer;font-size:13px;';
        el.textContent =
          drv.vehicle_type === 'motorina'
            ? '🛵'
            : drv.vehicle_type === 'bicitaxi' || drv.vehicle_type === 'cocotaxi'
            ? '🛺'
            : '🚘';

        const popup = new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(
          `<div style="font-size:12px;color:#171412;padding:2px 4px;">
            <strong>${escapeHtml(drv.full_name)} ${drv.is_verified ? '✅' : ''}</strong><br/>
            <span>${escapeHtml(drv.vehicle_model || 'Máquina')} · <b>${escapeHtml(
            drv.vehicle_plate || ''
          )}</b></span><br/>
            <span style="color:#57534E;">${escapeHtml(drv.municipality || drv.province || 'Cuba')}</span>
          </div>`
        );

        const m = new maplibregl.Marker({ element: el })
          .setLngLat([Number(drv.lng), Number(drv.lat)])
          .setPopup(popup)
          .addTo(map);
        markersRef.current.push(m);
      });

    // C. Origin Pin (Green Google-Maps Pickup Pill)
    if (
      effectiveOrigin &&
      Number.isFinite(effectiveOrigin.lat) &&
      Number.isFinite(effectiveOrigin.lng)
    ) {
      const el = document.createElement('div');
      el.style.cssText = 'display:flex;align-items:center;gap:6px;pointer-events:none;';
      el.innerHTML = `
        <div style="width:18px;height:18px;border-radius:9999px;background:#10B981;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.45);"></div>
        <div style="background:#171412;color:#FAF7F2;font-weight:800;font-size:11px;padding:3px 9px;border-radius:9999px;border:1.5px solid #10B981;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.45);">Salida: ${escapeHtml(
          effectiveOrigin.shortName
        )}</div>
      `;
      const m = new maplibregl.Marker({ element: el, anchor: 'left' })
        .setLngLat([effectiveOrigin.lng, effectiveOrigin.lat])
        .addTo(map);
      markersRef.current.push(m);
    }

    // D. Destination Pin (Crimson Flag Pill)
    if (
      effectiveDest &&
      Number.isFinite(effectiveDest.lat) &&
      Number.isFinite(effectiveDest.lng)
    ) {
      const el = document.createElement('div');
      el.style.cssText = 'display:flex;align-items:center;gap:6px;pointer-events:none;';
      el.innerHTML = `
        <div style="width:18px;height:18px;border-radius:5px;background:#E11D48;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.45);"></div>
        <div style="background:#171412;color:#FAF7F2;font-weight:800;font-size:11px;padding:3px 9px;border-radius:9999px;border:1.5px solid #FB7185;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.45);">Destino: ${escapeHtml(
          effectiveDest.shortName
        )}</div>
      `;
      const m = new maplibregl.Marker({ element: el, anchor: 'left' })
        .setLngLat([effectiveDest.lng, effectiveDest.lat])
        .addTo(map);
      markersRef.current.push(m);
    }

    // E. Active Ride Live Driver GPS Marker
    if (
      activeRide?.driver_live_lat &&
      activeRide?.driver_live_lng &&
      Number.isFinite(Number(activeRide.driver_live_lat)) &&
      Number.isFinite(Number(activeRide.driver_live_lng))
    ) {
      const el = document.createElement('div');
      el.style.cssText =
        'padding:4px 10px;border-radius:9999px;background:#10B981;color:#09090B;font-weight:900;font-size:11px;border:2px solid #FFFFFF;box-shadow:0 6px 18px rgba(0,0,0,0.5);white-space:nowrap;';
      el.textContent = `🚘 ${activeRide.driver_name?.split(' ')[0] || 'Tu Chofer'}`;
      const m = new maplibregl.Marker({ element: el })
        .setLngLat([Number(activeRide.driver_live_lng), Number(activeRide.driver_live_lat)])
        .addTo(map);
      markersRef.current.push(m);
    }

    // F. Live Passenger GPS Marker
    const passLat = activeRide?.passenger_live_lat ?? myGpsCoords?.lat;
    const passLng = activeRide?.passenger_live_lng ?? myGpsCoords?.lng;
    if (
      (activeRide?.passenger_sharing_gps || isSharingMyGps) &&
      passLat &&
      passLng &&
      Number.isFinite(Number(passLat)) &&
      Number.isFinite(Number(passLng))
    ) {
      const el = document.createElement('div');
      el.style.cssText =
        'width:22px;height:22px;border-radius:9999px;background:#0284C7;border:3.5px solid #FFFFFF;box-shadow:0 0 0 8px rgba(2,132,199,0.28);';
      const m = new maplibregl.Marker({ element: el })
        .setLngLat([Number(passLng), Number(passLat)])
        .addTo(map);
      markersRef.current.push(m);
    }
  }, [
    drivers,
    effectiveOrigin,
    effectiveDest,
    activeRide,
    origin?.id,
    destination?.id,
    isSharingMyGps,
    myGpsCoords,
  ]);

  // 5. Smooth Camera FlyTo when Province Changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [selectedProvince.centerLng, selectedProvince.centerLat],
      zoom: selectedProvince.zoom === 7 ? 6.4 : selectedProvince.zoom,
      duration: 1100,
      essential: true,
    });
  }, [selectedProvince]);

  // 6. Auto-Fit Route Bounds on Active Ride or Route Change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !effectiveOrigin || !effectiveDest) return;
    if (
      !Number.isFinite(effectiveOrigin.lat) ||
      !Number.isFinite(effectiveOrigin.lng) ||
      !Number.isFinite(effectiveDest.lat) ||
      !Number.isFinite(effectiveDest.lng)
    ) {
      return;
    }

    // Only auto-fit when an active ride starts or when endpoints are in different cities
    if (activeRide) {
      const bounds = new maplibregl.LngLatBounds(
        [effectiveOrigin.lng, effectiveOrigin.lat],
        [effectiveOrigin.lng, effectiveOrigin.lat]
      );
      bounds.extend([effectiveDest.lng, effectiveDest.lat]);
      map.fitBounds(bounds, {
        padding: { top: 90, bottom: 90, left: 480, right: 80 },
        maxZoom: 15.5,
        duration: 950,
      });
    }
  }, [activeRide?.id, activeRide?.status, effectiveOrigin, effectiveDest, activeRide]);

  const toggle3DPitch = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    setIs3D(next);
    map.easeTo({
      pitch: next ? 52 : 0,
      bearing: next ? -15 : 0,
      duration: 700,
    });
  };

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden"
      style={{ width: '100%', height: '100%', minHeight: '390px', background: '#AAD3DF' }}
    >
      {/* WebGL MapLibre GL Container */}
      <div
        ref={containerRef}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      />

      {/* Bottom-Right Live DPA Municipality & Province Indicator */}
      <div className="absolute bottom-4 right-3 lg:bottom-6 lg:right-6 z-[500] pointer-events-none flex flex-col items-end gap-1.5">
        {hoveredAdmin ? (
          <div className="bg-[#171412]/95 backdrop-blur-xl border border-amber-400/50 rounded-2xl px-3.5 py-2 shadow-2xl text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
              🇨🇺 DPA Oficial Cuba ({hoveredAdmin.code})
            </div>
            <div className="text-xs font-extrabold text-white">
              Municipio {hoveredAdmin.municipality} ·{' '}
              <span className="text-amber-300">{hoveredAdmin.province}</span>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2 bg-[#171412]/90 backdrop-blur-xl border border-amber-400/30 rounded-full px-3.5 py-1.5 shadow-xl text-[11px] text-stone-100 font-medium">
            <MapIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>Mapa Vectorial WebGL · 15 Provincias y 168 Municipios</span>
          </div>
        )}
      </div>

      {/* Top-Right Floating Controls */}
      <div className="absolute top-16 right-3 lg:top-20 lg:right-6 z-[500] flex flex-col items-end gap-2 pointer-events-none">
        {/* Live GPS Button */}
        <button
          type="button"
          onClick={onToggleShareMyGps}
          className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold backdrop-blur-xl border shadow-2xl transition cursor-pointer ${
            isSharingMyGps
              ? 'bg-amber-400 text-stone-950 border-amber-300'
              : 'bg-[#171412]/92 text-stone-100 border-white/15 hover:bg-stone-900'
          }`}
        >
          {isSharingMyGps ? (
            <>
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Mi GPS encendido
            </>
          ) : (
            <>
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              Ubicarme por GPS
            </>
          )}
        </button>

        {/* Tap Mode Selector */}
        {!activeRide && (
          <div className="pointer-events-auto flex items-center gap-1 bg-[#171412]/92 backdrop-blur-xl border border-white/15 rounded-full p-1 shadow-2xl">
            <button
              type="button"
              onClick={() => onToggleSelectTarget('origin')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'origin'
                  ? 'bg-amber-400 text-stone-950'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              ¿Dónde te recojo?
            </button>
            <button
              type="button"
              onClick={() => onToggleSelectTarget('destination')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'destination'
                  ? 'bg-amber-400 text-stone-950'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 bg-rose-500" />
              ¿A dónde vas?
            </button>
          </div>
        )}

        {/* DPA Borders + 3D Buildings Toggle */}
        <div className="pointer-events-auto flex items-center gap-1 bg-[#171412]/92 backdrop-blur-xl border border-white/15 rounded-full p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => setShowDpaBorders((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
              showDpaBorders
                ? 'bg-teal-400 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Límites DPA
          </button>
          <button
            type="button"
            onClick={toggle3DPitch}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
              is3D ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Box className="w-3 h-3" />
            3D
          </button>
        </div>

        {/* Zoom, Full Cuba, Compass & Vector Theme Switcher */}
        <div className="pointer-events-auto flex flex-col bg-[#171412]/92 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
          <button
            type="button"
            onClick={() => {
              if (selectProvRef.current) selectProvRef.current('Toda Cuba');
              else
                mapRef.current?.flyTo({
                  center: [-79.45, 21.65],
                  zoom: 6.4,
                  pitch: 0,
                  bearing: 0,
                });
            }}
            title="Ver toda Cuba"
            className="p-2.5 text-amber-400 hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Globe className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 300 })}
            title="Acercar"
            className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 300 })}
            title="Alejar"
            className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: 400 })}
            title="Norte arriba"
            className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Compass className="w-4 h-4" />
          </button>
          {!lowDataMode && (
            <button
              type="button"
              onClick={() =>
                setStyleMode((s) =>
                  s === 'liberty' ? 'bright' : s === 'bright' ? 'dark' : 'liberty'
                )
              }
              title="Cambiar estilo vectorial (Google Liberty · Claro · Nocturno)"
              className="p-2.5 text-amber-300 hover:text-white hover:bg-stone-800 transition cursor-pointer"
            >
              <Layers className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
