export type VehicleCategory = 'almendron' | 'motorina' | 'bicitaxi' | 'cocotaxi' | 'moderno';
export type CurrencyCode = 'CUP' | 'USD' | 'MLC';
export type PaymentMethod = 'efectivo_cup' | 'transfermovil' | 'enzona' | 'efectivo_usd' | 'mlc';
export type RideMode = 'directo' | 'almendron_cupo' | 'mensajeria' | 'encomienda' | 'programado';
export type UserRoleMode = 'passenger' | 'driver';
export type RideStatus =
  | 'searching'
  | 'negotiating'
  | 'accepted'
  | 'arriving'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ExchangeRatesRow {
  id: number;
  usd_cup: number;
  eur_cup: number;
  mlc_cup: number;
  updated_at?: string;
}

export interface Profile {
  id: string;
  auth_user_id?: string | null;
  email?: string | null;
  full_name: string;
  nickname: string | null;
  phone: string;
  role: 'passenger' | 'driver' | 'both';
  avatar_color: string;
  rating: number;
  trips_count: number;
  vehicle_type: VehicleCategory | null;
  vehicle_model: string | null;
  vehicle_plate: string | null;
  vehicle_color: string | null;
  has_ac: boolean;
  accepts_transfermovil: boolean;
  accepts_enzona: boolean;
  accepts_usd: boolean;
  is_online: boolean;
  is_verified?: boolean;
  license_number?: string | null;
  vehicle_photo_url?: string | null;
  transfermovil_card_cup?: string | null;
  transfermovil_card_mlc?: string | null;
  wallet_balance_cup?: number;
  wallet_balance_usd?: number;
  lat: number;
  lng: number;
  municipality: string;
  province?: string;
  heading?: number;
  last_seen_at?: string;
}

export interface AlmendronRoute {
  id: string;
  code: string;
  name: string;
  origin_name: string;
  destination_name: string;
  stops: string[];
  fare_cup: number;
  fare_usd: number;
  active_cars: number;
  available_seats: number;
  wait_minutes: number;
  color: string;
  province?: string;
  route_scope?: 'urbana' | 'interprovincial';
  path_coords: [number, number][];
}

export interface PiqueraDeparture {
  id: string;
  route_id: string | null;
  driver_id: string | null;
  driver_name: string;
  car_model: string;
  car_color: string;
  plate: string;
  piquera_location: string;
  total_seats: number;
  seats_taken: number;
  fare_cup: number;
  departing_in_min: number;
  status: 'boarding' | 'full' | 'departed';
  created_at?: string;
}

export interface Ride {
  id: string;
  share_token?: string | null;
  passenger_id: string | null;
  passenger_name: string;
  passenger_phone: string;
  driver_id: string | null;
  driver_name: string | null;
  driver_vehicle: string | null;
  driver_plate: string | null;
  driver_transfermovil_card?: string | null;
  province?: string;
  ride_mode: RideMode;
  vehicle_category: VehicleCategory;
  route_id: string | null;
  seats_requested: number;
  origin_name: string;
  origin_municipality: string;
  origin_lat: number;
  origin_lng: number;
  dest_name: string;
  dest_municipality: string;
  dest_lat: number;
  dest_lng: number;
  distance_km: number;
  estimated_minutes: number;
  offered_price: number;
  final_price: number | null;
  currency: CurrencyCode;
  payment_method: PaymentMethod;
  notes: string | null;
  needs_ac: boolean;
  has_luggage: boolean;
  is_scheduled?: boolean;
  scheduled_for?: string | null;
  package_description?: string | null;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  route_geometry?: [number, number][] | null;
  passenger_live_lat?: number | null;
  passenger_live_lng?: number | null;
  driver_live_lat?: number | null;
  driver_live_lng?: number | null;
  passenger_sharing_gps?: boolean;
  driver_sharing_gps?: boolean;
  passenger_rating?: number | null;
  status: RideStatus;
  created_at: string;
  updated_at?: string;
}

export interface RideOffer {
  id: string;
  ride_id: string;
  driver_id: string | null;
  driver_name: string;
  driver_nickname: string | null;
  driver_rating: number;
  vehicle_type: VehicleCategory;
  vehicle_desc: string;
  vehicle_plate: string;
  has_ac: boolean;
  amount: number;
  currency: CurrencyCode;
  eta_minutes: number;
  message: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface RideMessage {
  id: string;
  ride_id: string;
  sender_role: 'passenger' | 'driver';
  sender_name: string;
  body: string;
  msg_type: 'text' | 'location_pin' | 'system';
  lat?: number | null;
  lng?: number | null;
  created_at: string;
}

export interface CubaPlace {
  id: string;
  name: string;
  shortName: string;
  municipality: string;
  province: string;
  lat: number;
  lng: number;
  landmarkTag: string;
  popular?: boolean;
}

export interface CubaProvinceMeta {
  id: string;
  name: string;
  shortLabel: string;
  centerLat: number;
  centerLng: number;
  zoom: number;
  region: 'Occidente' | 'Centro' | 'Oriente' | 'Especial' | 'Nacional';
}
