import React, { useState } from 'react';
import {
  Check,
  Clock,
  Navigation,
  Phone,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Ride, RideMessage, RideOffer, UserRoleMode } from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS, VEHICLE_CATEGORIES } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import { LiveRideChat } from './LiveRideChat';

interface ActiveRideTrackerProps {
  ride: Ride;
  offers: RideOffer[];
  messages: RideMessage[];
  roleView: UserRoleMode;
  onSwitchRoleView: (role: UserRoleMode) => void;
  onAcceptOffer: (offer: RideOffer) => Promise<void>;
  onSimulateBoteroOffer: () => Promise<void>;
  onAdvanceRideStatus: (nextStatus: Ride['status']) => Promise<void>;
  onToggleLiveVehicleTelemetry: () => void;
  isSimulatingDriverGps: boolean;
  onSendMessage: (body: string) => Promise<void>;
  onSharePinInChat: () => Promise<void>;
  onRateCompletedRide: (stars: number) => Promise<void>;
  onCancelRide: () => Promise<void>;
  busy: boolean;
}

export const ActiveRideTracker: React.FC<ActiveRideTrackerProps> = ({
  ride,
  offers,
  messages,
  roleView,
  onSwitchRoleView,
  onAcceptOffer,
  onSimulateBoteroOffer,
  onAdvanceRideStatus,
  onToggleLiveVehicleTelemetry,
  isSimulatingDriverGps,
  onSendMessage,
  onSharePinInChat,
  onRateCompletedRide,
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
      desc: `Solicitud activa en ${ride.province || ride.origin_municipality}.`,
    },
    negotiating: {
      title: `${pendingOffers.length} ${pendingOffers.length === 1 ? 'propuesta recibida' : 'propuestas recibidas'}`,
      desc: 'Compara precio, vehículo y tiempo de llegada.',
    },
    accepted: {
      title: 'Conductor en camino',
      desc: `${ride.driver_name || 'Tu conductor'} va rumbo a recogerte con GPS activo.`,
    },
    arriving: {
      title: 'El conductor llegó al punto',
      desc: 'Verifica la chapa y coordina por el chat en vivo.',
    },
    in_progress: {
      title: 'Viaje en curso con GPS compartido',
      desc: `Rumbo a ${ride.dest_name.split('(')[0].trim()}`,
    },
    completed: {
      title: '¡Llegaste a tu destino!',
      desc: 'Califica la experiencia del viaje.',
    },
    cancelled: {
      title: 'Solicitud cancelada',
      desc: 'Puedes pedir otro viaje en cualquier provincia.',
    },
  };

  const currentStep = stepIndex[ride.status];
  const copy = statusCopy[ride.status];

  return (
    <div className="space-y-4">
      {/* Dual-User Participation Switcher (Test as Passenger OR Driver in Real Time!) */}
      <div className="flex items-center justify-between bg-zinc-900/90 border border-white/10 rounded-full p-1">
        <button
          type="button"
          onClick={() => onSwitchRoleView('passenger')}
          className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
            roleView === 'passenger'
              ? 'bg-white text-zinc-950 shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          🙋‍♂️ Vista Pasajero
        </button>
        <button
          type="button"
          onClick={() => onSwitchRoleView('driver')}
          className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
            roleView === 'driver'
              ? 'bg-emerald-400 text-zinc-950 shadow font-bold'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          🚘 Vista Conductor (Uber)
        </button>
      </div>

      {/* Header + Progress */}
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

      {/* Real-time GPS Telemetry Status Banner */}
      {(ride.status === 'accepted' ||
        ride.status === 'arriving' ||
        ride.status === 'in_progress') && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-emerald-200">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
            <span>
              {isSimulatingDriverGps
                ? 'Transmitiendo movimiento GPS en vivo en el mapa'
                : 'Ubicación GPS lista para compartir en tiempo real'}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleLiveVehicleTelemetry}
            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer transition ${
              isSimulatingDriverGps
                ? 'bg-emerald-400 text-zinc-950'
                : 'bg-zinc-800 text-white hover:bg-zinc-700'
            }`}
          >
            {isSimulatingDriverGps ? 'En movimiento' : 'Mover GPS en vivo'}
          </button>
        </div>
      )}

      {/* Searching / Offers Stage */}
      {(ride.status === 'searching' || ride.status === 'negotiating') && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Conductores respondiendo ({pendingOffers.length})
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={onSimulateBoteroOffer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Recibir oferta cercana
            </button>
          </div>

          {pendingOffers.length === 0 ? (
            <div className="rounded-3xl bg-zinc-900/60 border border-white/8 p-5 text-center space-y-2.5">
              <div className="mx-auto w-16 h-10 flex items-center justify-center animate-car-float">
                <VehicleIllustration category={ride.vehicle_category} className="w-16 h-10" />
              </div>
              <p className="text-xs text-zinc-300">
                Avisando a conductores en <strong>{ride.province || ride.origin_municipality}</strong>.
                Otro usuario conectado (o tú desde la pestaña Conductor) puede aceptar o contraofertar en vivo.
              </p>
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
                            {offer.vehicle_desc} ·{' '}
                            <span className="font-mono text-zinc-300">{offer.vehicle_plate}</span>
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
                          {sameOrLower ? 'Acepta tu oferta' : 'Contraoferta'}
                        </span>
                      </div>
                    </div>

                    {offer.message && (
                      <p className="text-xs text-zinc-400 bg-zinc-950/70 rounded-xl px-3 py-2">
                        “{offer.message}”
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                        <Clock className="w-3.5 h-3.5" /> A {offer.eta_minutes} min
                        {offer.has_ac ? ' · A/C ❄️' : ''}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAcceptOffer(offer)}
                        className="px-5 py-2 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition cursor-pointer"
                      >
                        Aceptar conductor
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Assigned Driver Card + Controls */}
      {(ride.status === 'accepted' ||
        ride.status === 'arriving' ||
        ride.status === 'in_progress' ||
        ride.status === 'completed') && (
        <div className="rounded-3xl bg-zinc-900 border border-white/12 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-13 h-10 rounded-2xl bg-zinc-950 border border-white/10 flex items-center justify-center">
                <VehicleIllustration category={ride.vehicle_category} className="w-11 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white">
                    {roleView === 'passenger'
                      ? ride.driver_name || 'Conductor Asignado'
                      : `Pasajero: ${ride.passenger_name}`}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-xs text-zinc-400">
                  {ride.driver_vehicle || vehicleMeta.name}
                </p>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-white/12 font-mono text-xs font-bold text-white">
              {ride.driver_plate || 'P 084 219'}
            </div>
          </div>

          {/* Payment QR + Phone */}
          <div className="flex items-center gap-2">
            {(ride.payment_method === 'transfermovil' || ride.payment_method === 'enzona') && (
              <button
                type="button"
                onClick={() => setShowQrModal((v) => !v)}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-sky-400" />
                {showQrModal ? 'Ocultar QR' : `QR ${payMeta.shortLabel}`}
              </button>
            )}
            <a
              href={`tel:${ride.passenger_phone}`}
              className="py-2.5 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              Llamar
            </a>
          </div>

          {showQrModal && (
            <div className="rounded-2xl bg-zinc-950 border border-white/10 p-3.5 flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-xl bg-white p-1.5 shrink-0">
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
                  <rect x="42" y="32" width="16" height="16" />
                  <rect x="64" y="44" width="26" height="10" />
                  <rect x="44" y="64" width="14" height="26" />
                </svg>
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-white">Pago Digital Instantáneo</div>
                <div className="font-mono text-zinc-300">9225 9598 7410 3328</div>
                <div className="text-zinc-500">
                  Total: {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
                </div>
              </div>
            </div>
          )}

          {/* Stage Progression Controls */}
          {ride.status !== 'completed' && (
            <div className="pt-0.5">
              {ride.status === 'accepted' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('arriving')}
                  className="w-full py-3 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Marcar “Ya estoy en el punto de recogida”
                </button>
              )}
              {ride.status === 'arriving' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('in_progress')}
                  className="w-full py-3 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer transition"
                >
                  Iniciar viaje con GPS en tiempo real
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
                  Completar viaje en destino
                </button>
              )}
            </div>
          )}

          {/* Mutual Rating after completion */}
          {ride.status === 'completed' && (
            <div className="rounded-2xl bg-zinc-950 border border-white/10 p-3.5 text-center space-y-2">
              <div className="text-xs font-semibold text-zinc-300">
                {ride.passenger_rating
                  ? `¡Gracias! Calificaste este viaje con ${ride.passenger_rating} ★`
                  : 'Califica al conductor / pasajero'}
              </div>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => onRateCompletedRide(stars)}
                    className="p-1.5 rounded-full hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        (ride.passenger_rating || 0) >= stars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Real-Time Chat + Location Pin Sharing between Passenger & Driver */}
      {ride.status !== 'cancelled' && (
        <LiveRideChat
          messages={messages}
          currentRole={roleView}
          senderName={
            roleView === 'passenger'
              ? ride.passenger_name
              : ride.driver_name || 'Conductor'
          }
          onSendMessage={onSendMessage}
          onSharePinInChat={onSharePinInChat}
          busy={busy}
        />
      )}

      {/* Bottom Reset / Cancel */}
      {ride.status === 'completed' || ride.status === 'cancelled' ? (
        <button
          type="button"
          onClick={onCancelRide}
          className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm transition cursor-pointer"
        >
          Solicitar otro viaje en Cuba
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onCancelRide}
          className="w-full py-2 rounded-2xl text-xs font-medium text-zinc-500 hover:text-rose-400 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          Cancelar solicitud
        </button>
      )}
    </div>
  );
};
