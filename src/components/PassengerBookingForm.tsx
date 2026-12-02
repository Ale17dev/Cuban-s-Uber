import React, { useEffect, useMemo, useState } from 'react';
import {
  CubaPlace,
  CurrencyCode,
  PaymentMethod,
  RideMode,
  VehicleCategory,
} from '../types/cubanUber';
import {
  convertFromCup,
  CUBA_PLACES,
  CUBAN_QUICK_NOTES,
  formatCubanPrice,
  PAYMENT_METHODS,
  VEHICLE_CATEGORIES,
} from '../data/havanaData';
import { RouteStepInstruction, searchCubaAddresses } from '../lib/cubaRouting';
import { VehicleIllustration } from './VehicleIllustration';
import {
  ArrowUpDown,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  CornerUpRight,
  Crosshair,
  Loader2,
  Luggage,
  MapPin,
  Minus,
  Navigation2,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Truck,
  Users,
  X,
} from 'lucide-react';

interface PassengerBookingFormProps {
  selectedProvinceName: string;
  origin: CubaPlace;
  destination: CubaPlace;
  onChangeOrigin: (place: CubaPlace) => void;
  onChangeDestination: (place: CubaPlace) => void;
  onSwapPlaces: () => void;
  rideMode: RideMode;
  onChangeRideMode: (mode: RideMode) => void;
  vehicleCategory: VehicleCategory;
  onChangeVehicleCategory: (cat: VehicleCategory) => void;
  seats: number;
  onChangeSeats: (seats: number) => void;
  currency: CurrencyCode;
  onChangeCurrency: (curr: CurrencyCode) => void;
  paymentMethod: PaymentMethod;
  onChangePaymentMethod: (pm: PaymentMethod) => void;
  offeredPrice: number;
  onChangeOfferedPrice: (price: number) => void;
  suggestedCup: number;
  liveRates: Record<CurrencyCode, number>;
  distanceKm: number;
  etaMin: number;
  hasExactRoadRoute: boolean;
  routeSteps?: RouteStepInstruction[];
  routeAlternativesCount?: number;
  selectedRouteIndex?: number;
  onSelectRouteIndex?: (idx: number) => void;
  needsAc: boolean;
  onToggleNeedsAc: () => void;
  hasLuggage: boolean;
  onToggleHasLuggage: () => void;
  scheduledFor: string;
  onChangeScheduledFor: (v: string) => void;
  packageDescription: string;
  onChangePackageDescription: (v: string) => void;
  recipientName: string;
  onChangeRecipientName: (v: string) => void;
  recipientPhone: string;
  onChangeRecipientPhone: (v: string) => void;
  passengerName: string;
  onChangePassengerName: (v: string) => void;
  passengerPhone: string;
  onChangePassengerPhone: (v: string) => void;
  notes: string;
  onChangeNotes: (v: string) => void;
  isSharingMyGps: boolean;
  onToggleShareMyGps: () => void;
  lowDataMode: boolean;
  onSubmitRide: (e: React.FormEvent) => Promise<void>;
  busy: boolean;
}

