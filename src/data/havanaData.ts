import { CurrencyCode, HavanaPlace, PaymentMethod, VehicleCategory } from '../types/cubanUber';

// Informal reference rates in Cuba ("Tasa de la calle / El Toque referencial")
export const EXCHANGE_RATES: Record<CurrencyCode, number> = {
  CUP: 1,
  USD: 325, // 1 USD = 325 CUP referencial
  MLC: 270, // 1 MLC = 270 CUP referencial
};

export function convertFromCup(amountCup: number, targetCurrency: CurrencyCode): number {
  if (targetCurrency === 'CUP') {
    return Math.round(amountCup / 50) * 50; // redondeo cubano a billetes de 50/100 CUP
  }
  const raw = amountCup / EXCHANGE_RATES[targetCurrency];
  return Math.max(1, Math.round(raw * 2) / 2); // pasos de 0.50 USD / MLC
}

export function convertCurrency(amount: number, from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return amount;
  const inCup = amount * EXCHANGE_RATES[from];
  return convertFromCup(inCup, to);
}

export function formatCubanPrice(amount: number, currency: CurrencyCode): string {
  if (currency === 'CUP') {
    return `${Math.round(amount).toLocaleString('es-CU')} CUP`;
  }
  return `$${Number(amount).toFixed(amount % 1 === 0 ? 0 : 2)} ${currency}`;
}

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
  emoji: string;
}

export const VEHICLE_CATEGORIES: VehicleOptionMeta[] = [
  {
    id: 'motorina',
    name: 'Motorina Eléctrica',
    cubanSlang: 'Al vuelo sin trabazón',
    description: 'Moto eléctrica Mishozuki/Bucatti para 1 pasajero o mensajería rápida.',
    maxSeats: 1,
    baseCup: 250,
    perKmCup: 95,
    speedKmh: 38,
    badge: 'Más barata · Cero cola',
    accentColor: '#00B4D8',
    emoji: '🛵',
  },
  {
    id: 'bicitaxi',
    name: 'Bicitaxi Urbano',
    cubanSlang: 'Tramos cortos y barrio',
    description: 'Ideal en Habana Vieja, Centro Habana y Vedado con toldo y música.',
    maxSeats: 2,
    baseCup: 300,
    perKmCup: 130,
    speedKmh: 14,
    badge: 'Callejones · 1-3 km',
    accentColor: '#2A9D8F',
    emoji: '🛺',
  },
  {
    id: 'almendron',
    name: 'Almendrón Clásico',
    cubanSlang: 'La Máquina del 57',
    description: 'Chevy, Ford o Plymouth clásico. Amplio, ventilado y pura historia habanera.',
    maxSeats: 5,
    baseCup: 450,
    perKmCup: 150,
    speedKmh: 42,
    badge: 'Hasta 5 plazas · Clásico',
    accentColor: '#E63946',
    emoji: '🚘',
  },
  {
    id: 'cocotaxi',
    name: 'CocoTaxi Malecón',
    cubanSlang: 'Brisa marina 360°',
    description: 'Triciclo amarillo panorámico perfecto por el Malecón, Paseo y El Prado.',
    maxSeats: 3,
    baseCup: 500,
    perKmCup: 170,
    speedKmh: 34,
    badge: 'Panorámico · Turístico',
    accentColor: '#FFB703',
    emoji: '🥥',
  },
  {
    id: 'moderno',
    name: 'Confort con Aire (A/C)',
    cubanSlang: 'Pingüino frío garantizado',
    description: 'Peugeot, Geely, Kia o Hyundai moderno con aire acondicionado a tope.',
    maxSeats: 4,
    baseCup: 650,
    perKmCup: 210,
    speedKmh: 46,
    badge: 'Aire Acondicionado ❄️',
    accentColor: '#F77F00',
    emoji: '❄️',
  },
];

export const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  defaultCurrency: CurrencyCode;
  helper: string;
}[] = [
  {
    id: 'efectivo_cup',
    label: 'Efectivo Moneda Nacional (CUP)',
    shortLabel: 'Efectivo CUP',
    defaultCurrency: 'CUP',
    helper: 'Billetes en mano al bajarte',
  },
  {
    id: 'transfermovil',
    label: 'Transfermóvil (QR / Tarjeta BPA-BANDEC-Metropolitano)',
    shortLabel: 'Transfermóvil',
    defaultCurrency: 'CUP',
    helper: 'Transferencia inmediata al móvil del chofer',
  },
  {
    id: 'enzona',
    label: 'EnZona Pago Digital',
    shortLabel: 'EnZona',
    defaultCurrency: 'CUP',
    helper: 'Escaneo QR directo sin efectivo',
  },
  {
    id: 'efectivo_usd',
    label: 'Efectivo USD / Euros',
    shortLabel: 'USD Cash',
    defaultCurrency: 'USD',
    helper: 'Preferido en carreras largas y aeropuerto',
  },
  {
    id: 'mlc',
    label: 'Transferencia Tarjeta MLC',
    shortLabel: 'Tarjeta MLC',
    defaultCurrency: 'MLC',
    helper: 'De tarjeta a tarjeta en divisa MLC',
  },
];

