import {
  CubaPlace,
  CubaProvinceMeta,
  CurrencyCode,
  PaymentMethod,
  VehicleCategory,
} from '../types/cubanUber';

export const EXCHANGE_RATES: Record<CurrencyCode, number> = {
  CUP: 1,
  USD: 325,
  MLC: 270,
};

export function convertFromCup(
  amountCup: number,
  targetCurrency: CurrencyCode,
  rates: Record<CurrencyCode, number> = EXCHANGE_RATES
): number {
  if (targetCurrency === 'CUP') {
    return Math.round(amountCup / 50) * 50;
  }
  const raw = amountCup / (rates[targetCurrency] || EXCHANGE_RATES[targetCurrency]);
  return Math.max(1, Math.round(raw * 2) / 2);
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: Record<CurrencyCode, number> = EXCHANGE_RATES
): number {
  if (from === to) return amount;
  const inCup = amount * (rates[from] || EXCHANGE_RATES[from]);
  return convertFromCup(inCup, to, rates);
}

export function formatCubanPrice(amount: number, currency: CurrencyCode): string {
  if (currency === 'CUP') {
    return `${Math.round(amount).toLocaleString('es-CU')} CUP`;
  }
  return `$${Number(amount).toFixed(amount % 1 === 0 ? 0 : 2)} ${currency}`;
}

// All 15 Cuban Provinces + Isla de la Juventud + Full Island Overview
export const CUBA_PROVINCES: CubaProvinceMeta[] = [
  {
    id: 'all-cuba',
    name: 'Toda Cuba',
    shortLabel: '🇨🇺 Toda Cuba',
    centerLat: 21.65,
    centerLng: -79.45,
    zoom: 7,
    region: 'Nacional',
  },
  {
    id: 'la-habana',
    name: 'La Habana',
    shortLabel: 'La Habana',
    centerLat: 23.133,
    centerLng: -82.383,
    zoom: 13,
    region: 'Occidente',
  },
  {
    id: 'matanzas',
    name: 'Matanzas',
    shortLabel: 'Matanzas / Varadero',
    centerLat: 23.105,
    centerLng: -81.415,
    zoom: 11,
    region: 'Occidente',
  },
  {
    id: 'pinar-del-rio',
    name: 'Pinar del Río',
    shortLabel: 'Pinar / Viñales',
    centerLat: 22.52,
    centerLng: -83.70,
    zoom: 11,
    region: 'Occidente',
  },
  {
    id: 'artemisa',
    name: 'Artemisa',
    shortLabel: 'Artemisa',
    centerLat: 22.8135,
    centerLng: -82.7619,
    zoom: 12,
    region: 'Occidente',
  },
  {
    id: 'mayabeque',
    name: 'Mayabeque',
    shortLabel: 'Mayabeque',
    centerLat: 22.9614,
    centerLng: -82.1511,
    zoom: 12,
    region: 'Occidente',
  },
  {
    id: 'villa-clara',
    name: 'Villa Clara',
    shortLabel: 'Santa Clara',
    centerLat: 22.4069,
    centerLng: -79.9647,
    zoom: 13,
    region: 'Centro',
  },
  {
    id: 'cienfuegos',
    name: 'Cienfuegos',
    shortLabel: 'Cienfuegos',
    centerLat: 22.1456,
    centerLng: -80.4364,
    zoom: 13,
    region: 'Centro',
  },
  {
    id: 'sancti-spiritus',
    name: 'Sancti Spíritus',
    shortLabel: 'Trinidad / S. Spíritus',
    centerLat: 21.8022,
    centerLng: -79.9844,
    zoom: 12,
    region: 'Centro',
  },
  {
    id: 'ciego-de-avila',
    name: 'Ciego de Ávila',
    shortLabel: 'Ciego / Cayo Coco',
    centerLat: 21.8400,
    centerLng: -78.7619,
    zoom: 12,
    region: 'Centro',
  },
  {
    id: 'camaguey',
    name: 'Camagüey',
    shortLabel: 'Camagüey',
    centerLat: 21.3808,
    centerLng: -77.9169,
    zoom: 13,
    region: 'Centro',
  },
  {
    id: 'las-tunas',
    name: 'Las Tunas',
    shortLabel: 'Las Tunas',
    centerLat: 20.9617,
    centerLng: -76.9511,
    zoom: 13,
    region: 'Oriente',
  },
  {
    id: 'holguin',
    name: 'Holguín',
    shortLabel: 'Holguín / Guardalavaca',
    centerLat: 20.8872,
    centerLng: -76.2631,
    zoom: 13,
    region: 'Oriente',
  },
  {
    id: 'granma',
    name: 'Granma',
    shortLabel: 'Bayamo / Manzanillo',
    centerLat: 20.3742,
    centerLng: -76.6436,
    zoom: 13,
    region: 'Oriente',
  },
  {
    id: 'santiago-de-cuba',
    name: 'Santiago de Cuba',
    shortLabel: 'Santiago de Cuba',
    centerLat: 20.0217,
    centerLng: -75.8294,
    zoom: 13,
    region: 'Oriente',
  },
  {
    id: 'guantanamo',
    name: 'Guantánamo',
    shortLabel: 'Guantánamo / Baracoa',
    centerLat: 20.1444,
    centerLng: -75.2092,
    zoom: 12,
    region: 'Oriente',
  },
  {
    id: 'isla-juventud',
    name: 'Isla de la Juventud',
    shortLabel: 'Nueva Gerona',
    centerLat: 21.8867,
    centerLng: -82.8056,
    zoom: 12,
    region: 'Especial',
  },
];

