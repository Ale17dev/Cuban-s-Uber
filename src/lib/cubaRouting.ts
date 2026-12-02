import { CubaPlace } from '../types/cubanUber';

export interface RouteStepInstruction {
  instruction: string;
  streetName: string;
  distanceMeters: number;
  maneuverType: string;
}

export interface OsrmRouteResult {
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng]
  steps: RouteStepInstruction[];
  alternatives: Array<{
    distanceKm: number;
    durationMin: number;
    coordinates: [number, number][];
    summary: string;
  }>;
}

// Search ANY real street, corner, neighborhood, hospital, hotel or municipality across ALL 15 Cuban provinces + Isla de la Juventud
export async function searchCubaAddresses(
  query: string,
  preferredProvince?: string
): Promise<CubaPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    // Bias search to selected province if specified and not already mentioned
    const qWithContext =
      preferredProvince &&
      preferredProvince !== 'Toda Cuba' &&
      !trimmed.toLowerCase().includes(preferredProvince.toLowerCase())
        ? `${trimmed}, ${preferredProvince}, Cuba`
        : `${trimmed}, Cuba`;

    const params = new URLSearchParams({
      q: qWithContext,
      countrycodes: 'cu',
      format: 'jsonv2',
      addressdetails: '1',
      limit: '10',
      'accept-language': 'es',
    });

    let res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];

    let items: Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: {
        road?: string;
        house_number?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        state?: string;
      };
    }> = await res.json();

    // If province-biased search yielded nothing, fallback to nationwide Cuba search
    if (items.length === 0 && preferredProvince && preferredProvince !== 'Toda Cuba') {
      const fallbackParams = new URLSearchParams({
        q: trimmed,
        countrycodes: 'cu',
        format: 'jsonv2',
        addressdetails: '1',
        limit: '10',
        'accept-language': 'es',
      });
      res = await fetch(`https://nominatim.openstreetmap.org/search?${fallbackParams.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) items = await res.json();
    }

    return items.map((item) => {
      const addr = item.address || {};
      const province = (addr.state || 'Cuba').replace('Provincia de ', '').trim();
      const municipality =
        addr.municipality || addr.city || addr.town || addr.village || addr.suburb || province;
      const roadPart = addr.road
        ? `${addr.road}${addr.house_number ? ` #${addr.house_number}` : ''}`
        : '';
      const primary =
        (item.name && item.name !== addr.road ? item.name : roadPart) ||
        item.display_name.split(',')[0] ||
        'Dirección en Cuba';
      const sub = addr.suburb || addr.neighbourhood || municipality;

      return {
        id: `osm-${item.place_id}`,
        name: `${primary}${sub && sub !== primary ? ` (${sub})` : ''}`,
        shortName: `${primary} · ${municipality}`,
        municipality,
        province,
        lat: Number(item.lat),
        lng: Number(item.lon),
        landmarkTag: roadPart && roadPart !== primary ? roadPart : 'Calle exacta Cuba',
      };
    });
  } catch {
    return [];
  }
}

// Reverse-geocode ANY map click in Cuba into the exact Street Name, Reparto, Municipality & Province (just like Google Maps pin drop!)
export async function reverseGeocodeCubaPoint(
  lat: number,
  lng: number,
  lowDataMode = false
): Promise<{
  streetLabel: string;
  municipality?: string;
  province?: string;
} | null> {
  if (lowDataMode) return null;

  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '18',
      'accept-language': 'es',
    });

    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;

    const data: {
      name?: string;
      display_name?: string;
      address?: {
        road?: string;
        house_number?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        state?: string;
      };
    } = await res.json();

    const a = data.address || {};
    const road = a.road
      ? `${a.road}${a.house_number ? ` #${a.house_number}` : ''}`
      : data.name || '';
    const hood = a.suburb || a.neighbourhood || '';
    const municipality = a.municipality || a.city || a.town || a.village || undefined;
    const province = a.state ? a.state.replace('Provincia de ', '').trim() : undefined;

    const streetLabel = [road, hood].filter(Boolean).join(', ');
    if (!streetLabel && !municipality) return null;

    return {
      streetLabel: streetLabel || municipality || 'Punto en vía',
      municipality,
      province,
    };
  } catch {
    return null;
  }
}

function formatSpanishStep(maneuverType: string, modifier: string | undefined, name: string): string {
  const street = name ? ` por ${name}` : '';
  if (maneuverType === 'depart') return `Sal${street}`;
  if (maneuverType === 'arrive') return `Llegada al destino${street}`;
  if (maneuverType === 'roundabout' || maneuverType === 'rotary') return `Toma la rotonda${street}`;
  if (modifier?.includes('left')) return `Gira a la izquierda${street}`;
  if (modifier?.includes('right')) return `Gira a la derecha${street}`;
  if (modifier === 'uturn') return `Retorna en U${street}`;
  return `Continúa recto${street}`;
}

// Fetch Google-Maps-grade exact street geometry, alternative routes & turn-by-turn directions in Spanish across all Cuba
export async function fetchRealCubaRoadRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  lowDataMode = false
): Promise<OsrmRouteResult | null> {
  if (lowDataMode) return null;

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true&alternatives=true`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const json = await res.json();
    const routesList = json?.routes;
    if (!Array.isArray(routesList) || routesList.length === 0) return null;

    const primary = routesList[0];
    if (!primary?.geometry?.coordinates) return null;

    const coordinates: [number, number][] = primary.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );

    const rawSteps = primary.legs?.[0]?.steps || [];
    const steps: RouteStepInstruction[] = rawSteps
      .filter((s: { distance?: number; maneuver?: { type?: string } }) => (s.distance || 0) >= 35 || s.maneuver?.type === 'arrive')
      .slice(0, 18)
      .map(
        (s: {
          name?: string;
          ref?: string;
          distance?: number;
          maneuver?: { type?: string; modifier?: string };
        }) => {
          const streetName = [s.name, s.ref].filter(Boolean).join(' / ') || 'vía local';
          const mType = s.maneuver?.type || 'continue';
          return {
            instruction: formatSpanishStep(mType, s.maneuver?.modifier, streetName),
            streetName,
            distanceMeters: Math.round(s.distance || 0),
            maneuverType: mType,
          };
        }
      );

    const alternatives = routesList.slice(1, 3).map(
      (alt: {
        distance: number;
        duration: number;
        legs?: Array<{ summary?: string }>;
        geometry: { coordinates: [number, number][] };
      }) => ({
        distanceKm: Math.max(0.5, Number((alt.distance / 1000).toFixed(1))),
        durationMin: Math.max(3, Math.round(alt.duration / 60)),
        summary: alt.legs?.[0]?.summary || 'Ruta alternativa',
        coordinates: alt.geometry.coordinates.map(
          ([lng, lat]: [number, number]): [number, number] => [lat, lng]
        ),
      })
    );

    return {
      distanceKm: Math.max(0.5, Number((primary.distance / 1000).toFixed(1))),
      durationMin: Math.max(3, Math.round(primary.duration / 60)),
      coordinates,
      steps,
      alternatives,
    };
  } catch {
    return null;
  }
}
