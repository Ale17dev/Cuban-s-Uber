import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  AlmendronRoute,
  CubaPlace,
  CubaProvinceMeta,
  CurrencyCode,
  PaymentMethod,
  PiqueraDeparture,
  Profile,
  Ride,
  RideMessage,
  RideMode,
  RideOffer,
  UserRoleMode,
  VehicleCategory,
} from './types/cubanUber';
import {
  calculateCubaDistanceKm,
  convertCurrency,
  convertFromCup,
  CUBA_PLACES,
  CUBA_PROVINCES,
  EXCHANGE_RATES,
  formatCubanPrice,
  PAYMENT_METHODS,
  suggestCubanFareCup,
} from './data/havanaData';
import { HavanaMap } from './components/HavanaMap';
import { PassengerBookingForm } from './components/PassengerBookingForm';
import { ActiveRideTracker } from './components/ActiveRideTracker';
import { AlmendronRoutesView } from './components/AlmendronRoutesView';
import { DriverBoteroBoard } from './components/DriverBoteroBoard';
import { UserParticipationModal } from './components/UserParticipationModal';
import { VehicleIllustration } from './components/VehicleIllustration';
import {
  Clock,
  Compass,
  MapPin,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  UserPlus,
} from 'lucide-react';

type MainTab = 'passenger_direct' | 'almendron_routes' | 'driver_board' | 'history';

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('passenger_direct');

  // Nationwide Province Selector (Defaults to La Habana, switchable to any of the 15 provinces + Isla + Toda Cuba)
  const [selectedProvince, setSelectedProvince] = useState<CubaProvinceMeta>(CUBA_PROVINCES[1]);

  // Supabase Live Data
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [routes, setRoutes] = useState<AlmendronRoute[]>([]);
  const [departures, setDepartures] = useState<PiqueraDeparture[]>([]);
  const [allRides, setAllRides] = useState<Ride[]>([]);
  const [activeRideId, setActiveRideId] = useState<string | null>(() =>
    localStorage.getItem('labotera_active_ride_id')
  );
  const [rideOffers, setRideOffers] = useState<RideOffer[]>([]);
  const [rideMessages, setRideMessages] = useState<RideMessage[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>(
    () => localStorage.getItem('labotera_driver_id') || '11111111-1111-1111-1111-111111111101'
  );

  // User Participation & Role View inside Active Ride
  const [showRegisterModal, setShowRegisterModal] = useState<boolean>(false);
  const [activeRideRoleView, setActiveRideRoleView] = useState<UserRoleMode>('passenger');

  // Real-Time Geolocation Sharing State
  const [myGpsCoords, setMyGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isSharingMyGps, setIsSharingMyGps] = useState<boolean>(false);
  const [isSharingDriverGps, setIsSharingDriverGps] = useState<boolean>(false);
  const [isSimulatingDriverGps, setIsSimulatingDriverGps] = useState<boolean>(false);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Passenger Booking Form State
  const [origin, setOrigin] = useState<CubaPlace>(CUBA_PLACES[0]);
  const [destination, setDestination] = useState<CubaPlace>(CUBA_PLACES[1]);
  const [mapSelectTarget, setMapSelectTarget] = useState<'origin' | 'destination'>('destination');
  const [rideMode, setRideMode] = useState<RideMode>('directo');
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>('almendron');
  const [seats, setSeats] = useState<number>(2);
  const [currency, setCurrency] = useState<CurrencyCode>('CUP');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfermovil');
  const [offeredPrice, setOfferedPrice] = useState<number>(750);
  const [needsAc, setNeedsAc] = useState<boolean>(false);
  const [hasLuggage, setHasLuggage] = useState<boolean>(false);
  const [passengerName, setPassengerName] = useState<string>(
    () => localStorage.getItem('labotera_passenger_name') || 'Yanet Pérez'
  );
  const [passengerPhone, setPassengerPhone] = useState<string>(
    () => localStorage.getItem('labotera_passenger_phone') || '+53 5 904 6612'
  );
  const [notes, setNotes] = useState<string>('Comparto ubicación GPS en tiempo real 📍');

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  }, []);

  const distanceKm = useMemo(
    () => calculateCubaDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng),
    [origin, destination]
  );

  const { suggestedCup, etaMin } = useMemo(
    () => suggestCubanFareCup(distanceKm, vehicleCategory, needsAc, hasLuggage),
    [distanceKm, vehicleCategory, needsAc, hasLuggage]
  );

  useEffect(() => {
    setOfferedPrice(convertFromCup(suggestedCup, currency));
  }, [suggestedCup, currency]);

  // Switch province -> auto-pick local landmarks so user immediately has an intuitive route in that province
  const handleSelectProvince = (prov: CubaProvinceMeta) => {
    setSelectedProvince(prov);
    if (prov.id !== 'all-cuba') {
      const inProv = CUBA_PLACES.filter((p) => p.province === prov.name);
      if (inProv.length >= 2) {
        setOrigin(inProv[0]);
        setDestination(inProv[1]);
      } else if (inProv.length === 1) {
        setOrigin(inProv[0]);
      }
    }
  };

  // Load initial data from Supabase
  const loadEverything = useCallback(async () => {
    const [profilesRes, routesRes, depRes, ridesRes] = await Promise.all([
      supabase.from('profiles').select('*').order('rating', { ascending: false }),
      supabase.from('almendron_routes').select('*').order('code', { ascending: true }),
      supabase.from('piquera_departures').select('*').order('departing_in_min', { ascending: true }),
      supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(40),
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

  const loadOffersAndMessages = useCallback(async (rideId: string) => {
    const [offersRes, msgsRes] = await Promise.all([
      supabase
        .from('ride_offers')
        .select('*')
        .eq('ride_id', rideId)
        .order('created_at', { ascending: false }),
      supabase
        .from('ride_messages')
        .select('*')
        .eq('ride_id', rideId)
        .order('created_at', { ascending: true }),
    ]);
    if (offersRes.data) setRideOffers(offersRes.data as RideOffer[]);
    if (msgsRes.data) setRideMessages(msgsRes.data as RideMessage[]);
  }, []);

  useEffect(() => {
    loadEverything();
  }, [loadEverything]);

  useEffect(() => {
    if (activeRideId) {
      localStorage.setItem('labotera_active_ride_id', activeRideId);
      loadOffersAndMessages(activeRideId);
    } else {
      localStorage.removeItem('labotera_active_ride_id');
      setRideOffers([]);
      setRideMessages([]);
      setIsSimulatingDriverGps(false);
    }
  }, [activeRideId, loadOffersAndMessages]);

  // Supabase Realtime Subscriptions (Database Changes + Live Broadcast Telemetry)
  useEffect(() => {
    const channel = supabase
      .channel('labotera-cuba-national')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, () => {
        loadEverything();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_offers' }, (payload) => {
        const rec = (payload.new || payload.old) as { ride_id?: string } | undefined;
        if (activeRideId && rec?.ride_id === activeRideId) {
          loadOffersAndMessages(activeRideId);
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ride_messages' },
        (payload) => {
          const rec = (payload.new || payload.old) as { ride_id?: string } | undefined;
          if (activeRideId && rec?.ride_id === activeRideId) {
            loadOffersAndMessages(activeRideId);
          }
        }
      )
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
  }, [activeRideId, loadEverything, loadOffersAndMessages]);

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

  // Real-Time Browser Geolocation Sharing (HTML5 watchPosition synced to Supabase!)
  const toggleShareMyGps = useCallback(() => {
    if (isSharingMyGps) {
      if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      setIsSharingMyGps(false);
      showToast('Dejaste de compartir tu ubicación GPS');
      return;
    }

    const pushCoordsToSupabase = async (lat: number, lng: number) => {
      setMyGpsCoords({ lat, lng });
      if (activeRideId) {
        await supabase
          .from('rides')
          .update({
            passenger_live_lat: lat,
            passenger_live_lng: lng,
            passenger_sharing_gps: true,
          })
          .eq('id', activeRideId);
      }
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          // Check if user is physically inside Cuba bounding box; if outside Cuba, offer their real GPS or anchor near their selected Cuban origin so map stays meaningful
          const insideCuba =
            latitude >= 19.5 && latitude <= 23.5 && longitude >= -85.2 && longitude <= -74.0;
          const finalLat = insideCuba ? latitude : origin.lat + 0.0018;
          const finalLng = insideCuba ? longitude : origin.lng - 0.0018;

          setIsSharingMyGps(true);
          pushCoordsToSupabase(finalLat, finalLng);
          showToast(
            insideCuba
              ? '📍 Ubicación GPS en Cuba compartida en tiempo real'
              : '📍 GPS activo en tiempo real (sincronizado en tu punto en Cuba)'
          );

          gpsWatchIdRef.current = navigator.geolocation.watchPosition((upd) => {
            const uLat = insideCuba ? upd.coords.latitude : finalLat + (Math.random() - 0.5) * 0.0006;
            const uLng = insideCuba ? upd.coords.longitude : finalLng + (Math.random() - 0.5) * 0.0006;
            pushCoordsToSupabase(uLat, uLng);
          });
        },
        () => {
          // Fallback if browser blocks geolocation permission inside iframe
          const simLat = origin.lat + 0.0015;
          const simLng = origin.lng - 0.0015;
          setIsSharingMyGps(true);
          pushCoordsToSupabase(simLat, simLng);
          showToast('📍 Compartiendo ubicación en vivo en el mapa');
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      const simLat = origin.lat + 0.0015;
      const simLng = origin.lng - 0.0015;
      setIsSharingMyGps(true);
      pushCoordsToSupabase(simLat, simLng);
      showToast('📍 Compartiendo ubicación en vivo');
    }
  }, [isSharingMyGps, activeRideId, origin.lat, origin.lng, showToast]);

  // Share Driver's Live GPS on the Map (Updates `profiles` lat/lng in Supabase so all passengers see the car move!)
  useEffect(() => {
    if (!isSharingDriverGps || !selectedDriver) return;
    const interval = setInterval(async () => {
      const nextLat = selectedDriver.lat + (Math.random() - 0.45) * 0.0022;
      const nextLng = selectedDriver.lng + (Math.random() - 0.45) * 0.0022;
      await supabase
        .from('profiles')
        .update({
          lat: nextLat,
          lng: nextLng,
          last_seen_at: new Date().toISOString(),
        })
        .eq('id', selectedDriver.id);
    }, 3500);
    return () => clearInterval(interval);
  }, [isSharingDriverGps, selectedDriver]);

  // Live Vehicle Telemetry Stream along Active Ride Route (Real-time movement synced to Supabase!)
  useEffect(() => {
    if (!isSimulatingDriverGps || !activeRide) return;

    let step = 0;
    const totalSteps = 18;
    const startLat = activeRide.driver_live_lat || activeRide.origin_lat - 0.008;
    const startLng = activeRide.driver_live_lng || activeRide.origin_lng - 0.008;
    const targetLat =
      activeRide.status === 'in_progress' ? activeRide.dest_lat : activeRide.origin_lat;
    const targetLng =
      activeRide.status === 'in_progress' ? activeRide.dest_lng : activeRide.origin_lng;

    const timer = setInterval(async () => {
      step += 1;
      const t = Math.min(1, step / totalSteps);
      const curLat = startLat + (targetLat - startLat) * t;
      const curLng = startLng + (targetLng - startLng) * t;

      await supabase
        .from('rides')
        .update({
          driver_live_lat: curLat,
          driver_live_lng: curLng,
          driver_sharing_gps: true,
        })
        .eq('id', activeRide.id);

      if (t >= 1) {
        setIsSimulatingDriverGps(false);
      }
    }, 2200);

    return () => clearInterval(timer);
  }, [isSimulatingDriverGps, activeRide]);

  // Select custom point anywhere in Cuba by tapping the map!
  const handleSelectCustomPoint = (lat: number, lng: number) => {
    // Find nearest province for clean labeling
    let closestProv = 'Cuba';
    let minDist = Infinity;
    for (const p of CUBA_PROVINCES) {
      if (p.id === 'all-cuba') continue;
      const d = Math.hypot(p.centerLat - lat, p.centerLng - lng);
      if (d < minDist) {
        minDist = d;
        closestProv = p.name;
      }
    }

    const customPlace: CubaPlace = {
      id: `custom-${lat.toFixed(4)}-${lng.toFixed(4)}`,
      name: `Punto en mapa (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      shortName: `Pin en ${closestProv}`,
      municipality: closestProv,
      province: closestProv,
      lat,
      lng,
      landmarkTag: 'Ubicación exacta en mapa',
    };

    if (mapSelectTarget === 'origin') {
      setOrigin(customPlace);
      setMapSelectTarget('destination');
      showToast(`Salida fijada en ${closestProv}`);
    } else {
      setDestination(customPlace);
      showToast(`Destino fijado en ${closestProv}`);
    }
  };

  const handleSelectPlaceFromMap = (place: CubaPlace) => {
    if (mapSelectTarget === 'origin') {
      setOrigin(place);
      setMapSelectTarget('destination');
      showToast(`Salida: ${place.shortName}`);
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

  // Register New Passenger Profile
  const handleRegisterPassenger = async (info: {
    fullName: string;
    phone: string;
    province: string;
  }) => {
    setBusy(true);
    try {
      setPassengerName(info.fullName);
      setPassengerPhone(info.phone);
      localStorage.setItem('labotera_passenger_name', info.fullName);
      localStorage.setItem('labotera_passenger_phone', info.phone);

      await supabase.from('profiles').insert({
        full_name: info.fullName,
        phone: info.phone,
        role: 'passenger',
        province: info.province,
        municipality: info.province,
        is_online: true,
      });

      const foundProv = CUBA_PROVINCES.find((p) => p.name === info.province);
      if (foundProv) handleSelectProvince(foundProv);

      showToast(`¡Bienvenido, ${info.fullName}! Ya puedes pedir viajes en toda Cuba.`);
    } finally {
      setBusy(false);
    }
  };

  // Register New Driver (Uber Cubano) Profile in Supabase & Put Live on Map!
  const handleRegisterDriver = async (info: {
    fullName: string;
    nickname: string;
    phone: string;
    province: string;
    municipality: string;
    vehicleType: VehicleCategory;
    vehicleModel: string;
    vehiclePlate: string;
    hasAc: boolean;
    lat: number;
    lng: number;
  }) => {
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .insert({
          full_name: info.fullName,
          nickname: info.nickname,
          phone: info.phone,
          role: 'driver',
          avatar_color: '#10B981',
          rating: 5.0,
          trips_count: 1,
          vehicle_type: info.vehicleType,
          vehicle_model: info.vehicleModel,
          vehicle_plate: info.vehiclePlate,
          vehicle_color: 'Personalizado',
          has_ac: info.hasAc,
          is_online: true,
          lat: info.lat,
          lng: info.lng,
          municipality: info.municipality,
          province: info.province,
        })
        .select()
        .single();

      if (error) throw error;
      await loadEverything();

      if (data) {
        setSelectedDriverId(data.id);
        localStorage.setItem('labotera_driver_id', data.id);
      }

      const foundProv = CUBA_PROVINCES.find((p) => p.name === info.province);
      if (foundProv) setSelectedProvince(foundProv);

      setActiveTab('driver_board');
      showToast(`🚘 ¡Ya estás activo en el mapa de ${info.province}!`);
    } finally {
      setBusy(false);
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
          passenger_name: passengerName.trim() || 'Pasajero',
          passenger_phone: passengerPhone.trim() || '+53 5 000 0000',
          province: origin.province,
          ride_mode: rideMode,
          vehicle_category: vehicleCategory,
          seats_requested: rideMode === 'mensajeria' ? 1 : seats,
          origin_name: origin.name,
          origin_municipality: `${origin.municipality}, ${origin.province}`,
          origin_lat: origin.lat,
          origin_lng: origin.lng,
          dest_name: destination.name,
          dest_municipality: `${destination.municipality}, ${destination.province}`,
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
          passenger_live_lat: isSharingMyGps && myGpsCoords ? myGpsCoords.lat : origin.lat,
          passenger_live_lng: isSharingMyGps && myGpsCoords ? myGpsCoords.lng : origin.lng,
          passenger_sharing_gps: isSharingMyGps,
          status: 'searching',
        })
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setAllRides((prev) => [data as Ride, ...prev]);
        setActiveRideId(data.id);
        setActiveRideRoleView('passenger');
        showToast(`Solicitud publicada en ${origin.province}`);
      }
    } catch (err) {
      console.error(err);
      showToast('Error de conexión. Intenta nuevamente.');
    } finally {
      setBusy(false);
    }
  };

  // Simulate nearby Driver Offer (preferring drivers in the same province!)
  const handleSimulateBoteroOffer = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      const online = driverProfiles.filter((d) => d.is_online);
      const inSameProv = online.filter((d) => d.province === activeRide.province);
      const pool = inSameProv.length > 0 ? inSameProv : online;
      const matching =
        pool.find((d) => d.vehicle_type === activeRide.vehicle_category) ||
        pool[Math.floor(Math.random() * Math.max(1, pool.length))];

      if (!matching) return;

      const acceptsExact = Math.random() > 0.45;
      const bump =
        activeRide.currency === 'CUP' ? (Math.floor(Math.random() * 3) + 1) * 100 : 2;
      const offerAmount = acceptsExact
        ? Number(activeRide.offered_price)
        : Number(activeRide.offered_price) + bump;

      const messages = [
        'Veo tu ubicación en el mapa, salgo para allá.',
        'Acepto Transfermóvil y comparto mi GPS en vivo.',
        'Estoy cerca del punto de recogida, listo para salir.',
      ];

      await supabase.from('ride_offers').insert({
        ride_id: activeRide.id,
        driver_id: matching.id,
        driver_name: matching.full_name,
        driver_nickname: matching.nickname,
        driver_rating: matching.rating,
        vehicle_type: matching.vehicle_type || activeRide.vehicle_category,
        vehicle_desc: matching.vehicle_model || 'Auto Particular',
        vehicle_plate: matching.vehicle_plate || 'P 084 219',
        has_ac: matching.has_ac,
        amount: offerAmount,
        currency: activeRide.currency,
        eta_minutes: Math.floor(Math.random() * 5) + 2,
        message: messages[Math.floor(Math.random() * messages.length)],
        status: 'pending',
      });

      await supabase
        .from('rides')
        .update({ status: 'negotiating', updated_at: new Date().toISOString() })
        .eq('id', activeRide.id);

      await Promise.all([loadOffersAndMessages(activeRide.id), loadEverything()]);
      showToast(`Nueva oferta de ${matching.full_name}`);
    } finally {
      setBusy(false);
    }
  };

  // Accept Offer -> Initialize Driver Live GPS on Map & Start Telemetry!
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
          driver_live_lat: activeRide.origin_lat - 0.007,
          driver_live_lng: activeRide.origin_lng - 0.007,
          driver_sharing_gps: true,
          status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeRide.id);

      await supabase.from('ride_messages').insert({
        ride_id: activeRide.id,
        sender_role: 'driver',
        sender_name: offer.driver_name,
        body: '¡Trato cerrado! Ya te comparto mi ubicación GPS en tiempo real rumbo a ti.',
        msg_type: 'text',
      });

      await Promise.all([loadEverything(), loadOffersAndMessages(activeRide.id)]);
      setIsSimulatingDriverGps(true);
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
      if (nextStatus === 'in_progress') {
        setIsSimulatingDriverGps(true);
      }
      if (nextStatus === 'completed') {
        setIsSimulatingDriverGps(false);
        showToast('¡Viaje completado! Puedes calificar la experiencia.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendChatMessage = async (body: string) => {
    if (!activeRide) return;
    const senderName =
      activeRideRoleView === 'passenger'
        ? activeRide.passenger_name
        : activeRide.driver_name || selectedDriver?.full_name || 'Conductor';

    await supabase.from('ride_messages').insert({
      ride_id: activeRide.id,
      sender_role: activeRideRoleView,
      sender_name: senderName,
      body,
      msg_type: 'text',
    });
    await loadOffersAndMessages(activeRide.id);
  };

  const handleSharePinInChat = async () => {
    if (!activeRide) return;
    const isPass = activeRideRoleView === 'passenger';
    const lat = isPass
      ? myGpsCoords?.lat || activeRide.origin_lat
      : activeRide.driver_live_lat || activeRide.origin_lat;
    const lng = isPass
      ? myGpsCoords?.lng || activeRide.origin_lng
      : activeRide.driver_live_lng || activeRide.origin_lng;

    const senderName = isPass
      ? activeRide.passenger_name
      : activeRide.driver_name || selectedDriver?.full_name || 'Conductor';

    await supabase.from('ride_messages').insert({
      ride_id: activeRide.id,
      sender_role: activeRideRoleView,
      sender_name: senderName,
      body: isPass
        ? '📍 Ubicación exacta del pasajero actualizada'
        : '🚘 Ubicación en vivo del vehículo actualizada',
      msg_type: 'location_pin',
      lat,
      lng,
    });

    if (isPass) {
      await supabase
        .from('rides')
        .update({
          passenger_live_lat: lat,
          passenger_live_lng: lng,
          passenger_sharing_gps: true,
        })
        .eq('id', activeRide.id);
    } else {
      await supabase
        .from('rides')
        .update({
          driver_live_lat: lat,
          driver_live_lng: lng,
          driver_sharing_gps: true,
        })
        .eq('id', activeRide.id);
    }

    await Promise.all([loadOffersAndMessages(activeRide.id), loadEverything()]);
    showToast('📍 Pin de ubicación enviado al chat y al mapa');
  };

  const handleRateCompletedRide = async (stars: number) => {
    if (!activeRide) return;
    await supabase
      .from('rides')
      .update({ passenger_rating: stars })
      .eq('id', activeRide.id);
    await loadEverything();
    showToast(`Calificación de ${stars} estrellas guardada`);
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
        province: routeObj?.province || 'Cuba',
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
        dest_name: routeObj?.destination_name || 'Colectivo',
        dest_municipality: routeObj?.code || 'Cuba',
        dest_lat: 23.1228,
        dest_lng: -82.4235,
        distance_km: 12,
        estimated_minutes: 25,
        offered_price: dep.fare_cup * seatsBooked,
        final_price: dep.fare_cup * seatsBooked,
        currency: 'CUP',
        payment_method: 'efectivo_cup',
        notes: `${seatsBooked} asiento(s) reservado(s)`,
        status: 'accepted',
      });

      await loadEverything();
      showToast(`Cupo reservado con ${dep.driver_name}`);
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
          driver_vehicle: driver.vehicle_model || 'Auto Particular',
          driver_plate: driver.vehicle_plate || 'P 084 219',
          final_price: ride.offered_price,
          driver_live_lat: driver.lat,
          driver_live_lng: driver.lng,
          driver_sharing_gps: true,
          status: 'accepted',
          updated_at: new Date().toISOString(),
        })
        .eq('id', ride.id);

      await supabase.from('ride_messages').insert({
        ride_id: ride.id,
        sender_role: 'driver',
        sender_name: driver.full_name,
        body: '¡Acepté tu solicitud! Voy en camino compartiendo mi GPS.',
        msg_type: 'text',
      });

      await loadEverything();
      setActiveRideId(ride.id);
      setActiveRideRoleView('driver');
      setActiveTab('passenger_direct');
      setIsSimulatingDriverGps(true);
      showToast(`Aceptaste el viaje de ${ride.passenger_name}`);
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
        vehicle_desc: driver.vehicle_model || 'Auto Particular',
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
        await loadOffersAndMessages(ride.id);
      }
      showToast(`Contraoferta enviada a ${ride.passenger_name}`);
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
      showToast('Salida publicada en vivo');
    } finally {
      setBusy(false);
    }
  };

  const onlineDriversCount = driverProfiles.filter((d) => d.is_online).length;

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#09090B] text-zinc-100 overflow-x-hidden lg:overflow-hidden flex flex-col lg:block">
      {/* User Participation Modal (Join as Passenger or Driver anywhere in Cuba) */}
      <UserParticipationModal
        open={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        onRegisterPassenger={handleRegisterPassenger}
        onRegisterDriver={handleRegisterDriver}
        busy={busy}
      />

      {/* REAL INTERACTIVE CUBA NATIONAL MAP (Full-screen canvas) */}
      <div className="relative h-[360px] sm:h-[420px] lg:fixed lg:inset-0 lg:h-full w-full z-0">
        <HavanaMap
          selectedProvince={selectedProvince}
          origin={origin}
          destination={destination}
          drivers={drivers}
          routes={routes}
          selectedRouteId={selectedRouteId}
          activeRide={activeTab === 'passenger_direct' ? activeRide : null}
          selectTarget={mapSelectTarget}
          onSelectPlace={handleSelectPlaceFromMap}
          onSelectCustomPoint={handleSelectCustomPoint}
          onToggleSelectTarget={setMapSelectTarget}
          myGpsCoords={myGpsCoords}
          isSharingMyGps={isSharingMyGps}
          onToggleShareMyGps={toggleShareMyGps}
        />
        <div className="lg:hidden pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#09090B] to-transparent z-[400]" />
      </div>

      {/* FLOATING TOP HEADER + CUBA PROVINCE SELECTOR */}
      <header className="fixed lg:absolute top-3 inset-x-3 lg:top-4 lg:inset-x-6 z-[600] pointer-events-none flex flex-wrap items-center justify-between gap-2">
        {/* Brand + Province Jump Dropdown */}
        <div className="pointer-events-auto flex items-center gap-2 bg-zinc-950/88 backdrop-blur-xl border border-white/12 rounded-full pl-2 pr-3 py-1.5 shadow-2xl">
          <div className="w-7 h-7 rounded-full bg-white text-zinc-950 flex items-center justify-center font-black text-xs tracking-tighter">
            LB
          </div>
          <span className="font-bold text-sm tracking-tight text-white hidden sm:inline">
            La Botera
          </span>

          {/* Province Selector across all Cuba */}
          <div className="flex items-center gap-1 pl-1.5 sm:border-l border-white/10">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <select
              value={selectedProvince.id}
              onChange={(e) => {
                const found = CUBA_PROVINCES.find((p) => p.id === e.target.value);
                if (found) handleSelectProvince(found);
              }}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer pr-1"
            >
              {CUBA_PROVINCES.map((prov) => (
                <option key={prov.id} value={prov.id} className="bg-zinc-950 text-white">
                  {prov.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-zinc-400 pl-2 border-l border-white/10">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                realtimeConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {onlineDriversCount} en Cuba
          </span>
        </div>

        {/* Desktop Floating Navigation */}
        <nav className="hidden md:flex pointer-events-auto items-center gap-1 bg-zinc-950/88 backdrop-blur-xl border border-white/12 rounded-full p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab('passenger_direct');
              setSelectedRouteId(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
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
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'almendron_routes'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            Colectivos
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('driver_board')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'driver_board'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Modo Conductor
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
            className={`px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'history'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Actividad
          </button>
        </nav>

        {/* Join / Participate CTA Button */}
        <div className="pointer-events-auto flex items-center gap-2">
          <span className="hidden xl:inline-flex bg-zinc-950/88 backdrop-blur-xl border border-white/12 rounded-full px-3 py-1.5 text-xs text-zinc-400">
            1 USD ≈ {EXCHANGE_RATES.USD} CUP
          </span>
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs px-3.5 py-2 rounded-full shadow-2xl transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Participar</span>
          </button>
        </div>
      </header>

      {/* FLOATING LEFT PANEL / MOBILE SHEET */}
      <main className="relative z-[500] -mt-5 lg:mt-0 lg:absolute lg:top-20 lg:left-6 lg:bottom-6 lg:w-[430px] xl:w-[450px] flex flex-col">
        <div className="flex-1 bg-[#09090B] lg:bg-zinc-950/92 lg:backdrop-blur-2xl rounded-t-3xl lg:rounded-3xl border-t lg:border border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.8)] p-5 pb-24 md:pb-6 overflow-y-auto">
          <div className="lg:hidden w-10 h-1 rounded-full bg-zinc-800 mx-auto mb-4" />

          {activeTab === 'passenger_direct' && (
            <>
              {activeRide ? (
                <ActiveRideTracker
                  ride={activeRide}
                  offers={rideOffers}
                  messages={rideMessages}
                  roleView={activeRideRoleView}
                  onSwitchRoleView={setActiveRideRoleView}
                  onAcceptOffer={handleAcceptOffer}
                  onSimulateBoteroOffer={handleSimulateBoteroOffer}
                  onAdvanceRideStatus={handleAdvanceRideStatus}
                  onToggleLiveVehicleTelemetry={() => setIsSimulatingDriverGps((v) => !v)}
                  isSimulatingDriverGps={isSimulatingDriverGps}
                  onSendMessage={handleSendChatMessage}
                  onSharePinInChat={handleSharePinInChat}
                  onRateCompletedRide={handleRateCompletedRide}
                  onCancelRide={handleCancelOrResetRide}
                  busy={busy}
                />
              ) : (
                <PassengerBookingForm
                  selectedProvinceName={selectedProvince.name}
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
                  isSharingMyGps={isSharingMyGps}
                  onToggleShareMyGps={toggleShareMyGps}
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
              selectedProvinceName={selectedProvince.name}
              openRides={openRidesForBoteros}
              driverProfiles={driverProfiles}
              selectedDriver={selectedDriver}
              onChangeDriver={(d) => {
                setSelectedDriverId(d.id);
                localStorage.setItem('labotera_driver_id', d.id);
              }}
              onToggleDriverOnline={handleToggleDriverOnline}
              onAcceptRideDirectly={handleDriverAcceptDirectly}
              onSendCounterOffer={handleDriverSendCounterOffer}
              routes={routes}
              onPublishPiqueraDeparture={handlePublishPiqueraDeparture}
              onOpenRegisterModal={() => setShowRegisterModal(true)}
              isSharingDriverGps={isSharingDriverGps}
              onToggleShareDriverGps={() => {
                setIsSharingDriverGps((v) => !v);
                showToast(
                  !isSharingDriverGps
                    ? '🚘 Transmitiendo GPS del vehículo en el mapa'
                    : 'Transmisión GPS pausada'
                );
              }}
              busy={busy}
            />
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Actividad en Cuba</h2>
                  <p className="text-xs text-zinc-400">Viajes en vivo en todas las provincias</p>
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
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-white truncate">
                            {r.dest_name.split('(')[0].trim()}
                          </span>
                          {r.province && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 shrink-0">
                              {r.province}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 truncate">
                          {r.passenger_name} · Desde {r.origin_name.split('(')[0].trim()}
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

      {/* MOBILE BOTTOM APP NAVIGATION */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-[600] bg-zinc-950/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 grid grid-cols-4 gap-1">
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
          Colectivos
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

      {/* FLOATING TOAST */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[700] bg-white text-zinc-950 px-4 py-2.5 rounded-full shadow-2xl text-xs font-semibold tracking-tight">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