export interface VehicleOptionMeta {
  id: VehicleCategory;
  name: string;
  cubanSlang: string;
  description: string;
  maxSeats: number;
  baseCup: number;
  perKmCup: number;
  speedKmh: number;
  badge: string;
  accentColor: string;
}

export const VEHICLE_CATEGORIES: VehicleOptionMeta[] = [
  {
    id: 'motorina',
    name: 'Motorina / Moto',
    cubanSlang: 'Rápida y económica',
    description: 'Moto eléctrica o combustión para 1 pasajero o envío rápido.',
    maxSeats: 1,
    baseCup: 250,
    perKmCup: 90,
    speedKmh: 40,
    badge: '1 pax · Express',
    accentColor: '#38BDF8',
  },
  {
    id: 'bicitaxi',
    name: 'Bicitaxi Urbano',
    cubanSlang: 'Tramos de centro',
    description: 'Perfecto para cascos históricos y distancias cortas.',
    maxSeats: 2,
    baseCup: 300,
    perKmCup: 125,
    speedKmh: 15,
    badge: '2 pax · Corto',
    accentColor: '#10B981',
  },
  {
    id: 'almendron',
    name: 'Almendrón / Clásico',
    cubanSlang: 'Hasta 5 plazas',
    description: 'Auto clásico amplio para ciudad o viajes interprovinciales.',
    maxSeats: 5,
    baseCup: 450,
    perKmCup: 145,
    speedKmh: 55,
    badge: '5 pax · Clásico',
    accentColor: '#E11D48',
  },
  {
    id: 'cocotaxi',
    name: 'CocoTaxi / Triciclo',
    cubanSlang: 'Panorámico 3 plazas',
    description: 'Triciclo motorizado ágil para paseos costeros y avenidas.',
    maxSeats: 3,
    baseCup: 450,
    perKmCup: 155,
    speedKmh: 36,
    badge: '3 pax · Brisa',
    accentColor: '#FACC15',
  },
  {
    id: 'moderno',
    name: 'Confort con Aire',
    cubanSlang: 'Climatizado A/C',
    description: 'Sedán moderno con aire acondicionado para ciudad o carretera.',
    maxSeats: 4,
    baseCup: 650,
    perKmCup: 195,
    speedKmh: 65,
    badge: '4 pax · A/C ❄️',
    accentColor: '#F4F4F5',
  },
];

