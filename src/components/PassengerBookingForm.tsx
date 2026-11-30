import React, { useMemo, useState } from 'react';
import {
  CurrencyCode,
  HavanaPlace,
  PaymentMethod,
  RideMode,
  VehicleCategory,
} from '../types/cubanUber';
import {
  convertFromCup,
  CUBAN_QUICK_NOTES,
  EXCHANGE_RATES,
  formatCubanPrice,
  HAVANA_PLACES,
  PAYMENT_METHODS,
  VEHICLE_CATEGORIES,
} from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Luggage,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Snowflake,
  Users,
  X,
} from 'lucide-react';

interface PassengerBookingFormProps {
  origin: HavanaPlace;
  destination: HavanaPlace;
  onChangeOrigin: (place: HavanaPlace) => void;
  onChangeDestination: (place: HavanaPlace) => void;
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
  distanceKm: number;
  etaMin: number;
  needsAc: boolean;
  onToggleNeedsAc: () => void;
  hasLuggage: boolean;
  onToggleHasLuggage: () => void;
  passengerName: string;
  onChangePassengerName: (v: string) => void;
  passengerPhone: string;
  onChangePassengerPhone: (v: string) => void;
  notes: string;
  onChangeNotes: (v: string) => void;
  onSubmitRide: (e: React.FormEvent) => Promise<void>;
  busy: boolean;
}

