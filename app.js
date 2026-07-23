const AIRPORTS = [
  { code: 'ARI', city: 'Arica', airport: 'Chacalluta' },
  { code: 'IQQ', city: 'Iquique', airport: 'Diego Aracena' },
  { code: 'CJC', city: 'Calama', airport: 'El Loa' },
  { code: 'ANF', city: 'Antofagasta', airport: 'Andrés Sabella' },
  { code: 'CPO', city: 'Copiapó', airport: 'Desierto de Atacama' },
  { code: 'LSC', city: 'La Serena', airport: 'La Florida' },
  { code: 'SCL', city: 'Santiago', airport: 'Arturo Merino Benítez' },
  { code: 'CCP', city: 'Concepción', airport: 'Carriel Sur' },
  { code: 'ZCO', city: 'Temuco', airport: 'La Araucanía' },
  { code: 'ZAL', city: 'Valdivia', airport: 'Pichoy' },
  { code: 'ZOS', city: 'Osorno', airport: 'Cañal Bajo' },
  { code: 'PMC', city: 'Puerto Montt', airport: 'El Tepual' },
  { code: 'MHC', city: 'Castro', airport: 'Mocopulli' },
  { code: 'BBA', city: 'Balmaceda', airport: 'Balmaceda' },
  { code: 'PNT', city: 'Puerto Natales', airport: 'Teniente Julio Gallardo' },
  { code: 'PUQ', city: 'Punta Arenas', airport: 'Carlos Ibáñez del Campo' },
  { code: 'IPC', city: 'Rapa Nui', airport: 'Mataveri' }
];

const AIRLINES = {
  LA: { name: 'LATAM', short: 'LA', url: 'https://www.latamairlines.com/cl/es' },
  H2: { name: 'SKY Airline', short: 'SKY', url: 'https://www.skyairline.com/flights/es-cl/' },
  JA: { name: 'JetSMART', short: 'JS', url: 'https://jetsmart.com/cl/es/' }
};

const state = {
  flights: [],
  activeAirlines: new Set(Object.keys(AIRLINES)),
  sort: 'price',
  lastSearch: null
};

const els = {
  form: document.querySelector('#flightForm'),
  origin: document.querySelector('#origin'),
  destination: document.querySelector('#destination'),
  departureDate: document.querySelector('#departureDate'),
  returnDate: document.querySelector('#returnDate'),
  adults: document.querySelector('#adults'),
  oneWay: document.querySelector('#oneWay'),
  nonStop: document.querySelector('#nonStop'),
  returnField: document.querySelector('#returnField'),
  airports: document.querySelector('#airports'),
  formError: document.querySelector('#formError'),
  searchButton: document.querySelector('#searchButton'),
  buttonLabel: document.querySelector('.button-label'),
  swapButton: document.querySelector('#swapButton'),
  summarySection: document.querySelector('#summarySection'),
  routeSummary: document.querySelector('#routeSummary'),
  dateSummary: document.querySelector('#dateSummary'),
  newSearchButton: document.querySelector('#newSearchButton'),
  loadingState: document.querySelector('#loadingState'),
  resultsSection: document.querySelector('#resultsSection'),
  resultsList: document.querySelector('#resultsList'),
  airlineFilters: document.querySelector('#airlineFilters'),
  sortResults: document.querySelector('#sortResults'),
  emptyState: document.querySelector('#emptyState'),
  errorState: document.querySelector('#errorState'),
  errorMessage: document.querySelector('#errorMessage')
};

