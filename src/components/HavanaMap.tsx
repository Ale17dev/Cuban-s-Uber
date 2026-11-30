import React from 'react';
import { AlmendronRoute, HavanaPlace, Profile, Ride } from '../types/cubanUber';
import { HAVANA_PLACES, VEHICLE_CATEGORIES } from '../data/havanaData';
import { Navigation, Compass } from 'lucide-react';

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
}

// Bounding box covering Greater Havana: Miramar/La Lisa (West) -> Alamar (East), Malecón (North) -> Aeropuerto T3 (South)
const MIN_LNG = -82.455;
const MAX_LNG = -82.265;
const MAX_LAT = 23.178;
const MIN_LAT = 22.985;

const WIDTH = 900;
const HEIGHT = 620;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * WIDTH;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * HEIGHT;
  return {
    x: Math.max(24, Math.min(WIDTH - 24, x)),
    y: Math.max(24, Math.min(HEIGHT - 24, y)),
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
}) => {
  const effectiveOrigin = activeRide
    ? {
        lat: activeRide.origin_lat,
        lng: activeRide.origin_lng,
        shortName: activeRide.origin_name,
      }
    : origin;

  const effectiveDest = activeRide
    ? {
        lat: activeRide.dest_lat,
        lng: activeRide.dest_lng,
        shortName: activeRide.dest_name,
      }
    : destination;

  const originPt = effectiveOrigin ? project(effectiveOrigin.lat, effectiveOrigin.lng) : null;
  const destPt = effectiveDest ? project(effectiveDest.lat, effectiveDest.lng) : null;

  // Curved path between origin and destination
  const rideCurvePath =
    originPt && destPt
      ? (() => {
          const midX = (originPt.x + destPt.x) / 2;
          const midY = (originPt.y + destPt.y) / 2 - 36;
          return `M ${originPt.x} ${originPt.y} Q ${midX} ${midY} ${destPt.x} ${destPt.y}`;
        })()
      : null;

  return (
    <div className="relative w-full h-full min-h-[430px] rounded-2xl overflow-hidden border border-slate-800/90 bg-[#08121E] shadow-2xl select-none">
      {/* Top Floating Map Controls */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md border border-slate-800 px-3 py-1.5 rounded-full shadow-lg">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold tracking-wide text-slate-200">
            LA HABANA EN VIVO · {drivers.filter((d) => d.is_online).length} máquinas conectadas
          </span>
        </div>

        {!activeRide && (
          <div className="pointer-events-auto flex items-center bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-full p-1 text-xs shadow-lg">
            <button
              type="button"
              onClick={() => onToggleSelectTarget('origin')}
              className={`px-3 py-1 rounded-full font-medium transition cursor-pointer ${
                selectTarget === 'origin'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              📍 Tocar Recogida
            </button>
            <button
              type="button"
              onClick={() => onToggleSelectTarget('destination')}
              className={`px-3 py-1 rounded-full font-medium transition cursor-pointer ${
                selectTarget === 'destination'
                  ? 'bg-[#E63946] text-white font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              🏁 Tocar Destino
            </button>
          </div>
        )}
      </div>

      {/* Interactive Stylized SVG Cartography of Havana */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="straitsWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#061A2E" />
            <stop offset="100%" stopColor="#0A2742" />
          </linearGradient>
          <linearGradient id="landMass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#111927" />
            <stop offset="100%" stopColor="#0D1420" />
          </linearGradient>
          <pattern id="havanaGrid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="rgba(148, 163, 184, 0.055)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Sea / Straits of Florida */}
        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="url(#straitsWater)" />

        {/* Subtle wave lines in the ocean */}
        <path
          d="M 40 48 Q 140 38 240 48 T 440 48 T 640 44"
          fill="none"
          stroke="rgba(56, 189, 248, 0.12)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
        <text
          x="160"
          y="36"
          fill="rgba(125, 211, 252, 0.35)"
          fontSize="11"
          fontWeight="600"
          letterSpacing="3"
        >
          ESTRECHO DE LA FLORIDA · EL MALECÓN
        </text>

        {/* Havana Coastline & Harbour (Bahía de La Habana + Río Almendares) */}
        <path
          d="
            M 0 210
            L 95 192
            L 185 162
            L 255 152
            L 268 188
            L 280 150
            L 365 118
            L 445 112
            L 462 128
            L 452 162
            L 485 186
            L 525 170
            L 512 135
            L 482 108
            L 565 82
            L 720 55
            L 900 42
            L 900 620
            L 0 620
            Z
          "
          fill="url(#landMass)"
          stroke="#38BDF8"
          strokeOpacity="0.28"
          strokeWidth="2"
        />

        {/* Urban Street Grid Overlay */}
        <path
          d="
            M 0 210 L 95 192 L 185 162 L 255 152 L 268 188 L 280 150 L 365 118 L 445 112
            L 462 128 L 452 162 L 485 186 L 525 170 L 512 135 L 482 108 L 565 82 L 720 55 L 900 42
            L 900 620 L 0 620 Z
          "
          fill="url(#havanaGrid)"
        />

        {/* Famous Malecón Seawall Highlight */}
        <path
          d="M 282 149 Q 365 114 446 112"
          fill="none"
          stroke="#FFB703"
          strokeOpacity="0.55"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Major Arteries of Havana (5ta Ave, Calle 23, Línea, Boyeros, Vía Blanca) */}
        <g stroke="rgba(148, 163, 184, 0.16)" strokeWidth="2.4" fill="none">
          {/* Calle 23 / Ave 51 */}
          <path d="M 70 305 Q 240 210 350 132 L 450 138" />
          {/* Avenida Rancho Boyeros (To Airport) */}
          <path d="M 442 142 L 362 260 L 330 430 L 235 585" />
          {/* Vía Blanca (Towards Alamar & Ciudad Deportiva) */}
          <path d="M 355 258 Q 490 215 585 140 L 835 65" />
          {/* Río Almendares */}
          <path
            d="M 268 186 Q 275 265 250 365"
            stroke="rgba(56, 189, 248, 0.22)"
            strokeWidth="3"
          />
        </g>

        {/* Municipality Watermark Labels */}
        <g
          fill="rgba(148, 163, 184, 0.28)"
          fontSize="10"
          fontWeight="700"
          letterSpacing="1.6"
        >
          <text x="115" y="218">MIRAMAR · PLAYA</text>
          <text x="305" y="182">VEDADO</text>
          <text x="402" y="166">CENTRO HABANA</text>
          <text x="458" y="208">HABANA VIEJA</text>
          <text x="510" y="156">BAHÍA</text>
          <text x="720" y="96">ALAMAR · ESTE</text>
          <text x="335" y="305">CERRO / PLAZA</text>
          <text x="80" y="345">MARIANAO · LA LISA</text>
          <text x="265" y="545">BOYEROS · AEROPUERTO</text>
        </g>

        {/* Fixed Almendrón Shared Routes ("Rutas de Máquina") */}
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
            <g key={route.id} opacity={selectedRouteId ? (isSelected ? 1 : 0.2) : 0.42}>
              <polyline
                points={pts}
                fill="none"
                stroke={route.color}
                strokeWidth={isSelected ? 5 : 2.5}
                strokeDasharray={isSelected ? 'none' : '6 5'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* Active or Selected Direct Ride Route */}
        {rideCurvePath && (
          <g>
            <path
              d={rideCurvePath}
              fill="none"
              stroke="#E63946"
              strokeOpacity="0.28"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d={rideCurvePath}
              fill="none"
              stroke="#FFB703"
              strokeWidth="3.2"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Online Boteros / Drivers Markers */}
        {drivers
          .filter((d) => d.is_online && d.role !== 'passenger')
          .map((driver) => {
            const pt = project(driver.lat, driver.lng);
            const vMeta = VEHICLE_CATEGORIES.find((v) => v.id === driver.vehicle_type);
            return (
              <g key={driver.id} transform={`translate(${pt.x}, ${pt.y})`}>
                <circle r="13" fill="rgba(15, 23, 42, 0.9)" stroke={driver.avatar_color} strokeWidth="2" />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="12"
                >
                  {vMeta?.emoji || '🚘'}
                </text>
              </g>
            );
          })}

        {/* Interactive Havana Landmarks / Piqueras */}
        {HAVANA_PLACES.map((place) => {
          const pt = project(place.lat, place.lng);
          const isOrigin = origin?.id === place.id;
          const isDest = destination?.id === place.id;
          const highlighted = isOrigin || isDest;

          return (
            <g
              key={place.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={() => !activeRide && onSelectPlace(place)}
              className={activeRide ? '' : 'cursor-pointer group'}
            >
              {highlighted && (
                <circle
                  r="16"
                  fill={isOrigin ? 'rgba(16, 185, 129, 0.25)' : 'rgba(230, 57, 70, 0.3)'}
                />
              )}
              <circle
                r={highlighted ? 7 : 4.8}
                fill={isOrigin ? '#10B981' : isDest ? '#E63946' : '#E2E8F0'}
                stroke="#0F172A"
                strokeWidth="2"
              />
              <rect
                x="9"
                y="-10"
                rx="5"
                width={place.shortName.length * 6.3 + 12}
                height="19"
                fill={
                  isOrigin
                    ? 'rgba(6, 78, 59, 0.95)'
                    : isDest
                    ? 'rgba(127, 29, 29, 0.95)'
                    : 'rgba(15, 23, 42, 0.82)'
                }
                stroke={
                  isOrigin
                    ? '#10B981'
                    : isDest
                    ? '#E63946'
                    : 'rgba(148, 163, 184, 0.25)'
                }
                strokeWidth="1"
              />
              <text
                x="15"
                y="3"
                fill={highlighted ? '#FFFFFF' : '#CBD5E1'}
                fontSize="10.5"
                fontWeight={highlighted ? '700' : '500'}
              >
                {place.shortName}
              </text>
            </g>
          );
        })}

        {/* Custom Active Ride Endpoints if from DB */}
        {activeRide && originPt && (
          <g transform={`translate(${originPt.x}, ${originPt.y})`}>
            <circle r="14" fill="rgba(16, 185, 129, 0.28)" />
            <circle r="7" fill="#10B981" stroke="#fff" strokeWidth="2" />
          </g>
        )}
        {activeRide && destPt && (
          <g transform={`translate(${destPt.x}, ${destPt.y})`}>
            <circle r="14" fill="rgba(230, 57, 70, 0.32)" />
            <circle r="7" fill="#E63946" stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>

      {/* Bottom Legend Bar */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 bg-slate-950/88 backdrop-blur-md border border-slate-800/90 rounded-xl px-3.5 py-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Recogida: <strong className="text-white">{effectiveOrigin?.shortName || 'Elige punto'}</strong>
          </span>
          <span className="text-slate-600">→</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E63946]" />
            Destino: <strong className="text-white">{effectiveDest?.shortName || 'Elige destino'}</strong>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Compass className="w-3.5 h-3.5 text-amber-400" /> Malecón & Bahía
          </span>
          <span className="inline-flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-[#E63946]" /> Toca cualquier esquina en el mapa
          </span>
        </div>
      </div>
    </div>
  );
};
