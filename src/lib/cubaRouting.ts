import { CubaPlace } from '../types/cubanUber';

export interface OsrmRouteResult {
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng]
}

// Search ANY real street, corner, neighborhood, town or hotel inside Cuba via OpenStreetMap Nominatim
export async function searchCubaAddresses(query: string): Promise<CubaPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  try {
    const params = new URLSearchParams({
      q: trimmed,
      countrycodes: 'cu',
      format: 'jsonv2',
      addressdetails: '1',
      limit: '8',
      'accept-language': 'es',
    });

    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];

    const items: Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        municipality?: string;
        state?: string;
      };
    }> = await res.json();

    return items.map((item) => {
      const addr = item.address || {};
      const province = (addr.state || 'Cuba').replace('Provincia de ', '').trim();
      const municipality =
        addr.city || addr.town || addr.municipality || addr.suburb || province;
      const primary =
        item.name ||
        addr.road ||
        item.display_name.split(',')[0] ||
        'Ubicación en Cuba';
      const sub = addr.suburb || addr.neighbourhood || municipality;

      return {
        id: `osm-${item.place_id}`,
        name: `${primary}${sub && sub !== primary ? ` (${sub})` : ''}`,
        shortName: `${primary} · ${municipality}`,
        municipality,
        province,
        lat: Number(item.lat),
        lng: Number(item.lon),
        landmarkTag: 'Dirección exacta OSM',
      };
    });
  } catch {
    return [];
  }
}

// Fetch exact turn-by-turn street & highway geometry in Cuba via OSRM public router
export async function fetchRealCubaRoadRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  lowDataMode = false
): Promise<OsrmRouteResult | null> {
  if (lowDataMode) return null;

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const json = await res.json();
    const route = json?.routes?.[0];
    if (!route || !route.geometry?.coordinates) return null;

    const coordinates: [number, number][] = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );

    return {
      distanceKm: Math.max(0.5, Number((route.distance / 1000).toFixed(1))),
      durationMin: Math.max(3, Math.round(route.duration / 60)),
      coordinates,
    };
  } catch {
    return null;
  }
}