export const PassengerBookingForm: React.FC<PassengerBookingFormProps> = ({
  selectedProvinceName,
  origin,
  destination,
  onChangeOrigin,
  onChangeDestination,
  onSwapPlaces,
  rideMode,
  onChangeRideMode,
  vehicleCategory,
  onChangeVehicleCategory,
  seats,
  onChangeSeats,
  currency,
  onChangeCurrency,
  paymentMethod,
  onChangePaymentMethod,
  offeredPrice,
  onChangeOfferedPrice,
  suggestedCup,
  liveRates,
  distanceKm,
  etaMin,
  hasExactRoadRoute,
  routeSteps = [],
  routeAlternativesCount = 0,
  selectedRouteIndex = 0,
  onSelectRouteIndex,
  needsAc,
  onToggleNeedsAc,
  hasLuggage,
  onToggleHasLuggage,
  scheduledFor,
  onChangeScheduledFor,
  packageDescription,
  onChangePackageDescription,
  recipientName,
  onChangeRecipientName,
  recipientPhone,
  onChangeRecipientPhone,
  passengerName,
  onChangePassengerName,
  passengerPhone,
  onChangePassengerPhone,
  notes,
  onChangeNotes,
  isSharingMyGps,
  onToggleShareMyGps,
  lowDataMode,
  onSubmitRide,
  busy,
}) => {
  const [pickerModal, setPickerModal] = useState<'origin' | 'destination' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [osmResults, setOsmResults] = useState<CubaPlace[]>([]);
  const [searchingOsm, setSearchingOsm] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showTurnByTurn, setShowTurnByTurn] = useState(false);

  const step = currency === 'CUP' ? (distanceKm > 35 ? 250 : 50) : 0.5;
  const suggestedInSelectedCurrency = convertFromCup(suggestedCup, currency, liveRates);

  const selectedVehicleMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === vehicleCategory) || VEHICLE_CATEGORIES[2];

  // Live OpenStreetMap Nominatim Geocoding for ANY street/address across all 15 Cuban provinces
  useEffect(() => {
    if (!pickerModal || lowDataMode || searchQuery.trim().length < 2) {
      setOsmResults([]);
      setSearchingOsm(false);
      return;
    }

    setSearchingOsm(true);
    const timer = setTimeout(async () => {
      const res = await searchCubaAddresses(searchQuery, selectedProvinceName);
      setOsmResults(res);
      setSearchingOsm(false);
    }, 320);

    return () => clearTimeout(timer);
  }, [searchQuery, pickerModal, lowDataMode, selectedProvinceName]);

  const filteredLocalPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...CUBA_PLACES].sort((a, b) => {
      const aInProv = a.province === selectedProvinceName ? -1 : 1;
      const bInProv = b.province === selectedProvinceName ? -1 : 1;
      return aInProv - bInProv;
    });
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.province.toLowerCase().includes(q) ||
        p.municipality.toLowerCase().includes(q) ||
        p.landmarkTag.toLowerCase().includes(q)
    );
  }, [searchQuery, selectedProvinceName]);

  const combinedPlaces = useMemo(() => {
    const existingIds = new Set(filteredLocalPlaces.map((p) => p.id));
    const uniqueOsm = osmResults.filter((o) => !existingIds.has(o.id));
    return [...uniqueOsm, ...filteredLocalPlaces];
  }, [osmResults, filteredLocalPlaces]);

  const quickDestinations = useMemo(() => {
    const local = CUBA_PLACES.filter(
      (p) =>
        (selectedProvinceName === 'Toda Cuba' || p.province === selectedProvinceName) &&
        p.id !== origin.id
    );
    const list =
      local.length >= 3 ? local : CUBA_PLACES.filter((p) => p.popular && p.id !== origin.id);
    return list.slice(0, 4);
  }, [selectedProvinceName, origin.id]);

  const isInterprovincial = origin.province !== destination.province;

  return (
    <form onSubmit={onSubmitRide} className="space-y-4 relative">
      {/* Real Cuba Street & Landmark Search Modal */}
      {pickerModal && (
        <div className="fixed inset-0 lg:absolute lg:inset-0 z-50 bg-zinc-950/98 backdrop-blur-xl p-4 flex flex-col rounded-none lg:rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white">
              {pickerModal === 'origin'
                ? 'Buscar calle o punto de salida en Cuba'
                : 'Buscar dirección exacta o destino en Cuba'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setPickerModal(null);
                setSearchQuery('');
              }}
              className="w-8 h-8 rounded-full bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative mb-2">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ej: Calle 17 Vedado, Reparto Sueño Santiago, Varadero..."
              className="w-full bg-zinc-900 border border-white/12 rounded-2xl pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
            />
            {searchingOsm && (
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin absolute right-3.5 top-3" />
            )}
          </div>

          <p className="text-[11px] text-zinc-500 mb-2 px-1">
            Escribe cualquier calle, reparto, hotel o municipio de Cuba (conectado a OpenStreetMap).
          </p>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {combinedPlaces.map((place) => {
              const isOsm = place.id.startsWith('osm-');
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => {
                    if (pickerModal === 'origin') onChangeOrigin(place);
                    else onChangeDestination(place);
                    setPickerModal(null);
                    setSearchQuery('');
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-zinc-900 transition flex items-center gap-3 cursor-pointer"
                >
                  <div
                    className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${
                      isOsm
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-zinc-900 border-white/10 text-zinc-300'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">
                        {place.name}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 shrink-0">
                        {place.province}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {place.municipality} · {place.landmarkTag}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 Service Modes: Viaje Ahora | Programar | Envío Local | Encomienda Provincial */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-zinc-900/90 p-1 rounded-full border border-white/8 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => onChangeRideMode('directo')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              rideMode === 'directo'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Ahora
          </button>
          <button
            type="button"
            onClick={() => onChangeRideMode('programado')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition cursor-pointer ${
              rideMode === 'programado'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Programar
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeRideMode('mensajeria');
              onChangeVehicleCategory('motorina');
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition cursor-pointer ${
              rideMode === 'mensajeria'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Mensajería
          </button>
          <button
            type="button"
            onClick={() => onChangeRideMode('encomienda')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition cursor-pointer ${
              rideMode === 'encomienda'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Paquetería
          </button>
        </div>

        {/* Currency */}
        <div className="inline-flex bg-zinc-900/90 p-1 rounded-full border border-white/8 shrink-0">
          {(['CUP', 'USD', 'MLC'] as CurrencyCode[]).map((curr) => (
            <button
              key={curr}
              type="button"
              onClick={() => onChangeCurrency(curr)}
              className={`px-2 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                currency === curr
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {curr}
            </button>
          ))}
        </div>
      </div>

      {/* Scheduled Trip Date/Time Picker (Aeropuerto / Terminal) */}
      {rideMode === 'programado' && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-1.5">
          <label className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            ¿Para qué fecha y hora necesitas el vehículo?
          </label>
          <input
            type="datetime-local"
            required
            value={scheduledFor}
            onChange={(e) => onChangeScheduledFor(e.target.value)}
            className="w-full rounded-xl bg-zinc-950 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none"
          />
          <p className="text-[11px] text-zinc-400">
            Ideal para vuelos temprano en el Aeropuerto o salidas a terminales Viazul.
          </p>
        </div>
      )}

      {/* Interprovincial / Local Parcel Details ("Encomiendas / Paquetería") */}
      {(rideMode === 'encomienda' || rideMode === 'mensajeria') && (
        <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-3 space-y-2">
          <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" />
            Datos del paquete o encomienda con seguimiento GPS
          </div>
          <input
            type="text"
            required
            placeholder="¿Qué envías? (Ej. Medicamentos, documentos, caja 3kg)"
            value={packageDescription}
            onChange={(e) => onChangePackageDescription(e.target.value)}
            className="w-full rounded-xl bg-zinc-950 border border-white/12 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="Nombre quien recibe"
              value={recipientName}
              onChange={(e) => onChangeRecipientName(e.target.value)}
              className="rounded-xl bg-zinc-950 border border-white/12 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Móvil quien recibe"
              value={recipientPhone}
              onChange={(e) => onChangeRecipientPhone(e.target.value)}
              className="rounded-xl bg-zinc-950 border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* Route Card */}
      <div className="relative bg-zinc-900/75 border border-white/10 rounded-3xl p-3.5">
        <div className="flex items-stretch gap-3">
          <div className="flex flex-col items-center py-3 pl-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/15" />
            <span className="w-0.5 flex-1 bg-zinc-700 my-1" />
            <span className="w-2.5 h-2.5 bg-rose-500 ring-4 ring-rose-500/15" />
          </div>

          <div className="flex-1 min-w-0 divide-y divide-white/8">
            <div className="pb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPickerModal('origin')}
                className="text-left min-w-0 flex-1 group cursor-pointer"
              >
                <span className="block text-[11px] font-medium text-zinc-400">
                  Salida ({origin.province})
                </span>
                <span className="block text-sm font-semibold text-white truncate group-hover:text-emerald-300 transition">
                  {origin.shortName}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleShareMyGps}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition cursor-pointer border ${
                  isSharingMyGps
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                    : 'bg-zinc-800/80 border-white/8 text-zinc-300 hover:text-white'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                {isSharingMyGps ? 'GPS activo' : 'Mi GPS'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPickerModal('destination')}
              className="w-full text-left pt-2.5 group cursor-pointer"
            >
              <span className="block text-[11px] font-medium text-zinc-400">
                Destino ({destination.province})
                {isInterprovincial && (
                  <span className="ml-1.5 text-amber-400 font-semibold">· Interprovincial</span>
                )}
              </span>
              <span className="block text-sm font-semibold text-white truncate group-hover:text-rose-300 transition">
                {destination.shortName}
              </span>
            </button>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={onSwapPlaces}
              title="Invertir ruta"
              className="w-9 h-9 rounded-full bg-zinc-800/90 hover:bg-zinc-700 border border-white/8 flex items-center justify-center text-zinc-300 transition cursor-pointer"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-3 mt-2.5 border-t border-white/6">
          {quickDestinations.map((place) => {
            const active = destination.id === place.id;
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => onChangeDestination(place)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {place.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vehicle Selection + Google-Maps-Style Turn-by-Turn & Alternative Routes */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
          <span className="text-xs font-semibold text-zinc-300">
            {distanceKm} km · ~{etaMin >= 60 ? `${(etaMin / 60).toFixed(1)} h` : `${etaMin} min`}
          </span>

          <div className="flex items-center gap-1.5">
            {routeAlternativesCount > 0 && onSelectRouteIndex && (
              <div className="inline-flex items-center gap-1 bg-zinc-900 border border-white/10 rounded-full p-0.5">
                {Array.from({ length: routeAlternativesCount + 1 }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectRouteIndex(idx)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                      selectedRouteIndex === idx
                        ? 'bg-emerald-400 text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {idx === 0 ? 'Más rápida' : `Alt ${idx}`}
                  </button>
                ))}
              </div>
            )}

            {hasExactRoadRoute && routeSteps.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTurnByTurn((v) => !v)}
                className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Navigation2 className="w-3 h-3" />
                {showTurnByTurn ? 'Ocultar giros' : `Indicaciones (${routeSteps.length})`}
              </button>
            )}
          </div>
        </div>

        {showTurnByTurn && routeSteps.length > 0 && (
          <div className="rounded-2xl bg-zinc-900/90 border border-emerald-400/25 p-3 max-h-44 overflow-y-auto space-y-1.5">
            <div className="text-[11px] font-bold text-emerald-300 flex items-center justify-between">
              <span>Navegación calle por calle</span>
              <span className="text-[10px] text-zinc-400 font-normal">OSRM Cuba</span>
            </div>
            {routeSteps.map((st, idx) => (
              <div
                key={`${st.streetName}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/5 last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CornerUpRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-zinc-200 truncate">{st.instruction}</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                  {st.distanceMeters >= 1000
                    ? `${(st.distanceMeters / 1000).toFixed(1)} km`
                    : `${st.distanceMeters} m`}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1.5">
          {VEHICLE_CATEGORIES.map((v) => {
            if (distanceKm > 25 && v.id === 'bicitaxi') return null;

            const active = vehicleCategory === v.id;
            const factor = rideMode === 'encomienda' ? 0.45 : 1;
            const catCup = Math.max(
              250,
              Math.round(
                ((v.baseCup + distanceKm * (distanceKm > 40 ? v.perKmCup * 0.72 : v.perKmCup)) *
                  factor) /
                  50
              ) * 50
            );
            const estDisplay = formatCubanPrice(
              convertFromCup(catCup, currency, liveRates),
              currency
            );

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  onChangeVehicleCategory(v.id);
                  if (seats > v.maxSeats) onChangeSeats(v.maxSeats);
                }}
                className={`w-full text-left rounded-2xl px-3.5 py-2.5 border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? 'bg-zinc-900 border-white shadow-lg'
                    : 'bg-zinc-900/40 border-white/6 hover:bg-zinc-900/80 hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <VehicleIllustration
                    category={v.id}
                    className={`w-13 h-8 shrink-0 transition-transform ${
                      active ? 'scale-105' : 'opacity-85'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-white">{v.name}</span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-400">
                        <Users className="w-3 h-3" /> {v.maxSeats}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {rideMode === 'encomienda' ? 'Lleva tu paquete en ruta' : v.cubanSlang}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-white">{estDisplay}</div>
                  {v.id === 'moderno' && (
                    <span className="text-[10px] text-sky-400 font-medium">A/C frío</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fare & Payment */}
      <div className="bg-zinc-900/80 border border-white/10 rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Tu oferta</span>
          <span className="text-[11px] text-zinc-500">
            Sugerido: {formatCubanPrice(suggestedInSelectedCurrency, currency)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              onChangeOfferedPrice(Math.max(step, Number((offeredPrice - step).toFixed(2))))
            }
            className="w-10 h-10 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="text-center">
            <div className="text-2xl font-bold tracking-tight text-white">
              {formatCubanPrice(offeredPrice, currency)}
            </div>
            {currency !== 'CUP' && (
              <div className="text-[11px] text-zinc-500">
                ≈ {Math.round(offeredPrice * liveRates[currency]).toLocaleString('es-CU')} CUP
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Number((offeredPrice + step).toFixed(2)))}
            className="w-10 h-10 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {PAYMENT_METHODS.map((pm) => {
            const selected = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => onChangePaymentMethod(pm.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer border ${
                  selected
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 font-semibold'
                    : 'bg-zinc-950/60 border-white/8 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {pm.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Details */}
      <div className="border border-white/8 rounded-2xl bg-zinc-900/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreOptions((v) => !v)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
            {passengerName.split(' ')[0]} · {seats} pax
            {isSharingMyGps ? ' · GPS activo 📍' : ''}
            {needsAc ? ' · A/C' : ''}
          </span>
          {showMoreOptions ? (
            <ChevronUp className="w-4 h-4 text-zinc-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-500" />
          )}
        </button>

        {showMoreOptions && (
          <div className="px-4 pb-4 pt-2 space-y-3 border-t border-white/6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {(rideMode === 'directo' || rideMode === 'programado') && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-zinc-400">Plazas:</span>
                  {Array.from({ length: selectedVehicleMeta.maxSeats }).map((_, idx) => {
                    const n = idx + 1;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onChangeSeats(n)}
                        className={`w-7 h-7 rounded-full text-xs font-semibold cursor-pointer ${
                          seats === n
                            ? 'bg-white text-zinc-950'
                            : 'bg-zinc-800 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleNeedsAc}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    needsAc
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                      : 'bg-zinc-950 border-white/8 text-zinc-400'
                  }`}
                >
                  <Snowflake className="w-3 h-3" /> A/C
                </button>
                <button
                  type="button"
                  onClick={onToggleHasLuggage}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    hasLuggage
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-zinc-950 border-white/8 text-zinc-400'
                  }`}
                >
                  <Luggage className="w-3 h-3" /> Maletas
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Tu nombre"
                value={passengerName}
                onChange={(e) => onChangePassengerName(e.target.value)}
                className="rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="Teléfono (+53 5...)"
                value={passengerPhone}
                onChange={(e) => onChangePassengerPhone(e.target.value)}
                className="rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {CUBAN_QUICK_NOTES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => onChangeNotes(chip)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-white/8 whitespace-nowrap cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Referencia exacta..."
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>
        )}
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={busy || origin.id === destination.id}
        className="w-full py-4 px-6 rounded-2xl bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold text-sm tracking-tight shadow-xl transition-all cursor-pointer active:scale-[0.99]"
      >
        {busy
          ? 'Publicando en tiempo real…'
          : origin.id === destination.id
          ? 'Selecciona un destino diferente'
          : rideMode === 'programado'
          ? `Agendar Reserva · ${formatCubanPrice(offeredPrice, currency)}`
          : rideMode === 'encomienda'
          ? `Enviar Encomienda · ${formatCubanPrice(offeredPrice, currency)}`
          : `Solicitar ${selectedVehicleMeta.name} · ${formatCubanPrice(offeredPrice, currency)}`}
      </button>
    </form>
  );
};
