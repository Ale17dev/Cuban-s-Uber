import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlmendronRoute,
  CubaPlace,
  CubaProvinceMeta,
  Profile,
  Ride,
} from '../types/cubanUber';
import { CUBA_PLACES } from '../data/havanaData';
import { Crosshair, Globe, Layers, Map as MapIcon, Minus, Plus, Radio } from 'lucide-react';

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
  onSelectCustomPoint: (lat: number, lng: number, adminLabel?: { municipality: string; province: string }) => void;
  onToggleSelectTarget: (target: 'origin' | 'destination') => void;
  onSelectProvinceByName?: (provinceName: string) => void;
  myGpsCoords: { lat: number; lng: number } | null;
  isSharingMyGps: boolean;
  onToggleShareMyGps: () => void;
}

interface GeoFeatureProperties {
  province: string;
  municipality?: string;
  code: string;
  center: [number, number];
}

// Distinct harmonious palette for Cuba's 15 Provinces + Isla de la Juventud (DPA actual)
const PROVINCE_PALETTE: Record<string, string> = {
  'Pinar del Río': '#10B981',
  Artemisa: '#14B8A6',
  'La Habana': '#F43F5E',
  Mayabeque: '#06B6D4',
  Matanzas: '#3B82F6',
  'Villa Clara': '#8B5CF6',
  Cienfuegos: '#0EA5E9',
  'Sancti Spíritus': '#F59E0B',
  'Ciego de Ávila': '#EC4899',
  Camagüey: '#A855F7',
  'Las Tunas': '#22C55E',
  Holguín: '#EAB308',
  Granma: '#EF4444',
  'Santiago de Cuba': '#F97316',
  Guantánamo: '#06B6D4',
  'Isla de la Juventud': '#6366F1',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createOriginIcon(label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-9px);pointer-events:none;">
        <div style="width:18px;height:18px;border-radius:9999px;background:#10B981;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(16,185,129,0.28);"></div>
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.55);">${escapeHtml(
          label
        )}</div>
      </div>
    `,
    iconSize: [20, 20],
  });
}

function createDestinationIcon(label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-9px);pointer-events:none;">
        <div style="width:17px;height:17px;border-radius:4px;background:#F43F5E;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(244,63,94,0.28);"></div>
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.55);">${escapeHtml(
          label
        )}</div>
      </div>
    `,
    iconSize: [20, 20],
  });
}

function createDriverPuckIcon(color: string, label: string, isLiveRideDriver = false) {
  const size = isLiveRideDriver ? 30 : 22;
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;transform:translate(-${
        size / 2
      }px,-${size / 2}px);">
        ${
          isLiveRideDriver
            ? `<span class="gps-pulse-ring" style="position:absolute;width:${size + 14}px;height:${
                size + 14
              }px;border-radius:9999px;background:rgba(16,185,129,0.5);"></span>`
            : ''
        }
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:#18181B;border:2px solid ${
      isLiveRideDriver ? '#10B981' : 'rgba(255,255,255,0.65)'
    };display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.75);">
          <div style="width:${isLiveRideDriver ? 11 : 8}px;height:${
      isLiveRideDriver ? 11 : 8
    }px;border-radius:9999px;background:${color};"></div>
        </div>
        ${
          isLiveRideDriver
            ? `<div style="position:absolute;top:-25px;background:#10B981;color:#09090B;font-weight:800;font-size:10px;padding:2px 7px;border-radius:9999px;white-space:nowrap;">🚘 ${escapeHtml(
                label
              )}</div>`
            : ''
        }
      </div>
    `,
    iconSize: [size, size],
  });
}

function createPassengerLiveGpsIcon(label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;transform:translate(-14px,-14px);pointer-events:none;">
        <span class="gps-pulse-ring" style="position:absolute;width:38px;height:38px;border-radius:9999px;background:rgba(56,189,248,0.5);"></span>
        <div style="width:22px;height:22px;border-radius:9999px;background:#0284C7;border:3px solid #FFFFFF;box-shadow:0 4px 14px rgba(0,0,0,0.65);"></div>
        <div style="position:absolute;top:-25px;background:#38BDF8;color:#09090B;font-weight:800;font-size:10px;padding:2px 7px;border-radius:9999px;white-space:nowrap;">📍 ${escapeHtml(
          label
        )}</div>
      </div>
    `,
    iconSize: [28, 28],
  });
}

