// engine/game-engine-story-utils.js
// ─────────────────────────────────────────────────────────────────────────────
// DATOS Y ARTE DEL GUION, sin estado del motor.
//
// Extraído de `game-engine.js` (29.000 líneas). Las cuatro funciones de aquí son
// PURAS (0 variables libres): los textos por época, el guion de las escenas del
// mapa, las misiones de la historia y el dibujo de la bandera del relato de
// arranque. Se pueden mover sin `deps`, sin fábrica y sin riesgo.
//
// Herramienta para comprobar esto antes de mover algo más:
//   node tools/refactor-deps.mjs engine/game-engine.js --faciles 0
// ─────────────────────────────────────────────────────────────────────────────

// Animación de construcción de la bandera (relato de arranque de la URSS).
export function drawAnimatedUSSRFlagSequence(ctx, W, H, t, isLastPhase) {
  // USSR flag construction animation
  const flagCx = W / 2;
  const flagCy = H / 2 - 60;
  const flagWidth = 180;
  const flagHeight = 120;

  // Animation progress (0 to 1)
  const animDuration = isLastPhase ? 3000 : 2800;
  const animProgress = Math.min(1, t / animDuration);

  // Phase 1: Red background appears
  ctx.fillStyle = '#E63946';
  ctx.fillRect(flagCx - flagWidth/2, flagCy - flagHeight/2, flagWidth * Math.min(1, animProgress * 1.2), flagHeight);

  // Phase 2: Yellow hammer and sickle appear (after 40% done)
  if (animProgress > 0.4) {
    const hammerProgress = Math.min(1, (animProgress - 0.4) / 0.4);
    ctx.fillStyle = '#FFD60A';
    ctx.globalAlpha = 0.9;

    // Draw simplified hammer
    const hammerX = flagCx - 40;
    const hammerY = flagCy - 20;
    const hammerSize = 25 * hammerProgress;

    // Hammer handle
    ctx.fillRect(hammerX, hammerY + hammerSize * 0.6, hammerSize * 0.8, hammerSize * 0.4);
    // Hammer head
    ctx.fillRect(hammerX - hammerSize * 0.3, hammerY, hammerSize * 0.8, hammerSize * 0.5);

    // Draw simplified sickle (crescent)
    const sickleX = flagCx + 35;
    const sickleY = flagCy - 15;
    const sickleRadius = 20 * hammerProgress;

    ctx.beginPath();
    ctx.arc(sickleX, sickleY, sickleRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD60A';
    ctx.fill();

    // Inner arc to create sickle shape
    ctx.fillStyle = '#000000';
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.arc(sickleX + sickleRadius * 0.4, sickleY, sickleRadius * 0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1.0;
  }

  // Phase 3: Star appears at top (after 70% done)
  if (animProgress > 0.7) {
    const starProgress = Math.min(1, (animProgress - 0.7) / 0.3);
    ctx.fillStyle = '#FFD60A';
    ctx.globalAlpha = starProgress;

    // Draw 5-pointed star
    const starX = flagCx;
    const starY = flagCy - flagHeight/2 + 25;
    const starSize = 18 * starProgress;

    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const radius = i % 2 === 0 ? starSize : starSize * 0.4;
      const x = starX + radius * Math.cos(angle);
      const y = starY + radius * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }

  // At the end, show title text
  if (animProgress > 0.85) {
    const textAlpha = Math.min(1, (animProgress - 0.85) / 0.15);
    ctx.globalAlpha = textAlpha * 0.8;
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px serif';
    ctx.fillStyle = '#FFD60A';
    ctx.fillText('NOVOZARYA', flagCx, H / 2 + 80);
    ctx.font = '14px serif';
    ctx.fillStyle = 'rgba(255,214,10,0.7)';
    ctx.fillText('Under construction. The future is yours to build.', flagCx, H / 2 + 110);
    ctx.globalAlpha = 1.0;
  }
}

// ── INTRODUCCIÓN AL MUNDO (última fase del relato de arranque) ───────────────
// Pedido: «hacer una breve introducción al mundo cuando comienza una partida,
// mostrando sitios importantes y contando el contexto». El contenido sale del
// canon narrativo (docs/GUION-NARRATIVO.md) y va POR ÉPOCA, para que el jugador
// sepa qué lugares le esperan y qué está en juego antes de tomar el control.
export function introWorldBriefing(epoch) {
  if (epoch === 'urss') {
    return {
      titulo: 'NOVOZARYA · URSS (1926)',
      contexto: [
        'Nieve, acero y una anomalía geomagnética tras la prueba en la presa hidroeléctrica.',
        'La comisaria Markova exige el control del "núcleo" mientras el río amenaza el distrito.'
      ],
      lugares: [
        { n: 'Apeadero de Novozarya', d: 'donde Gavril Denisov vigila los trenes y el nivel del agua.' },
        { n: 'El Archivo Técnico', d: 'Arkady Volkov custodia allí una tablilla de arcilla de cuatro mil años.' },
        { n: 'El Callejón Obrero', d: 'el ex-oficial Kozlov comercia en el mercado negro.' },
        { n: 'La Comisaría', d: 'Irina Markova dirige la milicia y busca el Oráculo para el Estado.' }
      ]
    };
  }
  if (epoch === 'medieval') {
    return {
      titulo: 'CORONA DE ARAGÓN · SIGLO XIII',
      contexto: [
        'Lluvias negras, plagas y ceniza caen sobre una villa fortificada.',
        'La Inquisición atribuye la fractura del cielo a la brujería y persigue el Speculum Diluvii.'
      ],
      lugares: [
        { n: 'El Bosque del Umbral', d: 'donde Kidu te reconoce entre la niebla y la lluvia.' },
        { n: 'El Scriptorium', d: 'Fray Anselmo traduce los pergaminos que mencionan el Melammu.' },
        { n: 'La Cripta de la Abadía', d: 'el Inquisidor Rodolfo Díaz custodia el segundo fragmento.' },
        { n: 'La Torre Astronómica', d: 'el observatorio donde fijar la constelación hacia 1926.' }
      ]
    };
  }
  return {
    titulo: 'MESOPOTAMIA · 2150 a.C.',
    contexto: [
      'El cielo parpadea con destellos eléctricos y el Éufrates anuncia el gran Diluvio.',
      'Los fragmentos del Oráculo de Melammu están fracturando las épocas.'
    ],
    lugares: [
      { n: 'Kidu-Lam', d: 'tu hogar original y las ruinas donde espera Kishdu el Anciano.' },
      { n: 'Nínagara', d: 'la ciudad del rey Ur-Nammu, amenazada por saqueadores de Gutium.' },
      { n: 'El Archivo del Templo', d: 'el Escriba Imitti ayuda a descifrar las tablillas cuneiformes.' },
      { n: 'El Zigurat de Enlil-Ama', d: 'donde la sacerdotisa custodia la primera referencia estelar.' }
    ]
  };
}

// Guion de las «escenas del mapa» (los textos que salen al llegar a un sitio).
export function getMapSceneScript(trigger) {
  try {
    const epochNow = window._currentEpoch || 'mesopotamia';
    const name = (trigger && trigger.villageName) || 'el lugar';
    switch ((trigger && trigger.scriptId) || '') {
      case 'origin-memory':
        if (epochNow === 'urss') {
          return [
            'Las brasas se han apagado, pero el olor a combustible mojado sigue en el aire.',
            `Aquí empezó todo: ${name} aún resiste entre nieve, barro y silencio.`,
            'Las tablas chamuscadas y los sacos rotos recuerdan por qué no puedes detenerte.',
            'Cada hora que pierdes aquí acerca la crecida a quienes aún dependen de ti.'
          ];
        }
        if (epochNow === 'medieval') {
          return [
            'Los cercados rotos y las cenizas hablan por sí solas.',
            `En ${name}, el saqueo aún parece reciente.`,
            'No queda gloria aquí: solo la obligación de seguir el camino y avisar al norte.',
            'Tus pasos pesan, pero la tormenta pesará más si nadie actúa.'
          ];
        }
        return [
          'La tierra conserva huellas de la incursión y del fuego.',
          `Las ruinas de ${name} te recuerdan la deuda que has jurado saldar.`,
          'No puedes reconstruir este lugar todavía, pero sí impedir que el diluvio borre otros.',
          'Respiras hondo. El camino al norte sigue abierto.'
        ];
      case 'capital-arrival':
        if (epochNow === 'urss') {
          return [
            `Los accesos de ${name} están saturados de camiones, centinelas y órdenes gritadas al viento.`,
            'Detrás de los focos y las garitas, toda la ciudad funciona como una máquina a punto de romperse.',
            'Aquí se decidirá si la región aguanta la crecida o cae en el desorden.',
            'Debes entrar, escuchar y convencer a quien todavía conserve mando.'
          ];
        }
        if (epochNow === 'medieval') {
          return [
            `Las murallas de ${name} se alzan sobre el camino como una promesa de refugio.`,
            'Mercaderes, monjes y guardias cruzan las puertas sin saber que la tormenta ya viene.',
            'Si el prior escucha tu aviso, aún habrá tiempo para preparar graneros y barcas.',
            'Si no, toda esta villa acabará aislada.'
          ];
        }
        return [
          `Nínagara — ${name} para sus gentes — respira bajo polvo, bronce y plegarias.`,
          'Las puertas monumentales y los patios abarrotados esconden una ciudad confiada.',
          'Nadie aquí imagina todavía la magnitud del diluvio.',
          'Tu aviso debe llegar al templo antes de que el río hable más alto que tú.'
        ];
      case 'trading-post-rumors':
        if (epochNow === 'urss') {
          return [
            'Bajo los toldos se cambian latas, piezas de motor y rumores por igual.',
            'Un carretero jura haber visto el canal del norte reventar dos compuertas en una sola noche.',
            'Otro habla de convoyes militares saliendo al amanecer hacia una base del distrito.',
            'Si necesitas información, este puesto comercial oye antes que nadie el crujido del sistema.'
          ];
        }
        if (epochNow === 'medieval') {
          return [
            'Los viajeros regatean pan, hierro y noticias con el mismo gesto cansado.',
            'Un peregrino habla de puentes anegados río arriba; un carretero menciona un fuerte movilizado.',
            'Las rutas aún no están cortadas, pero el miedo ya viaja más rápido que las mulas.',
            'Aquí las historias son advertencias si sabes escuchar.'
          ];
        }
        return [
          'Las caravanas traen sal, grano y presagios.',
          'Los mercaderes hablan de niveles extraños en el río y de campamentos reforzando rutas al norte.',
          'A veces el comercio detecta antes que los reyes cuándo el mundo está a punto de cambiar.',
          'Quizá convenga seguir esas voces antes de que el camino desaparezca.'
        ];
      case 'military-perimeter':
        if (epochNow === 'urss') {
          return [
            `La base de ${name} no parece un barrio: parece una orden convertida en hormigón.`,
            'Las patrullas siguen rutas precisas, los focos barren el fango y cada garita observa el canal.',
            'Aquí el distrito guarda combustible, radios y hombres suficientes para sostener una retirada o imponer disciplina.',
            'Si la situación empeora, este lugar será bisagra entre evacuación y ley marcial.'
          ];
        }
        if (epochNow === 'medieval') {
          return [
            `El fuerte de ${name} domina la llanura con una calma áspera.`,
            'Centinelas recorren almenas y patio interior mientras los establos y almacenes se preparan para un asedio.',
            'No es una villa: es una frontera armada, lista para cerrar el paso o abrir un corredor de auxilio.',
            'Si el reino cae en pánico, aquí se decidirá quién cruza y quién queda atrás.'
          ];
        }
        return [
          `La guarnición de ${name} ha convertido la ribera en un tablero de vigilancia.`,
          'Arqueros, torres y depósitos protegidos anuncian que el poder también teme al agua.',
          'No es un mercado ni un templo: es un punto de contención, hecho para resistir y mandar.',
          'Tal vez, cuando llegue el caos, la salvación pase primero por aquí.'
        ];
      case 'river-crossing':
        if (epochNow === 'urss') {
          return [
            'El canal central baja cargado de hielo oscuro, troncos y basura de media región.',
            'Si esta corriente sube un palmo más, las orillas empezarán a tragarse caminos y depósitos.',
            'Ahora mismo el mapa aún respira; pronto podría convertirse en una cadena de islas rotas.',
            'Necesitas aliados antes de que el agua decida por todos.'
          ];
        }
        if (epochNow === 'medieval') {
          return [
            'El agua corre más rápida de lo que debería para esta estación.',
            'Los juncos se inclinan como si ya conocieran la tormenta que viene detrás.',
            'Cruzar todavía es posible. Mañana, quizá no.',
            'Memoriza el cauce: pronto será juez del viaje.'
          ];
        }
        return [
          'El río parece tranquilo solo a distancia.',
          'De cerca, el barro reciente y la corriente tensa cuentan otra historia.',
          'Los ancianos tenían razón: las aguas están reuniendo fuerza.',
          'Cuando vuelvas por aquí, este paso quizá ya no exista.'
        ];
      default:
        return ['El lugar guarda más historia de la que muestra a simple vista.'];
    }
  } catch (e) {
    return ['El lugar guarda más historia de la que muestra a simple vista.'];
  }
}

// Misiones del guion por época (la lista se indexa por capítulo).
export function buildStoryQuestsForEpoch(epochId) {
  if (epochId === 'urss') {
    return [
      null,
      { id: 'story_ch1', title: 'La Anomalía de Novozarya',
        desc: 'Habla con Gavril Denisov, busca a Arkady Volkov en el archivo y entrega el aviso a la comisaria Irina Markova.',
        target: 1, progress: 0, reward: { food: 2, stone: 1 },
        watch: null, isStory: true },
      { id: 'story_ch2', title: 'El Núcleo del Melammu',
        desc: 'Reúne 5 comida y 3 piedra (o negocia con Kozlov un Nagant M1895 por 3 comida y 2 piedra) y vuelve con Markova.',
        target: 8, progress: 0, reward: { food: 3, stone: 2 },
        watch: null, isStory: true },
      { id: 'story_ch3', title: 'Convergencia en el Observatorio',
        desc: 'Dirígete al Observatorio de Novozarya para decidir el destino del Oráculo de Melammu.',
        target: 1, progress: 1, reward: {},
        watch: null, isStory: true, done: true }
    ];
  }
  if (epochId === 'medieval') {
    return [
      null,
      { id: 'story_ch1', title: 'La Reliquia de Hierro y Ceniza',
        desc: 'Explora la villa fortificada, traduce los textos con Fray Anselmo y enfrenta al Inquisidor Rodolfo Díaz en la abadía.',
        target: 1, progress: 0, reward: { food: 2, stone: 1 },
        watch: null, isStory: true },
      { id: 'story_ch2', title: 'El Speculum Diluvii',
        desc: 'Reúne 5 comida y 3 piedra y recupera el fragmento medieval y la carta astronómica.',
        target: 8, progress: 0, reward: { food: 5, stone: 2 },
        watch: null, isStory: true },
      { id: 'story_ch3', title: 'El Segundo Salto',
        desc: 'Sube a la torre astronómica del monasterio, alinea la constelación y cruza el portal hacia 1926.',
        target: 1, progress: 1, reward: {},
        watch: null, isStory: true, done: true }
    ];
  }
  return [
    null,
    { id: 'story_ch1', title: 'El Resplandor de Nínagara',
      desc: 'Viaja a Nínagara, habla con el Escriba Imitti y entrega a la Sacerdotisa Enlil-Ama el aviso de Kishdu.',
      target: 1, progress: 0, reward: { food: 2, stone: 1 },
      watch: null, isStory: true },
    { id: 'story_ch2', title: 'La Tablilla de Enlil',
      desc: 'Lleva al templo 5 cebada/comida y 3 piedra para resistir el asalto y obtener la primera referencia estelar.',
      target: 8, progress: 0, reward: { food: 5, stone: 2 },
      watch: null, isStory: true },
    { id: 'story_ch3', title: 'El Primer Umbral',
      desc: 'Sube al Observatorio, sintetiza el Cristal del Tiempo y cruza el portal hacia la siguiente época.',
      target: 1, progress: 1, reward: {},
      watch: null, isStory: true, done: true }
  ];
}

// ── BARRERA DEL IDIOMA DIEGÉTICA (§8.2) ───────────────────────────────────────
// Sustituye un porcentaje determinista de letras por glifos de la época cuando
// la comprensión aún no ha alcanzado el 100 % (tras hablar con el traductor).
const GLYPHS_BY_EPOCH = {
  mesopotamia: ['𒀭', '𒆠', '𒌓', '𒀀', '𒈗', '𒂗', '𒅎', '𒋾'],
  medieval:    ['Æ', 'Þ', 'Ð', 'Œ', '†', '‡', 'ſ', 'ꝺ'],
  urss:        ['Д', 'Ж', 'Ф', 'Я', 'Б', 'Г', 'Й', 'Щ']
};

export function applyDiegeticLanguage(text, epochId, comprehension) {
  const str = String(text || '');
  const comp = Math.max(0, Math.min(100, Number(comprehension) || 0));
  if (comp >= 100 || !str) return str;
  const glyphs = GLYPHS_BY_EPOCH[epochId] || GLYPHS_BY_EPOCH.mesopotamia;
  const ratio = (100 - comp) / 100;
  // Preserve speaker prefix (e.g. "Madre: ...") and bracketed mission hints
  if (str.startsWith('[') && str.endsWith(']')) return str;
  const colonIdx = str.indexOf(':');
  const prefix = (colonIdx > 0 && colonIdx < 28) ? str.slice(0, colonIdx + 1) : '';
  const body = prefix ? str.slice(colonIdx + 1) : str;
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(ch)) {
      const h = ((i * 37 + ch.charCodeAt(0) * 13) % 100) / 100;
      if (h < ratio * 0.72) {
        out += glyphs[(i + ch.charCodeAt(0)) % glyphs.length];
        continue;
      }
    }
    out += ch;
  }
  return prefix + out;
}

