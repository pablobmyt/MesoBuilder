# HUD dinámico y orden de capas

> Añadido: 2026-09-30
> Código: `engine/game-engine.js` (director del HUD, orden de dibujado),
> `styles.css` (§ «HUD DINÁMICO»).
> Docs relacionadas: `docs/HUD-MINIMALISTA.md`, `docs/RENDIMIENTO.md`.

## 1. La interfaz aparece cuando pasa algo

Antes había información fija en pantalla todo el rato (guía rápida, objetivo,
reloj, barras, minimapa, panel de debug). Ahora hay un **director del HUD** que
decide qué se enseña:

```js
despertarHud('objetivo', 9000);   // aparece 9 s y se retira solo
fijarHud('mapa', true);           // anclado (el jugador lo ha pedido)
hudOn('salud');                   // ¿toca pintarlo ahora?
```

* `HUD_DIR` guarda un tiempo global y otro por motivo (`objetivo`, `salud`,
  `aviso`, `guia`, `mapa`, `entrada`, `recursos`).
* La entrada del jugador (teclado, clic, rueda) despierta la interfaz 4,5 s con
  freno de 600 ms, así que «tocar el mando» la trae de vuelta al instante.
* Lo llaman `notify()`, `showInstruction()`, `setActiveObjective()` y el daño al
  jugador. Al empezar la partida se enseña 12-14 s.

### Qué se retira y qué no

| Bloque | Estado tranquilo |
| --- | --- |
| Guía rápida (`#game-guide`), ficha de objetivo, reloj/barras, minimapa, barra de habilidades, panel de construcción, panel de debug | se van (fundido) |
| Barra superior y barra de herramientas | se quedan, atenuadas al 42 % |
| Ventanita de recursos (`#res-float`) | se va; sólo vuelve **cuando cambia** un contador |
| Panel de estadísticas (reloj + vida/hambre/sed) | oculto por defecto; sale **cuando cambia** un valor y se apaga solo a los ~4 s |
| Avisos (`#notif`) y caja de instrucciones | siguen su propio temporizador |

> El cartel **★ MESOBUILDER ★** que ocupaba el centro de la barra superior se
> quitó (`index.html`): el nombre ya está en el menú, y en partida sólo servía
> para tapar escena. La tarjeta de **turno** («Turno N» + «Siguiente Turno ▶»)
> también se ha eliminado: el día avanza solo y al cumplir un objetivo (ver
> `MANUAL.md` §Control de velocidad de tiempo). En partida esa esquina queda libre
> para el panel de estadísticas, que sólo asoma cuando cambia algo.

### La ventanita de recursos sólo se enseña cuando cambia algo

Pedido: «el flotante de recursos se muestre cuando algún valor incremente, no veo
práctico que esté siempre visible».

* `updateUI()` guarda la huella `trigo|ladrillos|población`; si cambia, llama a
  `despertarHud('recursos', 5000)` **y** a `mostrarPanelRecursos(5000)`. La
  primera lectura (carga de la partida) no cuenta: no es un cambio.
* `mostrarPanelRecursos(ms)` pone la clase `res-visible` en el panel `#res-float`
  (o en `.res-group` si todavía vive en la barra superior, antes de empezar) y la
  retira sola al cabo de `ms`.
* `styles.css` deja `#res-float` en `opacity: 0` y lo recupera con `:hover` (para
  consultar los contadores a mano cuando se quiera). El motor lo enseña 9 s al
  empezar la partida, para que el jugador sepa que existe.

> **Trampa**: la regla de reposo tenía que ir sobre `#res-float` y no sobre
> `#topbar .res-group`. `ensureResourceFloatPanel()` **mueve** el grupo de
> contadores fuera de la barra a su propia ventanita, así que un selector que
> empiece por `#topbar` no llega nunca y la tarjeta se quedaba siempre a la vista.

El estado tranquilo se aplica con **una sola clase** en `<body>` (`hud-idle`) que
pone el director desde el fotograma (con freno de 500 ms). El CSS hace los
fundidos de todos los paneles: no se toca ni un elemento por fotograma, y al
pasar el ratón por encima de un bloque retirado vuelve al instante.