export const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  defaultCurrency: CurrencyCode;
}[] = [
  { id: 'transfermovil', label: 'Transfermóvil QR', shortLabel: 'Transfermóvil', defaultCurrency: 'CUP' },
  { id: 'efectivo_cup', label: 'Efectivo CUP', shortLabel: 'Efectivo CUP', defaultCurrency: 'CUP' },
  { id: 'enzona', label: 'EnZona Digital', shortLabel: 'EnZona', defaultCurrency: 'CUP' },
  { id: 'efectivo_usd', label: 'Efectivo USD / EUR', shortLabel: 'USD Cash', defaultCurrency: 'USD' },
  { id: 'mlc', label: 'Tarjeta MLC', shortLabel: 'MLC', defaultCurrency: 'MLC' },
];

// Nationwide Landmarks, Terminals, Airports & Squares across all Cuba
export const CUBA_PLACES: CubaPlace[] = [
  // LA HABANA
  {
    id: 'hab-coppelia',
    name: '23 y L (Coppelia / La Rampa)',
    shortName: '23 y L · Vedado',
    municipality: 'Plaza de la Revolución',
    province: 'La Habana',
    lat: 23.1392,
    lng: -82.3822,
    landmarkTag: 'Centro del Vedado',
    popular: true,
  },
  {
    id: 'hab-capitolio',
    name: 'El Capitolio / Parque de la Fraternidad',
    shortName: 'Capitolio · Habana Vieja',
    municipality: 'Habana Vieja',
    province: 'La Habana',
    lat: 23.1352,
    lng: -82.3596,
    landmarkTag: 'Piquera Central',
    popular: true,
  },
  {
    id: 'hab-fac',
    name: 'Fábrica de Arte Cubano (26 y 11)',
    shortName: 'Fábrica de Arte (FAC)',
    municipality: 'Vedado',
    province: 'La Habana',
    lat: 23.1304,
    lng: -82.4084,
    landmarkTag: 'Puente de Hierro',
    popular: true,
  },
  {
    id: 'hab-miramar',
    name: '5ta Avenida y 42 (Miramar)',
    shortName: '5ta y 42 · Miramar',
    municipality: 'Playa',
    province: 'La Habana',
    lat: 23.1205,
    lng: -82.4265,
    landmarkTag: 'Miramar Trade Center',
  },
  {
    id: 'hab-aeropuerto',
    name: 'Aeropuerto Internacional José Martí (T3)',
    shortName: 'Aeropuerto Habana (HAV)',
    municipality: 'Boyeros',
    province: 'La Habana',
    lat: 22.9965,
    lng: -82.4071,
    landmarkTag: 'Terminal Internacional',
    popular: true,
  },
  {
    id: 'hab-alamar',
    name: 'Alamar Micro X (Habana del Este)',
    shortName: 'Alamar · Habana del Este',
    municipality: 'Habana del Este',
    province: 'La Habana',
    lat: 23.1645,
    lng: -82.2785,
    landmarkTag: 'Zona Este',
  },

  // MATANZAS & VARADERO
  {
    id: 'mtz-varadero-62',
    name: 'Calle 62 / Parque Josone (Varadero)',
    shortName: 'Varadero Calle 62',
    municipality: 'Cárdenas / Varadero',
    province: 'Matanzas',
    lat: 23.1536,
    lng: -81.2514,
    landmarkTag: 'Centro Varadero',
    popular: true,
  },
  {
    id: 'mtz-libertad',
    name: 'Parque de la Libertad / Teatro Sauto (Matanzas)',
    shortName: 'Parque Libertad · Matanzas',
    municipality: 'Matanzas',
    province: 'Matanzas',
    lat: 23.0411,
    lng: -81.5775,
    landmarkTag: 'Atenas de Cuba',
  },
  {
    id: 'mtz-vrad-airport',
    name: 'Aeropuerto Juan Gualberto Gómez (VRA)',
    shortName: 'Aeropuerto Varadero (VRA)',
    municipality: 'Matanzas',
    province: 'Matanzas',
    lat: 23.0344,
    lng: -81.4353,
    landmarkTag: 'Vuelos Varadero',
  },

  // PINAR DEL RÍO & VIÑALES
  {
    id: 'pri-vinales',
    name: 'Parque Central de Viñales',
    shortName: 'Centro de Viñales',
    municipality: 'Viñales',
    province: 'Pinar del Río',
    lat: 22.6169,
    lng: -83.7078,
    landmarkTag: 'Valle de los Mogotes',
    popular: true,
  },
  {
    id: 'pri-ciudad',
    name: 'Calle Martí y Teatro Milanés (Pinar del Río)',
    shortName: 'Centro Pinar del Río',
    municipality: 'Pinar del Río',
    province: 'Pinar del Río',
    lat: 22.4175,
    lng: -83.6981,
    landmarkTag: 'Capital Provincial',
  },

  // ARTEMISA & MAYABEQUE
  {
    id: 'art-soroa',
    name: 'Las Terrazas / Soroa (Sierra del Rosario)',
    shortName: 'Las Terrazas · Artemisa',
    municipality: 'Candelaria',
    province: 'Artemisa',
    lat: 22.8511,
    lng: -82.9655,
    landmarkTag: 'Reserva Biosfera',
  },
  {
    id: 'art-centro',
    name: 'Parque Libertad de Artemisa',
    shortName: 'Artemisa Centro',
    municipality: 'Artemisa',
    province: 'Artemisa',
    lat: 22.8135,
    lng: -82.7619,
    landmarkTag: 'Cabecera Provincial',
  },
  {
    id: 'may-sanjose',
    name: 'San José de las Lajas / UNAH',
    shortName: 'San José · Mayabeque',
    municipality: 'San José de las Lajas',
    province: 'Mayabeque',
    lat: 22.9614,
    lng: -82.1511,
    landmarkTag: 'Carretera Central',
  },
  {
    id: 'may-jibacoa',
    name: 'Playa Jibacoa (Santa Cruz del Norte)',
    shortName: 'Playa Jibacoa',
    municipality: 'Santa Cruz del Norte',
    province: 'Mayabeque',
    lat: 23.1469,
    lng: -81.8561,
    landmarkTag: 'Litoral Norte',
  },

  // VILLA CLARA, CIENFUEGOS & SANCTI SPÍRITUS
  {
    id: 'vcl-vidal',
    name: 'Parque Leoncio Vidal (Santa Clara)',
    shortName: 'Parque Vidal · Santa Clara',
    municipality: 'Santa Clara',
    province: 'Villa Clara',
    lat: 22.4069,
    lng: -79.9647,
    landmarkTag: 'Centro de Cuba',
    popular: true,
  },
  {
    id: 'vcl-che',
    name: 'Plaza Ernesto Che Guevara / Terminal Santa Clara',
    shortName: 'Plaza del Che · Santa Clara',
    municipality: 'Santa Clara',
    province: 'Villa Clara',
    lat: 22.4023,
    lng: -79.9798,
    landmarkTag: 'Monumento y Terminal',
  },
  {
    id: 'cfg-prado',
    name: 'Parque José Martí y Paseo del Prado (Cienfuegos)',
    shortName: 'Paseo del Prado · Cienfuegos',
    municipality: 'Cienfuegos',
    province: 'Cienfuegos',
    lat: 22.1456,
    lng: -80.4364,
    landmarkTag: 'La Perla del Sur',
    popular: true,
  },
  {
    id: 'cfg-puntagorda',
    name: 'Palacio de Valle / Punta Gorda (Cienfuegos)',
    shortName: 'Punta Gorda · Cienfuegos',
    municipality: 'Cienfuegos',
    province: 'Cienfuegos',
    lat: 22.1221,
    lng: -80.4514,
    landmarkTag: 'Malecón Cienfueguero',
  },
  {
    id: 'ssp-trinidad',
    name: 'Plaza Mayor de Trinidad',
    shortName: 'Trinidad Centro Histórico',
    municipality: 'Trinidad',
    province: 'Sancti Spíritus',
    lat: 21.8022,
    lng: -79.9844,
    landmarkTag: 'Ciudad Museo',
    popular: true,
  },
  {
    id: 'ssp-ancon',
    name: 'Playa Ancón (Península de Ancón)',
    shortName: 'Playa Ancón · Trinidad',
    municipality: 'Trinidad',
    province: 'Sancti Spíritus',
    lat: 21.7322,
    lng: -79.9964,
    landmarkTag: 'Mar Caribe',
  },

  // CIEGO DE ÁVILA, CAMAGÜEY & LAS TUNAS
  {
    id: 'cav-marti',
    name: 'Parque Martí de Ciego de Ávila',
    shortName: 'Ciego de Ávila Centro',
    municipality: 'Ciego de Ávila',
    province: 'Ciego de Ávila',
    lat: 21.8400,
    lng: -78.7619,
    landmarkTag: 'Bulevar Ciego',
  },
  {
    id: 'cav-cayococo',
    name: 'Pedraplén / Hoteles Cayo Coco',
    shortName: 'Cayo Coco · Jardines del Rey',
    municipality: 'Morón',
    province: 'Ciego de Ávila',
    lat: 22.5122,
    lng: -78.4050,
    landmarkTag: 'Polo Turístico',
  },
  {
    id: 'cmg-trabajadores',
    name: 'Plaza de los Trabajadores / Iglesia de la Merced (Camagüey)',
    shortName: 'Centro Camagüey',
    municipality: 'Camagüey',
    province: 'Camagüey',
    lat: 21.3808,
    lng: -77.9169,
    landmarkTag: 'Ciudad de los Tinajones',
    popular: true,
  },
  {
    id: 'cmg-casino',
    name: 'Casino Campestre / Terminal Camagüey',
    shortName: 'Casino Campestre · Camagüey',
    municipality: 'Camagüey',
    province: 'Camagüey',
    lat: 21.3741,
    lng: -77.9082,
    landmarkTag: 'Parque Urbano',
  },
  {
    id: 'ltu-maceo',
    name: 'Parque Vicente García (Las Tunas)',
    shortName: 'Parque Central · Las Tunas',
    municipality: 'Las Tunas',
    province: 'Las Tunas',
    lat: 20.9617,
    lng: -76.9511,
    landmarkTag: 'Balcón del Oriente',
  },

  // HOLGUÍN, GRANMA, SANTIAGO & GUANTÁNAMO
  {
    id: 'hol-calixto',
    name: 'Parque Calixto García / Loma de la Cruz (Holguín)',
    shortName: 'Parque Calixto García · Holguín',
    municipality: 'Holguín',
    province: 'Holguín',
    lat: 20.8872,
    lng: -76.2631,
    landmarkTag: 'Ciudad de los Parques',
    popular: true,
  },
  {
    id: 'hol-guardalavaca',
    name: 'Playa Guardalavaca (Banes, Holguín)',
    shortName: 'Playa Guardalavaca',
    municipality: 'Banes',
    province: 'Holguín',
    lat: 21.1244,
    lng: -75.8289,
    landmarkTag: 'Costa Norte Oriental',
  },
  {
    id: 'gra-bayamo',
    name: 'Plaza del Himno / Paseo Bayamés (Bayamo)',
    shortName: 'Bayamo Centro · Granma',
    municipality: 'Bayamo',
    province: 'Granma',
    lat: 20.3742,
    lng: -76.6436,
    landmarkTag: 'Cuna de la Nacionalidad',
  },
  {
    id: 'scu-cespedes',
    name: 'Parque Céspedes / Hotel Casa Granda (Santiago de Cuba)',
    shortName: 'Parque Céspedes · Santiago',
    municipality: 'Santiago de Cuba',
    province: 'Santiago de Cuba',
    lat: 20.0208,
    lng: -75.8293,
    landmarkTag: 'Corazón de Santiago',
    popular: true,
  },
  {
    id: 'scu-marte',
    name: 'Plaza de Marte y Calle Enramadas (Santiago)',
    shortName: 'Plaza de Marte · Santiago',
    municipality: 'Santiago de Cuba',
    province: 'Santiago de Cuba',
    lat: 20.0242,
    lng: -75.8214,
    landmarkTag: 'Piquera Principal Oriental',
  },
  {
    id: 'scu-maceo',
    name: 'Plaza de la Revolución Antonio Maceo / Terminal Santiago',
    shortName: 'Plaza Maceo · Santiago',
    municipality: 'Santiago de Cuba',
    province: 'Santiago de Cuba',
    lat: 20.0369,
    lng: -75.8188,
    landmarkTag: 'Entrada Autopista',
  },
  {
    id: 'gtm-centro',
    name: 'Parque José Martí de Guantánamo',
    shortName: 'Guantánamo Centro',
    municipality: 'Guantánamo',
    province: 'Guantánamo',
    lat: 20.1444,
    lng: -75.2092,
    landmarkTag: 'Extremo Oriental',
  },
  {
    id: 'gtm-baracoa',
    name: 'Malecón de Baracoa (Ciudad Primada)',
    shortName: 'Baracoa · Guantánamo',
    municipality: 'Baracoa',
    province: 'Guantánamo',
    lat: 20.3467,
    lng: -74.4958,
    landmarkTag: 'El Yunque y Malecón',
  },
  {
    id: 'ijv-gerona',
    name: 'Bulevar de Nueva Gerona / Ferry Batabanó',
    shortName: 'Nueva Gerona · Isla Juventud',
    municipality: 'Isla de la Juventud',
    province: 'Isla de la Juventud',
    lat: 21.8867,
    lng: -82.8056,
    landmarkTag: 'Municipio Especial',
  },
];

