import React, { useState } from 'react';
import { AlmendronRoute, PiqueraDeparture } from '../types/cubanUber';
import { Clock, MapPin, Users, CheckCircle, Ticket } from 'lucide-react';

interface AlmendronRoutesViewProps {
  routes: AlmendronRoute[];
  departures: PiqueraDeparture[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string | null) => void;
  onReserveSeat: (departure: PiqueraDeparture, seats: number) => Promise<void>;
  busy: boolean;
}

export const AlmendronRoutesView: React.FC<AlmendronRoutesViewProps> = ({
  routes,
  departures,
  selectedRouteId,
  onSelectRoute,
  onReserveSeat,
  busy,
}) => {
  const [seatsCount, setSeatsCount] = useState<number>(1);
  const [bookedId, setBookedId] = useState<string | null>(null);

  const filteredDepartures = selectedRouteId
    ? departures.filter((d) => d.route_id === selectedRouteId)
    : departures;

  const handleBook = async (dep: PiqueraDeparture) => {
    await onReserveSeat(dep, seatsCount);
    setBookedId(dep.id);
    setTimeout(() => setBookedId(null), 4000);
  };

  return (
    <div className="space-y-4">
      {/* Intro Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#E63946]/20 via-amber-500/10 to-slate-900 border border-[#E63946]/35 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Sistema de Colectivos Habaneros
            </span>
            <h3 className="text-base font-extrabold text-white mt-0.5">
              Rutas de Almendrón & Piqueras en Vivo
            </h3>
          </div>
          <span className="text-2xl">🚘🇨🇺</span>
        </div>
        <p className="text-xs text-slate-300 mt-1.5">
          Elige un corredor fijo (Línea, Calle 23, Boyeros o Vía Blanca) y separa tu asiento antes de llegar a la esquina sin hacer cola bajo el sol.
        </p>
      </div>

      {/* Seats Selector */}
      <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2.5">
        <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          ¿Cuántos cupos quieres separar?
        </span>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setSeatsCount(num)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                seatsCount === num
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {num}
            </button>
          ))}
        </div>
      </div>

      {/* Fixed Route Corridors */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Corredores Principales (Toca para ver en el mapa)
          </h4>
          {selectedRouteId && (
            <button
              type="button"
              onClick={() => onSelectRoute(null)}
              className="text-xs text-amber-400 hover:underline cursor-pointer"
            >
              Ver todas
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {routes.map((route) => {
            const isSelected = selectedRouteId === route.id;
            return (
              <div
                key={route.id}
                onClick={() => onSelectRoute(isSelected ? null : route.id)}
                className={`rounded-xl p-3.5 border transition cursor-pointer ${
                  isSelected
                    ? 'bg-slate-800/95 border-amber-400 shadow-lg'
                    : 'bg-slate-900/85 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: route.color }}
                    >
                      {route.code}
                    </span>
                    <span className="font-bold text-sm text-white">{route.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-extrabold text-amber-400">
                      {route.fare_cup} CUP
                    </span>
                    <span className="block text-[10px] text-slate-400">por cupo</span>
                  </div>
                </div>

                {/* Stops Pills */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  {route.stops.map((stop, idx) => (
                    <React.Fragment key={stop}>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-950/80 text-slate-300 border border-slate-800">
                        {stop}
                      </span>
                      {idx < route.stops.length - 1 && (
                        <span className="text-slate-600 text-[10px]">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                  <span>🚘 {route.active_cars} máquinas rodando</span>
                  <span className="text-emerald-400 font-medium">
                    ⏱ Frecuencia ~{route.wait_minutes} min
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Piquera Cars Boarding Right Now */}
      <div className="space-y-2.5 pt-1">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#E63946]" />
          Máquinas Cargando Pasaje en Piquera Ahora ({filteredDepartures.length})
        </h4>

        {filteredDepartures.map((dep) => {
          const freeSeats = Math.max(0, dep.total_seats - dep.seats_taken);
          const canFit = freeSeats >= seatsCount && dep.status === 'boarding';

          return (
            <div
              key={dep.id}
              className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{dep.car_model}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">
                      {dep.plate}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Chofer: <strong className="text-slate-200">{dep.driver_name}</strong> · Color{' '}
                    {dep.car_color}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <Clock className="w-3.5 h-3.5" /> Sale en {dep.departing_in_min} min
                  </span>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {dep.fare_cup * seatsCount} CUP ({seatsCount} {seatsCount === 1 ? 'cupo' : 'cupos'})
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-300 bg-slate-900/80 rounded-lg px-3 py-1.5 border border-slate-800/80">
                📍 <strong>Piquera:</strong> {dep.piquera_location}
              </div>

              {/* Visual Seat Indicators */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: dep.total_seats }).map((_, idx) => {
                    const occupied = idx < dep.seats_taken;
                    return (
                      <span
                        key={idx}
                        title={occupied ? 'Ocupado' : 'Cupo libre'}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                          occupied
                            ? 'bg-slate-800 text-slate-500 border-slate-700'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {occupied ? 'Ocupado' : 'Libre'}
                      </span>
                    );
                  })}
                </div>

                {bookedId === dep.id ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle className="w-4 h-4" /> ¡Cupo separado!
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canFit || busy}
                    onClick={() => handleBook(dep)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#E63946] hover:bg-[#d62839] disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    {freeSeats === 0 ? 'Lleno' : 'Separar cupo'}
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