Bloques que se retiran (ids): `#quest-hud`, `#story-objective-overlay`,
`#turn-info`, `#action-bar`, `#inventory-panel`, `#crafting-panel`, `#game-guide`,
`#meso-debug-panel`, `#panel`, `#task-panel`, `#ability-bar` y `#char-card`.

> **Trampa**: las reglas del estado tranquilo llevan `!important` porque varios
> paneles reciben su opacidad como **estilo en línea** desde el motor
> (`#quest-hud` → `style.opacity = '0.45'`, por ejemplo) y un estilo en línea
> gana a cualquier selector: sin `!important` el bloque se quedaba a la vista
> aunque el `<body>` tuviese `hud-idle`. Las reglas de `:hover` que lo recuperan
> también lo llevan.

En el lienzo, los bloques caros (reloj/barras con `shadowBlur`, ficha de
objetivo, guía, minimapa) además **dejan de dibujarse**, que es lo que se nota en
los FPS: de 2-11 ms a ~1,5 ms de sección HUD.

## 2. Orden de capas (profundidad)

Síntomas que había: árboles y murallas «con la capa confundida», cosas que los
atravesaban y sprites que parpadeaban (cambiaban de capa) al andar.

1. **Las entidades se ordenaban por `x+y`** (que es la proyección isométrica)
   también en vista de arriba: dos bichos en la misma diagonal se tapaban al
   revés. Ahora la clave es la **fila** en vista de arriba (`col+row` en
   isométrica) con desempate por `x` y por `id` (orden estable).
2. **El jugador se dibuja en su turno** dentro de esa misma lista: se inserta
   cuando aparece la primera entidad que va por delante de él (y en el mismo
   punto dentro de conejos y zorros). Antes se pintaba siempre al final, así que
   nada podía pasarle por delante.
3. **Una sola cola de profundidad** para lo diferido (edificios y árboles que van
   delante del jugador) ordenada por **fila de la base (entera)**, con desempate
   fijo (edificio antes que árbol, luego por posición). Antes eran dos listas
   seguidas y el criterio comparaba **decimales** de la posición del jugador: un
   árbol junto a él cambiaba de capa cada pocos fotogramas → parpadeo.
4. **Un árbol de la MISMA fila que el jugador también va al pase diferido**
   (el corte es `r >= filaJugador`, no `>`). Un árbol se ancla por la base, pero
   su copa sube 3-4 celdas: el de la fila del jugador le tapa la cabeza, así que
   tiene que pintarse después. Con `>` el personaje salía siempre dibujado encima
   de las copas. Vale para el bosque (`drawTreesVisible`) y para los árboles que
   son entidad (`kind === 'tree'`).
5. **Los árboles no disparan el «círculo de rescate»** del jugador tapado. Ese
   círculo (redibujar al personaje translúcido encima del obstáculo) sigue
   existiendo para **murallas y casas** —sin él, ponerse detrás de un muro era
   quedarse invisible—, pero los rectángulos de los árboles van a `_tapadoArbol`,
   que no se le pasa: parecían árboles transparentes con el personaje flotando
   encima. Lo único que se enseña es el puntero dorado de `_occlusionMarkers`.

## 3. Cómo comprobarlo

```js
// ¿Está la interfaz despierta? ¿Y el estado tranquilo?
window.hudOn(null), document.body.classList.contains('hud-idle');
window.despertarHud('prueba', 5000);   // forzar que se enseñe 5 s
window.HUD_DIR;                        // tiempos por motivo

// Desglose de tiempos por sección del fotograma (árboles, entidades, HUD…)
window._perfSections = true;
window.MESO_DEBUG.testDraw.perf.frame(60);
window.MESO_DEBUG.testDraw.perf.sections();
window._perfSections = false;
```

## 5. Avisos con destino: clic para ir al suceso

Todos los avisos de evento llevan ahora un **destino** (`{ col, row, label }`) y se
pueden pulsar:

* **Toast de la esquina** (`#meso-notif-stack`, `window.showGameNotification`):
  se apilan arriba a la derecha, se pausan al pasar el ratón y, si llevan
  `focus`, muestran «Clic para ver …». Al pulsarlos llaman a
  `window.focusWorldTarget(focus)`, que cierra cualquier foco de entidad, centra
  la cámara (`centerCameraOnWorld`), acerca el zoom si estaba muy lejos y deja un
  **anillo dorado** (`window._focusPing`) señalando el punto.