// Keep alias for smooth compatibility
export const HAVANA_PLACES = CUBA_PLACES;

export function calculateCubaDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const straight = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Road winding factor: 1.28x for urban/highway in Cuba
  return Math.max(0.6, Number((straight * 1.28).toFixed(1)));
}

export const calculateHavanaDistanceKm = calculateCubaDistanceKm;

export function suggestCubanFareCup(
  distanceKm: number,
  category: VehicleCategory,
  needsAc: boolean,
  hasLuggage: boolean
): { suggestedCup: number; minCup: number; etaMin: number } {
  const meta = VEHICLE_CATEGORIES.find((v) => v.id === category) || VEHICLE_CATEGORIES[2];

  // Long interprovincial trips use highway per-km scaling so 140km isn't overpriced linearly
  const effectivePerKm =
    distanceKm > 40 ? meta.perKmCup * 0.72 : meta.perKmCup;

  let raw = meta.baseCup + distanceKm * effectivePerKm;
  if (needsAc && category !== 'moderno') raw += 250;
  if (hasLuggage) raw += 200;

  const suggestedCup = Math.max(250, Math.round(raw / 50) * 50);
  const minCup = Math.max(200, Math.round((suggestedCup * 0.75) / 50) * 50);
  const speed = distanceKm > 35 ? Math.max(meta.speedKmh, 72) : meta.speedKmh;
  const etaMin = Math.max(4, Math.round((distanceKm / speed) * 60) + 3);

  return { suggestedCup, minCup, etaMin };
}

export const CUBAN_QUICK_NOTES = [
  'Comparto ubicación GPS en tiempo real 📍',
  'Pago por Transfermóvil al llegar 📱',
  'Llevo equipaje en el maletero 🧳',
  'Con aire acondicionado por favor ❄️',
];