export const PassengerBookingForm: React.FC<PassengerBookingFormProps> = ({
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
  distanceKm,
  etaMin,
  needsAc,
  onToggleNeedsAc,
  hasLuggage,
  onToggleHasLuggage,
  passengerName,
  onChangePassengerName,
  passengerPhone,
  onChangePassengerPhone,
  notes,
  onChangeNotes,
  onSubmitRide,
  busy,
}) => {
  const [pickerModal, setPickerModal] = useState<'origin' | 'destination' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const step = currency === 'CUP' ? 50 : 0.5;
  const suggestedInSelectedCurrency = convertFromCup(suggestedCup, currency);

  const selectedVehicleMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === vehicleCategory) || VEHICLE_CATEGORIES[2];

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HAVANA_PLACES;
    return HAVANA_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.municipality.toLowerCase().includes(q) ||
        p.landmarkTag.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const quickDestinations = useMemo(
    () => HAVANA_PLACES.filter((p) => p.popular && p.id !== origin.id).slice(0, 4),
    [origin.id]
  );

  return (
    <form onSubmit={onSubmitRide} className="space-y-5 relative">
      {/* Place Search Overlay Modal (Intuitive Uber-style search) */}
      {pickerModal && (
        <div className="fixed inset-0 lg:absolute lg:inset-0 z-50 bg-zinc-950/98 backdrop-blur-xl p-4 flex flex-col rounded-none lg:rounded-3xl animate-fadeIn">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white">
              {pickerModal === 'origin' ? 'Punto de recogida' : '¿A dónde vas?'}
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

          <div className="relative mb-3">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar calle, esquina, municipio o lugar..."
              className="w-full bg-zinc-900 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filteredPlaces.map((place) => {
              const isSelected =
                (pickerModal === 'origin' && origin.id === place.id) ||
                (pickerModal === 'destination' && destination.id === place.id);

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
                  className={`w-full text-left px-3.5 py-3 rounded-2xl transition flex items-center gap-3 cursor-pointer ${
                    isSelected ? 'bg-white/10' : 'hover:bg-zinc-900'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-zinc-300" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white truncate">{place.name}</div>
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

      {/* Top Mode Segmented Pill (Viaje vs Mandado) */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex bg-zinc-900/90 p-1 rounded-full border border-white/8">
          <button
            type="button"
            onClick={() => onChangeRideMode('directo')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              rideMode === 'directo'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Viaje
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeRideMode('mensajeria');
              onChangeVehicleCategory('motorina');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
              rideMode === 'mensajeria'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Envío
          </button>
        </div>

        {/* Minimal Currency Pill */}
        <div className="inline-flex bg-zinc-900/90 p-1 rounded-full border border-white/8">
          {(['CUP', 'USD', 'MLC'] as CurrencyCode[]).map((curr) => (
            <button
              key={curr}
              type="button"
              onClick={() => onChangeCurrency(curr)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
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

      {/* Uber-Style Connected Route Card */}
      <div className="relative bg-zinc-900/75 border border-white/10 rounded-3xl p-3.5">
        <div className="flex items-stretch gap-3">
          {/* Timeline connector */}
          <div className="flex flex-col items-center py-3 pl-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/15" />
            <span className="w-0.5 flex-1 bg-zinc-700 my-1" />
            <span className="w-2.5 h-2.5 bg-rose-500 ring-4 ring-rose-500/15" />
          </div>

          {/* Clickable Origin & Destination Rows */}
          <div className="flex-1 min-w-0 divide-y divide-white/8">
            <button
              type="button"
              onClick={() => setPickerModal('origin')}
              className="w-full text-left pb-2.5 group cursor-pointer"
            >
              <span className="block text-[11px] font-medium text-zinc-400">Recogida</span>
              <span className="block text-sm font-semibold text-white truncate group-hover:text-emerald-300 transition">
                {origin.shortName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPickerModal('destination')}
              className="w-full text-left pt-2.5 group cursor-pointer"
            >
              <span className="block text-[11px] font-medium text-zinc-400">¿A dónde vas?</span>
              <span className="block text-sm font-semibold text-white truncate group-hover:text-rose-300 transition">
                {destination.shortName}
              </span>
            </button>
          </div>

          {/* Swap Button */}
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

        {/* Quick 1-Tap Popular Havana Destinations */}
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

      {/* Horizontal Clean Vehicle Cards (Like modern Uber / Cabify) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-zinc-400">
            Elige tu vehículo · {distanceKm} km (~{etaMin} min)
          </span>
        </div>

        <div className="space-y-1.5">
          {VEHICLE_CATEGORIES.map((v) => {
            const active = vehicleCategory === v.id;
            const estCup = Math.max(
              250,
              Math.round((v.baseCup + distanceKm * v.perKmCup) / 50) * 50
            );
            const estDisplay = formatCubanPrice(convertFromCup(estCup, currency), currency);
            const vEta = Math.max(3, Math.round((distanceKm / v.speedKmh) * 60) + 2);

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
                    className={`w-14 h-9 shrink-0 transition-transform ${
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
                      En {vEta} min · {v.cubanSlang}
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

      {/* Sleek Fare & Payment Bar (InDrive + Uber Hybrid) */}
      <div className="bg-zinc-900/80 border border-white/10 rounded-3xl p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Tu oferta (negociable)</span>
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
            className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition cursor-pointer active:scale-95"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="text-center">
            <div className="text-2xl font-bold tracking-tight text-white">
              {formatCubanPrice(offeredPrice, currency)}
            </div>
            {currency !== 'CUP' && (
              <div className="text-[11px] text-zinc-500">
                ≈ {Math.round(offeredPrice * EXCHANGE_RATES[currency]).toLocaleString('es-CU')} CUP
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Number((offeredPrice + step).toFixed(2)))}
            className="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Payment Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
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

      {/* Progressive Disclosure: Collapsible Trip Details & Preferences */}
      <div className="border border-white/8 rounded-2xl bg-zinc-900/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreOptions((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
            Preferencias y datos ({passengerName.split(' ')[0]} · {seats} pax
            {needsAc ? ' · A/C' : ''}
            {hasLuggage ? ' · Maletas' : ''})
          </span>
          {showMoreOptions ? (
            <ChevronUp className="w-4 h-4 text-zinc-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-500" />
          )}
        </button>

        {showMoreOptions && (
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {rideMode === 'directo' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-zinc-400">Asientos:</span>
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
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    needsAc
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                      : 'bg-zinc-950 border-white/8 text-zinc-400'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" /> Aire A/C
                </button>
                <button
                  type="button"
                  onClick={onToggleHasLuggage}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    hasLuggage
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-zinc-950 border-white/8 text-zinc-400'
                  }`}
                >
                  <Luggage className="w-3.5 h-3.5" /> Maletas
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
                className="rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
              />
              <input
                type="text"
                required
                placeholder="Teléfono (+53 5...)"
                value={passengerPhone}
                onChange={(e) => onChangePassengerPhone(e.target.value)}
                className="rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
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
              placeholder="Nota para el chofer..."
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30"
            />
          </div>
        )}
      </div>

      {/* High-Contrast Uber Primary Action Button */}
      <button
        type="submit"
        disabled={busy || origin.id === destination.id}
        className="w-full py-4 px-6 rounded-2xl bg-white hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold text-sm tracking-tight shadow-xl transition-all cursor-pointer active:scale-[0.99]"
      >
        {busy
          ? 'Buscando cerca de ti…'
          : origin.id === destination.id
          ? 'Selecciona un destino diferente'
          : rideMode === 'mensajeria'
          ? `Pedir Envío · ${formatCubanPrice(offeredPrice, currency)}`
          : `Confirmar ${selectedVehicleMeta.name} · ${formatCubanPrice(offeredPrice, currency)}`}
      </button>
    </form>
  );
};
