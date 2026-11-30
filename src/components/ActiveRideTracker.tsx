import React, { useState } from 'react';
import {
  Check,
  Clock,
  Phone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Ride, RideOffer } from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS, VEHICLE_CATEGORIES } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';

interface ActiveRideTrackerProps {
  ride: Ride;
  offers: RideOffer[];
  onAcceptOffer: (offer: RideOffer) => Promise<void>;
  onSimulateBoteroOffer: () => Promise<void>;
  onAdvanceRideStatus: (nextStatus: Ride['status']) => Promise<void>;
  onCancelRide: () => Promise<void>;
  busy: boolean;
}

export const ActiveRideTracker: React.FC<ActiveRideTrackerProps> = ({
  ride,
  offers,
  onAcceptOffer,
  onSimulateBoteroOffer,
  onAdvanceRideStatus,
  onCancelRide,
  busy,
}) => {
  const [showQrModal, setShowQrModal] = useState(false);

  const vehicleMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === ride.vehicle_category) || VEHICLE_CATEGORIES[2];
  const payMeta =
    PAYMENT_METHODS.find((p) => p.id === ride.payment_method) || PAYMENT_METHODS[0];

  const pendingOffers = offers.filter((o) => o.status === 'pending');

  const stepIndex: Record<Ride['status'], number> = {
    searching: 1,
    negotiating: 1,
    accepted: 2,
    arriving: 3,
    in_progress: 4,
    completed: 5,
    cancelled: 0,
  };

  const statusCopy: Record<Ride['status'], { title: string; desc: string }> = {
    searching: {
      title: 'Buscando conductores cercanos…',
      desc: 'Tu oferta está visible en el mapa. Los choferes pueden aceptar o proponer tarifa.',
    },
    negotiating: {
      title: `${pendingOffers.length} ${pendingOffers.length === 1 ? 'oferta disponible' : 'ofertas disponibles'}`,
      desc: 'Elige el conductor que prefieras para iniciar el viaje.',
    },
    accepted: {
      title: 'Conductor en camino',
      desc: `${ride.driver_name || 'Tu chofer'} va hacia el punto de recogida.`,
    },
    arriving: {
      title: 'Tu conductor ya llegó',
      desc: 'Verifica la chapa del vehículo antes de abordar.',
    },
    in_progress: {
      title: 'En camino a tu destino',
      desc: `Próxima parada: ${ride.dest_name.split('(')[0].trim()}`,
    },
    completed: {
      title: 'Viaje finalizado',
      desc: 'Gracias por moverte con La Botera.',
    },
    cancelled: {
      title: 'Viaje cancelado',
      desc: 'Puedes solicitar otro vehículo cuando quieras.',
    },
  };

  const currentStep = stepIndex[ride.status];
  const copy = statusCopy[ride.status];

  return (
    <div className="space-y-5">
      {/* Clean Progress Bar + Header */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">{copy.title}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">{copy.desc}</p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-lg font-bold text-white">
              {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
            </div>
            <div className="text-[11px] text-zinc-400">{payMeta.shortLabel}</div>
          </div>
        </div>

        {/* Minimal 4-Segment Progress Bar */}
        {ride.status !== 'cancelled' && (
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className={`h-1 rounded-full transition-all ${
                  currentStep >= idx
                    ? currentStep === idx && idx === 1
                      ? 'bg-white animate-pulse'
                      : 'bg-emerald-400'
                    : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Live Offers List (Clean Apple/Uber Style Cards) */}
      {(ride.status === 'searching' || ride.status === 'negotiating') && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">Conductores respondiendo</span>
            <button
              type="button"
              disabled={busy}
              onClick={onSimulateBoteroOffer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Simular oferta cercana
            </button>
          </div>

          {pendingOffers.length === 0 ? (
            <div className="rounded-3xl bg-zinc-900/60 border border-white/8 p-6 text-center space-y-3">
              <div className="mx-auto w-16 h-11 flex items-center justify-center animate-car-float">
                <VehicleIllustration category={ride.vehicle_category} className="w-16 h-10" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-200">
                  Notificando a conductores en {ride.origin_municipality}
                </p>
                <p className="text-xs text-zinc-500">
                  Pulsa “Simular oferta cercana” o responde tú mismo desde la pestaña Conductor.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingOffers.map((offer) => {
                const sameOrLower = Number(offer.amount) <= Number(ride.offered_price);
                return (
                  <div
                    key={offer.id}
                    className="rounded-3xl bg-zinc-900 border border-white/12 p-4 space-y-3 transition hover:border-white/25"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <VehicleIllustration category={offer.vehicle_type} className="w-12 h-8 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-white truncate">
                              {offer.driver_name}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-xs text-zinc-300 font-medium">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {offer.driver_rating}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 truncate">
                            {offer.vehicle_desc} · <span className="font-mono text-zinc-300">{offer.vehicle_plate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-bold text-white">
                          {formatCubanPrice(offer.amount, offer.currency)}
                        </div>
                        <span
                          className={`text-[11px] font-medium ${
                            sameOrLower ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {sameOrLower ? 'Acepta tu tarifa' : 'Contraoferta'}
                        </span>
                      </div>
                    </div>

                    {offer.message && (
                      <p className="text-xs text-zinc-400 bg-zinc-950/70 rounded-xl px-3 py-2">
                        “{offer.message}”
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                        <Clock className="w-3.5 h-3.5" /> Llega en {offer.eta_minutes} min
                        {offer.has_ac ? ' · A/C ❄️' : ''}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAcceptOffer(offer)}
                        className="px-5 py-2 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition cursor-pointer"
                      >
                        Aceptar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Assigned Driver Card */}
      {(ride.status === 'accepted' ||
        ride.status === 'arriving' ||
        ride.status === 'in_progress' ||
        ride.status === 'completed') && (
        <div className="rounded-3xl bg-zinc-900 border border-white/12 p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-11 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-center">
                <VehicleIllustration category={ride.vehicle_category} className="w-12 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white">
                    {ride.driver_name || 'Osvany Rodríguez'}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-xs text-zinc-400">{ride.driver_vehicle || vehicleMeta.name}</p>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-white/12 font-mono text-xs font-bold text-white">
              {ride.driver_plate || 'P 084 219'}
            </div>
          </div>

          {/* Action Bar: QR & Call */}
          <div className="flex items-center gap-2">
            {(ride.payment_method === 'transfermovil' || ride.payment_method === 'enzona') && (
              <button
                type="button"
                onClick={() => setShowQrModal((v) => !v)}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-sky-400" />
                {showQrModal ? 'Ocultar QR' : `Pagar con ${payMeta.shortLabel}`}
              </button>
            )}
            <a
              href="tel:+5352849102"
              className="py-2.5 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              Llamar
            </a>
          </div>

          {showQrModal && (
            <div className="rounded-2xl bg-zinc-950 border border-white/10 p-4 flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-white p-2 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full fill-zinc-950">
                  <rect x="5" y="5" width="28" height="28" rx="4" />
                  <rect x="11" y="11" width="16" height="16" fill="white" />
                  <rect x="15" y="15" width="8" height="8" />
                  <rect x="67" y="5" width="28" height="28" rx="4" />
                  <rect x="73" y="11" width="16" height="16" fill="white" />
                  <rect x="77" y="15" width="8" height="8" />
                  <rect x="5" y="67" width="28" height="28" rx="4" />
                  <rect x="11" y="73" width="16" height="16" fill="white" />
                  <rect x="15" y="77" width="8" height="8" />
                  <rect x="42" y="12" width="10" height="10" />
                  <rect x="42" y="32" width="16" height="16" />
                  <rect x="12" y="42" width="20" height="10" />
                  <rect x="64" y="44" width="26" height="10" />
                  <rect x="44" y="64" width="14" height="26" />
                  <rect x="68" y="68" width="22" height="22" />
                </svg>
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-white">Transfermóvil / EnZona</div>
                <div className="font-mono text-zinc-300">9225 9598 7410 3328</div>
                <div className="text-zinc-500">
                  Importe: {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
                </div>
              </div>
            </div>
          )}

          {/* Clean Stage Progression Button */}
          {ride.status !== 'completed' && (
            <div className="pt-1">
              {ride.status === 'accepted' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('arriving')}
                  className="w-full py-3 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer transition"
                >
                  Simular llegada del conductor
                </button>
              )}
              {ride.status === 'arriving' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('in_progress')}
                  className="w-full py-3 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer transition"
                >
                  Iniciar recorrido
                </button>
              )}
              {ride.status === 'in_progress' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('completed')}
                  className="w-full py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4" />
                  Completar viaje
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Route Summary Minimal Card */}
      <div className="rounded-2xl bg-zinc-900/50 border border-white/8 p-3.5 space-y-2.5 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="text-zinc-300 truncate">{ride.origin_name}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 bg-rose-500 shrink-0" />
          <span className="text-zinc-300 truncate">{ride.dest_name}</span>
        </div>
      </div>

      {/* Bottom Reset / Cancel */}
      {ride.status === 'completed' || ride.status === 'cancelled' ? (
        <button
          type="button"
          onClick={onCancelRide}
          className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm transition cursor-pointer"
        >
          Nuevo viaje
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onCancelRide}
          className="w-full py-2.5 rounded-2xl text-xs font-medium text-zinc-400 hover:text-rose-400 hover:bg-zinc-900/60 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          Cancelar solicitud
        </button>
      )}
    </div>
  );
};
