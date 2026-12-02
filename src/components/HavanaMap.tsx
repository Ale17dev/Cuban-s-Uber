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
import { Crosshair, Layers, Plus, Minus, Radio } from 'lucide-react';

interface CubaNationalMapProps {
  selectedProvince: CubaProvinceMeta;
  origin: CubaPlace | null;
  destination: CubaPlace | null;
  drivers: Profile[];
  routes: AlmendronRoute[];
  selectedRouteId: string | null;
  activeRide: Ride | null;
  realRoadGeometry?: [number, number][] | null;
  lowDataMode?: boolean;
  selectTarget: 'origin' | 'destination';
  onSelectPlace: (place: CubaPlace) => void;
  onSelectCustomPoint: (lat: number, lng: number) => void;
  onToggleSelectTarget: (target: 'origin' | 'destination') => void;
  myGpsCoords: { lat: number; lng: number } | null;
  isSharingMyGps: boolean;
  onToggleShareMyGps: () => void;
}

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
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.5);">${escapeHtml(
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
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.5);">${escapeHtml(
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
      isLiveRideDriver ? '#10B981' : 'rgba(255,255,255,0.45)'
    };display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.65);">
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

const placeDotIcon = L.divIcon({
  className: 'custom-div-icon',
  html: `<div style="width:11px;height:11px;border-radius:9999px;background:#E4E4E7;border:2px solid #09090B;transform:translate(-5.5px,-5.5px);opacity:0.85;box-shadow:0 2px 6px rgba(0,0,0,0.5);"></div>`,
  iconSize: [11, 11],
});

// Accurate simplified GeoJSON polygon of Cuba + Isla de la Juventud so even if external map tiles are blocked or slow, Cuba's island silhouette is ALWAYS visible!
const CUBA_ISLAND_OUTLINE: [number, number][] = [
  [21.86, -84.95],
  [22.08, -84.45],
  [22.45, -84.28],
  [22.88, -83.62],
  [23.02, -82.95],
  [23.14, -82.38],
  [23.17, -81.82],
  [23.19, -81.18],
  [23.05, -80.45],
  [22.68, -79.42],
  [22.52, -78.40],
  [22.15, -77.78],
  [21.55, -77.08],
  [21.22, -76.25],
  [21.12, -75.75],
  [20.68, -74.92],
  [20.22, -74.14],
  [19.98, -74.95],
  [19.95, -75.85],
  [19.84, -77.72],
  [20.72, -77.02],
  [20.68, -78.25],
  [21.28, -78.95],
  [21.62, -79.98],
  [22.08, -80.48],
  [22.12, -81.15],
  [22.35, -81.85],
  [22.68, -82.45],
  [22.62, -83.18],
  [22.18, -83.92],
  [21.78, -84.55],
  [21.86, -84.95],
];

const ISLA_JUVENTUD_OUTLINE: [number, number][] = [
  [21.94, -82.98],
  [21.92, -82.68],
  [21.62, -82.58],
  [21.45, -82.95],
  [21.65, -83.18],
  [21.94, -82.98],
];

