/* Adaptador experimental de NARAM para MESOBUILDER. */
(function () {
  'use strict';

  const SAVE_KEY = 'meso.naram.memory.v1';
  const ARCHETYPE_MAP = {
    farmer: 'farmer',
    farmer_south: 'farmer',
    farmer_north: 'farmer',
    merchant: 'merchant',
    guard: 'guard',
    gate_guard: 'guard',
    commissar: 'guard',
    scribe: 'scribe',
    priestess: 'priestess',
    drunk: 'drunk',
    villager: 'villager',
    shepherd: 'shepherd',
    elder: 'elder',
    storyteller: 'storyteller',
    survivor: 'survivor',
    oficial_estraperlo: 'oficial_estraperlo',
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
    return {
      playerName: playerName,
      timeLabel,
      dateLabel,
      weather: weatherLabel,
      weatherId,
      isRaining: weatherId === 'rain' || weatherId === 'storm' || weatherId === 'drizzle',
      locations: {
        sacerdotisa: 'el templo del norte',
        mercader: 'la plaza del mercado',
        guardia: 'las puertas de la ciudad'
      },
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
    unknown:           { pose: 'shrug', playerPose: 'think', fx: '?',     color: '#E0D6C0', ms: 1500 }
  };

  function pickOne(arr, seed) {
    return arr[Math.abs(Math.floor(seed)) % arr.length];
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
          source: 'naram-meso'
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
      if (result && typeof result.text === 'string') {
        const intent = (result.analysis && result.analysis.intent) || 'unknown';
        result.reaction = applyReaction(npc, intent);
        return result;
      }
      return null;
    } catch (e) {
      console.warn('[NARAM] Respuesta descartada por una petición inválida.', e);
      return null;
    }
  }

  function recordEvent(npc, eventName, details) {
    if (!enabled || !window.MesoDialogue || typeof window.MesoDialogue.recordEvent !== 'function') return false;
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
        return window.MesoDialogue.inspect(archetype(npc), window._currentEpoch || 'mesopotamia', {
          instanceId: stableInstanceId(npc),
          playerId: playerIdOf(playerName)
        });
      } catch (e) { return null; }
    },
    quickTopics: (npc) => {
      const ctx = buildLiveContext('Adapa', npc);
      const list = [
        { label: '¿Algún rumor?', text: '¿Qué rumores corren por el pueblo?' },
        { label: 'Cocodrilos del río', text: '¿Cómo están los cocodrilos del río?' },
        { label: 'Sobre Kidu', text: '¿Has visto a Kidu?' },
        { label: 'Fauna y aves', text: '¿Qué sabes de los pájaros y gacelas?' },
        { label: 'Mercado', text: '¿Cómo van los precios en el mercado?' },
        { label: 'Cuéntame un chiste', text: 'Dime un chiste' },
        { label: 'Halago', text: 'Eres muy majo' }
      ];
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