export const HAVANA_PLACES: HavanaPlace[] = [
  {
    id: 'coppelia',
    name: 'Coppelia / La Rampa (23 y L)',
    shortName: '23 y L (Coppelia)',
    municipality: 'Vedado, Plaza',
    lat: 23.1392,
    lng: -82.3822,
    landmarkTag: 'Esquina caliente de máquinas',
    popular: true,
  },
  {
    id: 'capitolio',
    name: 'El Capitolio / Parque de la Fraternidad',
    shortName: 'Capitolio / Fraternidad',
    municipality: 'Habana Vieja',
    lat: 23.1352,
    lng: -82.3596,
    landmarkTag: 'Gran Piquera Central',
    popular: true,
  },
  {
    id: 'fac',
    name: 'Fábrica de Arte Cubano (26 y 11)',
    shortName: 'Fábrica de Arte (FAC)',
    municipality: 'Vedado, Plaza',
    lat: 23.1304,
    lng: -82.4084,
    landmarkTag: 'Puente de Hierro',
    popular: true,
  },
  {
    id: 'hotel-nacional',
    name: 'Hotel Nacional de Cuba (Calle O y 21)',
    shortName: 'Hotel Nacional',
    municipality: 'Vedado, Plaza',
    lat: 23.1432,
    lng: -82.3806,
    landmarkTag: 'Malecón y La Rampa',
    popular: true,
  },
  {
    id: 'plaza-vieja',
    name: 'Plaza Vieja / Terminal Sierra Maestra',
    shortName: 'Plaza Vieja',
    municipality: 'Habana Vieja',
    lat: 23.1361,
    lng: -82.3502,
    landmarkTag: 'Casco Histórico',
    popular: true,
  },
  {
    id: 'miramar-5ta',
    name: '5ta Avenida y 42 (Miramar Trade Center)',
    shortName: '5ta y 42 (Miramar)',
    municipality: 'Playa',
    lat: 23.1205,
    lng: -82.4265,
    landmarkTag: 'Zona Embajadas y Paladares',
    popular: true,
  },
  {
    id: 'plaza-revolucion',
    name: 'Plaza de la Revolución / Terminal de Ómnibus',
    shortName: 'Plaza Revolución / Ómnibus',
    municipality: 'Plaza de la Revolución',
    lat: 23.1245,
    lng: -82.3862,
    landmarkTag: 'Paseo y Boyeros',
  },
  {
    id: 'uh-escalinata',
    name: 'Universidad de La Habana (Escalinata San Lázaro y L)',
    shortName: 'Escalinata UH',
    municipality: 'Vedado, Plaza',
    lat: 23.1369,
    lng: -82.3818,
    landmarkTag: 'Colina Universitaria',
  },
  {
    id: 'galiano-neptuno',
    name: 'Esquina de Galiano y Neptuno (Bulevar San Rafael)',
    shortName: 'Galiano y Neptuno',
    municipality: 'Centro Habana',
    lat: 23.1382,
    lng: -82.3680,
    landmarkTag: 'Corazón de Centro Habana',
  },
  {
    id: 'ciudad-deportiva',
    name: 'Rotonda de la Ciudad Deportiva (Vía Blanca y Boyeros)',
    shortName: 'Ciudad Deportiva',
    municipality: 'Cerro',
    lat: 23.1045,
    lng: -82.3820,
    landmarkTag: 'Cruce Cerro - Boyeros',
  },
  {
    id: 'alamar',
    name: 'Alamar Micro X (Después del Túnel)',
    shortName: 'Alamar Micro X',
    municipality: 'Habana del Este',
    lat: 23.1645,
    lng: -82.2785,
    landmarkTag: 'Zona Este · Vía Blanca',
  },
  {
    id: 'la-lisa',
    name: 'Puente de La Lisa (Ave 51 y 160)',
    shortName: 'Puente de La Lisa',
    municipality: 'La Lisa / Marianao',
    lat: 23.0890,
    lng: -82.4410,
    landmarkTag: 'Nodo Oeste Habana',
  },
  {
    id: 'aeropuerto-t3',
    name: 'Aeropuerto Internacional José Martí (Terminal 3)',
    shortName: 'Aeropuerto T3 (HAV)',
    municipality: 'Boyeros',
    lat: 22.9965,
    lng: -82.4071,
    landmarkTag: 'Vuelos Internacionales',
    popular: true,
  },
];

export function calculateHavanaDistanceKm(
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
  // Factor de calles habaneras / cruce de puentes o túneles (1.32x)
  return Math.max(0.8, Number((straight * 1.32).toFixed(1)));
}

export function suggestCubanFareCup(
  distanceKm: number,
  category: VehicleCategory,
  needsAc: boolean,
  hasLuggage: boolean
): { suggestedCup: number; minCup: number; etaMin: number } {
  const meta = VEHICLE_CATEGORIES.find((v) => v.id === category) || VEHICLE_CATEGORIES[2];
  let raw = meta.baseCup + distanceKm * meta.perKmCup;
  if (needsAc && category !== 'moderno') raw += 250;
  if (hasLuggage) raw += 200;
  // Aeropuerto surcharge realista
  if (distanceKm > 15) raw += 450;

  const suggestedCup = Math.max(250, Math.round(raw / 50) * 50);
  const minCup = Math.max(200, Math.round((suggestedCup * 0.75) / 50) * 50);
  const etaMin = Math.max(4, Math.round((distanceKm / meta.speedKmh) * 60) + 3);

  return { suggestedCup, minCup, etaMin };
}

export const CUBAN_QUICK_NOTES = [
  'Estoy en la esquina haciendo botella 👋',
  'Pago al momento por Transfermóvil 📱',
  'Llevo jabas / maletas en el maletero 🧳',
  'Con aire acondicionado frío por favor ❄️',
  'Tengo cambio exacto en billetes chiquitos 💵',
];
