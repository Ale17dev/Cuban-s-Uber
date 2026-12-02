import React, { useMemo, useState } from 'react';
import {
  AlmendronRoute,
  CurrencyCode,
  PiqueraDeparture,
  Profile,
  Ride,
  VehicleCategory,
} from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import { DynamicQrSvg } from './DynamicQrSvg';
import {
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  Luggage,
  Plus,
  Radio,
  Send,
  ShieldCheck,
  Snowflake,
  Star,
  TrendingUp,
  Truck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';

interface DriverBoteroBoardProps {
  selectedProvinceName: string;
  openRides: Ride[];
  allRides: Ride[];
  driverProfiles: Profile[];
  selectedDriver: Profile;
  onChangeDriver: (driver: Profile) => void;
  onToggleDriverOnline: (driver: Profile) => Promise<void>;
  onUpdateDriverCard: (driver: Profile, newCardCup: string) => Promise<void>;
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
  onOpenRegisterModal: () => void;
  isSharingDriverGps: boolean;
  onToggleShareDriverGps: () => void;
  liveRates: Record<CurrencyCode, number>;
  onUpdateExchangeRates: (usdCup: number, mlcCup: number) => Promise<void>;
  busy: boolean;
}

export const DriverBoteroBoard: React.FC<DriverBoteroBoardProps> = ({
  selectedProvinceName,
  openRides,
  allRides,
  driverProfiles,
  selectedDriver,
  onChangeDriver,
  onToggleDriverOnline,
  onUpdateDriverCard,
  onAcceptRideDirectly,
  onSendCounterOffer,
  routes,
  onPublishPiqueraDeparture,
  onOpenRegisterModal,
  isSharingDriverGps,
  onToggleShareDriverGps,
  liveRates,
  onUpdateExchangeRates,
  busy,
}) => {
  const [subTab, setSubTab] = useState<'requests' | 'wallet'>('requests');
  const [filterByProvince, setFilterByProvince] = useState<boolean>(false);
  const [counterRideId, setCounterRideId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState<string>('');
  const [counterEta, setCounterEta] = useState<number>(4);
  const [counterMsg, setCounterMsg] = useState<string>('Voy con GPS encendido, salgo enseguida.');

  const [showPublishForm, setShowPublishForm] = useState(false);
  const [pubRouteId, setPubRouteId] = useState<string>(routes[0]?.id || '');
  const [pubLocation, setPubLocation] = useState<string>('Terminal / Parque Central');
  const [pubSeatsTaken, setPubSeatsTaken] = useState<number>(2);
  const [pubFareCup, setPubFareCup] = useState<number>(250);

  // Wallet & Transfermóvil Card Editor
  const [cardInput, setCardInput] = useState<string>(
    selectedDriver.transfermovil_card_cup || '9225 9598 7410 3328'
  );
  const [usdRateInput, setUsdRateInput] = useState<number>(liveRates.USD);
  const [mlcRateInput, setMlcRateInput] = useState<number>(liveRates.MLC);

  // Calculate Driver Real Earnings from Completed Trips
  const driverStats = useMemo(() => {
    const completed = allRides.filter(
      (r) =>
        r.status === 'completed' &&
        (r.driver_id === selectedDriver.id || r.driver_name === selectedDriver.full_name)
    );
    let totalCup = Number(selectedDriver.wallet_balance_cup || 0);
    let totalUsd = Number(selectedDriver.wallet_balance_usd || 0);

    completed.forEach((r) => {
      const val = Number(r.final_price ?? r.offered_price);
      if (r.currency === 'CUP') totalCup += val;
      else if (r.currency === 'USD') totalUsd += val;
      else if (r.currency === 'MLC') totalCup += val * liveRates.MLC;
    });

    const rated = completed.filter((r) => r.passenger_rating);
    const avgStars =
      rated.length > 0
        ? (
            rated.reduce((acc, r) => acc + Number(r.passenger_rating || 5), 0) / rated.length
          ).toFixed(2)
        : selectedDriver.rating.toFixed(2);

    return {
      completedCount: completed.length,
      totalCup: Math.round(totalCup),
      totalUsd: Number(totalUsd.toFixed(2)),
      avgStars,
      recentCompleted: completed.slice(0, 5),
    };
  }, [allRides, selectedDriver, liveRates.MLC]);

  const visibleRides =
    filterByProvince && selectedProvinceName !== 'Toda Cuba'
      ? openRides.filter(
          (r) =>
            r.province === selectedProvinceName ||
            r.origin_municipality.includes(selectedProvinceName)
        )
      : openRides;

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
      driver_name: `${selectedDriver.full_name.split(' ')[0]} "${selectedDriver.nickname || 'Conductor'}"`,
      car_model: selectedDriver.vehicle_model || 'Auto Particular',
      car_color: selectedDriver.vehicle_color || 'Blanco',
      plate: selectedDriver.vehicle_plate || 'P 100 200',
      piquera_location: pubLocation,
      total_seats: 5,
      seats_taken: pubSeatsTaken,
      fare_cup: pubFareCup,
      departing_in_min: 8,
      status: 'boarding',
    });
    setShowPublishForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Driver Identity Card + Verified Badge */}
      <div className="rounded-3xl bg-zinc-900/90 border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {selectedDriver.vehicle_photo_url ? (
              <img
                src={selectedDriver.vehicle_photo_url}
                alt={selectedDriver.vehicle_model || 'Vehículo'}
                className="w-12 h-10 rounded-2xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <div className="w-12 h-10 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-center shrink-0">
                <VehicleIllustration
                  category={(selectedDriver.vehicle_type as VehicleCategory) || 'almendron'}
                  className="w-11 h-7"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white truncate">
                  {selectedDriver.full_name}
                </span>
                {selectedDriver.is_verified !== false && (
                  <ShieldCheck
                    className="w-4 h-4 text-emerald-400 shrink-0"
                    aria-label="Conductor Verificado"
                  />
                )}
                <span className="inline-flex items-center gap-0.5 text-xs text-zinc-400">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {driverStats.avgStars}
                </span>
              </div>
              <div className="text-xs text-zinc-400 truncate">
                {selectedDriver.province || 'Cuba'} · {selectedDriver.vehicle_model}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleDriverOnline(selectedDriver)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer shrink-0 ${
              selectedDriver.is_online
                ? 'bg-emerald-400 text-zinc-950'
                : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {selectedDriver.is_online ? 'En línea' : 'Pausado'}
          </button>
        </div>

        {/* Sub-Navigation: Solicitudes vs Billetera / QR / Tasas */}
        <div className="grid grid-cols-2 gap-1 bg-zinc-950 p-1 rounded-2xl border border-white/8">
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'requests' ? 'bg-white text-zinc-950 font-bold' : 'text-zinc-400'
            }`}
          >
            Solicitudes ({openRides.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('wallet');
              setCardInput(selectedDriver.transfermovil_card_cup || '9225 9598 7410 3328');
            }}
            className={`py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              subTab === 'wallet' ? 'bg-white text-zinc-950 font-bold' : 'text-zinc-400'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            Billetera & QR
          </button>
        </div>

        {/* GPS & Auth/Register Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleShareDriverGps}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition cursor-pointer ${
              isSharingDriverGps
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-zinc-950 border-white/10 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${
                isSharingDriverGps ? 'text-sky-400 animate-pulse' : 'text-zinc-400'
              }`}
            />
            {isSharingDriverGps ? 'Transmitiendo GPS' : 'Compartir GPS'}
          </button>

          <button
            type="button"
            onClick={onOpenRegisterModal}
            className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Cuenta / Alta
          </button>
        </div>

        {/* Driver Switcher */}
        <div className="flex items-center gap-2">
          <select
            value={selectedDriver.id}
            onChange={(e) => {
              const found = driverProfiles.find((d) => d.id === e.target.value);
              if (found) {
                onChangeDriver(found);
                setCardInput(found.transfermovil_card_cup || '9225 9598 7410 3328');
              }
            }}
            className="flex-1 rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-zinc-200 focus:outline-none"
          >
            {driverProfiles.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name} {d.is_verified ? '✓' : ''} — {d.province || 'La Habana'}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowPublishForm((v) => !v)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {showPublishForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            Colectivo
          </button>
        </div>

        {showPublishForm && (
          <form
            onSubmit={handlePublishPiquera}
            className="rounded-2xl bg-zinc-950 border border-white/10 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-semibold text-white">Publicar cupos en ruta</div>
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
                placeholder="CUP"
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
              placeholder="Esquina o Terminal"
              className="w-full rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-xs cursor-pointer"
            >
              Publicar ahora
            </button>
          </form>
        )}
      </div>

      {/* WALLET, DYNAMIC QR & EXCHANGE RATES PANEL */}
      {subTab === 'wallet' ? (
        <div className="space-y-3.5">
          {/* Earnings KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-3xl bg-zinc-900/85 border border-white/10 p-4">
              <span className="text-[11px] text-zinc-400 font-medium">Ganancias en CUP</span>
              <div className="text-xl font-bold text-white mt-1">
                {driverStats.totalCup.toLocaleString('es-CU')} CUP
              </div>
              <span className="text-[11px] text-emerald-400">
                {driverStats.completedCount} carreras completadas
              </span>
            </div>

            <div className="rounded-3xl bg-zinc-900/85 border border-white/10 p-4">
              <span className="text-[11px] text-zinc-400 font-medium">Ganancias en Divisa</span>
              <div className="text-xl font-bold text-emerald-400 mt-1">
                ${driverStats.totalUsd} USD
              </div>
              <span className="text-[11px] text-zinc-400">
                Equiv. ~{Math.round(driverStats.totalUsd * liveRates.USD).toLocaleString('es-CU')}{' '}
                CUP
              </span>
            </div>
          </div>

          {/* Driver Personal Transfermóvil QR & Card Config */}
          <div className="rounded-3xl bg-zinc-900/85 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-sky-400" />
                Mi QR Personal de Transfermóvil
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 font-semibold">
                BPA / BANDEC / Metropolitano
              </span>
            </div>

            <div className="flex items-center gap-3.5 bg-zinc-950 rounded-2xl p-3 border border-white/8">
              <DynamicQrSvg
                payload={`TRANSFERMOVIL|CARD:${cardInput.replace(/\s+/g, '')}|PHONE:${
                  selectedDriver.phone
                }`}
                size={84}
              />
              <div className="flex-1 space-y-2 min-w-0">
                <input
                  type="text"
                  value={cardInput}
                  onChange={(e) => setCardInput(e.target.value)}
                  placeholder="9225 9598 XXXX XXXX"
                  className="w-full rounded-xl bg-zinc-900 border border-white/12 px-3 py-1.5 text-xs font-mono text-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onUpdateDriverCard(selectedDriver, cardInput)}
                  className="w-full py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer transition"
                >
                  Guardar tarjeta y actualizar QR
                </button>
              </div>
            </div>
          </div>

          {/* Live Street Exchange Rate Updater (Synced across all users via Supabase!) */}
          <div className="rounded-3xl bg-zinc-900/85 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                Tasa Cambiaria del Día (Toda la App)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">1 USD en CUP</label>
                <input
                  type="number"
                  value={usdRateInput}
                  onChange={(e) => setUsdRateInput(Number(e.target.value))}
                  className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-1.5 text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">1 MLC en CUP</label>
                <input
                  type="number"
                  value={mlcRateInput}
                  onChange={(e) => setMlcRateInput(Number(e.target.value))}
                  className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-1.5 text-xs font-bold text-white"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onUpdateExchangeRates(usdRateInput, mlcRateInput)}
              className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs cursor-pointer transition"
            >
              Actualizar tasa en tiempo real
            </button>
          </div>
        </div>
      ) : (
        /* LIVE OPEN REQUESTS FEED (Including Scheduled & Parcels!) */
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-zinc-400">
              Pasajeros y envíos disponibles ({visibleRides.length})
            </span>
            {selectedProvinceName !== 'Toda Cuba' && (
              <button
                type="button"
                onClick={() => setFilterByProvince((v) => !v)}
                className="text-[11px] text-sky-400 hover:underline cursor-pointer"
              >
                {filterByProvince ? 'Ver toda Cuba' : `Solo ${selectedProvinceName}`}
              </button>
            )}
          </div>

          {visibleRides.length === 0 ? (
            <div className="rounded-3xl bg-zinc-900/50 border border-white/8 p-7 text-center space-y-1">
              <p className="text-sm font-medium text-zinc-300">Sin solicitudes en este filtro</p>
              <p className="text-xs text-zinc-500">
                Desactiva el filtro provincial o crea una carrera como Pasajero.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleRides.map((ride) => {
                const pay =
                  PAYMENT_METHODS.find((p) => p.id === ride.payment_method) || PAYMENT_METHODS[0];
                const isCountering = counterRideId === ride.id;

                return (
                  <div
                    key={ride.id}
                    className="rounded-3xl bg-zinc-900/80 border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm text-white">
                            {ride.passenger_name}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-medium">
                            {ride.province || 'Cuba'}
                          </span>
                          {ride.ride_mode === 'programado' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3" /> Programado
                            </span>
                          )}
                          {ride.ride_mode === 'encomienda' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-semibold inline-flex items-center gap-1">
                              <Truck className="w-3 h-3" /> Paquetería
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-zinc-400">
                          <span>{ride.distance_km} km</span>
                          <span>·</span>
                          <span>~{ride.estimated_minutes} min</span>
                          {ride.passenger_sharing_gps && (
                            <span className="text-sky-400 font-medium">📍 GPS</span>
                          )}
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

                    {ride.package_description && (
                      <div className="text-xs text-sky-200 bg-sky-500/10 border border-sky-400/25 rounded-xl px-3 py-2">
                        📦 {ride.package_description}
                      </div>
                    )}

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
                              Tu oferta ({ride.currency})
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
                                max={60}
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
      )}
    </div>
  );
};