function createProvinceLabelIcon(name: string, isSelected: boolean) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="transform:translate(-50%,-50%);pointer-events:none;text-align:center;">
        <span style="
          display:inline-block;
          padding:2px 7px;
          border-radius:9999px;
          font-size:${isSelected ? '11px' : '9.5px'};
          font-weight:800;
          letter-spacing:0.03em;
          text-transform:uppercase;
          color:${isSelected ? '#09090B' : '#F4F4F5'};
          background:${isSelected ? '#34D399' : 'rgba(9, 9, 11, 0.72)'};
          border:1px solid ${isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.22)'};
          box-shadow:0 3px 10px rgba(0,0,0,0.55);
          white-space:nowrap;
        ">${escapeHtml(name)}</span>
      </div>
    `,
    iconSize: [0, 0],
  });
}

function createMunicipalityLabelIcon(name: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="transform:translate(-50%,-50%);pointer-events:none;text-align:center;">
        <span style="
          display:inline-block;
          padding:1px 5px;
          border-radius:6px;
          font-size:9.5px;
          font-weight:600;
          color:#E4E4E7;
          background:rgba(9, 9, 11, 0.58);
          text-shadow:0 1px 3px rgba(0,0,0,0.95);
          white-space:nowrap;
        ">${escapeHtml(name)}</span>
      </div>
    `,
    iconSize: [0, 0],
  });
}

