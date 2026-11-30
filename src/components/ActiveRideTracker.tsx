import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { Ride, RideOffer } from '../types/cubanUber';
import { formatCubanPrice, PAYMENT_METHODS, VEHICLE_CATEGORIES } from '../data/havanaData';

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

  const statusLabels: Record<Ride['status'], { badge: string; subtitle: string; color: string }> = {
    searching: {
      badge: 'Haciendo botella digital…',
      subtitle: 'Avisando a los boteros cercanos en tu municipio. También puedes abrir Modo Botero para ofertar.',
      color: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    negotiating: {
      badge: '¡Tienes propuestas de boteros!',
      subtitle: 'Revisa el precio, el carro y el tiempo de llegada antes de cerrar el trato.',
      color: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    },
    accepted: {
      badge: '¡Trato cerrado! Máquina en camino',
      subtitle: `${ride.driver_name || 'Tu chofer'} ya arrancó hacia el punto de recogida.`,
      color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    },
    arriving: {
      badge: '¡El chofer está en la esquina!',
      subtitle: 'Sal a la acera, verifica la chapa antes de montarte.',
      color: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
    },
    in_progress: {
      badge: 'En viaje por La Habana',
      subtitle: `Rumbo a ${ride.dest_name} · Disfruta el recorrido.`,
      color: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50',
    },
    completed: {
      badge: '¡Llegaste a tu destino, asere!',
      subtitle: 'Carrera completada con éxito.',
      color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    },
    cancelled: {
      badge: 'Carrera cancelada',
      subtitle: 'Puedes pedir otra máquina cuando quieras.',
      color: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    },
  };

  const currentStatus = statusLabels[ride.status];

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-5">
      {/* Header Status */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${currentStatus.color}`}
          >
            <span className="h-2 w-2 rounded-full bg-current animate-ping" />
            {currentStatus.badge}
          </span>
          <p className="text-sm text-slate-300 mt-2">{currentStatus.subtitle}</p>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wider text-slate-400">Tu oferta / Tarifa</div>
          <div className="text-2xl font-extrabold text-amber-400">
            {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
          </div>
          <div className="text-xs text-slate-400">{payMeta.shortLabel}</div>
        </div>
      </div>

      {/* Route Summary Card */}
      <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-4 space-y-3">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-3 w-3 rounded-full bg-emerald-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Recogida</div>
            <div className="text-sm font-semibold text-white truncate">{ride.origin_name}</div>
            <div className="text-xs text-slate-400">{ride.origin_municipality}</div>
          </div>
        </div>
        <div className="border-l border-dashed border-slate-700 ml-1.5 pl-4 py-0.5 text-xs text-slate-400 flex items-center gap-3">
          <span>{vehicleMeta.emoji} {vehicleMeta.name}</span>
          <span>•</span>
          <span>{ride.distance_km} km</span>
          <span>•</span>
          <span>~{ride.estimated_minutes} min</span>
          <span>•</span>
          <span>{ride.seats_requested} {ride.seats_requested === 1 ? 'plaza' : 'plazas'}</span>
        </div>
        <div className="flex items-start gap-3">
          <span className="mt-1 h-3 w-3 rounded-full bg-[#E63946] shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Destino</div>
            <div className="text-sm font-semibold text-white truncate">{ride.dest_name}</div>
            <div className="text-xs text-slate-400">{ride.dest_municipality}</div>
          </div>
        </div>
      </div>

      {/* Searching / Regateo Offers Section */}
      {(ride.status === 'searching' || ride.status === 'negotiating') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-amber-400" />
              Ofertas de Boteros en Tiempo Real ({pendingOffers.length})
            </h4>
            <button
              type="button"
              disabled={busy}
              onClick={onSimulateBoteroOffer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Recibir respuesta de botero cercano
            </button>
          </div>

          {pendingOffers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-5 text-center space-y-2">
              <div className="text-2xl">🚕💨</div>
              <p className="text-sm text-slate-300 font-medium">
                Esperando que un chofer acepte tus{' '}
                <strong className="text-amber-400">
                  {formatCubanPrice(ride.offered_price, ride.currency)}
                </strong>{' '}
                o mande contraoferta…
              </p>
              <p className="text-xs text-slate-400">
                Pulsa <strong>“Recibir respuesta de botero cercano”</strong> arriba o cambia a la pestaña{' '}
                <strong>Modo Botero</strong> para responder tú mismo desde Supabase Realtime.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingOffers.map((offer) => {
                const isSamePrice = Number(offer.amount) <= Number(ride.offered_price);
                return (
                  <div
                    key={offer.id}
                    className="bg-slate-950/90 border border-slate-700/90 hover:border-amber-400/60 rounded-xl p-3.5 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-sm">{offer.driver_name}</span>
                        {offer.driver_nickname && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-amber-300">
                            “{offer.driver_nickname}”
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-amber-400 font-semibold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {offer.driver_rating}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                        <span>{offer.vehicle_desc}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[11px] text-slate-200 border border-slate-700">
                          {offer.vehicle_plate}
                        </span>
                        {offer.has_ac && (
                          <span className="text-sky-300 font-medium">❄️ Con Aire</span>
                        )}
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Clock className="w-3 h-3" /> Llega en {offer.eta_minutes} min
                        </span>
                      </div>
                      {offer.message && (
                        <p className="text-xs italic text-slate-400">“{offer.message}”</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                      <div className="text-left sm:text-right">
                        <div className="text-lg font-extrabold text-amber-400">
                          {formatCubanPrice(offer.amount, offer.currency)}
                        </div>
                        <div className="text-[11px] text-emerald-400 font-medium">
                          {isSamePrice ? 'Acepta tu precio' : 'Contraoferta'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAcceptOffer(offer)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        Montarme
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Assigned Driver Card once Accepted / Arriving / In Progress */}
      {(ride.status === 'accepted' ||
        ride.status === 'arriving' ||
        ride.status === 'in_progress' ||
        ride.status === 'completed') && (
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-emerald-500/35 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-[#E63946]/20 border border-[#E63946]/50 flex items-center justify-center text-2xl">
                {vehicleMeta.emoji}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-white">{ride.driver_name || 'Osvany Rodríguez'}</h4>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-xs text-slate-300">
                  {ride.driver_vehicle || 'Chevrolet Bel Air 57'} · Chapa{' '}
                  <strong className="font-mono text-amber-300">
                    {ride.driver_plate || 'P 084 219'}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(ride.payment_method === 'transfermovil' || ride.payment_method === 'enzona') && (
                <button
                  type="button"
                  onClick={() => setShowQrModal((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  QR {ride.payment_method === 'transfermovil' ? 'Transfermóvil' : 'EnZona'}
                </button>
              )}
              <a
                href="tel:+5352849102"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                Timbrar
              </a>
            </div>
          </div>

          {/* Cuban Transfermóvil QR Payment Drawer */}
          {showQrModal && (
            <div className="rounded-xl bg-slate-950 border border-sky-500/40 p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-24 h-24 rounded-xl bg-white p-2 flex items-center justify-center shrink-0">
                {/* Stylized crisp SVG QR Code */}
                <svg viewBox="0 0 100 100" className="w-full h-full fill-slate-950">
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
                  <rect x="74" y="74" width="10" height="10" fill="white" />
                </svg>
              </div>
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Pago Digital ETECSA / BPA / Metropolitano
                </div>
                <div className="text-sm font-bold text-white">
                  Tarjeta CUP: <span className="font-mono text-amber-300">9225 9598 7410 3328</span>
                </div>
                <p className="text-xs text-slate-400">
                  Confirma móvil +53 52849102 · Monto exacto:{' '}
                  <strong className="text-white">
                    {formatCubanPrice(ride.final_price ?? ride.offered_price, ride.currency)}
                  </strong>
                </p>
              </div>
            </div>
          )}

          {/* Trip progression controls for live testing */}
          {ride.status !== 'completed' && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
              {ride.status === 'accepted' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('arriving')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  📍 Marcar “Chofer en la esquina”
                </button>
              )}
              {ride.status === 'arriving' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('in_progress')}
                  className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  🚀 Iniciar recorrido por La Habana
                </button>
              )}
              {ride.status === 'in_progress' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdvanceRideStatus('completed')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finalizar carrera y calificar
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-1">
        {ride.status === 'completed' || ride.status === 'cancelled' ? (
          <button
            type="button"
            onClick={onCancelRide}
            className="w-full py-2.5 rounded-xl bg-[#E63946] hover:bg-[#d62839] text-white font-bold text-sm transition cursor-pointer"
          >
            Pedir otra máquina en La Habana
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={onCancelRide}
            className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            Cancelar solicitud
          </button>
        )}
      </div>
    </div>
  );
};