// ── CONFUSIÓN DE MEMORIA (§8.3) ───────────────────────────────────────────────
// Al <=25 % de memoria, Adapa confunde nombres de personajes entre épocas.
export function applyMemoryConfusion(text, memory) {
  const mem = Number(memory);
  if (!Number.isFinite(mem) || mem > 25) return String(text || '');
  return String(text || '')
    .replace(/\bMarkova\b/g, 'Enlil-Ama')
    .replace(/\bSargón\b/g, 'Rodolfo');
}

// ── ACTO IV · CONFRONTACIÓN Y EPÍLOGOS (§7 Escenas 13 y 14) ───────────────────
export function getAct4ClimaxDialogue() {
  return [
    'Irina Markova: ¡Entrega el núcleo ahora mismo! Con esa energía controlaremos la naturaleza y el futuro de la Unión.',
    'Eco de Enlil-Ama: ¡Es sangre de los dioses, Adapa! Devuélvelo al templo y salvarás nuestra era.',
    'Eco de Rodolfo Díaz: ¡Destrúyelo en nombre del Altísimo antes de que nos consuma a todos!',
    'Adapa: Ninguno de vosotros entiende el precio de sostenerlo...'
  ];
}

export function getAct4Epilogue(choice, memory) {
  const mem = Number.isFinite(Number(memory)) ? Number(memory) : 100;
  if (choice === 'seal' && mem > 0) {
    return {
      title: 'FINAL A · EL SELLO DEL SILENCIO',
      lines: [
        'Adapa une los tres fragmentos del Oráculo de Melammu para sobrecargar el portal y cerrarlo desde dentro.',
        'Las tormentas cesan en Mesopotamia, la Corona de Aragón y Novozarya; los portales desaparecen para siempre.',
        'En una estación tranquila de 1926, Adapa ya no recuerda su nombre, pero Kidu se sienta en silencio a su lado.'
      ]
    };
  }
  if (choice === 'guardian' && mem > 0) {
    return {
      title: 'FINAL B · EL GUARDIÁN DEL UMBRAL',
      lines: [
        'Adapa mantiene las piezas separadas bajo su custodia en la dimensión intermedia.',
        'Las tres civilizaciones conservan un equilibrio frágil sin que ninguna obtenga el control absoluto del tiempo.',
        'En un archivo futuro, un investigador lee su cuaderno: «La puerta sigue cerrada, pero alguien vigila desde el otro lado.»'
      ]
    };
  }
  return {
    title: 'FINAL C · EL DOMINIO DE UNA ERA',
    lines: mem <= 0
      ? [
          'La memoria de Adapa ha llegado al 0 %. Incapaz de leer su propia advertencia en la tablilla, entrega el Oráculo en silencio.',
          'La facción elegida absorbe el resplandor del Melammu mientras las otras dos épocas desaparecen bajo el agua y la estática.'
        ]
      : [
          'La facción elegida absorbe el resplandor del Melammu mientras las otras dos épocas desaparecen bajo el agua y la estática.',
          'El Diluvio se convierte en un arma, pero Kidu no aparta la mirada de lo que Adapa acaba de ceder.'
        ]
  };
}
