import React from 'react';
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
import {
  ArrowUpDown,
  Luggage,
  Minus,
  Package,
  Plus,
  Snowflake,
  Sparkles,
  Users,
  Wallet,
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
  const step = currency === 'CUP' ? 50 : 0.5;
  const suggestedInSelectedCurrency = convertFromCup(suggestedCup, currency);

  const selectedVehicleMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === vehicleCategory) || VEHICLE_CATEGORIES[2];

  return (
    <form onSubmit={onSubmitRide} className="space-y-4">
      {/* Service Sub-Mode Switcher: Directo vs Mensajería / Mandado */}
      <div className="grid grid-cols-2 gap-2 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => onChangeRideMode('directo')}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            rideMode === 'directo'
              ? 'bg-[#E63946] text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          🚕 Carrera Directa
        </button>
        <button
          type="button"
          onClick={() => {
            onChangeRideMode('mensajeria');
            onChangeVehicleCategory('motorina');
          }}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            rideMode === 'mensajeria'
              ? 'bg-sky-500 text-slate-950 shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Package className="w-3.5 h-3.5" /> Mandado / Jaba Express
        </button>
      </div>

      {/* Origin & Destination Havana Pickers */}
      <div className="relative rounded-2xl bg-slate-900/95 border border-slate-800 p-3.5 space-y-2.5 shadow-lg">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 mb-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            ¿Dónde te recogemos? (Esquina o Piquera)
          </label>
          <select
            value={origin.id}
            onChange={(e) => {
              const p = HAVANA_PLACES.find((pl) => pl.id === e.target.value);
              if (p) onChangeOrigin(p);
            }}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-white font-medium focus:outline-none focus:border-emerald-400"
          >
            {HAVANA_PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.municipality}
              </option>
            ))}
          </select>
        </div>

        {/* Swap Button */}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            📏 <strong>{distanceKm} km</strong> por calles habaneras · ⏱ <strong>~{etaMin} min</strong>
          </span>
          <button
            type="button"
            onClick={onSwapPlaces}
            title="Invertir origen y destino"
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" /> Invertir
          </button>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-[#E63946] flex items-center gap-1.5 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#E63946]" />
            ¿Pa’ dónde vamos?
          </label>
          <select
            value={destination.id}
            onChange={(e) => {
              const p = HAVANA_PLACES.find((pl) => pl.id === e.target.value);
              if (p) onChangeDestination(p);
            }}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-white font-medium focus:outline-none focus:border-[#E63946]"
          >
            {HAVANA_PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.municipality}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cuban Vehicle Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Elige tu Máquina
          </span>
          <span className="text-[11px] text-slate-400">
            1 USD ≈ {EXCHANGE_RATES.USD} CUP · 1 MLC ≈ {EXCHANGE_RATES.MLC} CUP
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {VEHICLE_CATEGORIES.map((v) => {
            const active = vehicleCategory === v.id;
            const estCup = Math.max(
              250,
              Math.round((v.baseCup + distanceKm * v.perKmCup) / 50) * 50
            );
            const estDisplay = formatCubanPrice(convertFromCup(estCup, currency), currency);

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  onChangeVehicleCategory(v.id);
                  if (seats > v.maxSeats) onChangeSeats(v.maxSeats);
                }}
                className={`text-left rounded-xl p-3 border transition flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? 'bg-slate-800/95 border-amber-400 shadow-lg ring-1 ring-amber-400/40'
                    : 'bg-slate-900/80 border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-2xl shrink-0">
                    {v.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-white">{v.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950 text-amber-300 border border-slate-800 font-semibold">
                        {v.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{v.description}</p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-amber-400">{estDisplay}</div>
                  <div className="text-[10px] text-slate-400">Hasta {v.maxSeats} pax</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Negotiation ("Pon tu precio / Regateo Cubano") + Multicurrency */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-amber-500/35 p-4 space-y-3.5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Pon tu Precio (Regateo en Vivo)
            </span>
            <p className="text-xs text-slate-400">
              Sugerido en la calle:{' '}
              <strong className="text-slate-200">
                {formatCubanPrice(suggestedInSelectedCurrency, currency)}
              </strong>
            </p>
          </div>

          {/* Currency Switcher */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            {(['CUP', 'USD', 'MLC'] as CurrencyCode[]).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => onChangeCurrency(curr)}
                className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  currency === curr
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Stepper */}
        <div className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-2">
          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Math.max(step, Number((offeredPrice - step).toFixed(2))))}
            className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="text-center flex-1">
            <div className="text-2xl font-black text-amber-400 tracking-tight">
              {formatCubanPrice(offeredPrice, currency)}
            </div>
            {currency !== 'CUP' && (
              <div className="text-[11px] text-slate-400">
                Equivale a ~{Math.round(offeredPrice * EXCHANGE_RATES[currency]).toLocaleString('es-CU')} CUP
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onChangeOfferedPrice(Number((offeredPrice + step).toFixed(2)))}
            className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Payment Method Selector */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
            <Wallet className="w-3.5 h-3.5 text-emerald-400" /> Método de Pago en Cuba
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {PAYMENT_METHODS.map((pm) => {
              const selected = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onChangePaymentMethod(pm.id)}
                  className={`px-2.5 py-2 rounded-lg text-xs font-semibold border text-left transition cursor-pointer ${
                    selected
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {pm.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Extras & Passenger Details */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Seats */}
          {rideMode === 'directo' && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-400" />
              <span className="text-xs text-slate-300 font-medium">Pasajeros:</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: selectedVehicleMeta.maxSeats }).map((_, idx) => {
                  const n = idx + 1;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChangeSeats(n)}
                      className={`w-7 h-7 rounded-md text-xs font-bold cursor-pointer ${
                        seats === n
                          ? 'bg-[#E63946] text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Toggles: Aire & Maletas */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleNeedsAc}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                needsAc
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" /> Aire Frío
            </button>
            <button
              type="button"
              onClick={onToggleHasLuggage}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                hasLuggage
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <Luggage className="w-3.5 h-3.5" /> Jabas / Maletas
            </button>
          </div>
        </div>

        {/* Contact Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            required
            placeholder="Tu nombre (ej. Alejandro)"
            value={passengerName}
            onChange={(e) => onChangePassengerName(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <input
            type="text"
            required
            placeholder="Móvil Cubacel (+53 5...)"
            value={passengerPhone}
            onChange={(e) => onChangePassengerPhone(e.target.value)}
            className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Quick Slang Chips + Notes */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {CUBAN_QUICK_NOTES.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onChangeNotes(chip)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Seña pa'l chofer (ej. frente a la panadería, camisa blanca)..."
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Submit CTA */}
      <button
        type="submit"
        disabled={busy || origin.id === destination.id}
        className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#E63946] via-[#e84a38] to-amber-500 hover:brightness-110 disabled:opacity-50 text-white font-black text-sm tracking-wide shadow-xl shadow-[#E63946]/25 transition cursor-pointer"
      >
        {busy
          ? 'Pidiendo máquina en La Habana…'
          : origin.id === destination.id
          ? 'Elige un destino distinto a la recogida'
          : rideMode === 'mensajeria'
          ? `🛵 Pedir Motorina Express por ${formatCubanPrice(offeredPrice, currency)}`
          : `🙋‍♂️ Pedir ${selectedVehicleMeta.name} por ${formatCubanPrice(offeredPrice, currency)}`}
      </button>
    </form>
  );
};
