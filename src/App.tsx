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
} from './data/havanaData';
import { HavanaMap } from './components/HavanaMap';
import { PassengerBookingForm } from './components/PassengerBookingForm';
import { ActiveRideTracker } from './components/ActiveRideTracker';
import { AlmendronRoutesView } from './components/AlmendronRoutesView';
import { DriverBoteroBoard } from './components/DriverBoteroBoard';
import { VehicleIllustration } from './components/VehicleIllustration';
import {
  Clock,
  Compass,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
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
  const [origin, setOrigin] = useState<HavanaPlace>(HAVANA_PLACES[0]);
  const [destination, setDestination] = useState<HavanaPlace>(HAVANA_PLACES[1]);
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

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const distanceKm = useMemo(
    () => calculateHavanaDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng),
    [origin, destination]
  );

  const { suggestedCup, etaMin } = useMemo(
    () => suggestCubanFareCup(distanceKm, vehicleCategory, needsAc, hasLuggage),
    [distanceKm, vehicleCategory, needsAc, hasLuggage]
  );

  useEffect(() => {
    setOfferedPrice(convertFromCup(suggestedCup, currency));
  }, [suggestedCup, currency]);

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

  useEffect(() => {
    const channel = supabase
      .channel('labotera-havana-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, () => {
        loadEverything();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_offers' }, (payload) => {
        const rec = (payload.new || payload.old) as { ride_id?: string } | undefined;
        if (activeRideId && rec?.ride_id === activeRideId) {
          loadOffersForRide(activeRideId);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'piquera_departures' }, () => {
        loadEverything();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        loadEverything();
      })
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

  const handleSelectPlaceFromMap = (place: HavanaPlace) => {
    if (mapSelectTarget === 'origin') {
      setOrigin(place);
      setMapSelectTarget('destination');
      showToast(`Recogida: ${place.shortName}`);
    } else {
      setDestination(place);
      showToast(`Destino: ${place.shortName}`);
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

  const handleSubmitRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (origin.id === destination.id) return;
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('rides')
        .insert({
          passenger_name: passengerName.trim() || 'Pasajero',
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
        showToast('Solicitud enviada a conductores cercanos');
      }
    } catch (err) {
      console.error(err);
      showToast('No se pudo conectar. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateBoteroOffer = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      const candidates = driverProfiles.filter((d) => d.is_online);
      const matching =
        candidates.find((d) => d.vehicle_type === activeRide.vehicle_category) ||
        candidates[Math.floor(Math.random() * Math.max(1, candidates.length))];

      if (!matching) return;

      const acceptsExact = Math.random() > 0.45;
      const bump =
        activeRide.currency === 'CUP' ? (Math.floor(Math.random() * 3) + 1) * 100 : 2;
      const offerAmount = acceptsExact
        ? Number(activeRide.offered_price)
        : Number(activeRide.offered_price) + bump;

      const messages = [
        'Estoy a 3 cuadras, llego enseguida.',
        'Acepto Transfermóvil sin problema.',
        'Vehículo cómodo y listo para salir.',
        'Voy directo por la vía más rápida.',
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
      showToast(`Nueva oferta de ${matching.full_name}`);
    } finally {
      setBusy(false);
    }
  };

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
      showToast(`Viaje confirmado con ${offer.driver_name}`);
    } finally {
      setBusy(false);
    }
  };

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
        showToast('Viaje completado con éxito');
      }
    } finally {
      setBusy(false);
    }
  };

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
      showToast('Solicitud cancelada');
    } finally {
      setBusy(false);
    }
  };

  const handleReservePiqueraSeat = async (dep: PiqueraDeparture, seatsBooked: number) => {
    setBusy(true);
    try {
      const newTaken = Math.min(dep.total_seats, dep.seats_taken + seatsBooked);
      const nextStatus = newTaken >= dep.total_seats ? 'full' : 'boarding';
      await supabase
        .from('piquera_departures')
        .update({ seats_taken: newTaken, status: nextStatus })
        .eq('id', dep.id);

      const routeObj = routes.find((r) => r.id === dep.route_id);
      await supabase.from('rides').insert({
        passenger_name: passengerName || 'Pasajero',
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
        origin_municipality: 'Piquera',
        origin_lat: 23.1352,
        origin_lng: -82.3596,
        dest_name: routeObj?.destination_name || 'Ruta compartida',
        dest_municipality: routeObj?.code || 'La Habana',
        dest_lat: 23.1228,
        dest_lng: -82.4235,
        distance_km: 6.5,
        estimated_minutes: 18,
        offered_price: dep.fare_cup * seatsBooked,
        final_price: dep.fare_cup * seatsBooked,
        currency: 'CUP',
        payment_method: 'efectivo_cup',
        notes: `${seatsBooked} asiento(s) reservado(s)`,
        status: 'accepted',
      });

      await loadEverything();
      showToast(`Asiento reservado con ${dep.driver_name}`);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDriverOnline = async (driver: Profile) => {
    setBusy(true);
    try {
      await supabase.from('profiles').update({ is_online: !driver.is_online }).eq('id', driver.id);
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
      showToast(`Viaje de ${ride.passenger_name} aceptado`);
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
      showToast(`Oferta enviada a ${ride.passenger_name}`);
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
      showToast('Salida publicada en piquera');
    } finally {
      setBusy(false);
    }
  };

  const onlineDriversCount = driverProfiles.filter((d) => d.is_online).length;

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#09090B] text-zinc-100 overflow-x-hidden lg:overflow-hidden flex flex-col lg:block">
      {/* FULL-SCREEN INTERACTIVE MAP CANVAS (Desktop Full-Bleed, Mobile Top Hero) */}
      <div className="relative h-[330px] sm:h-[390px] lg:fixed lg:inset-0 lg:h-full w-full z-0">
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
          fullBleed
        />
        {/* Subtle gradient vignette on mobile bottom edge for smooth sheet transition */}
        <div className="lg:hidden pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#09090B] to-transparent" />
      </div>

      {/* FLOATING TOP BAR (Glassmorphic Brand + Segmented Navigation) */}
      <header className="fixed lg:absolute top-3 inset-x-3 lg:top-5 lg:inset-x-6 z-30 pointer-events-none flex items-center justify-between gap-3">
        {/* Brand Pill */}
        <div className="pointer-events-auto flex items-center gap-2.5 bg-zinc-950/85 backdrop-blur-xl border border-white/10 rounded-full pl-2 pr-4 py-1.5 shadow-2xl">
          <div className="w-7 h-7 rounded-full bg-white text-zinc-950 flex items-center justify-center font-black text-xs tracking-tighter">
            LB
          </div>
          <span className="font-bold text-sm tracking-tight text-white">La Botera</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-zinc-400 pl-2 border-l border-white/10">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                realtimeConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {onlineDriversCount} activos
          </span>
        </div>

        {/* Desktop Floating Navigation Dock */}
        <nav className="hidden md:flex pointer-events-auto items-center gap-1 bg-zinc-950/85 backdrop-blur-xl border border-white/10 rounded-full p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab('passenger_direct');
              setSelectedRouteId(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'passenger_direct'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            Viajar
            {activeRide &&
              activeRide.status !== 'completed' &&
              activeRide.status !== 'cancelled' && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('almendron_routes')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'almendron_routes'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            Rutas
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('driver_board')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'driver_board'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Conductor
            {openRidesForBoteros.length > 0 && (
              <span
                className={`px-1.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'driver_board'
                    ? 'bg-zinc-950 text-white'
                    : 'bg-zinc-800 text-zinc-200'
                }`}
              >
                {openRidesForBoteros.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'history'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Actividad
          </button>
        </nav>

        {/* Subtle Rate Pill on Desktop Right */}
        <div className="hidden xl:flex pointer-events-auto items-center gap-2 bg-zinc-950/85 backdrop-blur-xl border border-white/10 rounded-full px-3.5 py-1.5 text-xs text-zinc-400 shadow-2xl">
          <span>1 USD ≈ {EXCHANGE_RATES.USD} CUP</span>
        </div>
      </header>

      {/* FLOATING LEFT PANEL (Desktop Glass Card / Mobile Bottom Sheet) */}
      <main className="relative z-20 -mt-6 lg:mt-0 lg:absolute lg:top-20 lg:left-6 lg:bottom-6 lg:w-[420px] xl:w-[440px] flex flex-col">
        <div className="flex-1 bg-[#09090B] lg:bg-zinc-950/92 lg:backdrop-blur-2xl rounded-t-3xl lg:rounded-3xl border-t lg:border border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.75)] p-5 pb-24 md:pb-6 overflow-y-auto">
          {/* Mobile Sheet Handle */}
          <div className="lg:hidden w-10 h-1 rounded-full bg-zinc-800 mx-auto mb-4" />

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
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Actividad</h2>
                  <p className="text-xs text-zinc-400">Viajes recientes en tiempo real</p>
                </div>
                <button
                  type="button"
                  onClick={loadEverything}
                  className="w-9 h-9 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 flex items-center justify-center text-zinc-300 cursor-pointer"
                  title="Actualizar"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {allRides.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setActiveRideId(r.id);
                      setActiveTab('passenger_direct');
                    }}
                    className="w-full text-left rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-white/8 hover:border-white/20 p-3.5 flex items-center justify-between gap-3 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <VehicleIllustration category={r.vehicle_category} className="w-11 h-7 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {r.dest_name.split('(')[0].trim()}
                        </div>
                        <div className="text-xs text-zinc-400 truncate">
                          Desde {r.origin_name.split('(')[0].trim()} · {r.passenger_name}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-white">
                        {formatCubanPrice(r.final_price ?? r.offered_price, r.currency)}
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                        {r.status}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* MOBILE BOTTOM APP NAVIGATION BAR (Native iOS/Android Feel) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-zinc-950/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('passenger_direct');
            setSelectedRouteId(null);
          }}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
            activeTab === 'passenger_direct' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Navigation className="w-4 h-4 mb-0.5" />
          Viajar
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('almendron_routes')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
            activeTab === 'almendron_routes' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <RouteIcon className="w-4 h-4 mb-0.5" />
          Rutas
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('driver_board')}
          className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
            activeTab === 'driver_board' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Compass className="w-4 h-4 mb-0.5" />
          Conductor
          {openRidesForBoteros.length > 0 && (
            <span className="absolute top-1 right-5 w-2 h-2 rounded-full bg-emerald-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
            activeTab === 'history' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Clock className="w-4 h-4 mb-0.5" />
          Actividad
        </button>
      </nav>

      {/* MINIMAL FLOATING TOAST */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 bg-white text-zinc-950 px-4 py-2.5 rounded-full shadow-2xl text-xs font-semibold tracking-tight">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
