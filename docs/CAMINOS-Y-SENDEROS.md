# Caminos y senderos

Guía para mantener y ampliar la generación y el renderizado de caminos sin
confundir el pavimento con los puentes o los corredores logísticos.

## Modelo y generación

- Los caminos transitables se representan con `road` o `concrete_road`, ya sea
  en `tileBiome` o como tipo de celda de `grid`. `canal_road` es un corredor
  logístico de tierra y **no** forma parte de la red de caminos pavimentados.
- Los asentamientos diseñan calles con `buildOrganicStreets` en
  `engine/game-engine-settlement-utils.js`. Sus rutas unen accesos y zonas del
  asentamiento, rodean las huellas de los edificios y pueden incluir la plaza.
  `applySettlementPlan` aplica el plano al mapa.
- Para conectar puntos del mundo, `carveRoadPath` en `engine/game-engine.js`
  busca una ruta sobre la cuadrícula. Evita edificios, ríos y agua; los
  objetivos bloqueados se desplazan a una celda libre cercana. La ruta se
  decide durante la generación, no se improvisa al dibujar.
- `isPathCell` define qué celdas continúan una calle. Mantén fuera de esta
  comprobación `canal_road` y los edificios que no sean caminos: de lo
  contrario, los cruces y bordes se conectarán incorrectamente.

## Reglas visuales

- Todas las celdas `road` usan el pavimento de piedra de la ciudad, también en
  los caminos entre asentamientos. El material cambia con la época: piedra en
  Mesopotamia y hormigón en URSS.
- `drawPathCell` y `paintTerrainCellInCache` dibujan las losas y los bordillos.
  Los puentes conservan sus tablones y `canal_road` sigue siendo tierra.
- La variante visual debe ser determinista por coordenadas de celda para que
  el pavimento no cambie entre fotogramas ni al reconstruir la caché.
- Ancla el patrón repetido del firme al tile, no al origen de la pantalla; así
  la grava no se desliza bajo el camino al desplazar la cámara.
- `drawTransition` debe limitar el degradado a su borde irregular y resolver
  las variaciones de esquina con coordenadas de celda, no de pantalla.

## Superficies de renderizado

El mapa puede dibujarse directamente o desde las cachés de terreno. Mantén
ambas rutas coherentes:

1. `drawPathCell` es la ruta compartida para las celdas del mapa dibujadas en
   vivo y para los caminos de edificios.
2. `paintTerrainCellInCache` delega sus celdas de calzada en `drawPathCell`
   usando el contexto offscreen como destino. No debe duplicar manualmente
   pavimento, bordillos, rodadas ni degradado: hacerlo produce caminos distintos
   al render directo y vuelve obsoletos los bordes de cacheados antiguos.
3. En ambas rutas, las conexiones deben salir de los mismos vecinos; todo el
   pavimento debe mantener el mismo aspecto y los puentes su excepción. No
   dibujes después una textura de bioma opaca sobre el firme.

## Al cambiar o ampliar el sistema

- Si se añade un nuevo tipo de camino, actualiza de forma coherente
  `PATH_BUILDING_TYPES`, `isPathCell`, `pathKindAt` y las ramas de renderizado.
- Si cambia la generación de asentamientos, verifica que las calles no
  atraviesen edificios y que los accesos se ajusten a las rutas resultantes.
- Si se cambia el orden de capas, el ancho o la geometría, comprueba el
  resultado en ortogonal e isométrico, tanto con caché como en renderizado
  directo. Revisa también plazas y cruces.
- Mantén caminos de piedra, hormigón, puentes y corredores `canal_road`
  diferenciados; no los fusiones solo por compartir una apariencia de suelo.

## Verificación

Desde la raíz del repositorio:

```powershell
node tools\syntax_check.js
node tools\test-settlements.mjs
git diff --check
```

La prueba de asentamientos valida 800 combinaciones de planos y emplazamientos.
Para una comprobación visual, genera un mapa con asentamientos y revisa que el
pavimento mantenga el mismo aspecto dentro y fuera de la ciudad, que los puentes
sigan siendo de madera y que las conexiones se vean bien en las vistas
ortogonal e isométrica.