export const HavanaMap: React.FC<CubaNationalMapProps> = ({
  selectedProvince,
  origin,
  destination,
  drivers,
  routes,
  selectedRouteId,
  activeRide,
  realRoadGeometry = null,
  lowDataMode = false,
  selectTarget,
  onSelectPlace,
  onSelectCustomPoint,
  onToggleSelectTarget,
  myGpsCoords,
  isSharingMyGps,
  onToggleShareMyGps,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<'dark' | 'streets'>('dark');

  // Keep latest callbacks in refs so Leaflet event listeners never go stale
  const tapCallbackRef = useRef(onSelectCustomPoint);
  tapCallbackRef.current = onSelectCustomPoint;

  const placeCallbackRef = useRef(onSelectPlace);
  placeCallbackRef.current = onSelectPlace;

  const activeRideRef = useRef(activeRide);
  activeRideRef.current = activeRide;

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

  // Initialize Leaflet Map imperatively once (ultra-stable with React 19 & StrictMode)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [selectedProvince.centerLat, selectedProvince.centerLng],
      zoom: selectedProvince.zoom,
      zoomControl: false,
      attributionControl: true,
    });

    // Built-in vector base outline of Cuba so the island is always visible immediately
    L.polygon(CUBA_ISLAND_OUTLINE, {
      color: 'rgba(56, 189, 248, 0.25)',
      weight: 1.5,
      fillColor: '#141820',
      fillOpacity: 0.55,
      interactive: false,
    }).addTo(map);

    L.polygon(ISLA_JUVENTUD_OUTLINE, {
      color: 'rgba(56, 189, 248, 0.25)',
      weight: 1.5,
      fillColor: '#141820',
      fillOpacity: 0.55,
      interactive: false,
    }).addTo(map);

    const tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    const tiles = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    // Automatic fallback to standard OpenStreetMap tiles if Carto CDN ever fails in user's network
    let tileErrors = 0;
    tiles.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors === 4 && tileLayerRef.current) {
        tileLayerRef.current.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
      }
    });

    const overlayGroup = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!activeRideRef.current) {
        tapCallbackRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    tileLayerRef.current = tiles;
    overlayGroupRef.current = overlayGroup;

    // Ensure proper tile sizing after layout paint
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch between Dark, Clear Street, or Low-Data Vector-Only mode (0 MB tile downloads for Cubacel!)
  useEffect(() => {
    const map = mapRef.current;
    const tiles = tileLayerRef.current;
    if (!map || !tiles) return;

    if (lowDataMode) {
      if (map.hasLayer(tiles)) map.removeLayer(tiles);
      return;
    }

    if (!map.hasLayer(tiles)) tiles.addTo(map);
    if (mapStyle === 'dark') {
      tiles.setUrl('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png');
    } else {
      tiles.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    }
  }, [mapStyle, lowDataMode]);

  // Smoothly fly camera when province changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([selectedProvince.centerLat, selectedProvince.centerLng], selectedProvince.zoom, {
      duration: 1.0,
    });
  }, [selectedProvince]);

  // Fit bounds when an active ride starts or endpoints change within same province
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (activeRide) {
      const oLat = Number(activeRide.origin_lat);
      const oLng = Number(activeRide.origin_lng);
      const dLat = Number(activeRide.dest_lat);
      const dLng = Number(activeRide.dest_lng);
      if (Number.isFinite(oLat) && Number.isFinite(oLng) && Number.isFinite(dLat) && Number.isFinite(dLng)) {
        const bounds = L.latLngBounds([
          [oLat, oLng],
          [dLat, dLng],
        ]);
        if (activeRide.driver_live_lat && activeRide.driver_live_lng) {
          bounds.extend([Number(activeRide.driver_live_lat), Number(activeRide.driver_live_lng)]);
        }
        if (activeRide.passenger_live_lat && activeRide.passenger_live_lng) {
          bounds.extend([Number(activeRide.passenger_live_lat), Number(activeRide.passenger_live_lng)]);
        }
        map.flyToBounds(bounds.pad(0.28), { duration: 0.9, maxZoom: 15 });
      }
    }
  }, [activeRide?.id, activeRide?.status]);

  // Render dynamic markers, routes, and live GPS telemetry pins
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Fixed Collective Routes (Urban & Interprovincial)
    routes.forEach((route) => {
      if (!Array.isArray(route.path_coords) || route.path_coords.length < 2) return;
      const isSelected = selectedRouteId === route.id;
      L.polyline(route.path_coords, {
        color: route.color || '#10B981',
        weight: isSelected ? 5 : 2.5,
        opacity: selectedRouteId ? (isSelected ? 0.95 : 0.15) : 0.35,
        dashArray: isSelected ? undefined : '6 6',
      }).addTo(group);
    });

    // 2. Exact Street Geometry (OSRM) or Curved Trip Arc between Origin & Destination
    if (
      effectiveOrigin &&
      effectiveDest &&
      Number.isFinite(effectiveOrigin.lat) &&
      Number.isFinite(effectiveOrigin.lng) &&
      Number.isFinite(effectiveDest.lat) &&
      Number.isFinite(effectiveDest.lng) &&
      !selectedRouteId
    ) {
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

      L.polyline(linePts, {
        color: mapStyle === 'dark' || lowDataMode ? '#FFFFFF' : '#09090B',
        weight: 7,
        opacity: 0.18,
      }).addTo(group);

      L.polyline(linePts, {
        color: mapStyle === 'dark' || lowDataMode ? '#10B981' : '#E11D48',
        weight: 3.5,
        opacity: 0.95,
        dashArray: roadPath ? undefined : '8 8',
      }).addTo(group);
    }

    // 3. Nationwide Cuba Landmarks
    if (!activeRide) {
      CUBA_PLACES.forEach((place) => {
        if (place.id === origin?.id || place.id === destination?.id) return;
        const m = L.marker([place.lat, place.lng], { icon: placeDotIcon });
        m.bindTooltip(`${place.shortName} (${place.province})`, {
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
            <span style="color:#52525B;">${escapeHtml(driver.municipality || '')}, ${escapeHtml(
            driver.province || 'Cuba'
          )}</span>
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
      }).addTo(group);
    }

    if (effectiveDest && Number.isFinite(effectiveDest.lat) && Number.isFinite(effectiveDest.lng)) {
      L.marker([effectiveDest.lat, effectiveDest.lng], {
        icon: createDestinationIcon(effectiveDest.shortName),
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
    mapStyle,
    realRoadGeometry,
    lowDataMode,
  ]);

  return (
    <div className="relative w-full h-full bg-[#09090B] select-none">
      {/* Top-Right Floating Map Controls */}
      <div className="absolute top-16 right-3 lg:top-20 lg:right-6 z-[500] flex flex-col items-end gap-2 pointer-events-none">
        {/* Live GPS Broadcast Toggle */}
        <button
          type="button"
          onClick={onToggleShareMyGps}
          className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold backdrop-blur-xl border shadow-2xl transition cursor-pointer ${
            isSharingMyGps
              ? 'bg-sky-400 text-zinc-950 border-sky-300 font-bold'
              : 'bg-zinc-950/90 text-zinc-200 border-white/12 hover:bg-zinc-900'
          }`}
        >
          {isSharingMyGps ? (
            <>
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              GPS en vivo activo
            </>
          ) : (
            <>
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Compartir mi GPS
            </>
          )}
        </button>

        {/* Tap Mode Selector */}
        {!activeRide && (
          <div className="pointer-events-auto flex items-center gap-1 bg-zinc-950/90 backdrop-blur-xl border border-white/12 rounded-full p-1 shadow-2xl">
            <button
              type="button"
              onClick={() => onToggleSelectTarget('origin')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'origin'
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Salida
            </button>
            <button
              type="button"
              onClick={() => onToggleSelectTarget('destination')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${
                selectTarget === 'destination'
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 bg-rose-500" />
              Destino
            </button>
          </div>
        )}

        {/* Zoom & Map Layer Controls */}
        <div className="hidden sm:flex pointer-events-auto flex-col bg-zinc-950/90 backdrop-blur-xl border border-white/12 rounded-2xl overflow-hidden shadow-2xl">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="Acercar"
            className="p-2.5 text-zinc-300 hover:text-white hover:bg-zinc-800 transition cursor-pointer border-b border-white/8"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="Alejar"
            className="p-2.5 text-zinc-300 hover:text-white hover:bg-zinc-800 transition cursor-pointer border-b border-white/8"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === 'dark' ? 'streets' : 'dark'))}
            title="Cambiar estilo de mapa (Oscuro / Calles claras)"
            className="p-2.5 text-zinc-300 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Imperative Leaflet Container */}
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
};
