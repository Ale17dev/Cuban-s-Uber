import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  MessageSquare,
  Navigation,
  Phone,
  QrCode,
  Radio,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { Ride, RideMessage, RideOffer, UserRoleMode } from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS, VEHICLE_CATEGORIES } from '../data/havanaData';
import { VehicleIllustration } from './VehicleIllustration';
import { LiveRideChat } from './LiveRideChat';
import { DynamicQrSvg } from './DynamicQrSvg';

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
  const [copiedShare, setCopiedShare] = useState(false);

  const vehicleMeta =
    VEHICLE_CATEGORIES.find((v) => v.id === ride.vehicle_category) || VEHICLE_CATEGORIES[2];
  const payMeta =
    PAYMENT_METHODS.find((p) => p.id === ride.payment_method) || PAYMENT_METHODS[0];

  const pendingOffers = offers.filter((o) => o.status === 'pending');

  // Shareable live trip link for family safety ("Compartir mi viaje en vivo")
  const shareUrl = `${window.location.origin}${window.location.pathname}?track=${
    ride.share_token || ride.id
  }`;

  const whatsappSafetyText = encodeURIComponent(
    `🇨🇺 *La Botera — Seguimiento de Viaje en Vivo*\n` +
      `👤 Pasajero: ${ride.passenger_name}\n` +
      `🚘 Vehículo: ${ride.driver_vehicle || vehicleMeta.name} (${
        ride.driver_plate || 'Buscando...'
      })\n` +
      `📍 Salida: ${ride.origin_name}\n` +
      `🏁 Destino: ${ride.dest_name}\n` +
      `🗺 Ver GPS en vivo: ${shareUrl}`
  );

  // Offline / Zero-data SMS fallback string
  const smsFallbackBody = encodeURIComponent(
    `La Botera Cuba: Solicito ${vehicleMeta.name} desde ${ride.origin_name} hasta ${
      ride.dest_name
    }. Oferta: ${formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}.`
  );

  // Dynamic Transfermóvil QR payload specific to the assigned driver's real card + exact fare
  const driverCard = ride.driver_transfermovil_card || '9225 9598 7410 3328';
  const transfermovilQrPayload = `TRANSFERMOVIL|CARD:${driverCard.replace(
    /\s+/g,
    ''
  )}|AMOUNT:${ride.final_price ?? ride.offered_price}|CURR:${ride.currency}|PHONE:${
    ride.passenger_phone
  }`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 3000);
    } catch {
      window.prompt('Copia este enlace para compartir tu viaje en vivo:', shareUrl);
    }
  };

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
      title:
        ride.ride_mode === 'programado'
          ? 'Confirmando reserva programada…'
          : ride.ride_mode === 'encomienda'
          ? 'Buscando conductor en ruta para tu paquete…'
          : 'Buscando conductores cercanos…',
      desc: `Visible en vivo en ${ride.province || ride.origin_municipality}.`,
    },
    negotiating: {
      title: `${pendingOffers.length} ${
        pendingOffers.length === 1 ? 'propuesta recibida' : 'propuestas recibidas'
      }`,
      desc: 'Compara precio, verificación del chofer y minutos de llegada.',
    },
    accepted: {
      title: ride.ride_mode === 'programado' ? 'Reserva confirmada' : 'Conductor en camino',
      desc: `${ride.driver_name || 'Tu conductor'} tiene ubicación GPS activa.`,
    },
    arriving: {
      title: 'El conductor está en el punto',
      desc: 'Verifica la chapa antes de abordar o entregar el envío.',
    },
    in_progress: {
      title:
        ride.ride_mode === 'encomienda'
          ? 'Encomienda en tránsito con GPS'
          : 'Viaje en curso con GPS compartido',
      desc: `Rumbo a ${ride.dest_name.split('(')[0].trim()}`,
    },
    completed: {
      title: '¡Recorrido completado!',
      desc: 'Califica al conductor para ayudar a la comunidad.',
    },
    cancelled: {
      title: 'Solicitud cancelada',
      desc: 'Puedes pedir otro vehículo cuando quieras.',
    },
  };

  const currentStep = stepIndex[ride.status];
  const copy = statusCopy[ride.status];

  return (
    <div className="space-y-4">
      {/* Dual-User Participation Switcher */}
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
          🙋‍♂️ Pasajero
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
          🚘 Conductor (Uber)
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

        {/* Scheduled or Parcel Badge */}
        {ride.scheduled_for && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-medium">
            <CalendarClock className="w-3.5 h-3.5" />
            Programado: {new Date(ride.scheduled_for).toLocaleString('es-CU')}
          </div>
        )}
        {ride.package_description && (
          <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 px-3 py-2 text-xs text-sky-200 space-y-0.5">
            <div className="font-semibold flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" /> Encomienda: {ride.package_description}
            </div>
            {ride.recipient_name && (
              <div className="text-[11px] text-sky-300/80">
                Recibe: {ride.recipient_name} ({ride.recipient_phone})
              </div>
            )}
          </div>
        )}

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

      {/* Security & Low-Data Bar: Share Live Trip + WhatsApp + SMS Fallback */}
      {ride.status !== 'cancelled' && (
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="py-2 px-2.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] font-semibold text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Link copiado
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                Link en vivo
              </>
            )}
          </button>

          <a
            href={`https://wa.me/?text=${whatsappSafetyText}`}
            target="_blank"
            rel="noreferrer"
            className="py-2 px-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300 inline-flex items-center justify-center gap-1.5 transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            WhatsApp
          </a>

          <a
            href={`sms:+5352849102?body=${smsFallbackBody}`}
            className="py-2 px-2.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] font-semibold text-zinc-300 inline-flex items-center justify-center gap-1.5 transition"
            title="Respaldo sin datos móviles por SMS"
          >
            <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
            Modo SMS
          </a>
        </div>
      )}

      {/* Real-time GPS Telemetry Banner */}
      {(ride.status === 'accepted' ||
        ride.status === 'arriving' ||
        ride.status === 'in_progress') && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-emerald-200">
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse shrink-0" />
            <span>
              {isSimulatingDriverGps
                ? 'Transmitiendo GPS por carretera en vivo'
                : 'GPS compartido listo'}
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
            {isSimulatingDriverGps ? 'En ruta' : 'Mover GPS'}
          </button>
        </div>
      )}

      {/* Searching / Offers Stage */}
      {(ride.status === 'searching' || ride.status === 'negotiating') && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Ofertas en tiempo real ({pendingOffers.length})
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={onSimulateBoteroOffer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Simular conductor
            </button>
          </div>

          {pendingOffers.length === 0 ? (
            <div className="rounded-3xl bg-zinc-900/60 border border-white/8 p-5 text-center space-y-2.5">
              <div className="mx-auto w-16 h-10 flex items-center justify-center animate-car-float">
                <VehicleIllustration category={ride.vehicle_category} className="w-16 h-10" />
              </div>
              <p className="text-xs text-zinc-300">
                Notificando conductores verificados en{' '}
                <strong>{ride.province || ride.origin_municipality}</strong>.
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
                        <VehicleIllustration
                          category={offer.vehicle_type}
                          className="w-12 h-8 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-white truncate">
                              {offer.driver_name}
                            </span>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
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
                        Elegir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Assigned Driver + Real Dynamic Transfermóvil QR */}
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
                      ? ride.driver_name || 'Conductor Verificado'
                      : `Pasajero: ${ride.passenger_name}`}
                  </span>
                  <ShieldCheck
                    className="w-4 h-4 text-emerald-400"
                    aria-label="Conductor Verificado"
                  />
                </div>
                <p className="text-xs text-zinc-400">
                  {ride.driver_vehicle || vehicleMeta.name} · Verificado
                </p>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-white/12 font-mono text-xs font-bold text-white">
              {ride.driver_plate || 'P 084 219'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQrModal((v) => !v)}
              className="flex-1 py-2.5 px-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-sky-400" />
              {showQrModal ? 'Cerrar QR de Pago' : 'QR Transfermóvil del Chofer'}
            </button>
            <a
              href={`tel:${ride.passenger_phone}`}
              className="py-2.5 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              Llamar
            </a>
          </div>

          {showQrModal && (
            <div className="rounded-2xl bg-zinc-950 border border-sky-400/30 p-3.5 flex items-center gap-3.5">
              <DynamicQrSvg payload={transfermovilQrPayload} size={92} />
              <div className="space-y-1 text-xs min-w-0">
                <div className="font-bold text-sky-300">QR Dinámico Transfermóvil / EnZona</div>
                <div className="font-mono text-white font-semibold truncate">{driverCard}</div>
                <div className="text-zinc-400">
                  Importe exacto:{' '}
                  <strong className="text-white">
                    {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
                  </strong>
                </div>
                <div className="text-[10px] text-zinc-500">
                  Titular: {ride.driver_name || 'Conductor'}
                </div>
              </div>
            </div>
          )}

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
                  Marcar “Ya estoy en el punto”
                </button>
              )}
              {ride.status === 'arriving' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('in_progress')}
                  className="w-full py-3 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer transition"
                >
                  Iniciar trayecto con GPS por carretera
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
                  Finalizar y acreditar ganancia al chofer
                </button>
              )}
            </div>
          )}

          {ride.status === 'completed' && (
            <div className="rounded-2xl bg-zinc-950 border border-white/10 p-3.5 text-center space-y-2">
              <div className="text-xs font-semibold text-zinc-300">
                {ride.passenger_rating
                  ? `¡Gracias! Calificaste este servicio con ${ride.passenger_rating} ★`
                  : 'Califica la puntualidad y seguridad'}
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

      {/* Live Bidirectional Chat */}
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

      {ride.status === 'completed' || ride.status === 'cancelled' ? (
        <button
          type="button"
          onClick={onCancelRide}
          className="w-full py-3.5 rounded-2xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm transition cursor-pointer"
        >
          Nuevo viaje o envío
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
