import React, { useEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import {
  AlmendronRoute,
  CubaPlace,
  CubaProvinceMeta,
  Profile,
  Ride,
} from '../types/cubanUber';
import { CUBA_PLACES } from '../data/havanaData';
import { Crosshair, Radio } from 'lucide-react';

interface CubaNationalMapProps {
  selectedProvince: CubaProvinceMeta;
  origin: CubaPlace | null;
  destination: CubaPlace | null;
  drivers: Profile[];
  routes: AlmendronRoute[];
  selectedRouteId: string | null;
  activeRide: Ride | null;
  selectTarget: 'origin' | 'destination';
  onSelectPlace: (place: CubaPlace) => void;
  onSelectCustomPoint: (lat: number, lng: number) => void;
  onToggleSelectTarget: (target: 'origin' | 'destination') => void;
  myGpsCoords: { lat: number; lng: number } | null;
  isSharingMyGps: boolean;
  onToggleShareMyGps: () => void;
}

// Smooth camera controller when province, activeRide, or route changes
const MapCameraController: React.FC<{
  province: CubaProvinceMeta;
  origin: CubaPlace | null;
  destination: CubaPlace | null;
  activeRide: Ride | null;
}> = ({ province, origin, destination, activeRide }) => {
  const map = useMap();

  useEffect(() => {
    if (activeRide) {
      const bounds = L.latLngBounds([
        [activeRide.origin_lat, activeRide.origin_lng],
        [activeRide.dest_lat, activeRide.dest_lng],
      ]);
      if (activeRide.driver_live_lat && activeRide.driver_live_lng) {
        bounds.extend([activeRide.driver_live_lat, activeRide.driver_live_lng]);
      }
      if (activeRide.passenger_live_lat && activeRide.passenger_live_lng) {
        bounds.extend([activeRide.passenger_live_lat, activeRide.passenger_live_lng]);
      }
      map.flyToBounds(bounds.pad(0.28), { duration: 1.1, maxZoom: 15 });
      return;
    }

    if (province.id === 'all-cuba') {
      map.flyTo([province.centerLat, province.centerLng], province.zoom, { duration: 1.1 });
      return;
    }

    if (origin && destination && origin.province === destination.province && origin.province === province.name) {
      const bounds = L.latLngBounds([
        [origin.lat, origin.lng],
        [destination.lat, destination.lng],
      ]);
      map.flyToBounds(bounds.pad(0.32), { duration: 1.0, maxZoom: 14 });
    } else {
      map.flyTo([province.centerLat, province.centerLng], province.zoom, { duration: 1.1 });
    }
  }, [map, province, activeRide, origin, destination]);

  return null;
};

// Map click handler to allow setting origin/destination anywhere in Cuba!
const MapTapHandler: React.FC<{
  disabled: boolean;
  onTap: (lat: number, lng: number) => void;
}> = ({ disabled, onTap }) => {
  useMapEvents({
    click(e) {
      if (!disabled) {
        onTap(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
};

function createOriginIcon(label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-9px);">
        <div style="width:18px;height:18px;border-radius:9999px;background:#10B981;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(16,185,129,0.25);"></div>
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.45);">${label}</div>
      </div>
    `,
    iconSize: [20, 20],
  });
}

function createDestinationIcon(label: string) {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-9px);">
        <div style="width:17px;height:17px;border-radius:4px;background:#F43F5E;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(244,63,94,0.25);"></div>
        <div style="background:#FFFFFF;color:#09090B;font-weight:700;font-size:11px;padding:3px 9px;border-radius:9999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.45);">${label}</div>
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
      <div style="position:relative;display:flex;align-items:center;justify-content:center;transform:translate(-${size / 2}px,-${size / 2}px);">
        ${
          isLiveRideDriver
            ? `<span class="gps-pulse-ring" style="position:absolute;width:${size + 12}px;height:${size + 12}px;border-radius:9999px;background:rgba(16,185,129,0.45);"></span>`
            : ''
        }
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:#18181B;border:2px solid ${
      isLiveRideDriver ? '#10B981' : 'rgba(255,255,255,0.4)'
    };display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.6);">
          <div style="width:${isLiveRideDriver ? 11 : 8}px;height:${isLiveRideDriver ? 11 : 8}px;border-radius:9999px;background:${color};"></div>
        </div>
        ${
          isLiveRideDriver
            ? `<div style="position:absolute;top:-24px;background:#10B981;color:#09090B;font-weight:800;font-size:10px;padding:2px 7px;border-radius:9999px;white-space:nowrap;">🚘 ${label}</div>`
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
      <div style="position:relative;display:flex;align-items:center;justify-content:center;transform:translate(-14px,-14px);">
        <span class="gps-pulse-ring" style="position:absolute;width:36px;height:36px;border-radius:9999px;background:rgba(56,189,248,0.45);"></span>
        <div style="width:24px;height:24px;border-radius:9999px;background:#0284C7;border:3px solid #FFFFFF;box-shadow:0 4px 14px rgba(0,0,0,0.6);"></div>
        <div style="position:absolute;top:-24px;background:#38BDF8;color:#09090B;font-weight:800;font-size:10px;padding:2px 7px;border-radius:9999px;white-space:nowrap;">📍 ${label}</div>
      </div>
    `,
    iconSize: [28, 28],
  });
}

const placeDotIcon = L.divIcon({
  className: 'custom-div-icon',
  html: `<div style="width:10px;height:10px;border-radius:9999px;background:#A1A1AA;border:2px solid #09090B;transform:translate(-5px,-5px);opacity:0.8;"></div>`,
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
  selectTarget,
  onSelectPlace,
  onSelectCustomPoint,
  onToggleSelectTarget,
  myGpsCoords,
  isSharingMyGps,
  onToggleShareMyGps,
}) => {
  const effectiveOrigin = activeRide
    ? {
        lat: activeRide.origin_lat,
        lng: activeRide.origin_lng,
        shortName: activeRide.origin_name.split('(')[0].trim(),
      }
    : origin;

  const effectiveDest = activeRide
    ? {
        lat: activeRide.dest_lat,
        lng: activeRide.dest_lng,
        shortName: activeRide.dest_name.split('(')[0].trim(),
      }
    : destination;

  // Build smooth curved coordinates between origin & destination
  const routeArcPositions = useMemo<[number, number][]>(() => {
    if (!effectiveOrigin || !effectiveDest) return [];
    const steps = 24;
    const pts: [number, number][] = [];
    const dLat = effectiveDest.lat - effectiveOrigin.lat;
    const dLng = effectiveDest.lng - effectiveOrigin.lng;
    const curveOffset = Math.min(0.18, Math.hypot(dLat, dLng) * 0.12);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const arc = Math.sin(Math.PI * t) * curveOffset;
      pts.push([
        effectiveOrigin.lat + dLat * t + arc,
        effectiveOrigin.lng + dLng * t,
      ]);
    }
    return pts;
  }, [effectiveOrigin, effectiveDest]);

  return (
    <div className="relative w-full h-full bg-[#09090B] select-none">
      {/* Top-Right Floating Map Controls: Live GPS Share + Origin/Dest Tap Switcher */}
      <div className="absolute top-16 right-3 lg:top-20 lg:right-6 z-[500] flex flex-col items-end gap-2 pointer-events-none">
        {/* Live GPS Broadcast Toggle */}
        <button
          type="button"
          onClick={onToggleShareMyGps}
          className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold backdrop-blur-xl border shadow-2xl transition cursor-pointer ${
            isSharingMyGps
              ? 'bg-sky-500 text-zinc-950 border-sky-300 font-bold'
              : 'bg-zinc-950/88 text-zinc-200 border-white/12 hover:bg-zinc-900'
          }`}
        >
          {isSharingMyGps ? (
            <>
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Compartiendo GPS en vivo
            </>
          ) : (
            <>
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Compartir mi ubicación GPS
            </>
          )}
        </button>

        {/* Tap Mode Selector */}
        {!activeRide && (
          <div className="pointer-events-auto flex items-center gap-1 bg-zinc-950/88 backdrop-blur-xl border border-white/12 rounded-full p-1 shadow-2xl">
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
              Fijar salida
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
              Fijar destino
            </button>
          </div>
        )}
      </div>

      {/* Real Interactive Dark Map of ALL CUBA */}
      <MapContainer
        center={[selectedProvince.centerLat, selectedProvince.centerLng]}
        zoom={selectedProvince.zoom}
        zoomControl={false}
        className="w-full h-full z-0"
      >
        {/* Sleek CartoDB Dark Matter street & highway tiles for all Cuba */}
        <TileLayer
          attribution='&copy; OpenStreetMap &copy; CARTO'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        <MapCameraController
          province={selectedProvince}
          origin={origin}
          destination={destination}
          activeRide={activeRide}
        />

        <MapTapHandler
          disabled={Boolean(activeRide)}
          onTap={(lat, lng) => onSelectCustomPoint(lat, lng)}
        />

        {/* Shared Urban & Interprovincial Routes */}
        {routes.map((route) => {
          const isSelected = selectedRouteId === route.id;
          if (!route.path_coords || route.path_coords.length < 2) return null;
          return (
            <Polyline
              key={route.id}
              positions={route.path_coords}
              pathOptions={{
                color: route.color,
                weight: isSelected ? 5 : 2.5,
                opacity: selectedRouteId ? (isSelected ? 0.95 : 0.15) : 0.35,
                dashArray: isSelected ? undefined : '6 6',
              }}
            />
          );
        })}

        {/* Active / Preview Trip Curve */}
        {routeArcPositions.length > 1 && !selectedRouteId && (
          <>
            <Polyline
              positions={routeArcPositions}
              pathOptions={{
                color: '#FFFFFF',
                weight: 6,
                opacity: 0.16,
              }}
            />
            <Polyline
              positions={routeArcPositions}
              pathOptions={{
                color: '#FFFFFF',
                weight: 3,
                opacity: 0.95,
                dashArray: '8 8',
              }}
            />
          </>
        )}

        {/* Nationwide Landmark Dots */}
        {!activeRide &&
          CUBA_PLACES.map((place) => {
            if (place.id === origin?.id || place.id === destination?.id) return null;
            return (
              <Marker
                key={place.id}
                position={[place.lat, place.lng]}
                icon={placeDotIcon}
                eventHandlers={{
                  click: () => onSelectPlace(place),
                }}
              >
                <Popup>
                  <div className="text-xs font-semibold text-zinc-900">
                    {place.name} ({place.province})
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Online Drivers across all Cuban Provinces */}
        {drivers
          .filter((d) => d.is_online && d.role !== 'passenger')
          .map((driver) => (
            <Marker
              key={driver.id}
              position={[driver.lat, driver.lng]}
              icon={createDriverPuckIcon(driver.avatar_color || '#10B981', driver.full_name, false)}
            >
              <Popup>
                <div className="text-xs space-y-0.5 text-zinc-900">
                  <div className="font-bold">{driver.full_name}</div>
                  <div>{driver.vehicle_model} · {driver.vehicle_plate}</div>
                  <div className="text-zinc-600">{driver.municipality}, {driver.province || 'Cuba'}</div>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Origin & Destination Pins */}
        {effectiveOrigin && (
          <Marker
            position={[effectiveOrigin.lat, effectiveOrigin.lng]}
            icon={createOriginIcon(effectiveOrigin.shortName)}
          />
        )}
        {effectiveDest && (
          <Marker
            position={[effectiveDest.lat, effectiveDest.lng]}
            icon={createDestinationIcon(effectiveDest.shortName)}
          />
        )}

        {/* Real-Time Live Driver GPS Telemetry Pin during Active Ride */}
        {activeRide?.driver_live_lat && activeRide?.driver_live_lng && (
          <Marker
            position={[activeRide.driver_live_lat, activeRide.driver_live_lng]}
            icon={createDriverPuckIcon(
              '#10B981',
              activeRide.driver_name?.split(' ')[0] || 'Conductor',
              true
            )}
          />
        )}

        {/* Real-Time Live Passenger GPS Telemetry Pin */}
        {activeRide?.passenger_live_lat && activeRide?.passenger_live_lng ? (
          <Marker
            position={[activeRide.passenger_live_lat, activeRide.passenger_live_lng]}
            icon={createPassengerLiveGpsIcon(activeRide.passenger_name.split(' ')[0] || 'Pasajero')}
          />
        ) : (
          isSharingMyGps &&
          myGpsCoords && (
            <Marker
              position={[myGpsCoords.lat, myGpsCoords.lng]}
              icon={createPassengerLiveGpsIcon('Mi GPS en vivo')}
            />
          )
        )}
      </MapContainer>
    </div>
  );
};
