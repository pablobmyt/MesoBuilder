/* Adaptador experimental de NARAM para MESOBUILDER. */
(function () {
  'use strict';

  const SAVE_KEY = 'meso.naram.memory.v1';
  const ARCHETYPE_MAP = {
    farmer: 'farmer',
    farmer_south: 'farmer',
    farmer_north: 'farmer',
    merchant: 'merchant',
    innkeeper: 'merchant',
    tavernkeeper: 'merchant',
    baker: 'merchant',
    guard: 'guard',
    gate_guard: 'guard',
    commissar: 'guard',
    soldier: 'guard',
    captain: 'guard',
    inspector: 'guard',
    official: 'scribe',
    scribe: 'scribe',
    astronomer: 'scribe',
    priestess: 'priestess',
    priest: 'priestess',
    monk: 'priestess',
    oracle: 'priestess',
    prophet: 'priestess',
    healer: 'priestess',
    drunk: 'drunk',
    villager: 'villager',
    woman: 'villager',
    man: 'villager',
    blacksmith: 'villager',
    mason: 'villager',
    carpenter: 'villager',
    potter: 'villager',
    weaver: 'villager',
    artisan: 'villager',
    shepherd: 'shepherd',
    hunter: 'shepherd',
    elder: 'elder',
    noble: 'elder',
    noble_woman: 'elder',
    king: 'elder',
    queen: 'elder',
    storyteller: 'storyteller',
    bard: 'storyteller',
    minstrel: 'storyteller',
    survivor: 'survivor',
    beggar: 'survivor',
    traveler: 'survivor',
    courier: 'survivor',
    oficial_estraperlo: 'oficial_estraperlo',
    bandit: 'oficial_estraperlo',
    fisher: 'fisher',
    child: 'child'
  };

  function readFlag() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.has('naram')) return params.get('naram') === '1';
      const stored = localStorage.getItem('meso.naram.enabled');
      if (stored !== null) return stored === '1';
      if (window.__mesoPreload && typeof window.__mesoPreload.enableNaramExperimental === 'boolean') {
        return window.__mesoPreload.enableNaramExperimental;
      }
    } catch (e) {}
    return true;
  }

  let enabled = readFlag();

  function restore() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw || !window.MesoDialogue || typeof window.MesoDialogue.importState !== 'function') return false;
      const state = JSON.parse(raw);
      if (!state || state.schemaVersion !== 3) return false;
      window.MesoDialogue.importState(state);
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo restaurar la memoria experimental.', e);
      return false;
    }
  }

  let _persistTimer = 0;
  function persist() {
    try {
      if (!window.MesoDialogue || typeof window.MesoDialogue.exportState !== 'function') return false;
      const state = window.MesoDialogue.exportState();
      if (!state || state.schemaVersion !== 3) return false;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo guardar la memoria experimental.', e);
      return false;
    }
  }
  function persistDebounced() {
    if (_persistTimer) clearTimeout(_persistTimer);
    _persistTimer = setTimeout(() => { _persistTimer = 0; persist(); }, 400);
  }
  function currentEra() {
    return ['mesopotamia', 'medieval', 'urss'].includes(window._currentEpoch)
      ? window._currentEpoch
      : 'mesopotamia';
  }
  function buildLiveContext(playerName, npc) {
    let timeLabel = '', dateLabel = '', weatherLabel = '', weatherId = 'clear';
    try {
      if (typeof window.dayHour === 'number' && Number.isFinite(window.dayHour)) {
        const hh = Math.floor(window.dayHour) % 24;
        const mm = Math.floor((window.dayHour - Math.floor(window.dayHour)) * 60);
        timeLabel = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      }
      if (typeof window.dayCount === 'number' && Number.isFinite(window.dayCount)) {
        dateLabel = 'Día ' + window.dayCount;
      }
      const wState = (window.MESO_CLIMA && window.MESO_CLIMA.estado && window.MESO_CLIMA.estado().atmosfera) || window._weatherState;
      if (wState && wState.label) weatherLabel = String(wState.label);
      if (wState && wState.id) weatherId = String(wState.id);
    } catch (e) {}
    const npcStatuses = {};
    if (npc && npc.name) {
      npcStatuses[npc.name] = npc._shelteringRain ? 'refugiándose de la lluvia' : (npc._fiesta ? 'de fiesta' : 'en su rutina');
    }
    const era = currentEra();
    const locations = era === 'medieval'
      ? {
          sacerdotisa: 'la iglesia mayor',
          mercader: 'la Lonja del mercado',
          guardia: 'el portón de la muralla'
        }
      : era === 'urss'
        ? {
            sacerdotisa: 'la Casa del Soviet de Novozarya',
            mercader: 'el almacén de suministros del sector',
            guardia: 'el puesto de control del perímetro'
          }
        : {
            sacerdotisa: 'el templo del norte',
            mercader: 'la plaza del mercado',
            guardia: 'las puertas de la ciudad'
          };
    const activeEvents = [];
    try {
      if (Array.isArray(window._activeWorldEvents)) {
        const nowEv = Date.now();
        for (const ev of window._activeWorldEvents) {
          if (ev && ev.type && (nowEv - ev.startedAt) < ev.duration) activeEvents.push(ev.type);
        }
      }
    } catch (e) {}
    return {
      playerName: playerName,
      timeLabel,
      dateLabel,
      weather: weatherLabel,
      weatherId,
      isRaining: weatherId === 'rain' || weatherId === 'storm' || weatherId === 'drizzle',
      activeEvents,
      locations,
      npcStatuses,
      availableQuests: []
    };
  }
  function playerIdOf(playerName) {
    return String(playerName || 'adapa').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'adapa';
  }

  function stableInstanceId(npc) {
    const id = String(npc && (npc.id || npc.name) || 'unknown-npc');
    return id.replace(/\W+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'unknown-npc';
  }

  function archetype(npc) {
    const raw = String(npc && (npc.npcType || npc.type) || 'villager').toLowerCase();
    return ARCHETYPE_MAP[raw] || 'villager';
  }

  const normText = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  const INTENT_REACTIONS = {
    greet:             { pose: 'wave',  playerPose: 'wave',  fx: '👋',    color: '#FFE8A0', ms: 1600 },
    wellbeing:         { pose: 'wave',  playerPose: 'look',  fx: '🙂',    color: '#F5E6C0', ms: 1500 },
    joke:              { pose: 'laugh', playerPose: 'laugh', fx: 'JAJA',  color: '#FFE8A0', ms: 2100 },
    laugh:             { pose: 'laugh', playerPose: 'laugh', fx: 'JAJA',  color: '#FFE8A0', ms: 2000 },
    joke_follow:       { pose: 'shrug', playerPose: 'laugh', fx: '...',   color: '#F0DEC0', ms: 1600 },
    thanks:            { pose: 'bow',   playerPose: 'wave',  fx: '♥',     color: '#F29898', ms: 1800 },
    apology:           { pose: 'shrug', playerPose: 'bow',   fx: '...',   color: '#D8E2F0', ms: 1700 },
    insult:            { pose: 'point', playerPose: 'point', fx: '💢',    color: '#FF7A6A', ms: 1800, shake: true },
    robbery_threat:    { pose: 'point', playerPose: 'point', fx: '!',     color: '#FF6A5A', ms: 1900, shake: true },
    quest:             { pose: 'point', playerPose: 'think', fx: '★',     color: '#FFD25A', ms: 1800 },
    offer_help:        { pose: 'cheer', playerPose: 'bow',   fx: '★',     color: '#FFD25A', ms: 1800 },
    help:              { pose: 'look',  playerPose: 'wave',  fx: '?',     color: '#9FD3FF', ms: 1700 },
    time:              { pose: 'look',  playerPose: 'think', fx: '☀',     color: '#FFE28A', ms: 1500 },
    date:              { pose: 'think', playerPose: 'look',  fx: '◷',     color: '#E8D6A8', ms: 1500 },
    weather:           { pose: 'look',  playerPose: 'look',  fx: '☁',     color: '#9FD3FF', ms: 1600 },
    water:             { pose: 'point', playerPose: 'look',  fx: '≈',     color: '#7EC8F0', ms: 1700 },
    rain_storm:        { pose: 'shrug', playerPose: 'look',  fx: '☔',    color: '#9FD3FF', ms: 1800 },
    crocodile:         { pose: 'point', playerPose: 'shrug', fx: '!',     color: '#9AE088', ms: 1900, shake: true },
    birds_wildlife:    { pose: 'look',  playerPose: 'look',  fx: '✦',     color: '#F5E8C0', ms: 1700 },
    dog_kidu:          { pose: 'clap',  playerPose: 'wave',  fx: '♥',     color: '#F29898', ms: 1900 },
    thrown_animal:     { pose: 'laugh', playerPose: 'shrug', fx: 'JAJA',  color: '#FFD25A', ms: 2000 },
    horse:             { pose: 'clap',  playerPose: 'look',  fx: '◈',     color: '#E0C088', ms: 1600 },
    trade_market:      { pose: 'clap',  playerPose: 'think', fx: '◈',     color: '#E8C56E', ms: 1700 },
    rumor_gossip:      { pose: 'look',  playerPose: 'think', fx: '...',   color: '#D8C8F0', ms: 1900 },
    compliment:        { pose: 'bow',   playerPose: 'wave',  fx: '♥',     color: '#F29898', ms: 1900 },
    farewell:          { pose: 'wave',  playerPose: 'wave',  fx: '👋',    color: '#FFE8A0', ms: 1500 },
    gift_food:         { pose: 'cheer', playerPose: 'bow',   fx: '♥ +20', color: '#7EFF9A', ms: 2100 },
    egg_sheep:         { pose: 'laugh', playerPose: 'look',  fx: '?',     color: '#FFD25A', ms: 2000 },
    egg_duck:          { pose: 'laugh', playerPose: 'look',  fx: '?',     color: '#FFD25A', ms: 2000 },
    egg_42:            { pose: 'think', playerPose: 'think', fx: '42',    color: '#9FD3FF', ms: 2000 },
    egg_cheese:        { pose: 'cheer', playerPose: 'laugh', fx: '★',     color: '#FFE8A0', ms: 2000 },
    relationship:      { pose: 'think', playerPose: 'look',  fx: '♥',     color: '#F29898', ms: 1700 },
    age_origin:        { pose: 'think', playerPose: 'look',  fx: '...',   color: '#E8D6A8', ms: 1600 },
    directions:        { pose: 'point', playerPose: 'look',  fx: '➔',     color: '#FFE8A0', ms: 1600 },
    build_craft:       { pose: 'hammer',playerPose: 'think', fx: '⚒',     color: '#E8C56E', ms: 1700 },
    combat_weapon:     { pose: 'point', playerPose: 'look',  fx: '⚔',     color: '#FF9E7A', ms: 1700 },
    health_status:     { pose: 'shrug', playerPose: 'bow',   fx: '✚',     color: '#9AE088', ms: 1700 },
    sleep_rest:        { pose: 'yawn',  playerPose: 'yawn',  fx: 'Zzz',   color: '#B8C8F0', ms: 1800 },
    religion_gods:     { pose: 'pray',  playerPose: 'bow',   fx: '✦',     color: '#FFE28A', ms: 1900 },
    story_history:     { pose: 'think', playerPose: 'look',  fx: '📜',    color: '#E8D6A8', ms: 1800 },
    fear_danger:       { pose: 'look',  playerPose: 'shrug', fx: '!',     color: '#FF7A6A', ms: 1700, shake: true },
    surprise:          { pose: 'cheer', playerPose: 'look',  fx: '!',     color: '#FFD25A', ms: 1600 },
    eat_drink:         { pose: 'eat',   playerPose: 'wave',  fx: '◈',     color: '#E8C56E', ms: 1700 },
    agree:             { pose: 'clap',  playerPose: 'wave',  fx: '✓',     color: '#9AE088', ms: 1500 },
    disagree:          { pose: 'shrug', playerPose: 'shrug', fx: '✕',     color: '#F29898', ms: 1500 },
    bored:             { pose: 'yawn',  playerPose: 'shrug', fx: '...',   color: '#D8D0C0', ms: 1600 },
    family:            { pose: 'wave',  playerPose: 'look',  fx: '♥',     color: '#F29898', ms: 1600 },
    activity:          { pose: 'work',  playerPose: 'look',  fx: '...',   color: '#E8D6A8', ms: 1500 },
    work:              { pose: 'work',  playerPose: 'look',  fx: '...',   color: '#E8D6A8', ms: 1500 },
    aragon_history:    { pose: 'think', playerPose: 'look',  fx: '⚔',     color: '#E8B832', ms: 1900 },
    aragon_law:        { pose: 'point', playerPose: 'bow',   fx: '§',     color: '#F2DC96', ms: 1900 },
    aragon_voyage:     { pose: 'look',  playerPose: 'think', fx: '⛵',     color: '#8CD0F0', ms: 2000 },
    aragon_book:       { pose: 'clap',  playerPose: 'look',  fx: '📜',    color: '#FFE8A0', ms: 1900 },
    bargain_haggle:    { pose: 'shrug', playerPose: 'point', fx: '◈',     color: '#E8C56E', ms: 1700 },
    bribe_offer:       { pose: 'look',  playerPose: 'think', fx: '$$',    color: '#FFD25A', ms: 1900 },
    lost_path:         { pose: 'point', playerPose: 'look',  fx: '➔',     color: '#9FD3FF', ms: 1800 },
    secret_confession: { pose: 'look',  playerPose: 'think', fx: '…',     color: '#D8C8F0', ms: 1900 },
    philosophy_life:   { pose: 'think', playerPose: 'think', fx: '✦',     color: '#E8D6A8', ms: 2000 },
    music_song:        { pose: 'cheer', playerPose: 'clap',  fx: '♪',     color: '#FFE8A0', ms: 2000 },
    love_flirt:        { pose: 'bow',   playerPose: 'wave',  fx: '♥',     color: '#F29898', ms: 1900 },
    betrayal_accuse:   { pose: 'point', playerPose: 'point', fx: '!',     color: '#FF7A6A', ms: 1900, shake: true },
    comfort_support:   { pose: 'bow',   playerPose: 'wave',  fx: '♥',     color: '#9AE088', ms: 1900 },
    brag_boast:        { pose: 'laugh', playerPose: 'cheer', fx: '★',     color: '#FFD25A', ms: 1800 },
    ask_advice:        { pose: 'think', playerPose: 'look',  fx: '?',     color: '#9FD3FF', ms: 1800 },
    strange_dream:     { pose: 'look',  playerPose: 'think', fx: '☾',     color: '#B8C8F0', ms: 2000 },
    stars_night:       { pose: 'look',  playerPose: 'look',  fx: '✦',     color: '#FFE8A0', ms: 1900 },
    craft_repair:      { pose: 'hammer',playerPose: 'think', fx: '⚒',     color: '#E8C56E', ms: 1800 },
    scam_doubt:        { pose: 'shrug', playerPose: 'point', fx: '?',     color: '#FF9E7A', ms: 1800 },
    homesick_memory:   { pose: 'think', playerPose: 'bow',   fx: '…',     color: '#D8E2F0', ms: 2000 },
    challenge_duel:    { pose: 'point', playerPose: 'cheer', fx: '⚔',     color: '#FF9E7A', ms: 1900, shake: true },
    praise_place:      { pose: 'clap',  playerPose: 'wave',  fx: '✦',     color: '#FFE8A0', ms: 1800 },
    world_flies:       { pose: 'shrug', playerPose: 'shrug', fx: 'bzz',   color: '#DCE8A0', ms: 1800, shake: true },
    world_brawl:       { pose: 'point', playerPose: 'look',  fx: '!',     color: '#FF9E6B', ms: 1900, shake: true },
    world_bonfire:     { pose: 'wave',  playerPose: 'wave',  fx: '🔥',    color: '#FFD080', ms: 1800 },
    taxes_law:         { pose: 'shrug', playerPose: 'think', fx: '§',     color: '#E8C56E', ms: 1800 },
    seasons_time:      { pose: 'look',  playerPose: 'look',  fx: '☀',     color: '#FFE28A', ms: 1700 },
    festival_party:    { pose: 'cheer', playerPose: 'clap',  fx: '♪',     color: '#FFE8A0', ms: 2000 },
    ghost_mystery:     { pose: 'look',  playerPose: 'shrug', fx: '…',     color: '#B8C8F0', ms: 1900, shake: true },
    pet_companion:     { pose: 'clap',  playerPose: 'wave',  fx: '♥',     color: '#F29898', ms: 1800 },
    unknown:           { pose: 'shrug', playerPose: 'think', fx: '?',     color: '#E0D6C0', ms: 1500 }
  };

  let _lastPickedText = '';
  function pickOne(arr, seed) {
    if (!Array.isArray(arr) || !arr.length) return '';
    if (arr.length === 1) return arr[0];
    let idx = Math.abs(Math.floor(seed)) % arr.length;
    if (arr[idx] === _lastPickedText) idx = (idx + 1) % arr.length;
    _lastPickedText = arr[idx];
    return arr[idx];
  }

  function moodForIntent(intent) {
    if (['insult', 'robbery_threat', 'combat_weapon', 'betrayal_accuse', 'challenge_duel', 'world_brawl'].includes(intent)) return 'angry';
    if (['fear_danger', 'crocodile', 'strange_dream', 'ghost_mystery'].includes(intent)) return 'scared';
    if (['joke', 'laugh', 'compliment', 'gift_food', 'dog_kidu', 'thrown_animal', 'surprise', 'egg_cheese', 'aragon_book', 'music_song', 'love_flirt', 'comfort_support', 'brag_boast', 'praise_place', 'festival_party', 'world_bonfire', 'pet_companion'].includes(intent)) return 'happy';
    if (['apology', 'health_status', 'homesick_memory', 'world_flies'].includes(intent)) return 'sad';
    if (['sleep_rest', 'bored'].includes(intent)) return 'tired';
    if (['rumor_gossip', 'aragon_law', 'aragon_voyage', 'bribe_offer', 'secret_confession', 'scam_doubt'].includes(intent)) return 'whisper';
    if (['quest', 'help', 'time', 'date', 'weather', 'directions', 'egg_42', 'aragon_history', 'bargain_haggle', 'lost_path', 'philosophy_life', 'ask_advice', 'stars_night', 'craft_repair', 'taxes_law', 'seasons_time'].includes(intent)) return 'curious';
    return 'neutral';
  }

  // Capa de intenciones vivas de Mesopotamia que amplía NARAM 0.0.80
  function matchMesoIntent(cleanText, context, npcType, seed) {
    const n = normText(cleanText);
    if (!n) return null;
    if (/(toma|regalo|te doy|para ti).*(pan|comida|cebada|fruta|pescado|grano)/.test(n)) {
      return {
        intent: 'gift_food',
        event: 'helped',
        text: pickOne([
          '¡Por Enlil! Qué generoso eres. No olvidaré este gesto.',
          '¿Para mí? Hacía tiempo que nadie compartía su pan así.',
          'Que los dioses te lo multipliquen en la próxima cosecha.'
        ], seed)
      };
    }
    if (/(cocodrilo|caiman|monstruo del rio|mordio)/.test(n)) {
      return {
        intent: 'crocodile',
        text: pickOne([
          '¡No bajes solo al Éufrates! Ayer uno casi se lleva a un pescador.',
          'Solo se les ve la cabeza entre las olas… hasta que ya es tarde.',
          'Si te engancha uno, golpéalo con todo lo que tengas para soltarte.'
        ], seed)
      };
    }
    if (/(lanzar|lanze|tire|tirar|yeet|volar).*(conejo|perro|kidu|pajaro|tortuga|gacela|bicho|animal)/.test(n)) {
      return {
        intent: 'thrown_animal',
        text: pickOne([
          '¡Te vi en la plaza! ¡Medio pueblo se quedó con la boca abierta!',
          '¡Pobre bicho! Aunque confieso que me dio un ataque de risa.',
          'Si sigues lanzando animales así, el escriba lo va a grabar en tablilla.'
        ], seed)
      };
    }
    if (/(kidu|perro|mascota|cachorro)/.test(n)) {
      return {
        intent: 'dog_kidu',
        text: pickOne([
          '¿Kidu? ¡Es el perro más simpático de toda la ciudad!',
          'Lo vi revolcándose en la arena como un loco esta mañana.',
          'Cuida bien a Kidu; un perro leal vale más que un carro de bronce.'
        ], seed)
      };
    }
    if (/(pajaro|paloma|garza|halcon|bandada|gacela|tortuga|libelula|langosta)/.test(n)) {
      return {
        intent: 'birds_wildlife',
        text: pickOne([
          'Si te acercas despacio a las palomas, ¡hasta puedes darles grano!',
          'Dicen que cuando las garzas vuelan en V sobre el río, la pesca será buena.',
          'A las gacelas de arena es casi imposible pillarlas si corres hacia ellas.'
        ], seed)
      };
    }
    if (/(caballo|montura|galop|establo|yegua)/.test(n)) {
      return {
        intent: 'horse',
        text: pickOne([
          'Un buen caballo aguanta el calor del desierto como ninguno.',
          'Los nobles de Uruk pagan una fortuna por un caballo bien domado.'
        ], seed)
      };
    }
    if (/(lluvia|tormenta|llueve|mojar|cobijo|rayo|trueno|escampa)/.test(n)) {
      return {
        intent: 'rain_storm',
        text: context && context.isRaining
          ? pickOne([
              '¡Menudo chaparrón! Mejor quédate cerca de los muros de adobe.',
              'Cuando baja la tormenta así, el Éufrates sube rápido. Al menos habrá cebada.'
            ], seed)
          : pickOne([
              'El cielo está tranquilo por ahora, pero cuando llegan nubes todos corremos a cubierto.',
              'Aquí agradecemos cada gota… salvo cuando cae tormenta de golpe.'
            ], seed)
      };
    }
    if (/(precio|comprar|vender|mercado|cebada|aceite|moneda|trueque)/.test(n)) {
      return {
        intent: 'trade_market',
        text: npcType === 'merchant'
          ? pickOne([
              'Hoy la cebada va bien y el aceite está carísimo. ¡Pregunta antes de gastar!',
              'Si tienes grano limpio o buena madera, en la plaza siempre encontrarás trato.'
            ], seed)
          : pickOne([
              'Los mercaderes siempre dicen que todo sube por culpa del río.',
              'Para regatear en la plaza hace falta paciencia… y no mostrar prisa.'
            ], seed)
      };
    }
    if (/(rumor|chisme|cotilleo|cuentan|se dice|pasando en el pueblo)/.test(n)) {
      return {
        intent: 'rumor_gossip',
        text: pickOne([
          'Dicen que anoche dos mercaderes casi llegan a las manos por un saco de dátiles.',
          'Se comenta que los cocodrilos se están acercando demasiado a la orilla del poblado.',
          'Una bandada gigante de palomas bajó ayer a la plaza; los ancianos dicen que es buen presagio.'
        ], seed)
      };
    }
    if (/(majo|amable|simpat|guapo|genial|crack|buen trabajo|te respeto|me caes genial)/.test(n)) {
      return {
        intent: 'compliment',
        text: pickOne([
          '¡Vaya! No suelo oír palabras tan amables hoy en día. Gracias.',
          'Me sacas los colores… si necesitas una mano, cuenta conmigo.'
        ], seed)
      };
    }
    if (/(adios|hasta luego|nos vemos|me voy|cuidate|chao|hasta pronto)/.test(n)) {
      return {
        intent: 'farewell',
        text: pickOne([
          '¡Que los dioses guíen tus pasos!',
          'Nos vemos en la plaza. ¡Cuídate cerca del río!'
        ], seed)
      };
    }
    return null;
  }

  // Situaciones conversacionales universales (adaptadas a la época y al arquetipo)
  function matchExtraSituationIntent(cleanText, context, npcType, era, seed) {
    const n = normText(cleanText);
    if (!n) return null;
    const isAragon = era === 'medieval';
    const isUrss = era === 'urss';
    const coin = isAragon ? 'florines' : (isUrss ? 'rublos' : 'siclos');
    const place = isAragon ? 'Zaragoza' : (isUrss ? 'Novozarya' : 'la ciudad');
    const river = isAragon ? 'el Ebro' : (isUrss ? 'el canal' : 'el Éufrates');

    if (/(regate|rebaja|descuento|muy caro|demasiado caro|bajame el precio|mas barato|precio amigo)/.test(n)) {
      return {
        intent: 'bargain_haggle',
        text: npcType === 'merchant'
          ? pickOne([
              `¡Ay, cómo me aprietas! Si te llevas buena cantidad, quizá te perdone unos pocos ${coin}.`,
              `Menudo negociador estás hecho. No bajo mucho, pero podemos cerrar un trato justo.`,
              `¡Que tengo familia que alimentar! Pon tú una cifra razonable y hablamos.`
            ], seed)
          : pickOne([
              `Para regatear hay que ir con calma y no mostrar que necesitas lo que miras.`,
              `Yo no vendo nada, pero si hablas con el mercader, hazte el indiferente: siempre funciona.`
            ], seed)
      };
    }
    if (/(soborn|te pago por|mira para otro lado|callate por|toma dinero|unas monedas por|por lo bajini|por debajo de la mesa)/.test(n)) {
      return {
        intent: 'bribe_offer',
        text: npcType === 'guard'
          ? pickOne([
              `¡Guarda esos ${coin} antes de que me enfade! Conmigo no valen trucos sucios.`,
              `¿Intentas comprar mi silencio? Piénsalo dos veces antes de seguir por ese camino.`
            ], seed)
          : npcType === 'oficial_estraperlo'
            ? pickOne([
                `Así me gusta, que hablemos el mismo idioma. Baja la voz y dime qué necesitas.`,
                `Todo tiene un precio si sabes mantener la boca cerrada.`
              ], seed)
            : pickOne([
                `Shhh… no vayas ofreciendo ${coin} así en medio de la calle. Aquí las paredes oyen.`,
                `No me metas en líos con la guardia, por favor.`
              ], seed)
      };
    }
    if (/(estoy perdido|me perdi|no se volver|no encuentro|donde estoy|como vuelvo|camino de vuelta|me he perdido)/.test(n)) {
      return {
        intent: 'lost_path',
        text: pickOne([
          `Tranquilo, es fácil desorientarse en ${place}. Toma ${river} como referencia y sigue el camino principal.`,
          `Cuando te pierdas, busca el punto más alto o la plaza central: todos los senderos acaban allí.`,
          `Si cae la noche, sigue las antorchas hacia el poblado. No camines a oscuras por las afueras.`
        ], seed)
      };
    }
    if (/(te cuento un secreto|entre tu y yo|no se lo digas a nadie|promete que no|confieso|mi secreto|tengo un secreto)/.test(n)) {
      return {
        intent: 'secret_confession',
        text: pickOne([
          `Acércate y habla bajo. Mi silencio cuesta poco si confías en mí.`,
          `Puedes desahogarte. En ${place} todo el mundo guarda algo que no cuenta en la plaza.`,
          `Prometo no soltar prenda. ¿Tan grave es lo que llevas dentro?`
        ], seed)
      };
    }
    if (/(sentido de la vida|para que vivimos|por que existimos|destino|mas alla|que hay despues de morir|alma)/.test(n)) {
      return {
        intent: 'philosophy_life',
        text: pickOne([
          `Yo creo que uno viene a este mundo a cuidar de los suyos, trabajar la tierra y dejar el camino un poco mejor.`,
          `He oído a sabios discutir eso durante horas sin ponerse de acuerdo. Quizá la respuesta esté en disfrutar un buen día antes de que llegue la tormenta.`,
          `Nadie sabe qué nos espera al final del río. Mientras tanto, camina derecho y no pierdas la curiosidad.`
        ], seed)
      };
    }
    if (/(cantar|cancion|musica|baile|bailar|fiesta|tocar|flauta|laud|lira|tambor|melodia)/.test(n)) {
      return {
        intent: 'music_song',
        text: pickOne([
          `Nada alegra una noche larga como una buena canción junto al fuego.`,
          `Cuando termina la jornada dura, hasta los más serios siguen el ritmo con el pie.`,
          `Si encuentras a un buen músico en ${place}, invita a una ronda: la música espanta los malos pensamientos.`
        ], seed)
      };
    }
    if (/(te quiero|me gustas|casate|quieres salir|cita|beso|amor mio|hermos|precios|enamor)/.test(n)) {
      return {
        intent: 'love_flirt',
        text: pickOne([
          `¡Vaya! Me pillas completamente por sorpresa… no esperaba oír algo así hoy.`,
          `Tienes labia, eso no te lo voy a negar. Me has sacado una buena sonrisa.`,
          `Paso a paso, viajero. Primero dejemos que pase el día y luego ya veremos.`
        ], seed)
      };
    }
    if (/(mentiroso|mentirosa|me mientes|me engañas|traidor|traidora|me robaste|ladron|ladrona|no te creo nada)/.test(n)) {
      return {
        intent: 'betrayal_accuse',
        text: pickOne([
          `¡Cuidado con lo que acusas! Mi palabra vale mucho en ${place}.`,
          `Si crees que te miento, demuéstralo. Acusar en falso solo trae enemigos.`,
          `Me ofendes. No tengo motivo alguno para engañarte.`
        ], seed)
      };
    }
    if (/(animo|no te rindas|todo saldra bien|cuenta conmigo|estoy contigo|no estas solo|fuerza|tranquilo todo ira bien)/.test(n)) {
      return {
        intent: 'comfort_support',
        text: pickOne([
          `Gracias de verdad… a veces basta oír eso para recuperar fuerzas y seguir adelante.`,
          `Se agradece encontrar a alguien que aún se preocupa por los demás en tiempos difíciles.`,
          `No olvidaré tus palabras. Si algún día necesitas una mano, recuerda que tienes un aliado aquí.`
        ], seed)
      };
    }
    if (/(soy el mejor|soy la mejor|nadie me gana|derrote a|he matado|soy invencible|soy muy fuerte|soy rico|soy famosa|soy famoso)/.test(n)) {
      return {
        intent: 'brag_boast',
        text: pickOne([
          `¡Vaya, qué modesto! Me alegra ver que confianza no te falta.`,
          `Las hazañas grandes se demuestran con hechos en el camino, no solo con palabras en la plaza.`,
          `Si la mitad de lo que cuentas es verdad, pronto correrán canciones sobre ti en ${place}.`
        ], seed)
      };
    }
    if (/(dame un consejo|que me aconsejas|que harías tu|que harias tu|que me recomiendas|que debo hacer|alguna recomendacion)/.test(n)) {
      return {
        intent: 'ask_advice',
        text: pickOne([
          `Mi consejo es sencillo: lleva siempre comida de sobra, no subestimes el clima y escucha antes de hablar.`,
          `Observa bien con quién tratas antes de abrir la bolsa o el corazón.`,
          `Si dudas entre dos caminos, elige el que te permita volver entero antes del anochecer.`
        ], seed)
      };
    }
    if (/(pesadilla|sone con|soñe con|tuve un sueno|tuve un sueño|sueno raro|sueño raro|premonicion|vision)/.test(n)) {
      return {
        intent: 'strange_dream',
        text: pickOne([
          `Qué escalofrío… los antiguos dicen que los sueños repetidos avisan de cambios en el horizonte.`,
          `A veces la mente mezcla el miedo del día con las sombras de la noche. Mejor mantener los ojos abiertos.`,
          `Si vuelves a soñar lo mismo, cuéntaselo a alguien sabio del templo o del pueblo.`
        ], seed)
      };
    }
    if (/(estrellas|luna|constelacion|cielo nocturno|eclipse|noche estrellada|galaxia|firmamento)/.test(n)) {
      return {
        intent: 'stars_night',
        text: pickOne([
          `Cuando se despeja el cielo sobre ${river}, las estrellas parecen tan cerca que podrías tocarlas.`,
          `Los viajeros se guían por la noche mirando al cielo mucho mejor que por cualquier mapa.`,
          `Una luna llena tranquila siempre promete buena guardia y caminos despejados.`
        ], seed)
      };
    }
    if (/(reparar|arreglar|rompio|roto|rota|oxidado|desgastado|afilar|remendar|coser)/.test(n)) {
      return {
        intent: 'craft_repair',
        text: pickOne([
          `Con buena madera, algo de piedra y paciencia, casi cualquier herramienta vuelve a servir.`,
          `No tires lo que solo necesita un buen remiendo: cuidar el equipo salva vidas en el camino.`,
          `Si está muy dañado, busca a un artesano antes de que se parta en el peor momento.`
        ], seed)
      };
    }
    if (/(no me fio|desconfio|me estas timando|es una estafa|trampa|huele raro|algo no cuadra|sospechoso)/.test(n)) {
      return {
        intent: 'scam_doubt',
        text: pickOne([
          `Haces bien en ir con cuidado; no todo el que sonríe busca tu bien.`,
          `Te aseguro que conmigo no hay trampa, pero pregunta por ahí si necesitas quedarte tranquilo.`,
          `La desconfianza sana alarga la vida en ${place}.`
        ], seed)
      };
    }
    if (/(echo de menos|nostalgia|mi tierra|antes todo era|recuerdo cuando|cuando era nino|cuando era niño|mi antiguo hogar)/.test(n)) {
      return {
        intent: 'homesick_memory',
        text: pickOne([
          `El pasado pesa bonito y triste a la vez. Todos llevamos un lugar al que nos gustaría volver una tarde.`,
          `Los recuerdos no devuelven lo perdido, pero nos acompañan cuando el camino se hace largo.`,
          `Háblame de cómo era ese sitio cuando tengas tiempo; me gusta escuchar historias lejanas.`
        ], seed)
      };
    }
    if (/(duelo|te reto|apuesta|apostamos|una carrera|quien gana|competir|echamos una|a que no)/.test(n)) {
      return {
        intent: 'challenge_duel',
        text: pickOne([
          `¡Ho, ho! Qué ganas de gresca tienes hoy. Cuida lo que deseas, que quizá te sorprenda.`,
          `Mejor dejemos las apuestas para la taberna y las armas para el peligro real.`,
          `Acepto el reto de palabra… ¡pero no pienso ponértelo fácil!`
        ], seed)
      };
    }
    if (/(mosca|moscas|plaga de moscas|bzz|insecto|bichos voladores|enjambre)/.test(n)) {
      const hasPlague = context && Array.isArray(context.activeEvents) && context.activeEvents.includes('fly_plague');
      return {
        intent: 'world_flies',
        text: hasPlague
          ? pickOne([
              '¡Ni me lo menciones! No hay quien abra la boca sin tragarse una mosca hoy.',
              '¡Llevamos rato así! No puedes ni dejar el pan fuera un segundo.',
              'Alguien debería encender humo de hierbas en la plaza para espantar este enjambre.'
            ], seed)
          : pickOne([
              'Ahora mismo está tranquilo, pero cuando aprieta el calor cerca del río las moscas no perdonan.',
              'Mientras mantengas limpio el almacén y cubiertos los sacos, los bichos se quedan lejos.'
            ], seed)
      };
    }
    if (/(pelea|borracho|trifulca|punetazo|puñetazo|golpes|bronca|dandose|zurrando)/.test(n)) {
      const hasBrawl = context && Array.isArray(context.activeEvents) && context.activeEvents.includes('drunk_brawl');
      return {
        intent: 'world_brawl',
        text: hasBrawl
          ? pickOne([
              '¡Ahí los tienes! Ese borracho se ha puesto pesado y ya han empezado los empujones.',
              '¡Alguien debería llamar a la guardia antes de que vuelquen otro puesto!',
              'Un clásico de la plaza: dos tragos de más y medio pueblo haciendo corro.'
            ], seed)
          : pickOne([
              'Aquí las discusiones se encienden rápido cuando corre demasiado vino o cerveza.',
              'Mejor mantenerse lejos de las broncas; casi nunca acaban bien.'
            ], seed)
      };
    }
    if (/(hoguera|fuego|lumbre|brasas|calentarse|fogata)/.test(n)) {
      const hasBonfire = context && Array.isArray(context.activeEvents) && context.activeEvents.includes('bonfire_rumor');
      return {
        intent: 'world_bonfire',
        text: hasBonfire
          ? pickOne([
              '¡Qué gusto da esa hoguera en la plaza! Acércate un rato, que están contando buenas historias.',
              'Con el fuego encendido toda la ciudad parece mucho más viva.'
            ], seed)
          : pickOne([
              'Cuando refresca al anochecer, nada une más a los vecinos que una buena hoguera.',
              'Siempre conviene tener leña seca a mano para la lumbre.'
            ], seed)
      };
    }
    if (/(impuesto|impuestos|tributo|diezmo|recaudador|ley|leyes|multa|castigo)/.test(n)) {
      return {
        intent: 'taxes_law',
        text: pickOne([
          `Cada estación inventan una forma nueva de pedir más ${coin}. Uno trabaja más para el almacén que para su casa.`,
          'Las leyes mantienen el orden en la ciudad… aunque nunca pesan igual sobre todos.',
          'Mientras lleves las cuentas claras y no busques problemas con la guardia, dormirás tranquilo.'
        ], seed)
      };
    }
    if (/(verano|invierno|otono|otoño|primavera|estacion|calor|frio|frío|sequia)/.test(n)) {
      return {
        intent: 'seasons_time',
        text: pickOne([
          `Aquí cada estación se siente hasta en los huesos: o nos asamos junto a ${river} o nos cala la humedad.`,
          'Lo importante es preparar la despensa a tiempo antes de que cambie el viento.',
          'Quien no respeta el calendario del cielo termina pagándolo en la cosecha.'
        ], seed)
      };
    }
    if (/(festival|celebracion|festejo|verbena|banquete|feria|festejar)/.test(n)) {
      return {
        intent: 'festival_party',
        text: pickOne([
          `¡Una buena fiesta levanta el ánimo de todo ${place}! Música, comida y risas hasta tarde.`,
          'Cuando el pueblo se junta a celebrar, hasta los vecinos más serios bajan la guardia.',
          'Si hay banquete en la plaza, avísame el primero.'
        ], seed)
      };
    }
    if (/(fantasma|espiritu|espíritu|maldicion|embrujado|espectro|aparicion|miedo de noche)/.test(n)) {
      return {
        intent: 'ghost_mystery',
        text: pickOne([
          '¡No hables de esas cosas con la noche encima! Algunos muros viejos guardan demasiado silencio.',
          'Yo no creo en espectros… pero tampoco paso solo por las ruinas después de la medianoche.',
          'La mitad de los ruidos raros son viento y animales; la otra mitad prefiero no averiguarlo.'
        ], seed)
      };
    }
    if (/(mascota|adoptar|cachorro|gatito|gato|animal de compania|cuidar un animal)/.test(n)) {
      return {
        intent: 'pet_companion',
        text: pickOne([
          'Tener un animal leal a tu lado hace cualquier camino mucho menos solitario.',
          'Trátalo bien, dale agua y comida, y nunca te dejará atrás.',
          'Un buen perro avisa antes del peligro mejor que cualquier vigía.'
        ], seed)
      };
    }
    if (/(que bonito pueblo|me gusta este sitio|buen lugar|ciudad bonita|que feo|vaya sitio|odio este lugar|que desastre de pueblo)/.test(n)) {
      const negative = /(feo|odio|desastre|horrible|asco)/.test(n);
      return {
        intent: 'praise_place',
        text: negative
          ? pickOne([
              `Tiene sus defectos, no te lo voy a negar, pero es lo que tenemos y luchamos por sacarlo adelante.`,
              `Desde fuera es fácil criticar; cuando vives aquí le acabas cogiendo respeto a cada muro.`
            ], seed)
          : pickOne([
              `¡Me alegra oírlo! Cuesta esfuerzo levantar ${place}, pero tiene su encanto.`,
              `Cuando aprendes a mirar ${river} al atardecer, cuesta marcharse lejos.`
            ], seed)
      };
    }
    return null;
  }

  // Capa de intenciones de la época soviética (Novozarya / Kidu-Lam)
  function matchUrssIntent(cleanText, npcType, seed) {
    const n = normText(cleanText);
    if (!n) return null;
    if (/(markova|comisaria|soviet|comite|plan quinquenal|decreto|expediente|informe)/.test(n)) {
      return {
        intent: 'story_history',
        text: pickOne([
          'La comisaria Irina Markova firma cada orden desde la Casa del Soviet. Mejor llegar a tiempo.',
          'El comité central exige resultados antes de la crecida. Nadie quiere su nombre en un expediente.',
          'Si tienes informes o suministros para Novozarya, habla claro y sin rodeos.'
        ], seed)
      };
    }
    if (/(canal|dique|bomba|crecida|inundacion|novozarya|kidu lam|barro)/.test(n)) {
      return {
        intent: 'water',
        text: pickOne([
          'Las bombas del canal trabajan sin descanso. Si el dique cede, el sector entero se anega.',
          'Los convoyes hacia Kidu-Lam dependen de que mantengamos el perímetro seco.',
          'El agua baja turbia desde el norte; revisa las compuertas antes de que oscurezca.'
        ], seed)
      };
    }
    if (/(racion|cartilla|cola|rublo|estraperlo|contrabando|suministro|almacen|vodka|pan)/.test(n)) {
      return {
        intent: 'trade_market',
        text: npcType === 'oficial_estraperlo'
          ? pickOne([
              'Baja la voz, camarada… tengo piezas y conservas que no figuran en el inventario oficial.',
              'Aquí lo que falta se consigue con discreción y sin hacer preguntas.'
            ], seed)
          : pickOne([
              'La cola del almacén empieza antes del alba. Trae tus vales si quieres ración caliente.',
              'Con los suministros justos, cada carga de comida y piedra cuenta el doble.'
            ], seed)
      };
    }
    if (/(brigada|tractor|taller|fabrica|turno|trabajo|cuota)/.test(n)) {
      return {
        intent: 'work',
        text: pickOne([
          'Las brigadas no paran ni con lluvia. Mientras haya cuota pendiente, nadie descansa.',
          'En el taller necesitan madera, piedra y manos firmes. El tractor no se arregla solo.'
        ], seed)
      };
    }
    if (/(adios|hasta luego|nos vemos|me voy|cuidate|chao|hasta pronto)/.test(n)) {
      return {
        intent: 'farewell',
        text: pickOne([
          'Cuídate ahí fuera, camarada.',
          'Mantén la ruta y nos vemos en el próximo turno.'
        ], seed)
      };
    }
    return null;
  }

  // Capa de intenciones históricas de la Corona de Aragón (1479–1491)
  function matchMedievalAragonIntent(cleanText, npcType, seed) {
    const n = normText(cleanText);
    if (!n) return null;
    if (/(fueros|justicia de aragon|lanuza|cortes|tarazona|firma de derecho)/.test(n)) {
      return {
        intent: 'aragon_law',
        text: pickOne([
          'Aquí primero se juran los Fueros de Aragón y luego se obedece al rey.',
          'El Justicia de Aragón vela por que nadie, ni noble ni enviado real, pise la ley.',
          'Desde las Cortes de Tarazona de 1484 el equilibrio entre el reino y la Corona es delicado.'
        ], seed)
      };
    }
    if (/(santangel|colon|genoves|indias|poniente|1492|maravedi|viaje|oceano|atlantico)/.test(n)) {
      return {
        intent: 'aragon_voyage',
        text: pickOne([
          'Habla bajo… Luis de Santángel está estudiando las cuentas de ese marino genovés.',
          'Dicen que quieren cruzar hacia poniente para llegar a las Indias. ¿Locura o fortuna?',
          'Si el Consulado del Mar en Barcelona confirma esas cartas, 1492 cambiará el mundo.'
        ], seed)
      };
    }
    if (/(lonja|seda|pere compte|boveda|gotic)/.test(n)) {
      return {
        intent: 'aragon_history',
        text: pickOne([
          'Pere Compte lleva desde 1483 alzando la Lonja de la Seda en Valencia: será la maravilla del reino.',
          'Con buena piedra caliza de la sierra, esas columnas parecerán palmeras de piedra.'
        ], seed)
      };
    }
    if (/(aljaferia|inquisicion|tribunal|torre del trovador|pergamino)/.test(n)) {
      return {
        intent: 'aragon_law',
        text: pickOne([
          'Desde que se instaló el tribunal en la Aljafería en 1486, muchos miden cada palabra en el patio.',
          'La Aljafería guarda muros moros, salones reales y demasiados secretos en la torre.'
        ], seed)
      };
    }
    if (/(tirant|martorell|libro|imprenta|novela|caballero)/.test(n)) {
      return {
        intent: 'aragon_book',
        text: pickOne([
          '¡Tirant lo Blanch se imprimió en Valencia en 1490 y ya corre de mano en mano!',
          'En esa novela un caballero vence más con ingenio y marinería que solo con la espada.'
        ], seed)
      };
    }
    if (/(reyes|fernando|isabel|granada|corona|aragon|zaragoza|valencia|barcelona|teruel|mudejar|cierzo)/.test(n)) {
      return {
        intent: 'aragon_history',
        text: pickOne([
          'Fernando II heredó la Corona en 1479: Zaragoza, Valencia y Barcelona caminan juntas… aunque cada una con sus leyes.',
          'Mientras la guerra de Granada ocupa a los Reyes, aquí el cierzo y el comercio mandan cada día.',
          'Las torres mudéjares de Teruel y el oro de las cuatro barras nos recuerdan quiénes somos.'
        ], seed)
      };
    }
    return null;
  }

  // ── SINTETIZADOR CONVERSACIONAL NATURAL (CERO "NO ENTENDÍ ESO") ────────────
  const _CONFUSED_RE = /(no entend|no te entend|no comprend|rep[ií]teme|puedes repetir|no te sigo|habla m[aá]s claro|no s[eé] a qu[eé] te refieres|dilo de otra forma|¿eh\?)/i;

  function _pickTopicReply(n, ctx, npc, seed) {
    const era = currentEra();
    const isAragon = era === 'medieval';
    const isUrss = era === 'urss';
    const river = isAragon ? 'el Ebro' : (isUrss ? 'el canal' : 'el Éufrates');
    const place = isAragon ? 'Zaragoza' : (isUrss ? 'la plaza del sector' : 'la ciudad');
    const coin = isAragon ? 'florines' : (isUrss ? 'rublos' : 'siclos de cebada');
    const rainNote = ctx && ctx.isRaining
      ? ' Y con esta lluvia encima, cualquiera prefiere resguardarse bajo techado.'
      : '';
    const rumor = (window.MESO_ROUTINES && window.MESO_ROUTINES.recentRumors && window.MESO_ROUTINES.recentRumors()[0]);
    const rumorBit = rumor ? ` Por cierto, dicen que ${String(rumor.text).toLowerCase()}.` : '';

    if (/(que tal|como estas|como vas|como andas|todo bien|como te va|que hay)/.test(n)) {
      return {
        intent: 'smalltalk',
        text: pickOne([
          `Voy tirando, que no es poco en ${place}. Entre el ajetreo del día y vigilar que no falte el pan, apenas queda un respiro.${rainNote}`,
          `Hoy amanecí con buen ánimo, aunque las noticias que bajan por ${river} nunca dejan de traer sorpresas. ¿Y tú qué tal llevas el camino?`,
          `Cansado, no te voy a engañar, pero con salud y ganas de charlar un rato. Cuéntame, ¿qué te trae hoy por aquí?${rumorBit}`
        ], seed)
      };
    }
    if (/(quien eres|como te llamas|tu nombre|a que te dedicas|que haces|cual es tu trabajo)/.test(n)) {
      const nName = (npc && npc.name) || 'un vecino más';
      const nTitle = (npc && npc.title) ? `, ${npc.title}` : '';
      return {
        intent: 'identity',
        text: pickOne([
          `Me llaman ${nName}${nTitle}. Llevo años viendo pasar caravanas, tormentas y caras nuevas por ${place}.`,
          `Soy ${nName}${nTitle}. No soy persona de grandes títulos, pero conozco bien cada esquina y quién cumple su palabra aquí.`,
          `Aquí me conocen como ${nName}${nTitle}. Trabajo desde que sale el sol hasta que se encienden los braseros junto a ${river}.`
        ], seed)
      };
    }
    if (/(trabajo|oficio|dinero|precio|caro|barato|pagar|comprar|vender|mercado|comercio|oro|plata|florin|siclo|rublo|cosecha)/.test(n)) {
      return {
        intent: 'economy',
        text: pickOne([
          `Los ${coin} corren menos que el agua de ${river}, amigo. Si buscas buen trato, escucha primero en la plaza antes de soltar la bolsa.`,
          `El comercio cambia con cada luna: hoy suben el trigo y la piedra, mañana llega una barca cargada y todo da un vuelco.`,
          `Hay que trabajar duro y mirar dos veces cada cuenta. Nadie regala nada en ${place}, pero un trato justo siempre abre puertas.${rainNote}`
        ], seed)
      };
    }
    if (/(comida|hambre|comer|pan|trigo|cebada|vino|agua|sed|beber|cena|almuerzo|taberna|meson|posada)/.test(n)) {
      return {
        intent: 'food',
        text: pickOne([
          `Si tienes hambre, el aroma de pan recién hecho siempre guía al buen viajero. Nada levanta el ánimo como una buena ración caliente.`,
          `Un trago fresco y algo de comer convierten cualquier mal día en una charla agradable.${rainNote}`,
          `Mientras las huertas a orillas de ${river} den fruto, no nos faltará mesa. Eso sí, el agua buena hay que cuidarla.`
        ], seed)
      };
    }
    if (/(familia|madre|padre|hijo|hija|hermano|hermana|mujer|marido|amor|corazon|extraño|solo|triste|alegre|feliz|miedo|enfad)/.test(n)) {
      return {
        intent: 'emotion',
        text: pickOne([
          `Te entiendo más de lo que imaginas. Al final, por muy grandes que sean los muros o los reinos, lo que nos sostiene son los nuestros.`,
          `Es bueno decirlo en voz alta. En tiempos tan revueltos, guardar todo por dentro pesa más que una armadura entera.`,
          `Todos tenemos días en que el corazón pesa un poco más. Quédate a charlar un momento si te ayuda a despejarte.${rainNote}`
        ], seed)
      };
    }
    if (/(dios|dioses|fe|rezar|iglesia|templo|alma|muerte|vida|destino|suerte|sentido|filosof|tiempo|futuro|pasado)/.test(n)) {
      return {
        intent: 'philosophy',
        text: pickOne([
          `Esa es pregunta para una larga noche junto al fuego. Yo creo que el destino pone los ríos y el viento, pero el remo lo empuñamos nosotros.`,
          `Mucha gente vive con prisas sin mirar el cielo. Al final, lo único seguro es el paso del tiempo y la huella que dejamos en los demás.`,
          `He oído a sabios y a gente humilde discutir eso mismo. A veces la respuesta más sincera está en hacer bien lo que tienes delante hoy.`
        ], seed)
      };
    }
    if (/(guerra|batalla|luchar|pelea|espada|arma|enemigo|peligro|miedo|sangre|bandido|guardia|matar|atacar|robar)/.test(n)) {
      return {
        intent: 'danger',
        text: pickOne([
          `Habla con prudencia de esas cosas. Aquí basta una chispa para que dos vecinos se encaren o aparezca la guardia haciendo preguntas.`,
          `El acero resuelve poco y deja cicatrices largas. Mantén los ojos abiertos en los caminos y no confíes a ciegas en extraños.`,
          `Si hay peligro cerca, mejor ir acompañado y con la cabeza fría. Ya hemos visto demasiados líos acabar mal en ${place}.`
        ], seed)
      };
    }
    if (/(viajar|camino|lejos|norte|sur|este|oeste|ciudad|reino|tierra|mundo|mapa|barco|mar|rio|bosque|sierra)/.test(n)) {
      return {
        intent: 'travel',
        text: pickOne([
          `Los caminos cambian mucho según la estación. Sigue siempre el curso de ${river}: te dará agua, sombra y gente que sabe guiar.`,
          `Quien camina lejos vuelve con mejores historias y menos prejuicios. Pero lleva provisiones, buen calzado y una manta seca.${rainNote}`,
          `Más allá de la muralla el mundo es ancho y está lleno de sorpresas. Algunos buscan fortuna; otros simplemente un sitio en paz.`
        ], seed)
      };
    }
    if (/(secreto|rumor|chisme|noticia|pasa|cuenta|cuentame|novedad|extraño|misterio)/.test(n)) {
      return {
        intent: 'rumor',
        text: pickOne([
          `Si te digo la verdad, cada día corre una historia nueva por ${place}. La mitad es habladuría… y la otra mitad suele ser cierta.${rumorBit}`,
          `Baja un poco la voz. Se comenta que pronto llegarán noticias importantes de fuera, y no todos están preparados para lo que viene.`,
          `Aquí nadie guarda un secreto mucho tiempo: entre el mercado y la fuente todo termina sabiéndose antes del anochecer.`
        ], seed)
      };
    }
    if (/(chiste|broma|gracia|risa|reir|divert|aburr|tonteria|jaja)/.test(n)) {
      return {
        intent: 'humor',
        text: pickOne([
          `¡Ja! Hacía falta reírse un poco hoy. Dicen que un mercader entró a regatear con un burro y el único que salió ganando fue el burro.`,
          `Tienes buen humor para los tiempos que corren. Eso vale más que un saco lleno de ${coin}.`,
          `No se me da mal contar historias, aunque para chistes buenos mejor pregúntale al tabernero después del segundo vaso.`
        ], seed)
      };
    }
    if (/(gracias|majo|amable|bueno|genial|guay|perfecto|me gusta|te admiro|crack|excelente|bien hecho)/.test(n)) {
      return {
        intent: 'praise',
        text: pickOne([
          `Se agradece oír una palabra amable de vez en cuando. Aquí casi todo el mundo viene con prisas o quejas.`,
          `¡Vaya, gracias! Da gusto encontrarse con gente educada. Si necesitas un consejo o compañía para charlar, ya sabes dónde estoy.`,
          `Me sacas una sonrisa. Con personas así da menos pereza enfrentarse a una jornada entera de trabajo.`
        ], seed)
      };
    }
    if (/(si|claro|vale|ok|perfecto|seguro|aja|entendido|no|nunca|jamas|nada|tampoco|quizas|tal vez|depende)\b/.test(n) && n.length <= 18) {
      return {
        intent: 'ack',
        text: pickOne([
          `Ya veo por dónde vas. A veces pocas palabras dicen más que un discurso entero. ¿Quieres que hablemos de algo más?`,
          `Tiene todo el sentido. Cuéntame qué piensas hacer ahora o qué buscas por ${place}.`,
          `Me parece bien. Si te apetece seguir charlando, pregúntame por el camino, la gente o lo que está pasando hoy.`
        ], seed)
      };
    }
    // Fallback SIEMPRE natural y en personaje (jamás "no entendí eso")
    const snippet = String(ctx && ctx.rawSnippet || '').slice(0, 42).replace(/["«»]/g, '');
    const about = snippet ? `«${snippet}»` : 'eso';
    return {
      intent: 'conversational',
      text: pickOne([
        `Mmm, qué curioso que menciones ${about}. No todo el mundo en ${place} se detiene a pensar en esas cosas, pero yo diría que siempre hay algo de verdad en lo que dices.${rumorBit}`,
        `Me dejas pensando en ${about}… Aquí cerca de ${river} cada cual ve el mundo a su manera. ¿Qué te ha hecho sacar ese tema hoy?${rainNote}`,
        `No había oído plantear así ${about}, la verdad. Me gusta la gente que habla sin rodeos; cuéntame un poco más si te apetece.`,
        `Interesante lo que dices de ${about}. En días como hoy se agradecen conversaciones que se salgan de la rutina de siempre.`
      ], seed)
    };
  }

  function applyReaction(npc, intent) {
    const rx = INTENT_REACTIONS[intent] || INTENT_REACTIONS.unknown;
    if (!npc) return rx;
    const now = Date.now();
    try {
      const ex = (typeof npc.x === 'number') ? npc.x : (npc.col || 0);
      const ey = (typeof npc.y === 'number') ? npc.y : (npc.row || 0);
      const pl = window.player;
      const side = (pl && pl.x >= ex) ? 1 : -1;
      if (pl) {
        npc.dir = pl.x < ex ? 'left' : 'right';
        pl.dir = ex < pl.x ? 'left' : 'right';
        pl._pose = { name: rx.playerPose || 'look', until: now + Math.min(1300, rx.ms), ms: Math.min(1300, rx.ms), side: -side };
      }
      npc._pose = { name: rx.pose || 'look', until: now + rx.ms, ms: rx.ms, side };
      if (rx.shake) npc._fxShake = { born: now, ms: 260 };
      if (window.spawnFloatingText) {
        window.spawnFloatingText(ex + 0.5, ey - 0.68, rx.fx, { color: rx.color, force: true, life: 1350 });
      }
    } catch (e) {}
    return rx;
  }

  function reply(npc, text) {
    if (!enabled || !window.MesoDialogue || typeof window.MesoDialogue.reply !== 'function') return null;
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;
    const npcId = archetype(npc);
    const era = currentEra();
    const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
    const playerId = playerIdOf(playerName);
    const instanceId = stableInstanceId(npc);
    const context = buildLiveContext(playerName, npc);
    const seed = cleanText.length + Date.now() % 97;
    try {
      if (era === 'medieval') {
        const aragonMatch = matchMedievalAragonIntent(cleanText, npcId, seed);
        if (aragonMatch) {
          const reaction = applyReaction(npc, aragonMatch.intent);
          persistDebounced();
          return {
            npcId,
            instanceId,
            playerId,
            era,
            text: aragonMatch.text,
            analysis: { intent: aragonMatch.intent, reason: 'contexto Corona de Aragón (1479-1491)', easterEgg: false },
            reaction,
            mood: moodForIntent(aragonMatch.intent),
            source: 'naram-aragon'
          };
        }
      }
      if (era === 'urss') {
        const urssMatch = matchUrssIntent(cleanText, npcId, seed);
        if (urssMatch) {
          const reaction = applyReaction(npc, urssMatch.intent);
          persistDebounced();
          return {
            npcId,
            instanceId,
            playerId,
            era,
            text: urssMatch.text,
            analysis: { intent: urssMatch.intent, reason: 'contexto URSS (Novozarya)', easterEgg: false },
            reaction,
            mood: moodForIntent(urssMatch.intent),
            source: 'naram-urss'
          };
        }
      }
      if (era === 'mesopotamia') {
        const mesoMatch = matchMesoIntent(cleanText, context, npcId, seed);
        if (mesoMatch) {
          if (mesoMatch.event) {
            recordEvent(npc, mesoMatch.event, { reason: mesoMatch.intent });
          }
          const reaction = applyReaction(npc, mesoMatch.intent);
          persistDebounced();
          return {
            npcId,
            instanceId,
            playerId,
            era,
            text: mesoMatch.text,
            analysis: { intent: mesoMatch.intent, reason: 'contexto mesopotámico', easterEgg: false },
            reaction,
            mood: moodForIntent(mesoMatch.intent),
            source: 'naram-meso'
          };
        }
      }
      const extraMatch = matchExtraSituationIntent(cleanText, context, npcId, era, seed);
      if (extraMatch) {
        const reaction = applyReaction(npc, extraMatch.intent);
        persistDebounced();
        return {
          npcId,
          instanceId,
          playerId,
          era,
          text: extraMatch.text,
          analysis: { intent: extraMatch.intent, reason: 'situación conversacional NARAM', easterEgg: false },
          reaction,
          mood: moodForIntent(extraMatch.intent),
          source: 'naram-extra'
        };
      }
      const result = window.MesoDialogue.reply({
        npcId,
        instanceId,
        playerId,
        era,
        text: cleanText,
        context
      });
      persistDebounced();
      const rawIntent = (result && result.analysis && result.analysis.intent) || 'unknown';
      const rawText = (result && typeof result.text === 'string') ? result.text.trim() : '';
      const isConfused = !rawText || rawIntent === 'unknown' || rawIntent === 'fallback' || _CONFUSED_RE.test(rawText);
      if (isConfused) {
        const smart = _pickTopicReply(normText(cleanText), Object.assign({}, context, { rawSnippet: cleanText }), npc, seed);
        const rx = applyReaction(npc, smart.intent);
        return {
          npcId,
          instanceId,
          playerId,
          era,
          text: smart.text,
          analysis: { intent: smart.intent, reason: 'síntesis contextual NARAM', easterEgg: false },
          reaction: rx,
          mood: moodForIntent(smart.intent),
          source: 'naram-smart'
        };
      }
      result.reaction = applyReaction(npc, rawIntent);
      result.mood = moodForIntent(rawIntent);
      return result;
    } catch (e) {
      console.warn('[NARAM] Respuesta descartada por una petición inválida.', e);
      return null;
    }
  }

  const VALID_EVENTS = new Set(['helped', 'stole', 'mission', 'gift', 'greeted', 'insulted', 'rescued']);

  function recordEvent(npc, eventName, details) {
    if (!enabled || !window.MesoDialogue || typeof window.MesoDialogue.recordEvent !== 'function') return false;
    if (!VALID_EVENTS.has(eventName)) return false;
    try {
      const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
      window.MesoDialogue.recordEvent(archetype(npc), currentEra(), eventName, Object.assign({
        instanceId: stableInstanceId(npc),
        playerId: playerIdOf(playerName)
      }, details || {}));
      persistDebounced();
      return true;
    } catch (e) {
      console.warn('[NARAM] No se pudo registrar el evento.', e);
      return false;
    }
  }

  window.MesoNaram = {
    enabled: () => enabled,
    setEnabled: (value) => {
      enabled = !!value;
      try { localStorage.setItem('meso.naram.enabled', enabled ? '1' : '0'); } catch (e) {}
      return enabled;
    },
    reply,
    recordEvent,
    exportState: () => {
      try { return window.MesoDialogue ? window.MesoDialogue.exportState() : null; } catch (e) { return null; }
    },
    inspect: (npc) => {
      try {
        if (!window.MesoDialogue || typeof window.MesoDialogue.inspect !== 'function') return null;
        const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
        return window.MesoDialogue.inspect(archetype(npc), currentEra(), {
          instanceId: stableInstanceId(npc),
          playerId: playerIdOf(playerName)
        });
      } catch (e) { return null; }
    },
    quickTopics: (npc) => {
      const playerName = typeof window.nombreDelJugador === 'function' ? window.nombreDelJugador() : 'Adapa';
      const ctx = buildLiveContext(playerName, npc);
      const era = currentEra();
      let list;
      if (era === 'medieval') {
        list = [
          { label: 'Fueros de Aragón', text: '¿Qué se dice de los Fueros y el Justicia de Aragón?' },
          { label: 'Viaje a poniente', text: '¿Qué cuentan de Santángel y ese marino genovés?' },
          { label: 'La Lonja', text: '¿Cómo va la obra de la Lonja de la Seda?' },
          { label: 'Tirant lo Blanch', text: '¿Has leído Tirant lo Blanch?' },
          { label: '¿Algún rumor?', text: '¿Qué rumores corren por la ciudad?' },
          { label: 'Cuéntame un chiste', text: 'Dime un chiste' }
        ];
      } else if (era === 'urss') {
        list = [
          { label: '¿Algún rumor?', text: '¿Qué rumores corren por el sector?' },
          { label: 'Suministros', text: '¿Cómo va el reparto de suministros hoy?' },
          { label: 'El canal', text: '¿Cómo está la crecida del canal?' },
          { label: 'Trabajo', text: '¿Cómo va la jornada en la plaza?' },
          { label: 'Cuéntame un chiste', text: 'Dime un chiste' }
        ];
      } else {
        list = [
          { label: '¿Algún rumor?', text: '¿Qué rumores corren por el pueblo?' },
          { label: 'Cocodrilos del río', text: '¿Cómo están los cocodrilos del río?' },
          { label: 'Sobre Kidu', text: '¿Has visto a Kidu?' },
          { label: 'Fauna y aves', text: '¿Qué sabes de los pájaros y gacelas?' },
          { label: 'Mercado', text: '¿Cómo van los precios en el mercado?' },
          { label: 'Cuéntame un chiste', text: 'Dime un chiste' },
          { label: 'Halago', text: 'Eres muy majo' }
        ];
      }
      if (ctx.isRaining) list.unshift({ label: '¡Qué lluvia!', text: '¿Crees que escampará pronto esta tormenta?' });
      return list;
    }
  };

  restore();

  try {
    const canvas = document.getElementById('naram-memory-map');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const points = [[110,38],[54,79],[167,72],[42,145],[103,126],[178,151],[109,188],[74,180]];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(104,190,180,0.38)';
      ctx.lineWidth = 1;
      [[0,1],[0,2],[1,4],[2,4],[1,3],[3,5],[4,5],[4,7],[5,6],[7,6]].forEach(([a,b]) => {
        ctx.beginPath();
        ctx.moveTo(points[a][0], points[a][1]);
        ctx.lineTo(points[b][0], points[b][1]);
        ctx.stroke();
      });
      points.forEach((point, index) => {
        ctx.beginPath();
        ctx.fillStyle = index % 3 === 0 ? 'rgba(202,167,95,0.82)' : 'rgba(151,210,202,0.78)';
        ctx.arc(point[0], point[1], index % 3 === 0 ? 3.6 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } catch (e) {}

  window.MESO_NARAM = window.MesoNaram;
})();