* **Aviso del HUD** (`notify(msg, { focus })`): `#notif` recibe la clase
  `notif-clickable`, cambia el cursor y alarga su estancia a 4,2 s para que dé
  tiempo a pulsarlo. El clic lleva la cámara al destino.
* **Historial de eventos** (`#event-history`): cada entrada guarda su `focus` y
  también es clicable.

Destinos por evento (`_focoParaEvento`):

| Evento | A dónde lleva |
| --- | --- |
| `drought`, `locusts` | la primera parcela sembrada (o la granja más cercana) |
| `raiders` | el granero/mercado/almacén más cercano |
| `festival` | el centro de la fiesta en la aldea |

Además, la maduración de una parcela lleva a la primera cosecha lista, y los
avisos de NPC (te ha visto, completó una tarea) llevan al propio personaje.
Sin destino no hay clic: el aviso se comporta como siempre.

## 6. HUD y zoom: se difumina al alejar

Con el mapa muy alejado los paneles tapan justo lo que se quiere mirar, así que el
HUD se retira solo:

* **Disparo y vuelta con histéresis**: por debajo de `HUD_ZOOM_LEJOS = 0,9x` se
  difumina; no vuelve hasta `HUD_ZOOM_CERCA = 1,05x`. Así una rueda que deje el
  zoom justo en el umbral no hace parpadear.
* **Paneles DOM**: dos clases en `<body>`, la misma mecánica que el foco de
  entidad. `body.hud-lejos-fade` pone `transition: opacity 280ms` en todo el HUD y
  `body.hud-lejos` lo deja a `opacity: 0`. La barra de zoom (`#zoom-control`) se
  queda visible para poder volver.
* **HUD del lienzo** (reloj, minimapa, objetivo, guía): `_actualizarAlphaHudPorZoom()`
  anima `_hudZoomAlpha` y en `render()` se combina con el fundido del foco
  (`_hudAlpha = min(alphaFoco, alphaZoom)`), así ambos fundidos no se pisan.
* **Tecla `T`**: `irAlJugadorConZoom()` enciende el seguimiento, centra en el
  personaje y acerca el zoom a 1,5x como mínimo (`ZOOM_IR_A_JUGADOR`); al volver el
  zoom, el HUD reaparece por el mismo umbral.

## 7. Persecución, equipo y destinos personales

* El nivel de búsqueda usa cinco estrellas y sólo aparece mientras haya gente
  persiguiendo al jugador. El contador visual lee `_wantedLevel` (0–5) y se
  actualiza al cambiar el nivel y al reducirse con el tiempo.
* El objeto equipado se muestra con su icono en una tarjeta compacta sobre el
  minimapa, además del hueco de equipo de la barra inferior. La munición acompaña
  al icono cuando se lleva la pistola.
* La guía rápida ya no se dibuja sobre la partida; el manual completo sigue
  disponible con `F1`.
* Con `M`, un clic en el mapa cenital marca un destino. El minimapa dibuja la ruta
  caminable desde la posición exacta del jugador, simplificada a sus cambios de
  dirección y con pequeños indicadores en los giros. Se recalcula al cambiar de
  celda. Al marcar una ruta, el minimapa acerca el entorno, mantiene al jugador
  centrado y rota el mapa para que la dirección de avance quede hacia arriba; sin
  navegación activa conserva la vista general. El minimapa queda abajo a la
  izquierda, con marco oscuro recortado, terreno semitransparente y edificios
  como formas geométricas simplificadas. La ruta se pinta como una banda GPS rosa
  translúcida, debajo de la flecha del jugador, con una línea central más visible.
  El clic derecho quita el marcador. Marcar un punto sólo guía: no mueve al
  personaje automáticamente. Si no hay destino personal, el objetivo narrativo
  conserva su propia ruta dorada por terreno transitable. La caja de instrucciones
  aparece encima del minimapa para no taparlo.
* El mapa cenital ofrece un panel ampliado con terreno de alta resolución sin
  cuadrícula, zoom con rueda y controles, marcas iconográficas para asentamientos
  y edificios notables, y una lista desplazable de lugares. Al seleccionar un
  lugar se traza una ruta caminable hasta él. El marco del minimapa se cierra con
  un borde tenue completo.

