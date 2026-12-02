import React, { useState } from 'react';
import { AlmendronRoute, PiqueraDeparture } from '../types/cubanUber';
import { Check, Clock, Globe2, MapPin, Users } from 'lucide-react';
import { VehicleIllustration } from './VehicleIllustration';

interface AlmendronRoutesViewProps {
  selectedProvinceName?: string;
  routes: AlmendronRoute[];
  departures: PiqueraDeparture[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string | null) => void;
  onReserveSeat: (departure: PiqueraDeparture, seats: number) => Promise<void>;
  busy: boolean;
}

export const AlmendronRoutesView: React.FC<AlmendronRoutesViewProps> = ({
  selectedProvinceName = 'Toda Cuba',
  routes,
  departures,
  selectedRouteId,
  onSelectRoute,
  onReserveSeat,
  busy,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | 'province' | 'interprovincial' | 'urbana'>(
    'all'
  );
  const [seatsCount, setSeatsCount] = useState<number>(1);
  const [bookedId, setBookedId] = useState<string | null>(null);

  const visibleRoutes = routes.filter((r) => {
    if (scopeFilter === 'province' && selectedProvinceName !== 'Toda Cuba') {
      return r.province === selectedProvinceName || r.province === 'Nacional';
    }
    if (scopeFilter === 'interprovincial' || scopeFilter === 'urbana') {
      const matchesScope = (r.route_scope || 'urbana') === scopeFilter;
      if (selectedProvinceName !== 'Toda Cuba' && scopeFilter === 'urbana') {
        return matchesScope && r.province === selectedProvinceName;
      }
      return matchesScope;
    }
    return true;
  });

  const visibleRouteIds = new Set(visibleRoutes.map((r) => r.id));

  const filteredDepartures = departures.filter((d) => {
    if (selectedRouteId) return d.route_id === selectedRouteId;
    if (scopeFilter === 'all') return true;
    return d.route_id ? visibleRouteIds.has(d.route_id) : true;
  });

  const handleBook = async (dep: PiqueraDeparture) => {
    await onReserveSeat(dep, seatsCount);
    setBookedId(dep.id);
    setTimeout(() => setBookedId(null), 3500);
  };

  return (
    <div className="space-y-4">
      {/* Header + Seat Counter */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Colectivos de Cuba</h2>
          <p className="text-xs text-zinc-400">
            Rutas urbanas e interprovinciales entre provincias
          </p>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 border border-white/10 rounded-full p-1 shrink-0">
          <Users className="w-3.5 h-3.5 text-zinc-400 ml-2 mr-1" />
          {[1, 2, 3].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setSeatsCount(num)}
              className={`w-7 h-7 rounded-full text-xs font-bold transition cursor-pointer ${
                seatsCount === num
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {num}
            </button>
          ))}
        </div>
      </div>

      {/* Scope Tabs: Todas / Esta Provincia / Nacionales / Urbanas */}
      <div className="grid grid-cols-4 gap-1 bg-zinc-900 p-1 rounded-2xl border border-white/8">
        {[
          { id: 'all', label: `Todas (${routes.length})` },
          {
            id: 'province',
            label:
              selectedProvinceName !== 'Toda Cuba'
                ? selectedProvinceName.split(' ')[0]
                : 'Provincial',
          },
          { id: 'interprovincial', label: '🇨🇺 Nacional' },
          { id: 'urbana', label: 'Urbanas' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setScopeFilter(tab.id as 'all' | 'province' | 'interprovincial' | 'urbana');
              onSelectRoute(null);
            }}
            className={`py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer truncate px-1 ${
              scopeFilter === tab.id
                ? 'bg-white text-zinc-950 shadow font-bold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Horizontal Route Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {visibleRoutes.map((route) => {
          const active = selectedRouteId === route.id;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelectRoute(active ? null : route.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition inline-flex items-center gap-2 cursor-pointer border ${
                active
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-zinc-900/80 text-zinc-300 border-white/10 hover:border-white/25'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: route.color }}
              />
              {route.code} · {route.fare_cup.toLocaleString('es-CU')} CUP
            </button>
          );
        })}
      </div>

      {/* Selected Route Stops */}
      {selectedRouteId && (
        <div className="rounded-3xl bg-zinc-900/80 border border-white/10 p-4 space-y-2.5">
          {(() => {
            const r = routes.find((rt) => rt.id === selectedRouteId);
            if (!r) return null;
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    {r.name}
                  </span>
                  <span className="text-xs font-semibold text-emerald-400 shrink-0">
                    ${r.fare_usd} USD / {r.fare_cup} CUP
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.stops.map((stop) => (
                    <span
                      key={stop}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-950 text-zinc-300 border border-white/8"
                    >
                      {stop}
                    </span>
                  ))}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Departures Boarding */}
      <div className="space-y-2.5">
        <span className="block text-xs font-semibold text-zinc-400 px-1">
          Saliendo ahora ({filteredDepartures.length})
        </span>

        {filteredDepartures.map((dep) => {
          const freeSeats = Math.max(0, dep.total_seats - dep.seats_taken);
          const canFit = freeSeats >= seatsCount && dep.status === 'boarding';

          return (
            <div
              key={dep.id}
              className="rounded-3xl bg-zinc-900/75 border border-white/10 p-4 space-y-3 hover:border-white/20 transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <VehicleIllustration category="almendron" className="w-12 h-8 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-white truncate">
                        {dep.car_model}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400">{dep.plate}</span>
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {dep.driver_name} · {dep.car_color}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-white">
                    {(dep.fare_cup * seatsCount).toLocaleString('es-CU')} CUP
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                    <Clock className="w-3 h-3" /> {dep.departing_in_min} min
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-zinc-300 bg-zinc-950/70 px-3 py-2 rounded-xl">
                <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate">{dep.piquera_location}</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: dep.total_seats }).map((_, idx) => {
                      const occupied = idx < dep.seats_taken;
                      return (
                        <span
                          key={idx}
                          className={`w-2.5 h-2.5 rounded-full ${
                            occupied ? 'bg-zinc-700' : 'bg-emerald-400'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span className="text-xs text-zinc-400">
                    {freeSeats} {freeSeats === 1 ? 'cupo libre' : 'libres'}
                  </span>
                </div>

                {bookedId === dep.id ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <Check className="w-4 h-4" /> Reservado
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canFit || busy}
                    onClick={() => handleBook(dep)}
                    className="px-4 py-2 rounded-full bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-bold transition cursor-pointer"
                  >
                    {freeSeats === 0 ? 'Completo' : 'Reservar'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
