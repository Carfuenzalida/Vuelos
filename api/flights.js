const ALLOWED_AIRLINES = new Set(['LA', 'H2', 'JA']);
const AIRLINE_NAMES = {
  LA: 'LATAM',
  H2: 'SKY Airline',
  JA: 'JetSMART'
};

module.exports = async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ message: 'Método no permitido.' });

  try {
    const input = validateQuery(req.query);
    const token = await getAmadeusToken();
    const offers = await searchFlightOffers(token, input);
    const data = normalizeOffers(offers);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ data, meta: { count: data.length, source: 'Amadeus Flight Offers Search' } });
  } catch (error) {
    const status = Number(error.statusCode) || 500;
    console.error('Flight API error:', error);
    return res.status(status).json({
      message: status >= 500
        ? 'No fue posible consultar la disponibilidad. Revisa las variables AMADEUS_CLIENT_ID y AMADEUS_CLIENT_SECRET.'
        : error.message
    });
  }
};

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function validateQuery(query) {
  const origin = cleanCode(query.origin);
  const destination = cleanCode(query.destination);
  const departureDate = cleanDate(query.departureDate);
  const returnDate = query.returnDate ? cleanDate(query.returnDate) : '';
  const adults = Math.min(Math.max(Number.parseInt(query.adults || '1', 10), 1), 9);
  const nonStop = String(query.nonStop) === 'true';

  if (!origin || !destination) throw clientError('Origen y destino deben ser códigos IATA de tres letras.');
  if (origin === destination) throw clientError('Origen y destino deben ser diferentes.');
  if (!departureDate) throw clientError('Fecha de ida inválida.');
  if (returnDate && returnDate < departureDate) throw clientError('La fecha de vuelta no puede ser anterior a la fecha de ida.');

  return { origin, destination, departureDate, returnDate, adults, nonStop };
}

function cleanCode(value) {
  const code = String(value || '').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : '';
}

function cleanDate(value) {
  const date = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
}

function clientError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function getAmadeusToken() {
  const clientId = process.env.AMADEUS_CLIENT_ID;
  const clientSecret = process.env.AMADEUS_CLIENT_SECRET;
  const baseUrl = getBaseUrl();

  if (!clientId || !clientSecret) {
    const error = new Error('Faltan credenciales de Amadeus.');
    error.statusCode = 500;
    throw error;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret
  });

  const response = await fetch(`${baseUrl}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });

  const payload = await response.json();
  if (!response.ok || !payload.access_token) {
    const error = new Error(payload?.error_description || 'No se pudo autenticar con Amadeus.');
    error.statusCode = 502;
    throw error;
  }

  return payload.access_token;
}

async function searchFlightOffers(token, input) {
  const params = new URLSearchParams({
    originLocationCode: input.origin,
    destinationLocationCode: input.destination,
    departureDate: input.departureDate,
    adults: String(input.adults),
    currencyCode: 'CLP',
    includedAirlineCodes: 'LA,H2,JA',
    max: '50'
  });
  if (input.returnDate) params.set('returnDate', input.returnDate);
  if (input.nonStop) params.set('nonStop', 'true');

  const response = await fetch(`${getBaseUrl()}/v2/shopping/flight-offers?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const payload = await response.json();

  if (!response.ok) {
    const detail = payload?.errors?.[0]?.detail || payload?.errors?.[0]?.title || 'Error al consultar vuelos.';
    const error = new Error(detail);
    error.statusCode = response.status >= 500 ? 502 : response.status;
    throw error;
  }

  return Array.isArray(payload.data) ? payload.data : [];
}

function getBaseUrl() {
  return process.env.AMADEUS_ENV === 'production'
    ? 'https://api.amadeus.com'
    : 'https://test.api.amadeus.com';
}

function normalizeOffers(offers) {
  return offers
    .map((offer, offerIndex) => {
      const outbound = offer.itineraries?.[0];
      const inbound = offer.itineraries?.[1];
      const segments = outbound?.segments || [];
      const first = segments[0];
      const last = segments.at(-1);
      const validatingCarrier = offer.validatingAirlineCodes?.find(code => ALLOWED_AIRLINES.has(code));
      const segmentCarrier = segments.map(s => s.carrierCode).find(code => ALLOWED_AIRLINES.has(code));
      const airlineCode = validatingCarrier || segmentCarrier;
      if (!airlineCode || !first || !last) return null;

      const travelerPricing = offer.travelerPricings?.[0];
      const fareDetails = travelerPricing?.fareDetailsBySegment?.[0];
      const checkedBags = fareDetails?.includedCheckedBags?.quantity ?? null;
      const durationMinutes = parseDuration(outbound.duration);
      const inboundSegments = inbound?.segments || [];
      const inboundFirst = inboundSegments[0];
      const inboundLast = inboundSegments.at(-1);

      return {
        id: offer.id || `${airlineCode}-${offerIndex}`,
        airlineCode,
        airlineName: AIRLINE_NAMES[airlineCode],
        flightNumber: `${first.carrierCode}${first.number || ''}`,
        origin: first.departure.iataCode,
        destination: last.arrival.iataCode,
        departureAt: first.departure.at,
        arrivalAt: last.arrival.at,
        stops: Math.max(segments.length - 1, 0),
        durationText: formatDuration(durationMinutes),
        durationMinutes,
        cabin: formatCabin(fareDetails?.cabin),
        checkedBags,
        returnFlight: inboundFirst && inboundLast ? {
          origin: inboundFirst.departure.iataCode,
          destination: inboundLast.arrival.iataCode,
          departureAt: inboundFirst.departure.at,
          arrivalAt: inboundLast.arrival.at,
          stops: Math.max(inboundSegments.length - 1, 0),
          durationText: formatDuration(parseDuration(inbound.duration))
        } : null,
        price: Number(offer.price?.grandTotal || offer.price?.total || 0),
        currency: offer.price?.currency || 'CLP'
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.price - b.price);
}

function parseDuration(value = '') {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(value);
  if (!match) return 0;
  return Number(match[1] || 0) * 60 + Number(match[2] || 0);
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours ? `${hours} h ${mins ? `${mins} min` : ''}`.trim() : `${mins} min`;
}

function formatCabin(value = '') {
  const cabins = {
    ECONOMY: 'Económica',
    PREMIUM_ECONOMY: 'Premium Economy',
    BUSINESS: 'Business',
    FIRST: 'Primera'
  };
  return cabins[value] || 'Económica';
}
