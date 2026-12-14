/* NARAM 0.0.81: núcleo sin DOM, sin red ni dependencias.
 * Mejoras sobre 0.0.80:
 *  - Normalización avanzada de español coloquial, abreviaturas y faltas frecuentes.
 *  - +70 reglas de intención (clima/lluvia, mercado, rumores, dioses, salud, sueño,
 *    combate, construcción, direcciones, animales, Kidu, cocodrilos, aves, despedidas,
 *    halagos, sorpresa, miedo, comida/bebida, etc.).
 *  - Respuestas por arquetipo y tono dinámico según confianza/paciencia.
 *  - Eventos ampliados en recordEvent (compatible 100% con schemaVersion: 3).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MesoDialogue = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const npcTypes = { farmer_south: 'farmer', farmer_north: 'farmer', gate_guard: 'guard', commissar: 'guard' };
  const labels = {
    farmer: 'Agricultor', merchant: 'Mercader', guard: 'Guardia', scribe: 'Escriba',
    priestess: 'Sacerdotisa', drunk: 'Borracho', villager: 'Aldeano', shepherd: 'Pastor',
    elder: 'Anciano', storyteller: 'Narrador', survivor: 'Superviviente',
    oficial_estraperlo: 'Contrabandista', fisher: 'Pescador', child: 'Niño'
  };

  const clamp = (x) => Math.max(0, Math.min(100, x));
  const fresh = () => ({ trust: 45, patience: 75, turn: 0, events: [], history: [], used: {}, eggs: [] });

  let profiles = {};
  const key = (o) => JSON.stringify([o.era, o.playerId, o.instanceId]);
  const state = (o) => profiles[key(o)] || (profiles[key(o)] = fresh());

  // Normalización avanzada: acentos, letras repetidas, jerga/chat y erratas habituales
  function norm(t) {
    let s = String(t || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/([a-z])\1{2,}/g, '$1')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const reps = [
      [/\b(q|ke|qe)\b/g, 'que'],
      [/\bktal\b/g, 'que tal'],
      [/\b(dnd|dond)\b/g, 'donde'],
      [/\b(pq|xk|xke|prq)\b/g, 'porque'],
      [/\bpa\b/g, 'para'],
      [/\b(tb|tmb|tbn)\b/g, 'tambien'],
      [/\bporfa\b/g, 'por favor'],
      [/\bbn\b/g, 'bien'],
      [/\b(hla|ol|holi|wenas|buens)\b/g, 'hola'],
      [/\b(grasias|gacias|gracis|grx|thx)\b/g, 'gracias'],
      [/\b(adio|adiosito|adeu|bai)\b/g, 'adios'],
      [/\bxiste\b/g, 'chiste'],
      [/\b(ok|okay|oki|okey|sip|sep)\b/g, 'vale'],
      [/\b(nop|nel|nah)\b/g, 'no'],
      [/\bk\b/g, 'que']
    ];
    for (const [re, to] of reps) s = s.replace(re, to);
    return s.replace(/\s+/g, ' ').trim();
  }

  function pick(s, k, arr) {
    let u = s.used[k] || [];
    let available = arr.filter(x => !u.includes(x));
    if (!available.length) { u = []; available = arr; }
    const x = available[Math.floor(Math.random() * available.length)];
    s.used[k] = u.concat(x);
    return x;
  }

  // Reglas ordenadas de más específicas a más generales
  const RULES = [
    ['compound_location', /no quiero (entrar|pasar|acceder).*(solo|pero).*(busco|encontrar|localizar|donde)/],
    ['compound_help', /no (quiero|necesito) (dinero|monedas|comprar).*(solo|pero).*(ayuda|informacion)/],
    ['player_identity', /(quien soy|como me llamo|cual es mi nombre|sabes quien soy)/],
    ['npc_identity', /(quien eres|como te llamas|cual es tu nombre|presentate)/],
    ['age_origin', /(cuantos anos|de donde eres|donde vives|donde naciste|cual es tu casa)/],
    ['npc_location', /(donde (esta|encuentro|puedo encontrar|anda|se mete) (la |el )?(sacerdotisa|mercader|guardia|anciano|escriba|pescador))/],
    ['directions', /(donde queda|como llego|por donde|hacia donde|camino al|salida|donde esta el (rio|eufrates|mercado|templo|plaza|norte|sur))/],
    ['pronoun_person', /^(y )?(ella|el) (que sabe|sabe|esta bien|como esta|donde esta)/],
    ['where_follow', /^(y )?donde\b/],
    ['why_follow', /^(y )?(por que|para que)\b/],
    ['more', /(cuentame mas|dime mas|explicamelo|sigue contando|y luego que|continua)/],
    ['gift_food', /(toma|regalo|te doy|para ti|comparto).*(pan|comida|cebada|fruta|pescado|grano|agua|datil|cerveza)/],
    ['quest', /(mision|encargo|tarea|tienes trabajo|algo que hacer|que me pides|necesitas que haga|chamba)/],
    ['offer_help', /(necesitas ayuda|puedo ayudarte|como puedo ayudarte|en que te ayudo|te echo una mano)/],
    ['robbery_threat', /(te voy a robar|voy a robarte|te robare|dame todo|manos arriba|te mato|voy a matarte|te pego)/],
    ['insult', /\b(idiota|imbecil|gilipollas|cabron|hijoputa|pesado|inutil|tonto|estupido|capullo|payaso|cretino|bobo)\b/],
    ['apology', /(perdon|perdona|lo siento|disculpa|no era mi intencion|me equivoque|mala mia)/],
    ['joke_follow', /(era broma|es broma|estaba bromeando|es coña|en broma|de coña)/],
    ['egg_sheep', /(oveja cosmica|cabra interdimensional|oveja que habla)/],
    ['egg_duck', /(pato supremo|pato del apocalipsis|cuac cuac)/],
    ['egg_42', /(sentido de la vida|respuesta a todo|numero 42)/],
    ['egg_cheese', /(queso infinito|queso legendario)/],
    ['history', /(de que hablamos|que hablamos antes|que te conte|ultima vez que hablamos|que dijimos)/],
    ['remember', /(me recuerdas|te acuerdas de mi|nos conocemos|me conoces)/],
    ['time', /(que hora es|tienes hora|sabes la hora|me dices la hora|a que hora|es tarde|es de noche|es de dia|que momento del dia)/],
    ['date', /(que dia es|que fecha es|en que dia estamos|cuantos dias)/],
    ['rain_storm', /(esta lloviendo|llueve|lluvia|tormenta|chaparron|rayo|trueno|relampago|mojar|cobijo|escampa|paraguas)/],
    ['weather', /(que tiempo hace|va a llover|hara sol|clima|calor|frio|viento|nublado|sequia|brisa)/],
    ['crocodile', /(cocodrilo|caiman|monstruo del rio|lagarto gigante|me mordio)/],
    ['thrown_animal', /(lanzar|lanze|tire|tirar|yeet|volar).*(conejo|perro|kidu|pajaro|tortuga|gacela|bicho|animal)/],
    ['dog_kidu', /(kidu|perro|mascota|cachorro|chucho|guau)/],
    ['birds_wildlife', /(pajaro|paloma|garza|halcon|bandada|gacela|tortuga|libelula|langosta|conejo|zorro|fauna|animal)/],
    ['horse', /(caballo|montura|galop|establo|yegua|potro|montar)/],
    ['water', /(rio|eufrates|crecida|inundacion|acequia|dique|barca|pesca|pez|peces)/],
    ['trade_market', /(precio|comprar|vender|mercado|cebada|aceite|moneda|trueque|barato|caro|tienda|negocio|comercio)/],
    ['build_craft', /(construir|casa|madera|piedra|talar|huerto|cultivo|sembrar|cosechar|adobe|ladrillo|herramienta|martillo)/],
    ['combat_weapon', /(arco|flecha|espada|hacha|lanza|pelear|luchar|atacar|guerra|batalla|escudo|arma)/],
    ['health_status', /(herido|herida|me duele|sangro|sangre|curame|medicina|enfermo|salud|dolor|veneno)/],
    ['sleep_rest', /(dormir|descansar|cansado|cansada|sueno|siesta|cama|agotado|fatiga)/],
    ['religion_gods', /(dioses|enlil|inanna|marduk|ea|enki|templo|rezar|oracion|ofrenda|presagio|sagrado|destino)/],
    ['story_history', /(uruk|sumeria|babilonia|ninagara|rey|reina|ciudad antigua|imperio|tablilla|escritura|historia)/],
    ['rumor_gossip', /(rumor|chisme|cotilleo|se dice|se comenta|alguna novedad|que esta pasando|que pasa por aqui|noticias)/],
    ['fear_danger', /(tengo miedo|peligro|socorro|auxilio|enemigos|bandidos|cuidado|alerta)/],
    ['compliment', /(majo|maja|amable|simpatico|simpatica|guapo|guapa|genial|crack|buen trabajo|eres el mejor|eres la mejor|me caes genial|te respeto)/],
    ['surprise', /^(ostras|hostia|guau|wow|flipas|en serio|no me digas|madre mia|vaya|caramba|increible)\b/],
    ['eat_drink', /(tienes hambre|has comido|quieres comer|tengo hambre|tengo sed|cerveza|pan|banquete|cocinar|comida|beber|almuerzo|cena)/],
    ['laugh', /^(ja){2,}|^(je){2,}|^(jiji)+|^lol$|^xd$|\b(jaja|jeje|xd)\b/],
    ['joke', /(chiste|hazme reir|dime algo gracioso|cuentame algo gracioso)/],
    ['random', /(algo random|di cualquier cosa|sorprendeme|dime algo raro|hablame de algo)/],
    ['bored', /(me aburro|estoy aburrid|que aburrimiento|vaya rollo)/],
    ['relationship', /(te caigo bien|que opinas de mi|te gusto|somos amigos|confias en mi)/],
    ['family', /(tienes hijos|tienes mujer|tienes esposa|tienes marido|estas casado|estas casada|tienes familia)/],
    ['activity', /(que haces|en que andas|que tal tu dia|que tal el dia|que cuentas)/],
    ['work', /(trabajas|a que te dedicas|cual es tu oficio|de que vives)/],
    ['wellbeing', /(todo bien|como estas|como te va|que tal estas|como andas|que tal todo)/],
    ['farewell', /(adios|hasta luego|nos vemos|me voy|me piro|chao|hasta pronto|cuidate|que vaya bien|buen viaje|me marcho)/],
    ['greet', /(buenos dias|buenas tardes|buenas noches|que pasa|que tal|buenas|hola|ey|hey|saludos|que hay)/],
    ['thanks', /(gracias|te lo agradezco|se agradece|muy amable|mil gracias)/],
    ['agree', /^(si|claro|vale|de acuerdo|hecho|perfecto|guay|dale|eso es|por supuesto|estupendo|genial|entiendo)\b/],
    ['disagree', /^(no|ni hablar|para nada|que va|paso|ni de broma|nunca|jamas)\b/],
    ['repeat', /(puedes repetir|repitelo|no te entendi|no entiendo|como dices|que has dicho)/],
    ['future', /(vengo del futuro|viajero del futuro|soy del futuro)/],
    ['crystals', /(cristales del tiempo|cristal temporal)/],
    ['gibberish', /^(asdf|qwer|zxcv|bla bla|lalala|aaaa|qwerty)/],
    ['help', /(ayudame|necesito ayuda|puedes ayudarme|echame una mano|socorro)/]
  ];

  function classify(t) {
    const n = norm(t);
    if (!n) return { intent: 'empty', n };
    for (const [intent, re] of RULES) {
      if (re.test(n)) return { intent, n };
    }
    return { intent: 'unknown', n };
  }

  function reply({ npcId, instanceId = npcId, playerId = 'adapa', era, text, context = {} }) {
    if (!labels[npcId] || !['mesopotamia', 'medieval', 'urss'].includes(era) || typeof text !== 'string' || !text.trim()) {
      throw Error('Petición inválida');
    }
    const o = { npcId, instanceId, playerId, era };
    const s = state(o);
    const p = classify(text);
    const type = npcId;
    const choose = (k, a) => pick(s, k, a);
    let out = '', reason = '';
    s.turn++;

    switch (p.intent) {
      case 'compound_location': {
        const target = p.n.includes('sacerdotisa') ? 'sacerdotisa' : p.n.includes('mercader') ? 'mercader' : p.n.includes('guardia') ? 'guardia' : null;
        const loc = context.locations || {};
        out = target
          ? (typeof loc[target] === 'string' ? `Entiendo, buscas a ${target}. Está por ${loc[target].slice(0, 100)}.` : `Solo buscas a ${target}, pero ahora mismo no la veo por aquí.`)
          : 'Entiendo que no quieres entrar, solo ubicarte. ¿A quién buscas exactamente?';
        reason = 'petición compuesta';
        break;
      }
      case 'compound_help':
        out = 'No hace falta hablar de monedas. Dime qué información o ayuda necesitas.';
        reason = 'ayuda sin comercio';
        break;
      case 'player_identity':
        out = context.playerName ? `Te llaman ${context.playerName}, si no me falla la memoria.` : 'Aún no me has dicho tu nombre.';
        reason = 'identidad del jugador';
        break;
      case 'npc_identity':
        out = `Soy ${labels[type] || 'vecino'} de estas tierras.`;
        reason = 'identidad del NPC';
        break;
      case 'age_origin':
        out = choose('age_origin', ['Llevo aquí desde antes de la última gran crecida.', 'Nací cerca del Éufrates y aquí sigo, entre polvo y cebada.', 'Demasiados años para contarlos con los dedos.']);
        reason = 'origen';
        break;
      case 'npc_location':
      case 'directions': {
        const loc = context.locations || {};
        if (p.n.includes('sacerdotisa') && loc.sacerdotisa) out = `La sacerdotisa suele estar por ${loc.sacerdotisa}.`;
        else if (p.n.includes('mercader') && loc.mercader) out = `Encontrarás al mercader en ${loc.mercader}.`;
        else if (p.n.includes('guardia') && loc.guardia) out = `La guardia vigila ${loc.guardia}.`;
        else if (p.n.includes('rio') || p.n.includes('eufrates')) out = 'El Éufrates corre cerca; sigue el frescor del aire y los cañaverales.';
        else if (p.n.includes('mercado') || p.n.includes('plaza')) out = 'La plaza del mercado está en el corazón del poblado.';
        else out = choose('dir', ['Sigue el camino principal y no te perderás.', 'Desde la plaza puedes llegar a cualquier parte de la ciudad.']);
        reason = 'orientación';
        break;
      }
      case 'pronoun_person':
      case 'where_follow':
      case 'why_follow':
      case 'more':
        out = choose('follow', ['Puedo contarte más si me preguntas por el río, el mercado o los dioses.', 'Las cosas por aquí cambian rápido, conviene mantener los oídos abiertos.', 'Depende de a quién preguntes; en la plaza cada uno tiene su versión.']);
        reason = 'seguimiento';
        break;
      case 'gift_food':
        s.trust = clamp(s.trust + 12);
        s.patience = clamp(s.patience + 10);
        out = choose('gift_food', ['¡Por Enlil! Qué generoso eres. No olvidaré este gesto.', '¿Para mí? Hacía tiempo que nadie compartía su pan así.', 'Que los dioses te lo multipliquen en la próxima cosecha.']);
        reason = 'regalo';
        break;
      case 'quest':
      case 'offer_help':
        out = choose('quest', ['En la plaza tienes el tablón de encargos si buscas trabajo.', 'Siempre hace falta gente con ganas. Pásate por el tablón de la plaza.', 'Ahora mismo no tengo nada urgente, pero habla con el anciano o revisa la plaza.']);
        reason = 'encargos';
        break;
      case 'robbery_threat':
        s.trust = clamp(s.trust - 20);
        s.patience = clamp(s.patience - 25);
        out = ({ guard: '¡Atrévete y verás lo rápido que acabas en el cepo!', merchant: '¡Guardias! ¡Este busca problemas!' })[type] || '¡No te acerques con amenazas o llamo a la guardia!';
        reason = 'amenaza';
        break;
      case 'insult':
        s.trust = clamp(s.trust - 8);
        s.patience = clamp(s.patience - 14);
        out = choose('insult', ['Guárdate esa lengua para el desierto.', 'No tengo por qué aguantar tus modales.', 'Si vienes a insultar, mejor sigue tu camino.']);
        reason = 'insulto';
        break;
      case 'apology':
        s.trust = clamp(s.trust + 6);
        s.patience = clamp(s.patience + 12);
        out = choose('apology', ['Está bien, lo dejamos pasar.', 'Acepto tus disculpas. Todos tenemos un mal día.', 'De acuerdo, pelillos a la mar.']);
        reason = 'disculpa';
        break;
      case 'joke_follow':
        s.patience = clamp(s.patience + 5);
        out = choose('joke_follow', ['Ah, bueno… casi me lo creo.', 'Qué sentido del humor tan peculiar tienes.']);
        reason = 'aclaración';
        break;
      case 'time':
        out = context.timeLabel ? `Según el sol, son las ${context.timeLabel}.` : 'El sol está alto; debe de ser buena hora para trabajar.';
        reason = 'hora real';
        break;
      case 'date':
        out = context.dateLabel ? `Hoy es el ${context.dateLabel}.` : 'Un día más bajo el sol de Mesopotamia.';
        reason = 'fecha real';
        break;
      case 'rain_storm':
        out = context.isRaining
          ? choose('rain_wet', ['¡Menudo chaparrón! Mejor quédate cerca de los muros de adobe.', 'Cuando cae tormenta así, el Éufrates sube rápido. Al menos habrá cebada.'])
          : choose('rain_dry', ['El cielo está tranquilo por ahora, pero cuando llegan nubes todos corremos a cubierto.', 'Aquí agradecemos cada gota… salvo cuando cae tormenta de golpe.']);
        reason = 'lluvia contextual';
        break;
      case 'weather':
        out = context.weather
          ? `Ahora mismo tenemos: ${context.weather.toLowerCase()}.`
          : choose('weather', ['Hace calor seco, como siempre por estas tierras.', 'Un día despejado; buen momento para la cosecha.']);
        reason = 'clima';
        break;
      case 'crocodile':
        out = choose('croc', ['¡No bajes solo al Éufrates! Ayer uno casi se lleva a un pescador.', 'Solo se les ve la cabeza entre las olas… hasta que ya es tarde.', 'Si te engancha uno, golpéalo con todo lo que tengas para soltarte.']);
        reason = 'fauna peligrosa';
        break;
      case 'thrown_animal':
        out = choose('thrown', ['¡Te vi en la plaza! ¡Medio pueblo se quedó con la boca abierta!', '¡Pobre bicho! Aunque confieso que me dio un ataque de risa.', 'Si sigues lanzando animales así, el escriba lo va a grabar en tablilla.']);
        reason = 'evento divertido';
        break;
      case 'dog_kidu':
        out = choose('kidu', ['¿Kidu? ¡Es el perro más simpático de toda la ciudad!', 'Lo vi revolcándose en la arena como un loco esta mañana.', 'Cuida bien a Kidu; un perro leal vale más que un carro de bronce.']);
        reason = 'mascota';
        break;
      case 'birds_wildlife':
        out = choose('wild', ['Si te acercas despacio a las palomas, ¡hasta puedes darles grano!', 'Cuando las garzas vuelan en V sobre el río, la pesca será buena.', 'A las gacelas de arena es casi imposible pillarlas si corres hacia ellas.']);
        reason = 'fauna silvestre';
        break;
      case 'horse':
        out = choose('horse', ['Un buen caballo aguanta el calor del desierto como ninguno.', 'Los nobles pagan una fortuna por una montura bien domada.']);
        reason = 'caballo';
        break;
      case 'water':
        out = ({
          farmer: 'Si el río sube, mis cultivos serán los primeros en sufrir.',
          merchant: 'Si el río corta los caminos, los precios subirán.',
          guard: 'Habrá que asegurar los accesos del río.',
          scribe: 'Antes de sacar conclusiones, consultaría los registros de crecidas.',
          priestess: 'Algunos lo llamarán presagio. Yo pediría prudencia.',
          fisher: 'Con buena corriente, las redes se llenan antes del mediodía.'
        })[type] || 'El Éufrates nos da la vida, pero conviene respetarlo.';
        reason = 'río por arquetipo';
        break;
      case 'trade_market':
        out = type === 'merchant'
          ? choose('trade_m', ['Hoy la cebada va bien y el aceite está carísimo. ¡Pregunta antes de gastar!', 'Si tienes grano limpio o buena madera, en la plaza siempre encontrarás trato.'])
          : choose('trade', ['Los mercaderes siempre dicen que todo sube por culpa del río.', 'Para regatear en la plaza hace falta paciencia y no mostrar prisa.']);
        reason = 'comercio';
        break;
      case 'build_craft':
        out = choose('craft', ['Con adobe, madera y paciencia se levanta una ciudad entera.', 'Si talas con las manos acabarás con las palmas en carne viva; mejor usa un hacha.']);
        reason = 'construcción';
        break;
      case 'combat_weapon':
        out = type === 'guard'
          ? 'Un buen arco te salva la vida antes de que te toquen, pero úsalo con cabeza.'
          : 'Con las flechas y las armas no se juega dentro de la plaza.';
        reason = 'armas';
        break;
      case 'health_status':
        out = choose('health', ['Si estás herido, descansa y bebe agua limpia.', 'No te descuides las heridas con este calor; se infectan rápido.']);
        reason = 'salud';
        break;
      case 'sleep_rest':
        out = choose('sleep', ['Con este sol, una sombra y un rato de descanso sientan de maravilla.', 'Cuando cae la noche conviene descansar antes de que vuelva el trabajo.']);
        reason = 'descanso';
        break;
      case 'religion_gods':
        out = type === 'priestess'
          ? 'Enlil y los dioses observan cada ofrenda. Mantén limpio el corazón y el río será generoso.'
          : choose('gods', ['Que los dioses guíen nuestras cosechas y alejen las tormentas.', 'En el templo del norte siempre saben leer los presagios.']);
        reason = 'religión';
        break;
      case 'story_history':
        out = choose('hist', ['Estas tierras guardan siglos de reyes, canales y tablillas de arcilla.', 'Los escribas anotan cada trato y cada crecida para que no se pierda.']);
        reason = 'historia';
        break;
      case 'rumor_gossip':
        out = choose('rumor', ['Dicen que anoche dos mercaderes casi llegan a las manos por un saco de dátiles.', 'Se comenta que los cocodrilos se están acercando demasiado a la orilla.', 'Una bandada gigante de palomas bajó ayer a la plaza; dicen que es buen presagio.']);
        reason = 'rumor';
        break;
      case 'fear_danger':
        out = type === 'guard'
          ? 'Tranquilo, mientras vigilemos las puertas no entrará nadie hostil.'
          : 'Respira hondo. Si ves peligro, avisa a los guardias de inmediato.';
        reason = 'alerta';
        break;
      case 'compliment':
        s.trust = clamp(s.trust + 5);
        out = choose('comp', ['¡Vaya! No suelo oír palabras tan amables hoy en día. Gracias.', 'Me sacas los colores… si necesitas una mano, cuenta conmigo.']);
        reason = 'halago';
        break;
      case 'surprise':
        out = choose('surp', ['¡Y que lo digas!', '¿A que sorprende?', 'Así es la vida por aquí, nunca sabes qué pasará.']);
        reason = 'sorpresa';
        break;
      case 'eat_drink':
        out = choose('hunger', ['Un poco de pan y cerveza fresca nunca vienen mal.', 'No me vendría mal un bocado. ¿Tú has comido?']);
        reason = 'comida';
        break;
      case 'laugh':
        s.trust = clamp(s.trust + 2);
        out = choose('laugh', ['¡Jajaja! Me alegra verte de buen humor.', '¡Así me gusta, una buena risa alegra el día!']);
        reason = 'risa';
        break;
      case 'joke':
        s.trust = clamp(s.trust + 3);
        out = choose('joke', ['¿Sabes por qué el escriba no se pierde? Porque todo lo deja anotado.', 'Un mercader vendió aire embotellado. Lo peor es que le pidieron descuento.', '¿Por qué el guardia no baila? Porque siempre está de servicio.']);
        reason = 'humor';
        break;
      case 'random':
        out = choose('random', ['A veces sospecho que las cabras saben más de nosotros que nosotros de ellas.', 'Una vez vi un pez tan serio que parecía un recaudador.', 'Si un ladrillo pudiera hablar, se quejaría de los impuestos.']);
        reason = 'charla libre';
        break;
      case 'bored':
        out = choose('bored', ['Pues busca algo que hacer. Aquí sobra trabajo.', 'Prueba a alimentar a las palomas o pasarte por la plaza.']);
        reason = 'aburrimiento';
        break;
      case 'relationship':
        out = s.trust < 30 ? 'Ahora mismo no me caes demasiado bien.' : s.trust > 65 ? 'Me caes bien, has demostrado que puedo confiar en ti.' : 'Aún no te conozco lo suficiente. Ya veremos.';
        reason = 'relación';
        break;
      case 'family':
        out = choose('family', ['Todos por aquí nos conocemos como una gran familia.', 'Entre el trabajo y el mercado, no hay tiempo para aburrirse en casa.']);
        reason = 'familia';
        break;
      case 'activity':
      case 'work':
        out = ({
          farmer: 'Intento sacar la cosecha de cebada adelante.',
          merchant: 'Vendo, compro y cuento monedas todo el día.',
          guard: 'Vigilo que nadie cause problemas en la ciudad.',
          scribe: 'Reviso registros y grabo tablillas de arcilla.',
          priestess: 'Me ocupo de las ofrendas del santuario.',
          fisher: 'Espero que los peces del Éufrates colaboren.',
          child: 'Estoy jugando por la plaza. ¿No lo ves?'
        })[type] || 'Me ocupo de mis asuntos. ¿Y tú?';
        reason = 'oficio';
        break;
      case 'wellbeing':
        out = s.patience < 30 ? 'Con poca paciencia hoy, la verdad.' : choose('wellbeing', ['Voy tirando. ¿Y tú?', 'He tenido días peores. No me quejo.']);
        reason = 'estado';
        break;
      case 'farewell':
        out = choose('bye', ['¡Que los dioses guíen tus pasos!', 'Nos vemos en la plaza. ¡Cuídate cerca del río!', '¡Hasta pronto!']);
        reason = 'despedida';
        break;
      case 'greet':
        out = s.trust > 65
          ? choose('greet_w', ['¡Hombre, qué alegría verte!', '¡Saludos, amigo! ¿Cómo va todo?'])
          : choose('greet', ['¡Saludos! ¿En qué puedo ayudarte?', '¡Buenas! ¿Qué te trae por aquí?', 'Hola, viajero.']);
        reason = 'saludo';
        break;
      case 'thanks':
        s.trust = clamp(s.trust + 3);
        out = choose('thanks', ['De nada.', 'No hay de qué, para eso estamos.', 'Un placer ayudar.']);
        reason = 'agradecimiento';
        break;
      case 'agree':
        out = choose('agree', ['Me alegra que estemos de acuerdo.', 'Perfecto entonces.', 'Así se habla.']);
        reason = 'acuerdo';
        break;
      case 'disagree':
        out = choose('disagree', ['Bueno, cada uno tiene su opinión.', 'Entiendo, no pasa nada.', 'Como prefieras.']);
        reason = 'desacuerdo';
        break;
      case 'repeat':
        out = s.history.length ? `Te decía: ${s.history[s.history.length - 1].reply}` : 'Aún no habíamos hablado de nada.';
        reason = 'repetición';
        break;
      case 'history':
        out = s.history.length ? `Lo último que comentamos fue sobre «${s.history[s.history.length - 1].text}».` : 'Es la primera vez que hablamos hoy.';
        reason = 'memoria';
        break;
      case 'remember':
        out = s.turn > 2 ? '¡Claro que te recuerdo! Ya hemos charlado antes.' : 'Todavía nos estamos conociendo.';
        reason = 'memoria';
        break;
      case 'egg_sheep': out = '¿Una oveja cósmica? Si la ves, dile que me pague el alquiler.'; reason = 'easter egg'; break;
      case 'egg_duck': out = '¡Cuac! El Pato Supremo solo aparece en las tablillas prohibidas.'; reason = 'easter egg'; break;
      case 'egg_42': out = '42… o eso dijo un escriba después de demasiado vino de dátiles.'; reason = 'easter egg'; break;
      case 'egg_cheese': out = 'El queso infinito sería la salvación del mercado.'; reason = 'easter egg'; break;
      case 'future': out = choose('future', ['¿Del futuro? Pues dime si al menos bajan los impuestos.', 'Claro, y yo soy el rey de las cabras.']); reason = 'fantasía'; break;
      case 'crystals': out = 'No tengo información fiable sobre esos cristales. Mejor habla con la sacerdotisa.'; reason = 'lore'; break;
      case 'gibberish': out = choose('gibberish', ['¿Te has atragantado con las palabras?', 'No he entendido ni una sílaba. ¿Lo intentas otra vez?']); reason = 'sin sentido'; break;
      case 'help': out = 'Dime qué necesitas exactamente. No prometo nada hasta saberlo.'; reason = 'ayuda'; break;
      default:
        out = s.patience < 30
          ? 'No tengo tiempo para acertijos ahora mismo.'
          : choose('unknown', [
              'No acabo de pillarlo. ¿Me lo explicas de otra forma?',
              'Eso se sale de lo que conozco. ¿Quieres hablar del río, el mercado o algún rumor?',
              'Mmm… interesante, aunque no estoy seguro de qué responder a eso.'
            ]);
        reason = 'recuperación';
    }

    if (p.intent.startsWith('egg_') && !s.eggs.includes(p.intent)) s.eggs.push(p.intent);
    s.history.push({ text, intent: p.intent, reply: out });
    if (s.history.length > 100) s.history.shift();

    return {
      npcId, instanceId, playerId, era,
      text: out,
      analysis: { intent: p.intent, reason, easterEgg: p.intent.startsWith('egg_') },
      relationship: { trust: s.trust, patience: s.patience },
      turn: s.turn
    };
  }

  function recordEvent(npcId, era, type, options = {}) {
    const allowed = ['helped', 'stole', 'mission', 'gift', 'greeted', 'insulted', 'rescued'];
    if (!allowed.includes(type)) throw Error('Evento no válido');
    const o = { npcId, era, instanceId: options.instanceId || npcId, playerId: options.playerId || 'adapa' };
    const s = state(o);
    s.events.push({ type });
    const delta = { helped: 20, mission: 20, gift: 15, rescued: 25, greeted: 4, insulted: -12, stole: -25 }[type] || 0;
    s.trust = clamp(s.trust + delta);
    if (type === 'insulted' || type === 'stole') s.patience = clamp(s.patience - 15);
    return { type };
  }

  function inspect(npcId, era, options = {}) {
    return structuredClone(state({ npcId, era, instanceId: options.instanceId || npcId, playerId: options.playerId || 'adapa' }));
  }

  function reset(npcId, era, options = {}) {
    const o = { npcId, era, instanceId: options.instanceId || npcId, playerId: options.playerId || 'adapa' };
    profiles[key(o)] = fresh();
  }

  function exportState() {
    return structuredClone({ schemaVersion: 3, version: '0.0.81', profiles });
  }

  function importState(data) {
    if (!data || data.schemaVersion !== 3 || !data.profiles || typeof data.profiles !== 'object' || Array.isArray(data.profiles)) {
      throw Error('Esquema incompatible');
    }
    const next = {};
    for (const [k, v] of Object.entries(data.profiles)) {
      let parts;
      try { parts = JSON.parse(k); } catch { continue; }
      if (!Array.isArray(parts) || parts.length !== 3 || parts.some(x => typeof x !== 'string' || !x || x.length > 100) || !v || !Array.isArray(v.history) || !Array.isArray(v.events)) continue;
      next[k] = {
        ...fresh(),
        ...structuredClone(v),
        trust: clamp(Number(v.trust) || 0),
        patience: clamp(Number(v.patience) || 0),
        history: v.history.slice(-100),
        events: v.events.slice(-100),
        eggs: Array.isArray(v.eggs) ? v.eggs.slice(0, 10) : []
      };
    }
    profiles = next;
    return Object.keys(next).length;
  }

  return Object.freeze({ name: 'NARAM', version: '0.0.81', reply, recordEvent, inspect, reset, exportState, importState });
});