const placeDotIcon = L.divIcon({
  className: 'custom-div-icon',
  html: `<div style="width:10px;height:10px;border-radius:9999px;background:#FFFFFF;border:2px solid #09090B;transform:translate(-5px,-5px);opacity:0.9;box-shadow:0 2px 6px rgba(0,0,0,0.6);"></div>`,
  iconSize: [10, 10],
});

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
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const dpaLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const dpaLabelsGroupRef = useRef<L.LayerGroup | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  const [provincesGeo, setProvincesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [municipalitiesGeo, setMunicipalitiesGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [showDpaBoundaries, setShowDpaBoundaries] = useState<boolean>(true);
  const [showStreetTiles, setShowStreetTiles] = useState<boolean>(true);
  const [tileStyle, setTileStyle] = useState<'osm' | 'voyager' | 'dark'>('osm');
  const [currentZoom, setCurrentZoom] = useState<number>(selectedProvince.zoom);
  const [hoveredAdmin, setHoveredAdmin] = useState<{
    municipality?: string;
    province: string;
    code?: string;
  } | null>(null);

  // Refs for latest callbacks inside Leaflet listeners
  const tapCallbackRef = useRef(onSelectCustomPoint);
  tapCallbackRef.current = onSelectCustomPoint;

  const placeCallbackRef = useRef(onSelectPlace);
  placeCallbackRef.current = onSelectPlace;

  const selectProvRef = useRef(onSelectProvinceByName);
  selectProvRef.current = onSelectProvinceByName;

  const activeRideRef = useRef(activeRide);
  activeRideRef.current = activeRide;

  // Load Official DPA GeoJSON (15 Provinces + Isla de la Juventud & all 168 Municipalities) from same-origin ./geo/
  useEffect(() => {
    Promise.all([
      fetch('./geo/cuba-provinces.json').then((r) => (r.ok ? r.json() : null)),
      fetch('./geo/cuba-municipalities.json').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([provJson, muniJson]) => {
        if (provJson) setProvincesGeo(provJson);
        if (muniJson) setMunicipalitiesGeo(muniJson);
      })
      .catch((err) => {
        console.error('Error loading Cuba DPA GeoJSON:', err);
      });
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

  // Initialize Leaflet Map + ResizeObserver so container dimensions are NEVER 0px!
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [selectedProvince.centerLat, selectedProvince.centerLng],
      zoom: selectedProvince.zoom,
      minZoom: 6,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: true,
    });

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap &copy; ONEI DPA Cuba',
      maxZoom: 19,
    });
    if (!lowDataMode && showStreetTiles) {
      tiles.addTo(map);
    }

    let tileErrors = 0;
    tiles.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors === 4 && tileLayerRef.current) {
        tileLayerRef.current.setUrl(
          'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
        );
      }
    });

    const dpaLayerGroup = L.layerGroup().addTo(map);
    const dpaLabelsGroup = L.layerGroup().addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!activeRideRef.current) {
        tapCallbackRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    tileLayerRef.current = tiles;
    dpaLayerGroupRef.current = dpaLayerGroup;
    dpaLabelsGroupRef.current = dpaLabelsGroup;
    overlayGroupRef.current = overlayGroup;

    // Guarantee Leaflet recalculates dimensions whenever mobile/desktop layout settles
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    const t1 = setTimeout(() => map.invalidateSize(), 120);
    const t2 = setTimeout(() => map.invalidateSize(), 500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      dpaLayerGroupRef.current = null;
      dpaLabelsGroupRef.current = null;
      overlayGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle Street Tiles & Style
  useEffect(() => {
    const map = mapRef.current;
    const tiles = tileLayerRef.current;
    if (!map || !tiles) return;

    if (lowDataMode || !showStreetTiles) {
      if (map.hasLayer(tiles)) map.removeLayer(tiles);
      return;
    }

    if (!map.hasLayer(tiles)) tiles.addTo(map);
    tiles.bringToBack();
    if (tileStyle === 'osm') {
      tiles.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    } else if (tileStyle === 'voyager') {
      tiles.setUrl('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png');
    } else {
      tiles.setUrl('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png');
    }
  }, [lowDataMode, showStreetTiles, tileStyle]);

  // Render Official Cuban Political-Administrative Division (15 Provinces + Isla de la Juventud & 168 Municipalities)
  useEffect(() => {
    const dpaGroup = dpaLayerGroupRef.current;
    if (!dpaGroup) return;
    dpaGroup.clearLayers();

    if (!showDpaBoundaries) return;

    const isAllCuba = selectedProvince.id === 'all-cuba';
    const tilesHidden = lowDataMode || !showStreetTiles;
    const isStreetZoom = !tilesHidden && currentZoom >= 12;

    // 1. 168 MUNICIPALITIES LAYER (Interactive: hover shows Municipality + Province, click sets exact street/pickup/destination!)
    if (municipalitiesGeo) {
      L.geoJSON(municipalitiesGeo, {
        style: (feature) => {
          const props = (feature?.properties || {}) as GeoFeatureProperties;
          const provColor = PROVINCE_PALETTE[props.province] || '#38BDF8';
          const inSelectedProv = !isAllCuba && props.province === selectedProvince.name;

          return {
            color: isStreetZoom
              ? 'rgba(15, 23, 42, 0.45)'
              : inSelectedProv
              ? '#0F172A'
              : tilesHidden
              ? 'rgba(228, 228, 231, 0.42)'
              : 'rgba(15, 23, 42, 0.35)',
            weight: inSelectedProv ? 1.5 : currentZoom >= 9 ? 1.1 : 0.7,
            dashArray: currentZoom >= 9 ? '4 4' : undefined,
            fillColor: provColor,
            fillOpacity: tilesHidden
              ? inSelectedProv
                ? 0.48
                : 0.34
              : isStreetZoom
              ? 0.04
              : inSelectedProv
              ? 0.18
              : 0.12,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties || {}) as GeoFeatureProperties;
          const pathLayer = layer as L.Path;

          layer.on('mouseover', () => {
            setHoveredAdmin({
              municipality: props.municipality,
              province: props.province,
              code: props.code,
            });
            pathLayer.setStyle({
              weight: 2.2,
              color: '#059669',
              fillOpacity: tilesHidden ? 0.48 : isStreetZoom ? 0.08 : 0.28,
            });
          });

          layer.on('mouseout', () => {
            setHoveredAdmin((prev) => (prev?.code === props.code ? null : prev));
            const inSelectedProv =
              selectedProvince.id !== 'all-cuba' && props.province === selectedProvince.name;
            pathLayer.setStyle({
              weight: inSelectedProv ? 1.5 : currentZoom >= 9 ? 1.1 : 0.7,
              color: isStreetZoom
                ? 'rgba(15, 23, 42, 0.45)'
                : inSelectedProv
                ? '#0F172A'
                : tilesHidden
                ? 'rgba(228, 228, 231, 0.42)'
                : 'rgba(15, 23, 42, 0.35)',
              fillOpacity: tilesHidden
                ? inSelectedProv
                  ? 0.48
                  : 0.34
                : isStreetZoom
                ? 0.04
                : inSelectedProv
                ? 0.18
                : 0.12,
            });
          });

          layer.on('click', (ev: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(ev);
            if (!activeRideRef.current) {
              tapCallbackRef.current(ev.latlng.lat, ev.latlng.lng, {
                municipality: props.municipality || props.province,
                province: props.province,
              });
            }
          });
        },
      }).addTo(dpaGroup);
    }

    // 2. 15 PROVINCES + ISLA DE LA JUVENTUD OUTER BORDERS (Crisp bold provincial boundaries)
    if (provincesGeo) {
      L.geoJSON(provincesGeo, {
        interactive: false,
        style: (feature) => {
          const props = (feature?.properties || {}) as GeoFeatureProperties;
          const provColor = PROVINCE_PALETTE[props.province] || '#10B981';
          const isSelected = !isAllCuba && props.province === selectedProvince.name;

          return {
            color: isSelected ? '#34D399' : provColor,
            weight: isSelected ? 3.2 : 2.1,
            opacity: isSelected ? 1 : 0.9,
            fill: !municipalitiesGeo,
            fillColor: provColor,
            fillOpacity: !municipalitiesGeo ? 0.28 : 0,
          };
        },
      }).addTo(dpaGroup);
    }
  }, [
    provincesGeo,
    municipalitiesGeo,
    showDpaBoundaries,
    selectedProvince,
    lowDataMode,
    showStreetTiles,
    currentZoom,
  ]);

  // Render Province & Municipality Labels Dynamically Based on Zoom Level
  useEffect(() => {
    const labelGroup = dpaLabelsGroupRef.current;
    if (!labelGroup) return;
    labelGroup.clearLayers();

    if (!showDpaBoundaries) return;

    // Show Province Names when viewing Cuba / regional zoom (<= 10)
    if (provincesGeo && currentZoom <= 10) {
      provincesGeo.features.forEach((feat) => {
        const props = (feat.properties || {}) as GeoFeatureProperties;
        if (!Array.isArray(props.center)) return;
        const isSelected =
          selectedProvince.id !== 'all-cuba' && props.province === selectedProvince.name;
        const marker = L.marker([props.center[0], props.center[1]], {
          icon: createProvinceLabelIcon(props.province, isSelected),
          interactive: true,
        });
        marker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          if (selectProvRef.current) {
            selectProvRef.current(props.province);
          }
        });
        marker.addTo(labelGroup);
      });
    }

    // Show Municipality Names when zoomed into a Province (>= 9)
    if (municipalitiesGeo && currentZoom >= 9) {
      municipalitiesGeo.features.forEach((feat) => {
        const props = (feat.properties || {}) as GeoFeatureProperties;
        if (!Array.isArray(props.center) || !props.municipality) return;

        // At zoom 9-10 only label municipalities of the selected province (or all if zoomed >= 11)
        if (
          currentZoom < 11 &&
          selectedProvince.id !== 'all-cuba' &&
          props.province !== selectedProvince.name
        ) {
          return;
        }

        L.marker([props.center[0], props.center[1]], {
          icon: createMunicipalityLabelIcon(props.municipality),
          interactive: false,
        }).addTo(labelGroup);
      });
    }
  }, [provincesGeo, municipalitiesGeo, showDpaBoundaries, currentZoom, selectedProvince]);

  // Smoothly fly camera when province changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([selectedProvince.centerLat, selectedProvince.centerLng], selectedProvince.zoom, {
      duration: 0.95,
    });
  }, [selectedProvince]);

  // Fit bounds when an active ride starts
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeRide) return;

    const oLat = Number(activeRide.origin_lat);
    const oLng = Number(activeRide.origin_lng);
    const dLat = Number(activeRide.dest_lat);
    const dLng = Number(activeRide.dest_lng);
    if (
      Number.isFinite(oLat) &&
      Number.isFinite(oLng) &&
      Number.isFinite(dLat) &&
      Number.isFinite(dLng)
    ) {
      const bounds = L.latLngBounds([
        [oLat, oLng],
        [dLat, dLng],
      ]);
      if (activeRide.driver_live_lat && activeRide.driver_live_lng) {
        bounds.extend([Number(activeRide.driver_live_lat), Number(activeRide.driver_live_lng)]);
      }
      if (activeRide.passenger_live_lat && activeRide.passenger_live_lng) {
        bounds.extend([
          Number(activeRide.passenger_live_lat),
          Number(activeRide.passenger_live_lng),
        ]);
      }
      map.flyToBounds(bounds.pad(0.28), { duration: 0.9, maxZoom: 15 });
    }
  }, [activeRide?.id, activeRide?.status]);

  // Render dynamic markers, routes, and live GPS telemetry pins
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Fixed Collective Routes
    routes.forEach((route) => {
      if (!Array.isArray(route.path_coords) || route.path_coords.length < 2) return;
      const isSelected = selectedRouteId === route.id;
      L.polyline(route.path_coords, {
        color: route.color || '#10B981',
        weight: isSelected ? 5 : 2.5,
        opacity: selectedRouteId ? (isSelected ? 0.95 : 0.2) : 0.45,
        dashArray: isSelected ? undefined : '6 6',
      }).addTo(group);
    });

    // 2. Exact Street Geometry (OSRM) + Alternative Routes (Google Maps Navigation Blue)
    if (
      effectiveOrigin &&
      effectiveDest &&
      Number.isFinite(effectiveOrigin.lat) &&
      Number.isFinite(effectiveOrigin.lng) &&
      Number.isFinite(effectiveDest.lat) &&
      Number.isFinite(effectiveDest.lng) &&
      !selectedRouteId
    ) {
      // Render alternative street routes first in subtle slate-blue
      if (!activeRide && Array.isArray(alternativeGeometries)) {
        alternativeGeometries.forEach((altPts) => {
          if (altPts.length > 1) {
            L.polyline(altPts, {
              color: '#64748B',
              weight: 5,
              opacity: 0.55,
              dashArray: '6 6',
            }).addTo(group);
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

      let linePts: [number, number][] = [];
      if (roadPath) {
        linePts = roadPath;
      } else {
        const steps = 24;
        const dLat = effectiveDest.lat - effectiveOrigin.lat;
        const dLng = effectiveDest.lng - effectiveOrigin.lng;
        const curveOffset = Math.min(0.18, Math.hypot(dLat, dLng) * 0.12);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const arc = Math.sin(Math.PI * t) * curveOffset;
          linePts.push([effectiveOrigin.lat + dLat * t + arc, effectiveOrigin.lng + dLng * t]);
        }
      }

      // Google-Maps style dark casing + crisp royal-blue / emerald navigation route
      L.polyline(linePts, {
        color: '#1E3A8A',
        weight: 8,
        opacity: 0.85,
      }).addTo(group);

      L.polyline(linePts, {
        color: '#2563EB',
        weight: 4.5,
        opacity: 1,
        dashArray: roadPath ? undefined : '8 8',
      }).addTo(group);
    }

    // 3. Nationwide Cuba Landmarks
    if (!activeRide) {
      CUBA_PLACES.forEach((place) => {
        if (place.id === origin?.id || place.id === destination?.id) return;
        const m = L.marker([place.lat, place.lng], { icon: placeDotIcon });
        m.bindTooltip(`${place.shortName} (${place.municipality}, ${place.province})`, {
          direction: 'top',
          offset: [0, -6],
        });
        m.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          placeCallbackRef.current(place);
        });
        m.addTo(group);
      });
    }

    // 4. Online Drivers across Cuba
    drivers
      .filter(
        (d) =>
          d.is_online &&
          d.role !== 'passenger' &&
          Number.isFinite(Number(d.lat)) &&
          Number.isFinite(Number(d.lng))
      )
      .forEach((driver) => {
        const m = L.marker([Number(driver.lat), Number(driver.lng)], {
          icon: createDriverPuckIcon(driver.avatar_color || '#10B981', driver.full_name, false),
        });
        m.bindPopup(
          `<div style="font-size:12px;color:#09090B;">
            <strong>${escapeHtml(driver.full_name)} ${
            driver.is_verified ? '✅' : ''
          }</strong><br/>
            ${escapeHtml(driver.vehicle_model || 'Vehículo')} · ${escapeHtml(
            driver.vehicle_plate || ''
          )}<br/>
            <span style="color:#52525B;">${escapeHtml(driver.municipality || '')}</span>
          </div>`
        );
        m.addTo(group);
      });

    // 5. Origin & Destination Markers
    if (
      effectiveOrigin &&
      Number.isFinite(effectiveOrigin.lat) &&
      Number.isFinite(effectiveOrigin.lng)
    ) {
      L.marker([effectiveOrigin.lat, effectiveOrigin.lng], {
        icon: createOriginIcon(effectiveOrigin.shortName),
        zIndexOffset: 700,
      }).addTo(group);
    }

    if (effectiveDest && Number.isFinite(effectiveDest.lat) && Number.isFinite(effectiveDest.lng)) {
      L.marker([effectiveDest.lat, effectiveDest.lng], {
        icon: createDestinationIcon(effectiveDest.shortName),
        zIndexOffset: 700,
      }).addTo(group);
    }

    // 6. Live Driver Telemetry Marker on Active Ride
    if (
      activeRide?.driver_live_lat &&
      activeRide?.driver_live_lng &&
      Number.isFinite(Number(activeRide.driver_live_lat)) &&
      Number.isFinite(Number(activeRide.driver_live_lng))
    ) {
      L.marker([Number(activeRide.driver_live_lat), Number(activeRide.driver_live_lng)], {
        icon: createDriverPuckIcon(
          '#10B981',
          activeRide.driver_name?.split(' ')[0] || 'Conductor',
          true
        ),
        zIndexOffset: 900,
      }).addTo(group);
    }

    // 7. Live Passenger GPS Telemetry Marker
    if (
      activeRide?.passenger_live_lat &&
      activeRide?.passenger_live_lng &&
      Number.isFinite(Number(activeRide.passenger_live_lat)) &&
      Number.isFinite(Number(activeRide.passenger_live_lng))
    ) {
      L.marker([Number(activeRide.passenger_live_lat), Number(activeRide.passenger_live_lng)], {
        icon: createPassengerLiveGpsIcon(activeRide.passenger_name.split(' ')[0] || 'Pasajero'),
        zIndexOffset: 850,
      }).addTo(group);
    } else if (isSharingMyGps && myGpsCoords) {
      L.marker([myGpsCoords.lat, myGpsCoords.lng], {
        icon: createPassengerLiveGpsIcon('Mi GPS en vivo'),
        zIndexOffset: 850,
      }).addTo(group);
    }
  }, [
    routes,
    selectedRouteId,
    effectiveOrigin,
    effectiveDest,
    activeRide,
    origin?.id,
    destination?.id,
    drivers,
    isSharingMyGps,
    myGpsCoords,
    realRoadGeometry,
    alternativeGeometries,
  ]);

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '380px',
        background:
          tileStyle === 'dark' || lowDataMode || !showStreetTiles
            ? 'radial-gradient(circle at 50% 45%, #0F2336 0%, #07121E 70%, #050B14 100%)'
            : '#AAD3DF',
      }}
    >
      {/* Imperative Leaflet Container Positioned Explicitly via inset:0 so height is NEVER 0px */}
      <div
        ref={containerRef}
        className={
          tileStyle === 'dark' || lowDataMode || !showStreetTiles ? 'cuba-map-dark' : ''
        }
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          width: '100%',
          height: '100%',
          zIndex: 0,
        }}
      />

      {/* Live Hovered Municipality & Province DPA Badge (Bottom-Right) */}
      <div className="absolute bottom-4 right-3 lg:bottom-6 lg:right-6 z-[500] pointer-events-none flex flex-col items-end gap-1.5">
        {hoveredAdmin ? (
          <div className="bg-stone-950/92 backdrop-blur-xl border border-amber-400/50 rounded-2xl px-3.5 py-2 shadow-2xl text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
              🇨🇺 Municipio y Provincia (DPA {hoveredAdmin.code})
            </div>
            <div className="text-xs font-bold text-white">
              {hoveredAdmin.municipality} ·{' '}
              <span className="text-amber-200">{hoveredAdmin.province}</span>
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2 bg-stone-950/88 backdrop-blur-xl border border-amber-400/25 rounded-full px-3.5 py-1.5 shadow-xl text-[11px] text-stone-200">
            <MapIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>Toca cualquier calle o municipio de Cuba para fijar ruta</span>
          </div>
        )}
      </div>

      {/* Top-Right Floating Map Controls */}
      <div className="absolute top-16 right-3 lg:top-20 lg:right-6 z-[500] flex flex-col items-end gap-2 pointer-events-none">
        {/* Live GPS Broadcast Toggle */}
        <button
          type="button"
          onClick={onToggleShareMyGps}
          className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold backdrop-blur-xl border shadow-2xl transition cursor-pointer ${
            isSharingMyGps
              ? 'bg-amber-400 text-stone-950 border-amber-300'
              : 'bg-stone-950/90 text-stone-100 border-white/15 hover:bg-stone-900'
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
          <div className="pointer-events-auto flex items-center gap-1 bg-stone-950/92 backdrop-blur-xl border border-white/15 rounded-full p-1 shadow-2xl">
            <button
              type="button"
              onClick={() => onToggleSelectTarget('origin')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'origin'
                  ? 'bg-amber-400 text-stone-950 font-bold'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              ¿Dónde te recojo?
            </button>
            <button
              type="button"
              onClick={() => onToggleSelectTarget('destination')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'destination'
                  ? 'bg-amber-400 text-stone-950 font-bold'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 bg-rose-500" />
              ¿A dónde vas?
            </button>
          </div>
        )}

        {/* DPA & Street Layer Toggle Pills */}
        <div className="pointer-events-auto flex items-center gap-1 bg-stone-950/92 backdrop-blur-xl border border-white/15 rounded-full p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => setShowDpaBoundaries((v) => !v)}
            title="Mostrar/ocultar límites de Provincias y Municipios"
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
              showDpaBoundaries
                ? 'bg-teal-400 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            DPA Municipios
          </button>
          {!lowDataMode && (
            <button
              type="button"
              onClick={() => setShowStreetTiles((v) => !v)}
              title="Mostrar/ocultar calles"
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                showStreetTiles
                  ? 'bg-stone-800 text-white'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              Calles
            </button>
          )}
        </div>

        {/* Zoom, Full Cuba Overview & Tile Theme Controls */}
        <div className="pointer-events-auto flex flex-col bg-stone-950/92 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
          <button
            type="button"
            onClick={() => {
              if (selectProvRef.current) selectProvRef.current('Toda Cuba');
              else mapRef.current?.flyTo([21.65, -79.45], 7, { duration: 0.9 });
            }}
            title="Ver toda la Isla de Cuba"
            className="p-2.5 text-amber-400 hover:text-amber-300 hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Globe className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="Acercar a calles"
            className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="Alejar a provincias"
            className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer border-b border-white/10"
          >
            <Minus className="w-4 h-4" />
          </button>
          {!lowDataMode && showStreetTiles && (
            <button
              type="button"
              onClick={() =>
                setTileStyle((s) =>
                  s === 'osm' ? 'voyager' : s === 'voyager' ? 'dark' : 'osm'
                )
              }
              title="Cambiar estilo de mapa (Calles Detalladas · Claro · Nocturno)"
              className="p-2.5 text-stone-200 hover:text-white hover:bg-stone-800 transition cursor-pointer"
            >
              <Layers className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
