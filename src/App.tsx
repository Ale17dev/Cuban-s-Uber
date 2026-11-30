import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  AlmendronRoute,
  CurrencyCode,
  HavanaPlace,
  PaymentMethod,
  PiqueraDeparture,
  Profile,
  Ride,
  RideMode,
  RideOffer,
  VehicleCategory,
} from './types/cubanUber';
import {
  calculateHavanaDistanceKm,
  convertCurrency,
  convertFromCup,
  EXCHANGE_RATES,
  formatCubanPrice,
  HAVANA_PLACES,
  PAYMENT_METHODS,
  suggestCubanFareCup,
  VEHICLE_CATEGORIES,
} from './data/havanaData';
import { HavanaMap } from './components/HavanaMap';
import { PassengerBookingForm } from './components/PassengerBookingForm';
import { ActiveRideTracker } from './components/ActiveRideTracker';
import { AlmendronRoutesView } from './components/AlmendronRoutesView';
import { DriverBoteroBoard } from './components/DriverBoteroBoard';
import {
  CarFront,
  Database,
  History,
  Navigation2,
  Radio,
  RefreshCw,
  Route as RouteIcon,
  UserCheck,
} from 'lucide-react';

type MainTab = 'passenger_direct' | 'almendron_routes' | 'driver_board' | 'history';

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('passenger_direct');

  // Supabase Live Data
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [routes, setRoutes] = useState<AlmendronRoute[]>([]);
  const [departures, setDepartures] = useState<PiqueraDeparture[]>([]);
  const [allRides, setAllRides] = useState<Ride[]>([]);
  const [activeRideId, setActiveRideId] = useState<string | null>(() =>
    localStorage.getItem('labotera_active_ride_id')
  );
  const [rideOffers, setRideOffers] = useState<RideOffer[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>(
    '11111111-1111-1111-1111-111111111101'
  );

  // Passenger Booking Form State
  const [origin, setOrigin] = useState<HavanaPlace>(HAVANA_PLACES[0]); // 23 y L (Coppelia)
  const [destination, setDestination] = useState<HavanaPlace>(HAVANA_PLACES[1]); // Capitolio
  const [mapSelectTarget, setMapSelectTarget] = useState<'origin' | 'destination'>('destination');
  const [rideMode, setRideMode] = useState<RideMode>('directo');
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('almendron');
  const [seats, setSeats] = useState<number>(2);
  const [currency, setCurrency] = useState<CurrencyCode>('CUP');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfermovil');
  const [offeredPrice, setOfferedPrice] = useState<number>(750);
  const [needsAc, setNeedsAc] = useState<boolean>(false);
  const [hasLuggage, setHasLuggage] = useState<boolean>(false);
  const [passengerName, setPassengerName] = useState<string>('Yanet Pérez');
  const [passengerPhone, setPassengerPhone] = useState<string>('+53 5 904 6612');
  const [notes, setNotes] = useState<string>('Estoy en la esquina haciendo botella 👋');

  // Route selection on map
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);

  // Status UI
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4200);
  }, []);

  // Distance & Suggested Fare
  const distanceKm = useMemo(
    () => calculateHavanaDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng),
    [origin, destination]
  );

  const { suggestedCup, etaMin } = useMemo(
    () => suggestCubanFareCup(distanceKm, vehicleCategory, needsAc, hasLuggage),
    [distanceKm, vehicleCategory, needsAc, hasLuggage]
  );

  // Sync offered price automatically whenever route, vehicle, or extras change
  useEffect(() => {
    setOfferedPrice(convertFromCup(suggestedCup, currency));
  }, [suggestedCup, currency]);

  // Fetch initial data from Supabase
  const loadEverything = useCallback(async () => {
    const [profilesRes, routesRes, depRes, ridesRes] = await Promise.all([
      supabase.from('profiles').select('*').order('rating', { ascending: false }),
      supabase.from('almendron_routes').select('*').order('code', { ascending: true }),
      supabase.from('piquera_departures').select('*').order('departing_in_min', { ascending: true }),
      supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(30),
    ]);

    if (profilesRes.data) {
      setDrivers(
        profilesRes.data.map((p) => ({
          ...p,
          rating: Number(p.rating),
        }))
      );
    }
    if (routesRes.data) setRoutes(routesRes.data as AlmendronRoute[]);
    if (depRes.data) setDepartures(depRes.data as PiqueraDeparture[]);
    if (ridesRes.data) setAllRides(ridesRes.data as Ride[]);
  }, []);

  // Load offers for activeRideId
  const loadOffersForRide = useCallback(async (rideId: string) => {
    const { data } = await supabase
      .from('ride_offers')
      .select('*')
      .eq('ride_id', rideId)
      .order('created_at', { ascending: false });
    if (data) setRideOffers(data as RideOffer[]);
  }, []);

  useEffect(() => {
    loadEverything();
  }, [loadEverything]);

  useEffect(() => {
    if (activeRideId) {
      localStorage.setItem('labotera_active_ride_id', activeRideId);
      loadOffersForRide(activeRideId);
    } else {
      localStorage.removeItem('labotera_active_ride_id');
      setRideOffers([]);
    }
  }, [activeRideId, loadOffersForRide]);

  // Realtime Subscription to Supabase tables
  useEffect(() => {
    const channel = supabase
      .channel('labotera-havana-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rides' },
        () => {
          loadEverything();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ride_offers' },
        (payload) => {
          const rec = (payload.new || payload.old) as { ride_id?: string } | undefined;
          if (activeRideId && rec?.ride_id === activeRideId) {
            loadOffersForRide(activeRideId);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'piquera_departures' },
        () => {
          loadEverything();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          loadEverything();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRideId, loadEverything, loadOffersForRide]);

  const activeRide = useMemo(
    () => (activeRideId ? allRides.find((r) => r.id === activeRideId) || null : null),
    [activeRideId, allRides]
  );

  const driverProfiles = useMemo(
    () => drivers.filter((d) => d.role === 'driver' || d.role === 'both'),
    [drivers]
  );

  const selectedDriver = useMemo(
    () => driverProfiles.find((d) => d.id === selectedDriverId) || driverProfiles[0],
    [driverProfiles, selectedDriverId]
  );

  const openRidesForBoteros = useMemo(
    () => allRides.filter((r) => r.status === 'searching' || r.status === 'negotiating'),
    [allRides]
  );

  // Map click handler
  const handleSelectPlaceFromMap = (place: HavanaPlace) => {
    if (mapSelectTarget === 'origin') {
      setOrigin(place);
      setMapSelectTarget('destination');
      showToast(`📍 Recogida fijada en ${place.shortName}`);
    } else {
      setDestination(place);
      showToast(`🏁 Destino fijado en ${place.shortName}`);
    }
  };

  const handleCurrencyChange = (newCurr: CurrencyCode) => {
    const converted = convertCurrency(offeredPrice, currency, newCurr);
    setCurrency(newCurr);
    setOfferedPrice(converted);
    if (newCurr === 'USD') setPaymentMethod('efectivo_usd');
    else if (newCurr === 'MLC') setPaymentMethod('mlc');
    else if (paymentMethod === 'efectivo_usd' || paymentMethod === 'mlc') {
      setPaymentMethod('transfermovil');
    }
  };

  const handlePaymentMethodChange = (pm: PaymentMethod) => {
    setPaymentMethod(pm);
    const meta = PAYMENT_METHODS.find((m) => m.id === pm);
    if (meta && meta.defaultCurrency !== currency) {
      const converted = convertCurrency(offeredPrice, currency, meta.defaultCurrency);
      setCurrency(meta.defaultCurrency);
      setOfferedPrice(converted);
    }
  };

  // Create Ride Request in Supabase
  const handleSubmitRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (origin.id === destination.id) return;
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('rides')
        .insert({
          passenger_name: passengerName.trim() || 'Pasajero Habanero',
          passenger_phone: passengerPhone.trim() || '+53 5 000 0000',
          ride_mode: rideMode,
          vehicle_category: vehicleCategory,
          seats_requested: rideMode === 'mensajeria' ? 1 : seats,
          origin_name: origin.name,
          origin_municipality: origin.municipality,
          origin_lat: origin.lat,
          origin_lng: origin.lng,
          dest_name: destination.name,
          dest_municipality: destination.municipality,
          dest_lat: destination.lat,
          dest_lng: destination.lng,
          distance_km: distanceKm,
          estimated_minutes: etaMin,
          offered_price: offeredPrice,
          currency,
          payment_method: paymentMethod,
          notes: notes.trim() || null,
          needs_ac: needsAc,
          has_luggage: hasLuggage,
          status: 'searching',
        })
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setAllRides((prev) => [data as Ride, ...prev]);
        setActiveRideId(data.id);
        showToast('🙋‍♂️ ¡Solicitud enviada a los boteros de La Habana!');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al conectar con Supabase. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  // Simulate nearby Cuban botero responding with an offer in Supabase
  const handleSimulateBoteroOffer = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      const candidates = driverProfiles.filter((d) => d.is_online);
      const matching =
        candidates.find((d) => d.vehicle_type === activeRide.vehicle_category) ||
        candidates[Math.floor(Math.random() * Math.max(1, candidates.length))];

      if (!matching) return;

      // Realistic Cuban negotiation: sometimes accepts exact price, sometimes asks +100/+150 CUP or +$2 USD
      const acceptsExact = Math.random() > 0.45;
      const bump =
        activeRide.currency === 'CUP'
          ? (Math.floor(Math.random() * 3) + 1) * 100
          : 2;
      const offerAmount = acceptsExact
        ? Number(activeRide.offered_price)
        : Number(activeRide.offered_price) + bump;

      const messages = [
        'Asere estoy a 3 cuadras, sal pa’ la esquina que voy volando.',
        'Acepto Transfermóvil sin lío, máquina limpia y puntual.',
        'Hay un poco de desvío en Línea pero llego rápido.',
        'Te llevo directo sin escalas, maletero grande disponible.',
      ];

      const { error } = await supabase.from('ride_offers').insert({
        ride_id: activeRide.id,
        driver_id: matching.id,
        driver_name: matching.full_name,
        driver_nickname: matching.nickname,
        driver_rating: matching.rating,
        vehicle_type: matching.vehicle_type || activeRide.vehicle_category,
        vehicle_desc: matching.vehicle_model || 'Chevy Bel Air 57',
        vehicle_plate: matching.vehicle_plate || 'P 084 219',
        has_ac: matching.has_ac,
        amount: offerAmount,
        currency: activeRide.currency,
        eta_minutes: Math.floor(Math.random() * 5) + 2,
        message: messages[Math.floor(Math.random() * messages.length)],
        status: 'pending',
      });

      if (error) throw error;

      await supabase
        .from('rides')
        .update({ status: 'negotiating', updated_at: new Date().toISOString() })
        .eq('id', activeRide.id);

      await Promise.all([loadOffersForRide(activeRide.id), loadEverything()]);
      showToast(`🚕 ¡${matching.full_name} envió una oferta!`);
    } finally {
      setBusy(false);
    }
  };

  // Passenger accepts a Botero offer
  const handleAcceptOffer = async (offer: RideOffer) => {
    if (!activeRide) return;
    setBusy(true);
    try {
      await supabase.from('ride_offers').update({ status: 'accepted' }).eq('id', offer.id);
      await supabase
        .from('rides')
        .update({
          driver_id: offer.driver_id,
          driver_name: offer.driver_name,
          driver_vehicle: offer.vehicle_desc,
          driver_plate: offer.vehicle_plate,
          final_price: offer.amount,
          status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeRide.id);

      await Promise.all([loadEverything(), loadOffersForRide(activeRide.id)]);
      showToast(`🤝 ¡Trato cerrado con ${offer.driver_name} por ${formatCubanPrice(offer.amount, offer.currency)}!`);
    } finally {
      setBusy(false);
    }
  };

  // Advance Ride Lifecycle Status
  const handleAdvanceRideStatus = async (nextStatus: Ride['status']) => {
    if (!activeRide) return;
    setBusy(true);
    try {
      await supabase
        .from('rides')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', activeRide.id);
      await loadEverything();
      if (nextStatus === 'completed') {
        showToast('🎉 ¡Carrera completada! Gracias por viajar en La Botera.');
      }
    } finally {
      setBusy(false);
    }
  };

  // Cancel or Clear Active Ride
  const handleCancelOrResetRide = async () => {
    if (!activeRide) {
      setActiveRideId(null);
      return;
    }
    if (activeRide.status === 'completed' || activeRide.status === 'cancelled') {
      setActiveRideId(null);
      return;
    }
    setBusy(true);
    try {
      await supabase
        .from('rides')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', activeRide.id);
      setActiveRideId(null);
      await loadEverything();
      showToast('Carrera cancelada.');
    } finally {
      setBusy(false);
    }
  };

  // Reserve seats in Fixed Almendrón Piquera
  const handleReservePiqueraSeat = async (dep: PiqueraDeparture, seatsBooked: number) => {
    setBusy(true);
    try {
      const newTaken = Math.min(dep.total_seats, dep.seats_taken + seatsBooked);
      const nextStatus = newTaken >= dep.total_seats ? 'full' : 'boarding';
      await supabase
        .from('piquera_departures')
        .update({ seats_taken: newTaken, status: nextStatus })
        .eq('id', dep.id);

      // Also record a shared ride entry in rides history
      const routeObj = routes.find((r) => r.id === dep.route_id);
      await supabase.from('rides').insert({
        passenger_name: passengerName || 'Pasajero de Ruta',
        passenger_phone: passengerPhone || '+53 5 000 0000',
        driver_id: dep.driver_id,
        driver_name: dep.driver_name,
        driver_vehicle: dep.car_model,
        driver_plate: dep.plate,
        ride_mode: 'almendron_cupo',
        vehicle_category: 'almendron',
        route_id: dep.route_id,
        seats_requested: seatsBooked,
        origin_name: dep.piquera_location,
        origin_municipality: 'Piquera Oficial',
        origin_lat: 23.1352,
        origin_lng: -82.3596,
        dest_name: routeObj?.destination_name || 'Ruta de Almendrón',
        dest_municipality: routeObj?.code || 'La Habana',
        dest_lat: 23.1228,
        dest_lng: -82.4235,
        distance_km: 6.5,
        estimated_minutes: 18,
        offered_price: dep.fare_cup * seatsBooked,
        final_price: dep.fare_cup * seatsBooked,
        currency: 'CUP',
        payment_method: 'efectivo_cup',
        notes: `Reserva de ${seatsBooked} cupo(s) en piquera`,
        status: 'accepted',
      });

      await loadEverything();
      showToast(
        `🎟 ¡Separaste ${seatsBooked} ${seatsBooked === 1 ? 'cupo' : 'cupos'} con ${dep.driver_name}!`
      );
    } finally {
      setBusy(false);
    }
  };

  // Driver Board Actions
  const handleToggleDriverOnline = async (driver: Profile) => {
    setBusy(true);
    try {
      await supabase
        .from('profiles')
        .update({ is_online: !driver.is_online })
        .eq('id', driver.id);
      await loadEverything();
    } finally {
      setBusy(false);
    }
  };

  const handleDriverAcceptDirectly = async (ride: Ride, driver: Profile) => {
    setBusy(true);
    try {
      await supabase
        .from('rides')
        .update({
          driver_id: driver.id,
          driver_name: driver.full_name,
          driver_vehicle: driver.vehicle_model || 'Almendrón Clásico',
          driver_plate: driver.vehicle_plate || 'P 084 219',
          final_price: ride.offered_price,
          status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('id', ride.id);

      await loadEverything();
      showToast(`✅ Aceptaste la carrera de ${ride.passenger_name}!`);
      if (activeRideId === ride.id) {
        setActiveTab('passenger_direct');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDriverSendCounterOffer = async (
    ride: Ride,
    driver: Profile,
    amount: number,
    etaMinutes: number,
    message: string
  ) => {
    setBusy(true);
    try {
      await supabase.from('ride_offers').insert({
        ride_id: ride.id,
        driver_id: driver.id,
        driver_name: driver.full_name,
        driver_nickname: driver.nickname,
        driver_rating: driver.rating,
        vehicle_type: (driver.vehicle_type as VehicleCategory) || ride.vehicle_category,
        vehicle_desc: driver.vehicle_model || 'Chevy Bel Air 57',
        vehicle_plate: driver.vehicle_plate || 'P 084 219',
        has_ac: driver.has_ac,
        amount,
        currency: ride.currency,
        eta_minutes: etaMinutes,
        message,
        status: 'pending',
      });

      await supabase
        .from('rides')
        .update({ status: 'negotiating', updated_at: new Date().toISOString() })
        .eq('id', ride.id);

      await loadEverything();
      if (activeRideId === ride.id) {
        await loadOffersForRide(ride.id);
      }
      showToast(
        `💸 Contraoferta de ${formatCubanPrice(amount, ride.currency)} enviada a ${ride.passenger_name}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePublishPiqueraDeparture = async (
    payload: Omit<PiqueraDeparture, 'id' | 'created_at'>
  ) => {
    setBusy(true);
    try {
      await supabase.from('piquera_departures').insert(payload);
      await loadEverything();
      showToast('📣 ¡Piquera publicada en vivo!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070D17] text-slate-100 flex flex-col">
      {/* Top Cuban Flag Accent Stripe */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#002A8F] via-white to-[#CF142B]" />

      {/* Header Navbar */}
      <header className="sticky top-0 z-30 bg-[#0B1322]/92 backdrop-blur-xl border-b border-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E63946] to-amber-500 flex items-center justify-center shadow-lg shadow-[#E63946]/25 text-xl">
              🚘
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-white">
                  LA BOTERA
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#E63946]/20 text-[#ff6b76] border border-[#E63946]/40">
                  Cuba
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Almendrones, Motorinas, Bicitaxis y Carreras en Vivo
              </p>
            </div>
          </div>

          {/* Primary Navigation Role & Mode Tabs */}
          <nav className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-2xl border border-slate-800 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => {
                setActiveTab('passenger_direct');
                setSelectedRouteId(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'passenger_direct'
                  ? 'bg-[#E63946] text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Navigation2 className="w-3.5 h-3.5" />
              Pedir Máquina
              {activeRide && activeRide.status !== 'completed' && activeRide.status !== 'cancelled' && (
                <span className="h-2 w-2 rounded-full bg-amber-300 animate-ping" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('almendron_routes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'almendron_routes'
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" />
              Rutas & Piqueras
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('driver_board')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'driver_board'
                  ? 'bg-emerald-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Modo Botero
              {openRidesForBoteros.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950/30 font-extrabold">
                  {openRidesForBoteros.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Actividad
            </button>
          </nav>

          {/* Right Status & Exchange Ticker */}
          <div className="hidden xl:flex items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
              💵 Calle: <strong className="text-amber-400">1 USD = {EXCHANGE_RATES.USD} CUP</strong>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Supabase</span>
              <Radio
                className={`w-3.5 h-3.5 ${
                  realtimeConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'
                }`}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900/95 backdrop-blur-md border border-amber-400/60 text-white px-4 py-3 rounded-2xl shadow-2xl text-xs font-semibold flex items-center gap-2.5">
          <CarFront className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Split Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Control Column */}
        <section className="lg:col-span-5 xl:col-span-5 space-y-4 order-2 lg:order-1">
          {activeTab === 'passenger_direct' && (
            <>
              {activeRide ? (
                <ActiveRideTracker
                  ride={activeRide}
                  offers={rideOffers}
                  onAcceptOffer={handleAcceptOffer}
                  onSimulateBoteroOffer={handleSimulateBoteroOffer}
                  onAdvanceRideStatus={handleAdvanceRideStatus}
                  onCancelRide={handleCancelOrResetRide}
                  busy={busy}
                />
              ) : (
                <PassengerBookingForm
                  origin={origin}
                  destination={destination}
                  onChangeOrigin={setOrigin}
                  onChangeDestination={setDestination}
                  onSwapPlaces={() => {
                    const temp = origin;
                    setOrigin(destination);
                    setDestination(temp);
                  }}
                  rideMode={rideMode}
                  onChangeRideMode={setRideMode}
                  vehicleCategory={vehicleCategory}
                  onChangeVehicleCategory={setVehicleCategory}
                  seats={seats}
                  onChangeSeats={setSeats}
                  currency={currency}
                  onChangeCurrency={handleCurrencyChange}
                  paymentMethod={paymentMethod}
                  onChangePaymentMethod={handlePaymentMethodChange}
                  offeredPrice={offeredPrice}
                  onChangeOfferedPrice={setOfferedPrice}
                  suggestedCup={suggestedCup}
                  distanceKm={distanceKm}
                  etaMin={etaMin}
                  needsAc={needsAc}
                  onToggleNeedsAc={() => setNeedsAc((v) => !v)}
                  hasLuggage={hasLuggage}
                  onToggleHasLuggage={() => setHasLuggage((v) => !v)}
                  passengerName={passengerName}
                  onChangePassengerName={setPassengerName}
                  passengerPhone={passengerPhone}
                  onChangePassengerPhone={setPassengerPhone}
                  notes={notes}
                  onChangeNotes={setNotes}
                  onSubmitRide={handleSubmitRide}
                  busy={busy}
                />
              )}
            </>
          )}

          {activeTab === 'almendron_routes' && (
            <AlmendronRoutesView
              routes={routes}
              departures={departures}
              selectedRouteId={selectedRouteId}
              onSelectRoute={setSelectedRouteId}
              onReserveSeat={handleReservePiqueraSeat}
              busy={busy}
            />
          )}

          {activeTab === 'driver_board' && selectedDriver && (
            <DriverBoteroBoard
              openRides={openRidesForBoteros}
              driverProfiles={driverProfiles}
              selectedDriver={selectedDriver}
              onChangeDriver={(d) => setSelectedDriverId(d.id)}
              onToggleDriverOnline={handleToggleDriverOnline}
              onAcceptRideDirectly={handleDriverAcceptDirectly}
              onSendCounterOffer={handleDriverSendCounterOffer}
              routes={routes}
              onPublishPiqueraDeparture={handlePublishPiqueraDeparture}
              busy={busy}
            />
          )}

          {activeTab === 'history' && (
            <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    Bitácora de Carreras en La Habana
                  </h3>
                  <p className="text-xs text-slate-400">
                    Sincronizada en vivo con tu base de datos PostgreSQL en Supabase
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadEverything}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title="Refrescar"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {allRides.map((r) => {
                  const vm =
                    VEHICLE_CATEGORIES.find((v) => v.id === r.vehicle_category) ||
                    VEHICLE_CATEGORIES[2];
                  return (
                    <div
                      key={r.id}
                      onClick={() => {
                        setActiveRideId(r.id);
                        setActiveTab('passenger_direct');
                      }}
                      className="rounded-xl bg-slate-950/85 border border-slate-800 hover:border-amber-400/50 p-3 space-y-1.5 cursor-pointer transition"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">
                          {vm.emoji} {r.passenger_name}
                        </span>
                        <span className="font-extrabold text-amber-400">
                          {formatCubanPrice(r.final_price ?? r.offered_price, r.currency)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        📍 {r.origin_name} → 🏁 {r.dest_name}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="uppercase font-semibold px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                          {r.status}
                        </span>
                        <span>
                          {r.driver_name ? `Chofer: ${r.driver_name}` : 'Buscando botero'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Interactive Havana Map & Fleet Status Column */}
        <section className="lg:col-span-7 xl:col-span-7 flex flex-col gap-4 order-1 lg:order-2">
          <div className="h-[440px] sm:h-[520px] lg:h-[620px]">
            <HavanaMap
              origin={origin}
              destination={destination}
              drivers={drivers}
              routes={routes}
              selectedRouteId={selectedRouteId}
              activeRide={activeTab === 'passenger_direct' ? activeRide : null}
              selectTarget={mapSelectTarget}
              onSelectPlace={handleSelectPlaceFromMap}
              onToggleSelectTarget={setMapSelectTarget}
            />
          </div>

          {/* Bottom Strip: Active Boteros Around Havana */}
          <div className="rounded-2xl bg-slate-900/85 border border-slate-800/90 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Boteros Conectados por Municipio ({driverProfiles.filter((d) => d.is_online).length})
              </span>
              <span className="text-[11px] text-slate-400">
                Transfermóvil · Efectivo CUP · USD/MLC
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {driverProfiles.slice(0, 6).map((drv) => {
                const v = VEHICLE_CATEGORIES.find((vc) => vc.id === drv.vehicle_type);
                return (
                  <div
                    key={drv.id}
                    className="rounded-xl bg-slate-950/85 border border-slate-800/90 px-3 py-2.5 flex items-center gap-2.5"
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 border border-white/10"
                      style={{ backgroundColor: `${drv.avatar_color}25` }}
                    >
                      {v?.emoji || '🚘'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white truncate">
                          {drv.nickname || drv.full_name}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            drv.is_online ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {drv.vehicle_model}
                      </div>
                      <div className="text-[10px] text-amber-300/90 truncate">
                        📍 {drv.municipality}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
