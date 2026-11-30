import React, { useState } from 'react';
import {
  AlmendronRoute,
  PiqueraDeparture,
  Profile,
  Ride,
  VehicleCategory,
} from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS, VEHICLE_CATEGORIES } from '../data/havanaData';
import {
  Check,
  Clock,
  DollarSign,
  Flame,
  Luggage,
  Megaphone,
  Power,
  Send,
  Snowflake,
  Star,
} from 'lucide-react';

interface DriverBoteroBoardProps {
  openRides: Ride[];
  driverProfiles: Profile[];
  selectedDriver: Profile;
  onChangeDriver: (driver: Profile) => void;
  onToggleDriverOnline: (driver: Profile) => Promise<void>;
  onAcceptRideDirectly: (ride: Ride, driver: Profile) => Promise<void>;
  onSendCounterOffer: (
    ride: Ride,
    driver: Profile,
    amount: number,
    etaMinutes: number,
    message: string
  ) => Promise<void>;
  routes: AlmendronRoute[];
  onPublishPiqueraDeparture: (payload: Omit<PiqueraDeparture, 'id' | 'created_at'>) => Promise<void>;
  busy: boolean;
}

export const DriverBoteroBoard: React.FC<DriverBoteroBoardProps> = ({
  openRides,
  driverProfiles,
  selectedDriver,
  onChangeDriver,
  onToggleDriverOnline,
  onAcceptRideDirectly,
  onSendCounterOffer,
  routes,
  onPublishPiqueraDeparture,
  busy,
}) => {
  const [counterRideId, setCounterRideId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState<string>('');
  const [counterEta, setCounterEta] = useState<number>(5);
  const [counterMsg, setCounterMsg] = useState<string>('Estoy cerquita, te recojo en la esquina.');

  // Publish Piquera state
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [pubRouteId, setPubRouteId] = useState<string>(routes[0]?.id || '');
  const [pubLocation, setPubLocation] = useState<string>('Esquina 23 y L (Frente a Coppelia)');
  const [pubSeatsTaken, setPubSeatsTaken] = useState<number>(2);
  const [pubFareCup, setPubFareCup] = useState<number>(250);
  const [publishedSuccess, setPublishedSuccess] = useState(false);

  const openCounterDrawer = (ride: Ride) => {
    setCounterRideId(ride.id);
    const step = ride.currency === 'CUP' ? 200 : 3;
    setCounterAmount(String(Number(ride.offered_price) + step));
    setCounterEta(4);
  };

  const submitCounter = async (ride: Ride) => {
    const parsed = Number(counterAmount);
    if (!parsed || parsed <= 0) return;
    await onSendCounterOffer(ride, selectedDriver, parsed, counterEta, counterMsg);
    setCounterRideId(null);
  };

  const handlePublishPiquera = async (e: React.FormEvent) => {
    e.preventDefault();
    await onPublishPiqueraDeparture({
      route_id: pubRouteId || routes[0]?.id || null,
      driver_id: selectedDriver.id,
      driver_name: `${selectedDriver.full_name.split(' ')[0]} "${selectedDriver.nickname || 'Botero'}"`,
      car_model: selectedDriver.vehicle_model || 'Chevy Bel Air 57',
      car_color: selectedDriver.vehicle_color || 'Rojo y Blanco',
      plate: selectedDriver.vehicle_plate || 'P 084 219',
      piquera_location: pubLocation,
      total_seats: 5,
      seats_taken: pubSeatsTaken,
      fare_cup: pubFareCup,
      departing_in_min: 5,
      status: 'boarding',
    });
    setPublishedSuccess(true);
    setShowPublishForm(false);
    setTimeout(() => setPublishedSuccess(false), 3500);
  };

  const vMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === (selectedDriver.vehicle_type as VehicleCategory)) ||
    VEHICLE_CATEGORIES[2];

  return (
    <div className="space-y-4">
      {/* Driver Identity & Online Switch */}
      <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-4 space-y-3.5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Pizarra del Chofer / Botero
            </span>
            <h3 className="text-base font-extrabold text-white">
              Caza carreras o anuncia cupos en piquera
            </h3>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleDriverOnline(selectedDriver)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
              selectedDriver.is_online
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {selectedDriver.is_online ? 'En la calle (Disponible)' : 'En el garaje (Offline)'}
          </button>
        </div>

        {/* Switch Active Botero Profile */}
        <div className="space-y-1.5">
          <label className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
            Perfil de Chofer Activo (Prueba distintos vehículos)
          </label>
          <select
            value={selectedDriver.id}
            onChange={(e) => {
              const found = driverProfiles.find((d) => d.id === e.target.value);
              if (found) onChangeDriver(found);
            }}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
          >
            {driverProfiles.map((d) => {
              const vm = VEHICLE_CATEGORIES.find((v) => v.id === d.vehicle_type);
              return (
                <option key={d.id} value={d.id}>
                  {vm?.emoji || '🚘'} {d.full_name} ({d.nickname}) · {d.vehicle_model} [{d.vehicle_plate}]
                </option>
              );
            })}
          </select>
        </div>

        {/* Driver Vehicle Pill Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-slate-800/80 rounded-xl px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-slate-200">
            <span className="text-lg">{vMeta.emoji}</span>
            <div>
              <span className="font-bold">{selectedDriver.vehicle_model}</span>
              <span className="text-slate-400 ml-2 font-mono">{selectedDriver.vehicle_plate}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-slate-300">
            <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> {selectedDriver.rating}
            </span>
            <span>{selectedDriver.trips_count} viajes</span>
          </div>
        </div>

        {/* Publish Piquera Button */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowPublishForm((v) => !v)}
            className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            {showPublishForm
              ? 'Cerrar anuncio de piquera'
              : '📣 Vocear salida en Piquera (“¡Quedan cupos pa’ Vedado / Playa!”)'}
          </button>
        </div>

        {publishedSuccess && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200 font-semibold">
            ✅ ¡Salida publicada en vivo en Supabase! Los pasajeros ya pueden separar tus asientos.
          </div>
        )}

        {showPublishForm && (
          <form
            onSubmit={handlePublishPiquera}
            className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3"
          >
            <div className="text-xs font-bold text-white">
              Publicar máquina cargando pasaje en piquera
            </div>
            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400">Corredor / Ruta</label>
              <select
                value={pubRouteId}
                onChange={(e) => setPubRouteId(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400">Tarifa por cupo (CUP)</label>
                <input
                  type="number"
                  step={50}
                  value={pubFareCup}
                  onChange={(e) => setPubFareCup(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">Asientos ya ocupados (de 5)</label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={pubSeatsTaken}
                  onChange={(e) => setPubSeatsTaken(Number(e.target.value))}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400">Esquina / Piquera exacta</label>
              <input
                type="text"
                value={pubLocation}
                onChange={(e) => setPubLocation(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Publicar salida ahora
            </button>
          </form>
        )}
      </div>

      {/* Live Passenger Requests Feed */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#E63946]" />
            Pasajeros Haciendo Botella Ahora ({openRides.length})
          </h4>
          <span className="text-[11px] text-emerald-400 font-medium">Supabase Realtime</span>
        </div>

        {openRides.length === 0 ? (
          <div className="rounded-2xl bg-slate-900/70 border border-dashed border-slate-800 p-6 text-center space-y-1">
            <div className="text-2xl">🌴</div>
            <p className="text-sm font-semibold text-slate-300">
              Todo tranquilo en la piquera ahora mismo
            </p>
            <p className="text-xs text-slate-400">
              Cambia a Modo Pasajero y pide una carrera para verla aparecer aquí al instante.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {openRides.map((ride) => {
              const cat =
                VEHICLE_CATEGORIES.find((v) => v.id === ride.vehicle_category) ||
                VEHICLE_CATEGORIES[2];
              const pay =
                PAYMENT_METHODS.find((p) => p.id === ride.payment_method) || PAYMENT_METHODS[0];
              const isCountering = counterRideId === ride.id;

              return (
                <div
                  key={ride.id}
                  className="rounded-2xl bg-slate-900/95 border border-slate-800 hover:border-slate-700 p-4 space-y-3 shadow-lg transition"
                >
                  {/* Passenger & Price Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-white">{ride.passenger_name}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {cat.emoji} Pide {cat.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                        <span>📏 {ride.distance_km} km</span>
                        <span>•</span>
                        <span>⏱ ~{ride.estimated_minutes} min</span>
                        <span>•</span>
                        <span>👥 {ride.seats_requested} pax</span>
                        {ride.needs_ac && (
                          <span className="inline-flex items-center gap-0.5 text-sky-300 font-semibold">
                            <Snowflake className="w-3 h-3" /> Pide A/C
                          </span>
                        )}
                        {ride.has_luggage && (
                          <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                            <Luggage className="w-3 h-3" /> Maletas
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg font-extrabold text-amber-400">
                        {formatCubanPrice(ride.offered_price, ride.currency)}
                      </div>
                      <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-semibold">
                        {pay.shortLabel}
                      </span>
                    </div>
                  </div>

                  {/* Origin -> Destination */}
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800/80 p-3 space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shrink-0" />
                      <span className="text-slate-200 font-medium truncate">
                        {ride.origin_name}{' '}
                        <span className="text-slate-500">({ride.origin_municipality})</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#E63946] shrink-0" />
                      <span className="text-slate-200 font-medium truncate">
                        {ride.dest_name}{' '}
                        <span className="text-slate-500">({ride.dest_municipality})</span>
                      </span>
                    </div>
                  </div>

                  {ride.notes && (
                    <p className="text-xs text-slate-300 italic bg-slate-950/50 px-3 py-1.5 rounded-lg border-l-2 border-amber-400">
                      “{ride.notes}”
                    </p>
                  )}

                  {/* Action Buttons: Accept Immediately or Regatear (Counter-offer) */}
                  {!isCountering ? (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAcceptRideDirectly(ride, selectedDriver)}
                        className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer shadow-md shadow-emerald-500/15"
                      >
                        <Check className="w-4 h-4" />
                        Aceptar por {formatCubanPrice(ride.offered_price, ride.currency)}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openCounterDrawer(ride)}
                        className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        Regatear / Contraofertar
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-slate-950 border border-amber-400/50 p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                        <span>Enviar tu precio al pasajero ({ride.currency})</span>
                        <button
                          type="button"
                          onClick={() => setCounterRideId(null)}
                          className="text-slate-400 hover:text-white"
                        >
                          Cancelar
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            Tu tarifa ({ride.currency})
                          </label>
                          <input
                            type="number"
                            value={counterAmount}
                            onChange={(e) => setCounterAmount(e.target.value)}
                            className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm font-bold text-amber-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            Llego en (minutos)
                          </label>
                          <div className="relative">
                            <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                            <input
                              type="number"
                              min={1}
                              max={35}
                              value={counterEta}
                              onChange={(e) => setCounterEta(Number(e.target.value))}
                              className="w-full rounded-lg bg-slate-900 border border-slate-700 pl-8 pr-2.5 py-1.5 text-sm text-white"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          Nota rápida pa’l pasajero
                        </label>
                        <input
                          type="text"
                          value={counterMsg}
                          onChange={(e) => setCounterMsg(e.target.value)}
                          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => submitCounter(ride)}
                        className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Mandar contraoferta en vivo
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