function init() {
  els.airports.innerHTML = AIRPORTS.map(a => `<option value="${a.city} (${a.code})">${a.airport}</option>`).join('');

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(tomorrow);
  nextWeek.setDate(nextWeek.getDate() + 7);

  els.departureDate.min = toDateInput(new Date());
  els.departureDate.value = toDateInput(tomorrow);
  els.returnDate.min = els.departureDate.value;
  els.returnDate.value = toDateInput(nextWeek);

  els.form.addEventListener('submit', onSubmit);
  els.oneWay.addEventListener('change', toggleReturn);
  els.departureDate.addEventListener('change', syncDates);
  els.swapButton.addEventListener('click', swapAirports);
  els.newSearchButton.addEventListener('click', () => {
    document.querySelector('.search-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  els.sortResults.addEventListener('change', e => {
    state.sort = e.target.value;
    renderResults();
  });

  renderFilters();
}

function toDateInput(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function parseAirport(value) {
  const normalized = value.trim().toUpperCase();
  const codeMatch = normalized.match(/\(([A-Z]{3})\)$/) || normalized.match(/^([A-Z]{3})$/);
  if (codeMatch) return codeMatch[1];
  const airport = AIRPORTS.find(a => a.city.toUpperCase() === normalized || a.airport.toUpperCase() === normalized);
  return airport?.code || null;
}

function airportName(code) {
  const airport = AIRPORTS.find(a => a.code === code);
  return airport ? `${airport.city} (${airport.code})` : code;
}

function toggleReturn() {
  const isOneWay = els.oneWay.checked;
  els.returnDate.disabled = isOneWay;
  els.returnField.style.opacity = isOneWay ? '.45' : '1';
}

function syncDates() {
  els.returnDate.min = els.departureDate.value;
  if (els.returnDate.value && els.returnDate.value < els.departureDate.value) {
    els.returnDate.value = els.departureDate.value;
  }
}

function swapAirports() {
  const current = els.origin.value;
  els.origin.value = els.destination.value;
  els.destination.value = current;
}

function validateSearch() {
  const origin = parseAirport(els.origin.value);
  const destination = parseAirport(els.destination.value);
  const departureDate = els.departureDate.value;
  const returnDate = els.oneWay.checked ? '' : els.returnDate.value;

  if (!origin || !destination) return { error: 'Selecciona un origen y destino válidos de la lista.' };
  if (origin === destination) return { error: 'El origen y el destino deben ser diferentes.' };
  if (!departureDate) return { error: 'Selecciona la fecha de ida.' };
  if (!els.oneWay.checked && !returnDate) return { error: 'Selecciona la fecha de vuelta o marca “Solo ida”.' };
  if (returnDate && returnDate < departureDate) return { error: 'La fecha de vuelta no puede ser anterior a la ida.' };

  return {
    search: {
      origin,
      destination,
      departureDate,
      returnDate,
      adults: Number(els.adults.value),
      nonStop: els.nonStop.checked
    }
  };
}

async function onSubmit(event) {
  event.preventDefault();
  clearStates();
  const { error, search } = validateSearch();
  if (error) return showFormError(error);

  state.lastSearch = search;
  setLoading(true);
  updateSummary(search);

  const params = new URLSearchParams({
    origin: search.origin,
    destination: search.destination,
    departureDate: search.departureDate,
    adults: String(search.adults),
    nonStop: String(search.nonStop)
  });
  if (search.returnDate) params.set('returnDate', search.returnDate);

  try {
    const response = await fetch(`/api/flights?${params.toString()}`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || 'No se pudo completar la consulta.');

    state.flights = Array.isArray(payload.data) ? payload.data : [];
    state.activeAirlines = new Set(Object.keys(AIRLINES));
    renderFilters();

    if (!state.flights.length) {
      els.emptyState.hidden = false;
    } else {
      els.resultsSection.hidden = false;
      renderResults();
    }
  } catch (error) {
    els.errorMessage.textContent = error.message || 'Revisa la configuración de la API e intenta nuevamente.';
    els.errorState.hidden = false;
  } finally {
    setLoading(false);
  }
}

function clearStates() {
  els.formError.hidden = true;
  els.resultsSection.hidden = true;
  els.emptyState.hidden = true;
  els.errorState.hidden = true;
}

function showFormError(message) {
  els.formError.textContent = message;
  els.formError.hidden = false;
}

function setLoading(isLoading) {
  els.loadingState.hidden = !isLoading;
  els.searchButton.disabled = isLoading;
  els.searchButton.classList.toggle('is-loading', isLoading);
  els.buttonLabel.textContent = isLoading ? 'Buscando…' : 'Buscar vuelos';
}

function updateSummary(search) {
  els.routeSummary.textContent = `${airportName(search.origin)} → ${airportName(search.destination)}`;
  const departure = formatLongDate(search.departureDate);
  const returning = search.returnDate ? ` · Regreso ${formatLongDate(search.returnDate)}` : ' · Solo ida';
  els.dateSummary.textContent = `Salida ${departure}${returning} · ${search.adults} ${search.adults === 1 ? 'adulto' : 'adultos'}`;
  els.summarySection.hidden = false;
}

function formatLongDate(dateString) {
  return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${dateString}T00:00:00Z`));
}

function renderFilters() {
  const counts = state.flights.reduce((acc, flight) => {
    acc[flight.airlineCode] = (acc[flight.airlineCode] || 0) + 1;
    return acc;
  }, {});

  els.airlineFilters.innerHTML = Object.entries(AIRLINES).map(([code, airline]) => {
    const active = state.activeAirlines.has(code);
    const count = counts[code] || 0;
    return `<button class="filter-chip ${active ? 'active' : ''}" data-airline="${code}" type="button">${airline.name} (${count})</button>`;
  }).join('');

  els.airlineFilters.querySelectorAll('[data-airline]').forEach(button => {
    button.addEventListener('click', () => {
      const code = button.dataset.airline;
      state.activeAirlines.has(code) ? state.activeAirlines.delete(code) : state.activeAirlines.add(code);
      renderFilters();
      renderResults();
    });
  });
}

function renderResults() {
  const filtered = state.flights.filter(f => state.activeAirlines.has(f.airlineCode));
  const sorted = [...filtered].sort((a, b) => {
    if (state.sort === 'departure') return new Date(a.departureAt) - new Date(b.departureAt);
    if (state.sort === 'duration') return a.durationMinutes - b.durationMinutes;
    return Number(a.price) - Number(b.price);
  });

  if (!sorted.length) {
    els.resultsList.innerHTML = '<div class="state-card"><h2>No hay vuelos con los filtros seleccionados</h2><p>Activa otra aerolínea para ampliar los resultados.</p></div>';
    return;
  }

  els.resultsList.innerHTML = sorted.map(renderFlightCard).join('');
}

function renderFlightCard(flight) {
  const airline = AIRLINES[flight.airlineCode] || {
    name: flight.airlineName || flight.airlineCode,
    short: flight.airlineCode,
    url: 'https://www.google.com/travel/flights?hl=es-419&curr=CLP'
  };

  const stopsLabel = flight.stops === 0 ? 'Directo' : `${flight.stops} ${flight.stops === 1 ? 'escala' : 'escalas'}`;
  const price = new Intl.NumberFormat('es-CL', { style: 'currency', currency: flight.currency || 'CLP', maximumFractionDigits: 0 }).format(Number(flight.price));
  const baggage = flight.checkedBags === null || flight.checkedBags === undefined
    ? 'Equipaje según tarifa seleccionada'
    : `${flight.checkedBags} equipaje(s) facturado(s) informado(s)`;
  const returnNote = flight.returnFlight
    ? `Regreso: ${formatTime(flight.returnFlight.departureAt)} ${escapeHtml(flight.returnFlight.origin)} → ${formatTime(flight.returnFlight.arrivalAt)} ${escapeHtml(flight.returnFlight.destination)} · ${escapeHtml(flight.returnFlight.durationText)}`
    : 'Viaje solo ida';

  return `
    <article class="flight-card">
      <div class="airline-block">
        <div class="airline-logo">${escapeHtml(airline.short)}</div>
        <div>
          <div class="airline-name">${escapeHtml(airline.name)}</div>
          <div class="airline-code">Vuelo ${escapeHtml(flight.flightNumber || flight.airlineCode)}</div>
        </div>
      </div>

      <div class="itinerary">
        <div>
          <div class="time">${formatTime(flight.departureAt)}</div>
          <div class="airport-code">${escapeHtml(flight.origin)}</div>
        </div>
        <div class="route-line">
          <span>${escapeHtml(flight.durationText)} · ${stopsLabel}</span>
          <div class="line"></div>
          <span>${escapeHtml(flight.cabin || 'Económica')}</span>
        </div>
        <div style="text-align:right">
          <div class="time">${formatTime(flight.arrivalAt)}</div>
          <div class="airport-code">${escapeHtml(flight.destination)}</div>
        </div>
      </div>

      <div class="price-block">
        <div>
          <div class="price-label">Precio total desde</div>
          <div class="price">${price}</div>
        </div>
        <a class="book-button" href="${airline.url}" target="_blank" rel="noopener noreferrer">Ir a la aerolínea ↗</a>
      </div>

      <div class="segment-note">
        <span>${escapeHtml(baggage)}</span>
        <span>${returnNote}</span>
        <span>Confirma disponibilidad y precio final antes de pagar.</span>
      </div>
    </article>
  `;
}

function formatTime(dateString) {
  return new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(dateString));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

init();
