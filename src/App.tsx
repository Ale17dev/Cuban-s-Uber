import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  fetchRealCubaRoadRoute,
  OsrmRouteResult,
  reverseGeocodeCubaPoint,
} from './lib/cubaRouting';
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
  Download,
  MapPin,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  ShieldCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';

type MainTab = 'passenger_direct' | 'almendron_routes' | 'driver_board' | 'history';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('passenger_direct');
  // Start zoomed into street level so roads, avenues, buildings & active boteros are immediately visible at Google-Maps clarity
  const [selectedProvince, setSelectedProvince] = useState<CubaProvinceMeta>(CUBA_PROVINCES[1]);

  // Low-Data Cubacel Mode + PWA Install Prompt
  const [lowDataMode, setLowDataMode] = useState<boolean>(
    () => localStorage.getItem('labotera_low_data') === '1'
  );
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Supabase Auth State
  const [authEmail, setAuthEmail] = useState<string | null>(null);

  // Live Exchange Rates synced from Supabase
  const [liveRates, setLiveRates] = useState<Record<CurrencyCode, number>>(EXCHANGE_RATES);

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

  // Modals & Views
  const [showRegisterModal, setShowRegisterModal] = useState<boolean>(false);
  const [activeRideRoleView, setActiveRideRoleView] = useState<UserRoleMode>('passenger');

  // Real-Time GPS State
  const [myGpsCoords, setMyGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isSharingMyGps, setIsSharingMyGps] = useState<boolean>(false);
  const [isSharingDriverGps, setIsSharingDriverGps] = useState<boolean>(false);
  const [isSimulatingDriverGps, setIsSimulatingDriverGps] = useState<boolean>(false);
  const gpsWatchIdRef = useRef<number | null>(null);

  // Booking Form State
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
  const [scheduledFor, setScheduledFor] = useState<string>(() => {
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [packageDescription, setPackageDescription] = useState<string>('');
  const [recipientName, setRecipientName] = useState<string>('');
  const [recipientPhone, setRecipientPhone] = useState<string>('+53 5 ');
  const [passengerName, setPassengerName] = useState<string>(
    () => localStorage.getItem('labotera_passenger_name') || 'Yanet Pérez'
  );
  const [passengerPhone, setPassengerPhone] = useState<string>(
    () => localStorage.getItem('labotera_passenger_phone') || '+53 5 904 6612'
  );
  const [notes, setNotes] = useState<string>('Comparto ubicación GPS en tiempo real 📍');

  // Exact OSRM Street Routing State (with Turn-by-Turn & Alternatives across all Cuba)
  const [osrmRoute, setOsrmRoute] = useState<OsrmRouteResult | null>(null);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  }, []);

  // Capture PWA Install Prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Load Supabase Auth Session
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setAuthEmail(data.session?.user?.email || null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthEmail(session?.user?.email || null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Fetch Exact Road Geometry, Turn-by-Turn & Alternatives via OSRM whenever Origin or Destination changes
  useEffect(() => {
    let cancelled = false;
    setSelectedRouteIndex(0);
    if (lowDataMode || origin.id === destination.id) {
      setOsrmRoute(null);
      return;
    }

    fetchRealCubaRoadRoute(origin.lat, origin.lng, destination.lat, destination.lng, lowDataMode).then(
      (res) => {
        if (!cancelled) setOsrmRoute(res);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [origin, destination, lowDataMode]);

  const activeOsrmChoice = useMemo(() => {
    if (!osrmRoute) return null;
    if (selectedRouteIndex === 0) {
      return {
        distanceKm: osrmRoute.distanceKm,
        durationMin: osrmRoute.durationMin,
        coordinates: osrmRoute.coordinates,
      };
    }
    const alt = osrmRoute.alternatives[selectedRouteIndex - 1];
    return alt || osrmRoute;
  }, [osrmRoute, selectedRouteIndex]);

  const alternativeGeometries = useMemo(() => {
    if (!osrmRoute) return [];
    const allChoices = [
      osrmRoute.coordinates,
      ...osrmRoute.alternatives.map((a) => a.coordinates),
    ];
    return allChoices.filter((_, idx) => idx !== selectedRouteIndex);
  }, [osrmRoute, selectedRouteIndex]);

  const fallbackDistKm = useMemo(
    () => calculateCubaDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng),
    [origin, destination]
  );

  const distanceKm = activeOsrmChoice ? activeOsrmChoice.distanceKm : fallbackDistKm;

  const { suggestedCup: baseSuggestedCup, etaMin: fallbackEta } = useMemo(
    () => suggestCubanFareCup(distanceKm, vehicleCategory, needsAc, hasLuggage),
    [distanceKm, vehicleCategory, needsAc, hasLuggage]
  );

  const suggestedCup =
    rideMode === 'encomienda'
      ? Math.max(250, Math.round((baseSuggestedCup * 0.45) / 50) * 50)
      : baseSuggestedCup;

  const etaMin = activeOsrmChoice ? activeOsrmChoice.durationMin : fallbackEta;

  useEffect(() => {
    setOfferedPrice(convertFromCup(suggestedCup, currency, liveRates));
  }, [suggestedCup, currency, liveRates]);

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

  // Load everything from Supabase + Handle `?track=<share_token>` URL for Family Live Tracking!
  const loadEverything = useCallback(async () => {
    const [profilesRes, routesRes, depRes, ridesRes, ratesRes] = await Promise.all([
      supabase.from('profiles').select('*').order('rating', { ascending: false }),
      supabase.from('almendron_routes').select('*').order('code', { ascending: true }),
      supabase.from('piquera_departures').select('*').order('departing_in_min', { ascending: true }),
      supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(45),
      supabase.from('exchange_rates_config').select('*').eq('id', 1).maybeSingle(),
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
    if (ridesRes.data) {
      const list = ridesRes.data as Ride[];
      setAllRides(list);

      // Check if opened via a family safety live-share link `?track=...`
      const params = new URLSearchParams(window.location.search);
      const trackParam = params.get('track');
      if (trackParam) {
        const matched = list.find((r) => r.share_token === trackParam || r.id === trackParam);
        if (matched) {
          setActiveRideId(matched.id);
          setActiveTab('passenger_direct');
        }
      }
    }
    if (ratesRes.data) {
      setLiveRates({
        CUP: 1,
        USD: Number(ratesRes.data.usd_cup) || 325,
        MLC: Number(ratesRes.data.mlc_cup) || 270,
      });
    }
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

  // Supabase Realtime Channel
  useEffect(() => {
    const channel = supabase
      .channel('labotera-cuba-full')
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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'exchange_rates_config' },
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

  // Real-Time Passenger GPS Sharing
  const toggleShareMyGps = useCallback(() => {
    if (isSharingMyGps) {
      if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      setIsSharingMyGps(false);
      showToast('Ubicación GPS pausada');
      return;
    }

    const pushCoords = async (lat: number, lng: number) => {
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
          const insideCuba =
            latitude >= 19.5 && latitude <= 23.5 && longitude >= -85.2 && longitude <= -74.0;
          const finalLat = insideCuba ? latitude : origin.lat + 0.0018;
          const finalLng = insideCuba ? longitude : origin.lng - 0.0018;

          setIsSharingMyGps(true);
          pushCoords(finalLat, finalLng);
          showToast('📍 Compartiendo ubicación GPS en tiempo real');

          gpsWatchIdRef.current = navigator.geolocation.watchPosition((upd) => {
            const uLat = insideCuba
              ? upd.coords.latitude
              : finalLat + (Math.random() - 0.5) * 0.0006;
            const uLng = insideCuba
              ? upd.coords.longitude
              : finalLng + (Math.random() - 0.5) * 0.0006;
            pushCoords(uLat, uLng);
          });
        },
        () => {
          const simLat = origin.lat + 0.0015;
          const simLng = origin.lng - 0.0015;
          setIsSharingMyGps(true);
          pushCoords(simLat, simLng);
          showToast('📍 Compartiendo ubicación GPS en el mapa');
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setIsSharingMyGps(true);
      pushCoords(origin.lat + 0.0015, origin.lng - 0.0015);
    }
  }, [isSharingMyGps, activeRideId, origin.lat, origin.lng, showToast]);

  // Driver Live GPS Broadcast
  useEffect(() => {
    if (!isSharingDriverGps || !selectedDriver) return;
    const interval = setInterval(async () => {
      const nextLat = selectedDriver.lat + (Math.random() - 0.45) * 0.002;
      const nextLng = selectedDriver.lng + (Math.random() - 0.45) * 0.002;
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

  // Vehicle Telemetry following actual OSRM road coordinates if available!
  useEffect(() => {
    if (!isSimulatingDriverGps || !activeRide) return;

    const roadCoords = Array.isArray(activeRide.route_geometry)
      ? activeRide.route_geometry
      : null;

    let step = 0;
    const totalSteps = 20;

    const timer = setInterval(async () => {
      step += 1;
      const t = Math.min(1, step / totalSteps);

      let curLat: number;
      let curLng: number;

      if (activeRide.status === 'in_progress' && roadCoords && roadCoords.length > 2) {
        const idx = Math.min(
          roadCoords.length - 1,
          Math.floor(t * (roadCoords.length - 1))
        );
        curLat = roadCoords[idx][0];
        curLng = roadCoords[idx][1];
      } else {
        const startLat = activeRide.driver_live_lat || activeRide.origin_lat - 0.008;
        const startLng = activeRide.driver_live_lng || activeRide.origin_lng - 0.008;
        const targetLat =
          activeRide.status === 'in_progress' ? activeRide.dest_lat : activeRide.origin_lat;
        const targetLng =
          activeRide.status === 'in_progress' ? activeRide.dest_lng : activeRide.origin_lng;
        curLat = startLat + (targetLat - startLat) * t;
        curLng = startLng + (targetLng - startLng) * t;
      }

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
    }, 2000);

    return () => clearInterval(timer);
  }, [isSimulatingDriverGps, activeRide]);

  const handleSelectCustomPoint = async (
    lat: number,
    lng: number,
    adminLabel?: { municipality: string; province: string }
  ) => {
    let closestProv = adminLabel?.province || 'Cuba';
    if (!adminLabel) {
      let minDist = Infinity;
      for (const p of CUBA_PROVINCES) {
        if (p.id === 'all-cuba') continue;
        const d = Math.hypot(p.centerLat - lat, p.centerLng - lng);
        if (d < minDist) {
          minDist = d;
          closestProv = p.name;
        }
      }
    }

    const muniName = adminLabel?.municipality || closestProv;
    const displayLabel =
      muniName !== closestProv ? `${muniName}, ${closestProv}` : closestProv;

    const targetRole = mapSelectTarget;
    const baseId = `custom-${lat.toFixed(5)}-${lng.toFixed(5)}`;

    const initialPlace: CubaPlace = {
      id: baseId,
      name: `${displayLabel} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      shortName: muniName,
      municipality: muniName,
      province: closestProv,
      lat,
      lng,
      landmarkTag: 'DPA Cuba',
    };

    if (targetRole === 'origin') {
      setOrigin(initialPlace);
      setMapSelectTarget('destination');
      showToast(`Buscando calle exacta en ${displayLabel}…`);
    } else {
      setDestination(initialPlace);
      showToast(`Buscando calle exacta en ${displayLabel}…`);
    }

    // Reverse-geocode exact street / avenue name in ANY Cuban province (like Google Maps!)
    const rev = await reverseGeocodeCubaPoint(lat, lng, lowDataMode);
    if (rev) {
      const resolvedMuni = adminLabel?.municipality || rev.municipality || muniName;
      const resolvedProv = adminLabel?.province || rev.province || closestProv;
      const enriched: CubaPlace = {
        id: `${baseId}-osm`,
        name: `${rev.streetLabel} (${resolvedMuni})`,
        shortName: `${rev.streetLabel} · ${resolvedMuni}`,
        municipality: resolvedMuni,
        province: resolvedProv,
        lat,
        lng,
        landmarkTag: 'Calle exacta',
      };
      if (targetRole === 'origin') setOrigin(enriched);
      else setDestination(enriched);
      showToast(
        `${targetRole === 'origin' ? 'Salida' : 'Destino'}: ${rev.streetLabel} (${resolvedMuni})`
      );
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
    const converted = convertCurrency(offeredPrice, currency, newCurr, liveRates);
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
      const converted = convertCurrency(
        offeredPrice,
        currency,
        meta.defaultCurrency,
        liveRates
      );
      setCurrency(meta.defaultCurrency);
      setOfferedPrice(converted);
    }
  };

  const handleToggleLowDataMode = () => {
    const next = !lowDataMode;
    setLowDataMode(next);
    localStorage.setItem('labotera_low_data', next ? '1' : '0');
    showToast(
      next
        ? '📶 Modo Ahorro de Datos Cubacel activado (mapa ligero 0 MB)'
        : 'Mapa completo de calles y rutas activado'
    );
  };

  const handleInstallPwa = async () => {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      setDeferredInstallPrompt(null);
    } else {
      showToast('En tu móvil pulsa Compartir / Menú → "Añadir a pantalla de inicio"');
    }
  };

  const handleRegisterPassenger = async (info: {
    fullName: string;
    phone: string;
    province: string;
    email?: string;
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
        email: info.email || null,
        role: 'passenger',
        is_verified: true,
        province: info.province,
        municipality: info.province,
        is_online: true,
      });

      const foundProv = CUBA_PROVINCES.find((p) => p.name === info.province);
      if (foundProv) handleSelectProvince(foundProv);

      showToast(`Perfil activo: ${info.fullName}`);
    } finally {
      setBusy(false);
    }
  };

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
    licenseNumber: string;
    transfermovilCardCup: string;
    vehiclePhotoUrl: string | null;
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
          vehicle_color: 'Verificado',
          has_ac: info.hasAc,
          is_verified: true,
          license_number: info.licenseNumber,
          transfermovil_card_cup: info.transfermovilCardCup,
          vehicle_photo_url: info.vehiclePhotoUrl,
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
      showToast(`✅ Conductor Verificado activo en ${info.province}`);
    } finally {
      setBusy(false);
    }
  };

  // Submit Ride / Scheduled Trip / Encomienda with Real Road Geometry
  const handleSubmitRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (origin.id === destination.id) return;
    setBusy(true);
    try {
      const chosenCoords = activeOsrmChoice?.coordinates || null;
      const sampledGeometry =
        chosenCoords && chosenCoords.length > 80
          ? chosenCoords.filter(
              (_, i) =>
                i % Math.ceil(chosenCoords.length / 80) === 0 ||
                i === chosenCoords.length - 1
            )
          : chosenCoords;

      const { data, error } = await supabase
        .from('rides')
        .insert({
          passenger_name: passengerName.trim() || 'Pasajero',
          passenger_phone: passengerPhone.trim() || '+53 5 000 0000',
          province: origin.province,
          ride_mode: rideMode,
          vehicle_category: vehicleCategory,
          seats_requested:
            rideMode === 'mensajeria' || rideMode === 'encomienda' ? 1 : seats,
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
          is_scheduled: rideMode === 'programado',
          scheduled_for:
            rideMode === 'programado' && scheduledFor
              ? new Date(scheduledFor).toISOString()
              : null,
          package_description:
            rideMode === 'encomienda' || rideMode === 'mensajeria'
              ? packageDescription.trim() || 'Paquete ligero'
              : null,
          recipient_name:
            rideMode === 'encomienda' || rideMode === 'mensajeria'
              ? recipientName.trim() || null
              : null,
          recipient_phone:
            rideMode === 'encomienda' || rideMode === 'mensajeria'
              ? recipientPhone.trim() || null
              : null,
          route_geometry: sampledGeometry,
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
        showToast(
          rideMode === 'programado'
            ? '📅 Reserva programada publicada'
            : rideMode === 'encomienda'
            ? '📦 Encomienda publicada con seguimiento GPS'
            : `Solicitud activa en ${origin.province}`
        );
      }
    } catch (err) {
      console.error(err);
      showToast('Error al conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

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

      await supabase.from('ride_offers').insert({
        ride_id: activeRide.id,
        driver_id: matching.id,
        driver_name: matching.full_name,
        driver_nickname: matching.nickname,
        driver_rating: matching.rating,
        vehicle_type: matching.vehicle_type || activeRide.vehicle_category,
        vehicle_desc: matching.vehicle_model || 'Auto Verificado',
        vehicle_plate: matching.vehicle_plate || 'P 084 219',
        has_ac: matching.has_ac,
        amount: offerAmount,
        currency: activeRide.currency,
        eta_minutes: Math.floor(Math.random() * 5) + 2,
        message: 'Conductor verificado con GPS y QR Transfermóvil listo.',
        status: 'pending',
      });

      await supabase
        .from('rides')
        .update({ status: 'negotiating', updated_at: new Date().toISOString() })
        .eq('id', activeRide.id);

      await Promise.all([loadOffersAndMessages(activeRide.id), loadEverything()]);
      showToast(`Oferta recibida de ${matching.full_name}`);
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async (offer: RideOffer) => {
    if (!activeRide) return;
    setBusy(true);
    try {
      const matchedDrv = driverProfiles.find((d) => d.id === offer.driver_id);
      const driverCard =
        matchedDrv?.transfermovil_card_cup || '9225 9598 7410 3328';

      await supabase.from('ride_offers').update({ status: 'accepted' }).eq('id', offer.id);
      await supabase
        .from('rides')
        .update({
          driver_id: offer.driver_id,
          driver_name: offer.driver_name,
          driver_vehicle: offer.vehicle_desc,
          driver_plate: offer.vehicle_plate,
          driver_transfermovil_card: driverCard,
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
        body: '¡Confirmado! Voy en camino compartiendo mi ubicación GPS en vivo.',
        msg_type: 'text',
      });

      await Promise.all([loadEverything(), loadOffersAndMessages(activeRide.id)]);
      setIsSimulatingDriverGps(true);
      showToast(`Conductor ${offer.driver_name} asignado`);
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

      // Increment driver trips_count when completed
      if (nextStatus === 'completed' && activeRide.driver_id) {
        const drv = driverProfiles.find((d) => d.id === activeRide.driver_id);
        if (drv) {
          await supabase
            .from('profiles')
            .update({ trips_count: (drv.trips_count || 0) + 1 })
            .eq('id', drv.id);
        }
      }

      await loadEverything();
      if (nextStatus === 'in_progress') setIsSimulatingDriverGps(true);
      if (nextStatus === 'completed') {
        setIsSimulatingDriverGps(false);
        showToast('🎉 Viaje finalizado y acreditado en la billetera del chofer');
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
        ? '📍 Pin GPS exacto del pasajero actualizado'
        : '🚘 Pin GPS en vivo del vehículo actualizado',
      msg_type: 'location_pin',
      lat,
      lng,
    });

    await supabase
      .from('rides')
      .update(
        isPass
          ? {
              passenger_live_lat: lat,
              passenger_live_lng: lng,
              passenger_sharing_gps: true,
            }
          : {
              driver_live_lat: lat,
              driver_live_lng: lng,
              driver_sharing_gps: true,
            }
      )
      .eq('id', activeRide.id);

    await Promise.all([loadOffersAndMessages(activeRide.id), loadEverything()]);
    showToast('📍 Ubicación enviada al chat');
  };

  const handleRateCompletedRide = async (stars: number) => {
    if (!activeRide) return;
    await supabase
      .from('rides')
      .update({ passenger_rating: stars })
      .eq('id', activeRide.id);
    await loadEverything();
    showToast(`Calificaste con ${stars} ★`);
  };

  const handleCancelOrResetRide = async () => {
    // Clean `?track=` URL param if present
    if (window.location.search.includes('track=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }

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

  const handleUpdateDriverCard = async (driver: Profile, newCardCup: string) => {
    setBusy(true);
    try {
      await supabase
        .from('profiles')
        .update({ transfermovil_card_cup: newCardCup.trim() })
        .eq('id', driver.id);
      await loadEverything();
      showToast('💳 Tarjeta y QR Transfermóvil actualizados');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateExchangeRates = async (usdCup: number, mlcCup: number) => {
    if (!usdCup || !mlcCup) return;
    setBusy(true);
    try {
      await supabase
        .from('exchange_rates_config')
        .upsert({
          id: 1,
          usd_cup: usdCup,
          mlc_cup: mlcCup,
          updated_at: new Date().toISOString(),
        });
      await loadEverything();
      showToast(`💱 Tasa actualizada: 1 USD = ${usdCup} CUP`);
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
          driver_transfermovil_card:
            driver.transfermovil_card_cup || '9225 9598 7410 3328',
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
        body: '¡Solicitud aceptada! Voy en camino compartiendo mi GPS.',
        msg_type: 'text',
      });

      await loadEverything();
      setActiveRideId(ride.id);
      setActiveRideRoleView('driver');
      setActiveTab('passenger_direct');
      setIsSimulatingDriverGps(true);
      showToast(`Aceptaste la carrera de ${ride.passenger_name}`);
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
      showToast('Salida colectiva publicada');
    } finally {
      setBusy(false);
    }
  };

  const onlineDriversCount = driverProfiles.filter((d) => d.is_online).length;

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#131110] text-[#FAF7F2] overflow-x-hidden lg:overflow-hidden flex flex-col lg:block">
      <UserParticipationModal
        open={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        authEmail={authEmail}
        onAuthSuccess={(em) => {
          setAuthEmail(em);
          showToast(`Sesión iniciada: ${em}`);
        }}
        onSignOut={async () => {
          await supabase.auth.signOut();
          setAuthEmail(null);
          showToast('Sesión cerrada');
        }}
        onRegisterPassenger={handleRegisterPassenger}
        onRegisterDriver={handleRegisterDriver}
        busy={busy}
      />

      {/* REAL INTERACTIVE CUBA MAP */}
      <div className="relative h-[390px] sm:h-[440px] lg:fixed lg:inset-0 lg:h-screen w-full z-0">
        <HavanaMap
          selectedProvince={selectedProvince}
          origin={origin}
          destination={destination}
          drivers={drivers}
          routes={routes}
          selectedRouteId={selectedRouteId}
          activeRide={activeTab === 'passenger_direct' ? activeRide : null}
          realRoadGeometry={activeOsrmChoice?.coordinates || null}
          alternativeGeometries={alternativeGeometries}
          lowDataMode={lowDataMode}
          selectTarget={mapSelectTarget}
          onSelectPlace={handleSelectPlaceFromMap}
          onSelectCustomPoint={handleSelectCustomPoint}
          onToggleSelectTarget={setMapSelectTarget}
          onSelectProvinceByName={(provinceName) => {
            const found = CUBA_PROVINCES.find((p) => p.name === provinceName);
            if (found) handleSelectProvince(found);
          }}
          myGpsCoords={myGpsCoords}
          isSharingMyGps={isSharingMyGps}
          onToggleShareMyGps={toggleShareMyGps}
        />
        <div className="lg:hidden pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#131110] to-transparent z-[400]" />
      </div>

      {/* FLOATING CUBAN CULTURAL TOP HEADER */}
      <header className="fixed lg:absolute top-3 inset-x-3 lg:top-4 lg:inset-x-6 z-[600] pointer-events-none flex flex-wrap items-center justify-between gap-2">
        {/* Cuban Brand Badge + Province Selector */}
        <div className="pointer-events-auto flex items-center gap-2 bg-[#171412]/94 backdrop-blur-xl border border-amber-400/25 rounded-full pl-2 pr-3.5 py-1.5 shadow-2xl">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-stone-950 flex items-center justify-center font-black text-sm shadow">
            🇨🇺
          </div>
          <div className="hidden sm:block leading-tight">
            <span className="font-extrabold text-sm tracking-tight text-[#FAF7F2] block">
              La Botera
            </span>
          </div>

          <div className="flex items-center gap-1 pl-2 sm:border-l border-white/12">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <select
              value={selectedProvince.id}
              onChange={(e) => {
                const found = CUBA_PROVINCES.find((p) => p.id === e.target.value);
                if (found) handleSelectProvince(found);
              }}
              className="bg-transparent text-xs font-bold text-[#FAF7F2] focus:outline-none cursor-pointer pr-1"
            >
              {CUBA_PROVINCES.map((prov) => (
                <option key={prov.id} value={prov.id} className="bg-[#171412] text-white">
                  {prov.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-amber-200/80 pl-2 border-l border-white/12 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                realtimeConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {onlineDriversCount} boteros en línea
          </span>
        </div>

        {/* Desktop Cultural Navigation */}
        <nav className="hidden md:flex pointer-events-auto items-center gap-1 bg-[#171412]/94 backdrop-blur-xl border border-amber-400/20 rounded-full p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab('passenger_direct');
              setSelectedRouteId(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'passenger_direct'
                ? 'bg-amber-400 text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            Pedir Máquina
            {activeRide &&
              activeRide.status !== 'completed' &&
              activeRide.status !== 'cancelled' && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('almendron_routes')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'almendron_routes'
                ? 'bg-amber-400 text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            Piqueras y Rutas
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('driver_board')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'driver_board'
                ? 'bg-amber-400 text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Soy Chofer
            {openRidesForBoteros.length > 0 && (
              <span
                className={`px-1.5 rounded-full text-[10px] font-extrabold ${
                  activeTab === 'driver_board'
                    ? 'bg-stone-950 text-amber-300'
                    : 'bg-amber-400/20 text-amber-300'
                }`}
              >
                {openRidesForBoteros.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'history'
                ? 'bg-amber-400 text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Mis Viajes
          </button>
        </nav>

        {/* Right Controls: Low-Data Cubacel Mode + PWA Install + Auth/Verify */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <span className="hidden 2xl:inline-flex bg-[#171412]/94 backdrop-blur-xl border border-amber-400/20 rounded-full px-3 py-1.5 text-xs font-semibold text-amber-200">
            1 USD = {liveRates.USD} CUP
          </span>

          {/* Low-Data Mode Toggle */}
          <button
            type="button"
            onClick={handleToggleLowDataMode}
            title="Modo Ahorro de Datos Cubacel"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold border backdrop-blur-xl transition cursor-pointer ${
              lowDataMode
                ? 'bg-amber-400 text-stone-950 border-amber-300'
                : 'bg-[#171412]/94 text-stone-200 border-white/15 hover:text-white'
            }`}
          >
            <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{lowDataMode ? 'Ahorro ON' : 'Datos'}</span>
          </button>

          {/* Install PWA App */}
          <button
            type="button"
            onClick={handleInstallPwa}
            title="Instalar App La Botera en tu móvil"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold bg-[#171412]/94 hover:bg-stone-900 text-stone-100 border border-white/15 backdrop-blur-xl transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden lg:inline">Instalar</span>
          </button>

          {/* Auth / Participate */}
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs px-3.5 py-2 rounded-full shadow-2xl transition cursor-pointer"
          >
            {authEmail ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-stone-950" />
                <span>Mi Cuenta</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Entrar</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* FLOATING LEFT PANEL / MOBILE SHEET WITH CUBAN ACCENT STRIPE */}
      <main className="relative z-[500] -mt-5 lg:mt-0 lg:absolute lg:top-20 lg:left-6 lg:bottom-6 lg:w-[440px] xl:w-[460px] flex flex-col">
        <div className="flex-1 bg-[#171412] lg:bg-[#171412]/95 lg:backdrop-blur-2xl rounded-t-3xl lg:rounded-3xl border-t lg:border border-amber-400/20 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col">
          {/* Subtle Cuban Cultural Top Accent Bar */}
          <div className="h-1.5 w-full cuba-accent-bar shrink-0" />

          <div className="flex-1 p-5 pb-24 md:pb-6 overflow-y-auto">
            <div className="lg:hidden w-10 h-1 rounded-full bg-stone-700 mx-auto mb-4" />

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
                  liveRates={liveRates}
                  distanceKm={distanceKm}
                  etaMin={etaMin}
                  hasExactRoadRoute={Boolean(activeOsrmChoice)}
                  routeSteps={osrmRoute?.steps || []}
                  routeAlternativesCount={osrmRoute?.alternatives?.length || 0}
                  selectedRouteIndex={selectedRouteIndex}
                  onSelectRouteIndex={setSelectedRouteIndex}
                  needsAc={needsAc}
                  onToggleNeedsAc={() => setNeedsAc((v) => !v)}
                  hasLuggage={hasLuggage}
                  onToggleHasLuggage={() => setHasLuggage((v) => !v)}
                  scheduledFor={scheduledFor}
                  onChangeScheduledFor={setScheduledFor}
                  packageDescription={packageDescription}
                  onChangePackageDescription={setPackageDescription}
                  recipientName={recipientName}
                  onChangeRecipientName={setRecipientName}
                  recipientPhone={recipientPhone}
                  onChangeRecipientPhone={setRecipientPhone}
                  passengerName={passengerName}
                  onChangePassengerName={setPassengerName}
                  passengerPhone={passengerPhone}
                  onChangePassengerPhone={setPassengerPhone}
                  notes={notes}
                  onChangeNotes={setNotes}
                  isSharingMyGps={isSharingMyGps}
                  onToggleShareMyGps={toggleShareMyGps}
                  lowDataMode={lowDataMode}
                  onSubmitRide={handleSubmitRide}
                  busy={busy}
                />
              )}
            </>
          )}

          {activeTab === 'almendron_routes' && (
            <AlmendronRoutesView
              selectedProvinceName={selectedProvince.name}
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
              allRides={allRides}
              driverProfiles={driverProfiles}
              selectedDriver={selectedDriver}
              onChangeDriver={(d) => {
                setSelectedDriverId(d.id);
                localStorage.setItem('labotera_driver_id', d.id);
              }}
              onToggleDriverOnline={handleToggleDriverOnline}
              onUpdateDriverCard={handleUpdateDriverCard}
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
                    ? '🚘 Transmitiendo GPS en el mapa'
                    : 'Transmisión GPS pausada'
                );
              }}
              liveRates={liveRates}
              onUpdateExchangeRates={handleUpdateExchangeRates}
              busy={busy}
            />
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">Actividad Nacional</h2>
                  <p className="text-xs text-zinc-400">
                    Viajes, reservas programadas y encomiendas
                  </p>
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
                      <VehicleIllustration
                        category={r.vehicle_category}
                        className="w-11 h-7 shrink-0"
                      />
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
                          {r.passenger_name} · {r.ride_mode.toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-amber-300">
                        {formatCubanPrice(r.final_price ?? r.offered_price, r.currency)}
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                        {r.status}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          </div>
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-[600] bg-[#171412]/96 backdrop-blur-xl border-t border-amber-400/20 px-2 py-2 grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('passenger_direct');
            setSelectedRouteId(null);
          }}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'passenger_direct' ? 'text-amber-400' : 'text-stone-400'
          }`}
        >
          <Navigation className="w-4 h-4 mb-0.5" />
          Pedir
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('almendron_routes')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'almendron_routes' ? 'text-amber-400' : 'text-stone-400'
          }`}
        >
          <RouteIcon className="w-4 h-4 mb-0.5" />
          Piqueras
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('driver_board')}
          className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'driver_board' ? 'text-amber-400' : 'text-stone-400'
          }`}
        >
          <Compass className="w-4 h-4 mb-0.5" />
          Soy Chofer
          {openRidesForBoteros.length > 0 && (
            <span className="absolute top-1 right-5 w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'history' ? 'text-amber-400' : 'text-stone-400'
          }`}
        >
          <Clock className="w-4 h-4 mb-0.5" />
          Mis Viajes
        </button>
      </nav>

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[700] bg-amber-400 text-stone-950 px-4 py-2.5 rounded-full shadow-2xl text-xs font-extrabold tracking-tight">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
