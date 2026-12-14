// Simple Event Manager for hybrid city-builder / survival events
// Exposes init(), tick(dt), and triggerEvent(name, payload)

let _lastTick = 0;
let _acc = 0;
let _nextIn = 8 * 60; // seconds until next random event

const FIRST_EVENT_MIN_SECONDS = 8 * 60;
const FIRST_EVENT_MAX_SECONDS = 12 * 60;
const EVENT_MIN_SECONDS = 10 * 60;
const EVENT_MAX_SECONDS = 16 * 60;

function randomDelay(min, max) {
  return min + Math.random() * (max - min);
}

const POSSIBLE_EVENTS = [
  // `duration` de la sequía en HORAS de juego (30 h ≈ 1,25 días). El motor la usa
  // para que las plantas se vayan amarilleando poco a poco, no de golpe.
  { id: 'drought', title: 'Sequía', desc: 'El sol aprieta y la tierra se agrieta: las plantas amarillean y los cultivos crecen más despacio.', impact: { resource: 'wheat', factor: 0.6, duration: 30 } },
  { id: 'locusts', title: 'Langostas', desc: 'Una nube de langostas devora parte de la cosecha local.', impact: { resource: 'wheat', amount: 10, duration: 28 } },
  { id: 'raiders', title: 'Saqueadores', desc: 'Bandidos saquean el almacén y huyen cargados con sacos de materiales.', impact: { resource: 'brick', amount: 8 } },
  // `duration` del festival en SEGUNDOS: la gente se queda celebrando en la plaza.
  { id: 'festival', title: 'Festival', desc: 'La ciudad celebra: felicidad y poblaci\u00f3n crece ligeramente.', impact: { population: 2, duration: 60 } },
  // Eventos orgánicos, graciosos y delirantes para dar vida al mundo.
  { id: 'caravan_windfall', title: 'Caravana perdida', desc: 'Un mercader despistado confunde tu aldea con Babilonia y descarga regalos antes de darse cuenta.', impact: { reward: { wheat: 8, brick: 4 } } },
  { id: 'goat_coup', title: 'La rebelión de las cabras', desc: 'Tres cabras con aire sindical han ocupado el granero. Negocian con cebada.', impact: { resource: 'wheat', amount: 4, xp: 4 } },
  { id: 'drunk_prophet', title: 'El profeta borracho', desc: 'Un supuesto vidente anuncia que el Éufrates recitará poesía el jueves. El pueblo se apunta por si acaso.', impact: { population: 1, xp: 3 } },
  { id: 'meteor_clay', title: 'Lluvia de adobes', desc: 'Un carro de alfarero vuelca desde la loma y los adobes ruedan hasta la plaza.', impact: { reward: { brick: 6 } } },
  { id: 'frog_chorus', title: 'Concierto de ranas', desc: 'Miles de ranas montan un recital en el canal. Nadie duerme, pero todos se parten de risa.', impact: { heal: 10, xp: 2 } },
  { id: 'lost_sandal', title: 'La sandalia sagrada', desc: 'Un aldeano halla una sandalia izquierda y jura que perteneció a Gilgamesh. Empieza el debate teológico.', impact: { xp: 6 } }
];

function randInt(max) { return Math.floor(Math.random() * max); }

const EventManager = {
  events: POSSIBLE_EVENTS,
  init() {
    _lastTick = performance.now();
    _acc = 0;
    _nextIn = randomDelay(FIRST_EVENT_MIN_SECONDS, FIRST_EVENT_MAX_SECONDS);
    if (window && typeof window.__eventManagerInit === 'function') window.__eventManagerInit();
  },
  tick(dtSeconds) {
    _acc += dtSeconds;
    if (_acc >= _nextIn) {
      _acc = 0;
      _nextIn = randomDelay(EVENT_MIN_SECONDS, EVENT_MAX_SECONDS);
      const ev = POSSIBLE_EVENTS[randInt(POSSIBLE_EVENTS.length)];
      try { this.triggerEvent(ev.id, ev); } catch (e) { console.warn('EventManager trigger failed', e); }
    }
  },
  triggerEvent(name, payload) {
    const ev = payload || POSSIBLE_EVENTS.find(e => e.id === name);
    if (!ev) return;
    // Broadcast to game via window so engine/UI can respond
    if (typeof window !== 'undefined') {
      try {
        const msg = { type: 'game-event', event: ev, time: Date.now() };
        window.dispatchEvent(new CustomEvent('meso:game-event', { detail: msg }));
      } catch (e) { console.warn('EventManager dispatch failed', e); }
    }
  }
};

export default EventManager;
