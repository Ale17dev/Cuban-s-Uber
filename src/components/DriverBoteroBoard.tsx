import React, { useState } from 'react';
import {
  AlmendronRoute,
  PiqueraDeparture,
  Profile,
  Ride,
  VehicleCategory,
} from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import {
  Check,
  Clock,
  Luggage,
  Plus,
  Send,
  Snowflake,
  Star,
  X,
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
  const [counterEta, setCounterEta] = useState<number>(4);
  const [counterMsg, setCounterMsg] = useState<string>('Estoy a pocas cuadras, salgo enseguida.');

  const [showPublishForm, setShowPublishForm] = useState(false);
  const [pubRouteId, setPubRouteId] = useState<string>(routes[0]?.id || '');
  const [pubLocation, setPubLocation] = useState<string>('Esquina 23 y L (Coppelia)');
  const [pubSeatsTaken, setPubSeatsTaken] = useState<number>(2);
  const [pubFareCup, setPubFareCup] = useState<number>(250);

  const openCounterDrawer = (ride: Ride) => {
    setCounterRideId(ride.id);
    const step = ride.currency === 'CUP' ? 150 : 2;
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
      driver_name: `${selectedDriver.full_name.split(' ')[0]} "${selectedDriver.nickname || 'Chofer'}"`,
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
    setShowPublishForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Sleek Driver Profile Card */}
      <div className="rounded-3xl bg-zinc-900/90 border border-white/10 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-10 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-center shrink-0">
              <VehicleIllustration
                category={(selectedDriver.vehicle_type as VehicleCategory) || 'almendron'}
                className="w-11 h-7"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white truncate">
                  {selectedDriver.full_name}
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs text-zinc-400">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {selectedDriver.rating}
                </span>
              </div>
              <div className="text-xs text-zinc-400 truncate">
                {selectedDriver.vehicle_model} · {selectedDriver.vehicle_plate}
              </div>
            </div>
          </div>

          {/* Online Toggle Pill */}
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleDriverOnline(selectedDriver)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer shrink-0 ${
              selectedDriver.is_online
                ? 'bg-emerald-400 text-zinc-950'
                : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {selectedDriver.is_online ? 'Activo' : 'Pausado'}
          </button>
        </div>

        {/* Driver Switcher & Publish Piquera Trigger */}
        <div className="flex items-center gap-2">
          <select
            value={selectedDriver.id}
            onChange={(e) => {
              const found = driverProfiles.find((d) => d.id === e.target.value);
              if (found) onChangeDriver(found);
            }}
            className="flex-1 rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-white/30"
          >
            {driverProfiles.map((d) => (
              <option key={d.id} value={d.id}>
                Cambiar perfil: {d.full_name} ({d.vehicle_plate})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowPublishForm((v) => !v)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {showPublishForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            Piquera
          </button>
        </div>

        {showPublishForm && (
          <form
            onSubmit={handlePublishPiquera}
            className="rounded-2xl bg-zinc-950 border border-white/10 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-semibold text-white">Publicar salida en ruta fija</div>
            <select
              value={pubRouteId}
              onChange={(e) => setPubRouteId(e.target.value)}
              className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
            >
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step={50}
                value={pubFareCup}
                onChange={(e) => setPubFareCup(Number(e.target.value))}
                placeholder="CUP por cupo"
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                max={4}
                value={pubSeatsTaken}
                onChange={(e) => setPubSeatsTaken(Number(e.target.value))}
                placeholder="Ocupados"
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              type="text"
              value={pubLocation}
              onChange={(e) => setPubLocation(e.target.value)}
              placeholder="Esquina o piquera"
              className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-xs cursor-pointer"
            >
              Publicar cupos ahora
            </button>
          </form>
        )}
      </div>

      {/* Incoming Requests Feed */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-zinc-400">
            Solicitudes cercanas ({openRides.length})
          </span>
          <span className="text-[11px] text-emerald-400 font-medium">En vivo</span>
        </div>

        {openRides.length === 0 ? (
          <div className="rounded-3xl bg-zinc-900/50 border border-white/8 p-8 text-center space-y-1">
            <p className="text-sm font-medium text-zinc-300">Sin solicitudes pendientes</p>
            <p className="text-xs text-zinc-500">
              Pide un viaje en la pestaña Viajar para recibirlo aquí al instante.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {openRides.map((ride) => {
              const pay =
                PAYMENT_METHODS.find((p) => p.id === ride.payment_method) || PAYMENT_METHODS[0];
              const isCountering = counterRideId === ride.id;

              return (
                <div
                  key={ride.id}
                  className="rounded-3xl bg-zinc-900/80 border border-white/10 p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-white">{ride.passenger_name}</div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-zinc-400">
                        <span>{ride.distance_km} km</span>
                        <span>·</span>
                        <span>~{ride.estimated_minutes} min</span>
                        <span>·</span>
                        <span>{ride.seats_requested} pax</span>
                        {ride.needs_ac && (
                          <span className="inline-flex items-center gap-0.5 text-sky-400">
                            <Snowflake className="w-3 h-3" /> A/C
                          </span>
                        )}
                        {ride.has_luggage && (
                          <span className="inline-flex items-center gap-0.5 text-amber-400">
                            <Luggage className="w-3 h-3" /> Maletas
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-bold text-white">
                        {formatCubanPrice(ride.offered_price, ride.currency)}
                      </div>
                      <span className="text-[11px] text-emerald-400 font-medium">
                        {pay.shortLabel}
                      </span>
                    </div>
                  </div>

                  {/* Route */}
                  <div className="space-y-1.5 text-xs bg-zinc-950/70 rounded-2xl p-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <span className="text-zinc-200 truncate">{ride.origin_name}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 bg-rose-500 shrink-0" />
                      <span className="text-zinc-200 truncate">{ride.dest_name}</span>
                    </div>
                  </div>

                  {ride.notes && (
                    <p className="text-xs text-zinc-400 px-1">“{ride.notes}”</p>
                  )}

                  {!isCountering ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAcceptRideDirectly(ride, selectedDriver)}
                        className="py-2.5 px-4 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Aceptar
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openCounterDrawer(ride)}
                        className="py-2.5 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs transition cursor-pointer"
                      >
                        Contraofertar
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-zinc-950 border border-white/15 p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">
                            Tu precio ({ride.currency})
                          </label>
                          <input
                            type="number"
                            value={counterAmount}
                            onChange={(e) => setCounterAmount(e.target.value)}
                            className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-1.5 text-sm font-bold text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">
                            Llegada (min)
                          </label>
                          <div className="relative">
                            <Clock className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
                            <input
                              type="number"
                              min={1}
                              max={35}
                              value={counterEta}
                              onChange={(e) => setCounterEta(Number(e.target.value))}
                              className="w-full rounded-xl bg-zinc-900 border border-white/10 pl-8 pr-2.5 py-1.5 text-sm text-white"
                            />
                          </div>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={counterMsg}
                        onChange={(e) => setCounterMsg(e.target.value)}
                        className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-1.5 text-xs text-white"
                      />

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCounterRideId(null)}
                          className="py-2 px-3 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-medium cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => submitCounter(ride)}
                          className="flex-1 py-2 rounded-xl bg-white text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Enviar oferta
                        </button>
                      </div>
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
