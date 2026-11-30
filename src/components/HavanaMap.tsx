import React from 'react';
import { AlmendronRoute, HavanaPlace, Profile, Ride } from '../types/cubanUber';
import { HAVANA_PLACES } from '../data/havanaData';

interface HavanaMapProps {
  origin: HavanaPlace | null;
  destination: HavanaPlace | null;
  drivers: Profile[];
  routes: AlmendronRoute[];
  selectedRouteId: string | null;
  activeRide: Ride | null;
  selectTarget: 'origin' | 'destination';
  onSelectPlace: (place: HavanaPlace) => void;
  onToggleSelectTarget: (target: 'origin' | 'destination') => void;
  fullBleed?: boolean;
}

const MIN_LNG = -82.455;
const MAX_LNG = -82.265;
const MAX_LAT = 23.178;
const MIN_LAT = 22.985;

const WIDTH = 1100;
const HEIGHT = 720;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * WIDTH;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * HEIGHT;
  return {
    x: Math.max(36, Math.min(WIDTH - 36, x)),
    y: Math.max(36, Math.min(HEIGHT - 36, y)),
  };
}

export const HavanaMap: React.FC<HavanaMapProps> = ({
  origin,
  destination,
  drivers,
  routes,
  selectedRouteId,
  activeRide,
  selectTarget,
  onSelectPlace,
  onToggleSelectTarget,
  fullBleed = false,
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

  const originPt = effectiveOrigin ? project(effectiveOrigin.lat, effectiveOrigin.lng) : null;
  const destPt = effectiveDest ? project(effectiveDest.lat, effectiveDest.lng) : null;

  const rideCurvePath =
    originPt && destPt
      ? (() => {
          const dx = destPt.x - originPt.x;
          const dy = destPt.y - originPt.y;
          const dist = Math.hypot(dx, dy);
          const arch = Math.min(65, dist * 0.22);
          const midX = (originPt.x + destPt.x) / 2;
          const midY = (originPt.y + destPt.y) / 2 - arch;
          return `M ${originPt.x} ${originPt.y} Q ${midX} ${midY} ${destPt.x} ${destPt.y}`;
        })()
      : null;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#0A0E14] select-none ${
        fullBleed ? '' : 'rounded-3xl border border-white/10 shadow-2xl'
      }`}
    >
      {/* Floating Tap-Mode Pill on Map (Top Right) */}
      {!activeRide && (
        <div className="absolute top-20 right-4 lg:top-6 lg:right-6 z-20 flex items-center gap-1 bg-zinc-950/85 backdrop-blur-xl border border-white/10 rounded-full p-1 shadow-xl">
          <button
            type="button"
            onClick={() => onToggleSelectTarget('origin')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectTarget === 'origin'
                ? 'bg-white text-zinc-950 shadow-sm font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Recogida
          </button>
          <button
            type="button"
            onClick={() => onToggleSelectTarget('destination')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectTarget === 'destination'
                ? 'bg-white text-zinc-950 shadow-sm font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <span className="w-2 h-2 bg-rose-500 rotate-45" />
            Destino
          </button>
        </div>
      )}

      {/* Sleek Minimal Vector Cartography */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="oceanDark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#07111C" />
            <stop offset="100%" stopColor="#0B1826" />
          </linearGradient>
          <linearGradient id="landDark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#13161C" />
            <stop offset="100%" stopColor="#0E1015" />
          </linearGradient>
          <pattern id="subtleBlocks" width="44" height="44" patternUnits="userSpaceOnUse">
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke="rgba(255,255,255,0.03)"
              strokeWidth="1"
            />
          </pattern>
          <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Straits of Florida */}
        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="url(#oceanDark)" />

        {/* Havana Landmass & Harbour */}
        <path
          d="
            M 0 245
            L 115 224
            L 226 188
            L 312 176
            L 328 218
            L 342 174
            L 446 138
            L 544 130
            L 564 148
            L 552 188
            L 592 216
            L 642 198
            L 626 156
            L 588 125
            L 690 95
            L 880 64
            L 1100 48
            L 1100 720
            L 0 720
            Z
          "
          fill="url(#landDark)"
          stroke="rgba(56, 189, 248, 0.16)"
          strokeWidth="1.5"
        />

        {/* Urban Grid */}
        <path
          d="
            M 0 245 L 115 224 L 226 188 L 312 176 L 328 218 L 342 174 L 446 138 L 544 130
            L 564 148 L 552 188 L 592 216 L 642 198 L 626 156 L 588 125 L 690 95 L 880 64 L 1100 48
            L 1100 720 L 0 720 Z
          "
          fill="url(#subtleBlocks)"
        />

        {/* Major Havana Avenues */}
        <g stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" fill="none" strokeLinecap="round">
          {/* Malecón */}
          <path d="M 344 173 Q 446 132 544 130" stroke="rgba(250, 204, 21, 0.28)" strokeWidth="3" />
          {/* Calle 23 / Ave 51 */}
          <path d="M 85 355 Q 290 245 428 154 L 550 160" />
          {/* Ave Rancho Boyeros */}
          <path d="M 540 165 L 442 302 L 402 500 L 288 680" />
          {/* Vía Blanca */}
          <path d="M 434 300 Q 600 250 715 162 L 1020 75" />
          {/* Río Almendares */}
          <path d="M 328 216 Q 336 308 305 424" stroke="rgba(56, 189, 248, 0.16)" strokeWidth="3.5" />
        </g>

        {/* Subtle Neighborhood Labels */}
        <g fill="rgba(255,255,255,0.2)" fontSize="10" fontWeight="600" letterSpacing="2.2">
          <text x="150" y="255">MIRAMAR</text>
          <text x="382" y="210">VEDADO</text>
          <text x="492" y="192">CENTRO HABANA</text>
          <text x="562" y="242">HABANA VIEJA</text>
          <text x="860" y="114">ALAMAR</text>
          <text x="422" y="356">PLAZA / CERRO</text>
          <text x="330" y="635">BOYEROS · HAV</text>
        </g>

        {/* Fixed Shared Almendrón Routes (Only prominent when selected or browsing routes) */}
        {routes.map((route) => {
          const isSelected = selectedRouteId === route.id;
          if (!route.path_coords || route.path_coords.length < 2) return null;
          const pts = route.path_coords
            .map(([lat, lng]) => {
              const p = project(lat, lng);
              return `${p.x},${p.y}`;
            })
            .join(' ');

          return (
            <polyline
              key={route.id}
              points={pts}
              fill="none"
              stroke={route.color}
              strokeOpacity={selectedRouteId ? (isSelected ? 0.95 : 0.12) : 0.22}
              strokeWidth={isSelected ? 4.5 : 2}
              strokeDasharray={isSelected ? 'none' : '5 6'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Active / Preview Trip Arc (Clean Uber-like glowing arc) */}
        {rideCurvePath && !selectedRouteId && (
          <g filter="url(#routeGlow)">
            <path
              d={rideCurvePath}
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d={rideCurvePath}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeDasharray="8 6"
              strokeLinecap="round"
              className="animate-route-dash"
            />
          </g>
        )}

        {/* Online Vehicles (Minimal modern map pucks) */}
        {drivers
          .filter((d) => d.is_online && d.role !== 'passenger')
          .map((driver) => {
            const pt = project(driver.lat, driver.lng);
            return (
              <g key={driver.id} transform={`translate(${pt.x}, ${pt.y})`}>
                <circle r="11" fill="#18181B" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
                <circle r="4" fill={driver.avatar_color || '#10B981'} />
              </g>
            );
          })}

        {/* Interactive Havana Nodes */}
        {HAVANA_PLACES.map((place) => {
          const pt = project(place.lat, place.lng);
          const isOrigin = origin?.id === place.id && !activeRide;
          const isDest = destination?.id === place.id && !activeRide;
          const highlighted = isOrigin || isDest;

          return (
            <g
              key={place.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={() => !activeRide && onSelectPlace(place)}
              className={activeRide ? '' : 'cursor-pointer'}
            >
              {highlighted && (
                <circle
                  r="18"
                  fill={isOrigin ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.22)'}
                />
              )}

              {isDest ? (
                <rect
                  x="-5.5"
                  y="-5.5"
                  width="11"
                  height="11"
                  rx="2"
                  fill="#F43F5E"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              ) : (
                <circle
                  r={highlighted ? 6.5 : 4}
                  fill={isOrigin ? '#10B981' : '#A1A1AA'}
                  stroke="#09090B"
                  strokeWidth="2"
                />
              )}

              {/* Clean Floating Pill Label for Selected or Popular Places */}
              {(highlighted || place.popular) && (
                <g transform="translate(10, -11)">
                  <rect
                    rx="6"
                    width={place.shortName.length * 6.4 + 14}
                    height="22"
                    fill={highlighted ? '#FFFFFF' : 'rgba(24, 24, 27, 0.85)'}
                    stroke={highlighted ? 'none' : 'rgba(255,255,255,0.1)'}
                    strokeWidth="1"
                  />
                  <text
                    x="7"
                    y="14.5"
                    fill={highlighted ? '#09090B' : '#E4E4E7'}
                    fontSize="10.5"
                    fontWeight={highlighted ? '700' : '500'}
                  >
                    {place.shortName}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Active Ride Endpoints */}
        {activeRide && originPt && (
          <g transform={`translate(${originPt.x}, ${originPt.y})`}>
            <circle r="16" fill="rgba(16, 185, 129, 0.25)" />
            <circle r="6.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>
        )}
        {activeRide && destPt && (
          <g transform={`translate(${destPt.x}, ${destPt.y})`}>
            <circle r="16" fill="rgba(244, 63, 94, 0.25)" />
            <rect
              x="-6"
              y="-6"
              width="12"
              height="12"
              rx="2.5"
              fill="#F43F5E"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </g>
        )}
      </svg>
    </div>
  );
};
