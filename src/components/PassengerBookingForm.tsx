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
  Sparkles,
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
        <div className="fixed inset-0 lg:absolute lg:inset-0 z-50 bg-[#171412]/98 backdrop-blur-xl p-4 flex flex-col rounded-none lg:rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#FAF7F2]">
                {pickerModal === 'origin'
                  ? '¿Dónde te pasamos a buscar?'
                  : '¿Hasta qué calle o municipio vas?'}
              </h3>
              <p className="text-[11px] text-amber-300/90">
                Busca cualquier esquina, reparto, hotel o pueblo de Cuba
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPickerModal(null);
                setSearchQuery('');
              }}
              className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative mb-2.5">
            <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ej: Calle 23 Vedado, Av. Garzón Santiago, Varadero..."
              className="w-full bg-stone-900 border border-amber-400/30 rounded-2xl pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
            />
            {searchingOsm && (
              <Loader2 className="w-4 h-4 text-amber-400 animate-spin absolute right-3.5 top-3" />
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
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
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-stone-900/50 hover:bg-stone-800 border border-white/5 transition flex items-center gap-3 cursor-pointer"
                >
                  <div
                    className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${
                      isOsm
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                        : 'bg-stone-800 border-white/10 text-teal-300'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#FAF7F2] truncate">
                        {place.name}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-800 text-amber-300 font-semibold shrink-0">
                        {place.province}
                      </span>
                    </div>
                    <div className="text-xs text-stone-400 truncate">
                      {place.municipality} · {place.landmarkTag}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Warm Cuban Cultural Header Banner */}
      <div className="flex items-center justify-between gap-2 pb-0.5">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-[#FAF7F2] flex items-center gap-1.5">
            <span>¿Pa’ dónde vamos hoy?</span>
            <span className="text-base">🇨🇺</span>
          </h1>
          <p className="text-xs text-stone-400">
            Almendrones, carros con aire y motorinas en las 15 provincias
          </p>
        </div>

        {/* Currency Pill */}
        <div className="inline-flex bg-stone-900 p-1 rounded-full border border-amber-400/20 shrink-0">
          {(['CUP', 'USD', 'MLC'] as CurrencyCode[]).map((curr) => (
            <button
              key={curr}
              type="button"
              onClick={() => onChangeCurrency(curr)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                currency === curr
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {curr}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Intuitive Service Modes */}
      <div className="grid grid-cols-4 gap-1 bg-stone-900/90 p-1 rounded-2xl border border-white/10">
        <button
          type="button"
          onClick={() => onChangeRideMode('directo')}
          className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            rideMode === 'directo'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          🚘 Ahora
        </button>
        <button
          type="button"
          onClick={() => onChangeRideMode('programado')}
          className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
            rideMode === 'programado'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          Reserva
        </button>
        <button
          type="button"
          onClick={() => {
            onChangeRideMode('mensajeria');
            onChangeVehicleCategory('motorina');
          }}
          className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
            rideMode === 'mensajeria'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Mandado
        </button>
        <button
          type="button"
          onClick={() => onChangeRideMode('encomienda')}
          className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
            rideMode === 'encomienda'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:text-white'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          Paquete
        </button>
      </div>

      {/* Scheduled Trip Date/Time Picker */}
      {rideMode === 'programado' && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-3 space-y-1.5">
          <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" />
            Fecha y hora de recogida (Aeropuerto / Viazul)
          </label>
          <input
            type="datetime-local"
            required
            value={scheduledFor}
            onChange={(e) => onChangeScheduledFor(e.target.value)}
            className="w-full rounded-xl bg-stone-950 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none"
          />
        </div>
      )}

      {/* Parcel / Encomienda Details */}
      {(rideMode === 'encomienda' || rideMode === 'mensajeria') && (
        <div className="rounded-2xl bg-teal-500/10 border border-teal-400/35 p-3 space-y-2">
          <div className="text-xs font-bold text-teal-300 flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" />
            Datos del envío o encomienda con GPS en vivo
          </div>
          <input
            type="text"
            required
            placeholder="¿Qué envías? (Ej. Medicinas, documentos, jaba)"
            value={packageDescription}
            onChange={(e) => onChangePackageDescription(e.target.value)}
            className="w-full rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="¿Quién recibe?"
              value={recipientName}
              onChange={(e) => onChangeRecipientName(e.target.value)}
              className="rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Móvil quien recibe"
              value={recipientPhone}
              onChange={(e) => onChangeRecipientPhone(e.target.value)}
              className="rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* STEP 1: Clear Origin & Destination Card */}
      <div className="relative bg-stone-900/90 border border-amber-400/20 rounded-3xl p-3.5 shadow-lg">
        <div className="flex items-stretch gap-3">
          <div className="flex flex-col items-center py-3 pl-1">
            <span className="w-3 h-3 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
            <span className="w-0.5 flex-1 bg-stone-700 my-1" />
            <span className="w-3 h-3 rounded-sm bg-rose-500 ring-4 ring-rose-500/20" />
          </div>

          <div className="flex-1 min-w-0 divide-y divide-white/10">
            <div className="pb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPickerModal('origin')}
                className="text-left min-w-0 flex-1 group cursor-pointer"
              >
                <span className="block text-[11px] font-semibold text-emerald-400">
                  1. Te recogemos en ({origin.province})
                </span>
                <span className="block text-sm font-bold text-[#FAF7F2] truncate group-hover:text-amber-300 transition">
                  {origin.shortName}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleShareMyGps}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition cursor-pointer border ${
                  isSharingMyGps
                    ? 'bg-amber-400 text-stone-950 border-amber-300'
                    : 'bg-stone-800 border-white/10 text-amber-300 hover:bg-stone-700'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                {isSharingMyGps ? 'GPS ON' : 'Usar GPS'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPickerModal('destination')}
              className="w-full text-left pt-2.5 group cursor-pointer"
            >
              <span className="block text-[11px] font-semibold text-rose-400">
                2. Vas hacia ({destination.province})
                {isInterprovincial && (
                  <span className="ml-1.5 text-amber-300 font-bold">· Viaje Interprovincial</span>
                )}
              </span>
              <span className="block text-sm font-bold text-[#FAF7F2] truncate group-hover:text-amber-300 transition">
                {destination.shortName}
              </span>
            </button>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={onSwapPlaces}
              title="Invertir salida y destino"
              className="w-9 h-9 rounded-full bg-stone-800 hover:bg-stone-700 border border-white/10 flex items-center justify-center text-amber-300 transition cursor-pointer"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Popular Destinations Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-3 mt-2.5 border-t border-white/8">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 shrink-0 mr-1">
            Rápido:
          </span>
          {quickDestinations.map((place) => {
            const active = destination.id === place.id;
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => onChangeDestination(place)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-stone-950 font-bold'
                    : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                }`}
              >
                {place.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 2: Cuban Vehicle Fleet + Route Summary */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
          <span className="text-xs font-bold text-amber-300">
            3. Elige tu transporte · {distanceKm} km (~
            {etaMin >= 60 ? `${(etaMin / 60).toFixed(1)} h` : `${etaMin} min`})
          </span>

          <div className="flex items-center gap-1.5">
            {routeAlternativesCount > 0 && onSelectRouteIndex && (
              <div className="inline-flex items-center gap-1 bg-stone-900 border border-white/10 rounded-full p-0.5">
                {Array.from({ length: routeAlternativesCount + 1 }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectRouteIndex(idx)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                      selectedRouteIndex === idx
                        ? 'bg-amber-400 text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {idx === 0 ? 'Ruta 1' : `Ruta ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            {hasExactRoadRoute && routeSteps.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTurnByTurn((v) => !v)}
                className="text-[10px] px-2.5 py-1 rounded-full bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/35 text-teal-300 font-bold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Navigation2 className="w-3 h-3" />
                {showTurnByTurn ? 'Ocultar calles' : `Ver calles (${routeSteps.length})`}
              </button>
            )}
          </div>
        </div>

        {showTurnByTurn && routeSteps.length > 0 && (
          <div className="rounded-2xl bg-stone-900/95 border border-teal-400/30 p-3 max-h-44 overflow-y-auto space-y-1.5">
            <div className="text-[11px] font-bold text-teal-300 flex items-center justify-between">
              <span>Recorrido exacto calle por calle</span>
              <span className="text-[10px] text-stone-400 font-normal">Mapa Vial Cuba</span>
            </div>
            {routeSteps.map((st, idx) => (
              <div
                key={`${st.streetName}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/5 last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CornerUpRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-stone-200 truncate">{st.instruction}</span>
                </div>
                <span className="text-[10px] font-mono text-stone-400 shrink-0">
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
                    ? 'bg-stone-900 border-amber-400 shadow-lg ring-1 ring-amber-400/30'
                    : 'bg-stone-900/50 border-white/8 hover:bg-stone-900 hover:border-white/20'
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
                      <span className="font-bold text-sm text-[#FAF7F2] truncate">{v.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-800 text-amber-300 font-semibold shrink-0">
                        {v.badge}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400 truncate">{v.cubanSlang}</p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-[#FAF7F2]">{estDisplay}</div>
                  <div className="text-[10px] text-stone-400">sugerido</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 3: Offer Your Cuban Price ("Cuadra tu precio con el botero") */}
      <div className="bg-stone-900/90 border border-white/10 rounded-3xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Cuadra tu oferta ({currency})
          </span>
          <button
            type="button"
            onClick={() => onChangeOfferedPrice(suggestedInSelectedCurrency)}
            className="text-[11px] text-amber-300 hover:underline font-semibold cursor-pointer"
          >
            Sugerido: {formatCubanPrice(suggestedInSelectedCurrency, currency)}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Math.max(step, Number(offeredPrice) - step))}
            className="w-11 h-11 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="flex-1 text-center">
            <input
              type="number"
              step="any"
              min={1}
              value={offeredPrice}
              onChange={(e) => onChangeOfferedPrice(Math.max(0, Number(e.target.value)))}
              className="w-full text-center bg-transparent text-2xl font-black text-amber-300 focus:outline-none"
            />
            <span className="block text-[11px] text-stone-400 -mt-0.5 font-medium">
              {currency === 'CUP'
                ? `≈ $${(offeredPrice / liveRates.USD).toFixed(1)} USD · 1 USD = ${liveRates.USD} CUP`
                : `≈ ${Math.round(offeredPrice * liveRates[currency]).toLocaleString(
                    'es-CU'
                  )} CUP`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Number(offeredPrice) + step)}
            className="w-11 h-11 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Payment Method Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {PAYMENT_METHODS.map((pm) => {
            const active = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => onChangePaymentMethod(pm.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-teal-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300 hover:text-white'
                }`}
              >
                {pm.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Passenger Details */}
      <div className="rounded-2xl border border-white/10 bg-stone-900/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreOptions((v) => !v)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-stone-300 hover:text-white transition cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {passengerName}
              {rideMode === 'directo' || rideMode === 'programado'
                ? ` · ${seats} ${seats === 1 ? 'plaza' : 'plazas'}`
                : ''}
              {needsAc ? ' · Aire ❄️' : ''}
              {hasLuggage ? ' · Maletas 🧳' : ''}
            </span>
          </span>
          {showMoreOptions ? (
            <ChevronUp className="w-4 h-4 text-stone-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
          )}
        </button>

        {showMoreOptions && (
          <div className="px-4 pb-4 pt-2 space-y-3 border-t border-white/8">
            <div className="flex flex-wrap items-center gap-2">
              {(rideMode === 'directo' || rideMode === 'programado') && (
                <div className="inline-flex items-center gap-1 bg-stone-900 rounded-full px-2.5 py-1 border border-white/10">
                  <Users className="w-3.5 h-3.5 text-stone-400 mr-1" />
                  {Array.from({ length: selectedVehicleMeta.maxSeats }).map((_, idx) => {
                    const num = idx + 1;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => onChangeSeats(num)}
                        className={`w-6 h-6 rounded-full text-xs font-bold cursor-pointer ${
                          seats === num
                            ? 'bg-amber-400 text-stone-950'
                            : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={onToggleNeedsAc}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                  needsAc
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                    : 'bg-stone-900 border-white/10 text-stone-300'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" /> Con Aire
              </button>

              <button
                type="button"
                onClick={onToggleHasLuggage}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                  hasLuggage
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-stone-900 border-white/10 text-stone-300'
                }`}
              >
                <Luggage className="w-3.5 h-3.5" /> Maletero
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Tu nombre"
                value={passengerName}
                onChange={(e) => onChangePassengerName(e.target.value)}
                className="rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                required
                placeholder="+53 5..."
                value={passengerPhone}
                onChange={(e) => onChangePassengerPhone(e.target.value)}
                className="rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <input
              type="text"
              placeholder="Seña para el chofer (ej. frente al portal, camisa blanca)"
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              className="w-full rounded-xl bg-stone-950 border border-white/12 px-3 py-2 text-xs text-white focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {CUBAN_QUICK_NOTES.map((qn) => (
                <button
                  key={qn}
                  type="button"
                  onClick={() => onChangeNotes(qn)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
                >
                  {qn}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Primary Warm Cuban CTA Button */}
      <button
        type="submit"
        disabled={busy || origin.id === destination.id}
        className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 disabled:opacity-40 text-stone-950 font-black text-sm tracking-tight shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition active:scale-[0.99] cursor-pointer flex items-center justify-between"
      >
        <span>
          {busy
            ? 'Avisando a los boteros…'
            : rideMode === 'programado'
            ? '📅 Reservar viaje programado'
            : rideMode === 'encomienda'
            ? '📦 Enviar paquete con GPS'
            : rideMode === 'mensajeria'
            ? '🛵 Pedir motorina para mandado'
            : `🚘 Pedir ${selectedVehicleMeta.name}`}
        </span>
        <span className="font-extrabold bg-stone-950/15 px-3 py-1 rounded-full">
          {formatCubanPrice(offeredPrice, currency)}
        </span>
      </button>
    </form>
  );
};
