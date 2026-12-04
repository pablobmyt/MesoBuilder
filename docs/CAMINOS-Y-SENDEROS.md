# Caminos y senderos

Guía para mantener y ampliar la generación y el renderizado de caminos sin
confundir los senderos normales con las plazas, los puentes o los corredores
logísticos.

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

- Los caminos corrientes son senderos anchos, curvos y con textura, integrados
  en el bioma local; no son una línea recta ni una calzada de losas.
- `drawWindingPathTile` en `engine/game-engine-textures.js` dibuja el firme y
  sus curvas en función de las conexiones cardinales. Su ancho actual es
  aproximadamente el 52–58 % del tile.
- Las plazas y las celdas junto a hitos importantes conservan el pavimento
  anterior. `isImportantPathTerrainCell` decide esa excepción; los puentes
  siguen su renderer propio. No extiendas el pavimento antiguo a toda la red.
- Para conservar la continuidad visual, pinta primero el color y los detalles
  del bioma y después el sendero. `skipGroundFill` permite superponer el firme
  sin tapar la textura que ya está debajo.
- La variante visual debe ser determinista por coordenadas de celda para que
  las curvas no cambien entre fotogramas ni al reconstruir la caché.

## Superficies de renderizado

El mapa puede dibujarse directamente o desde las cachés de terreno. Mantén
ambas rutas coherentes:

1. `drawPathCell` es la ruta compartida para las celdas del mapa dibujadas en
   vivo y para los caminos de edificios.
2. `paintTerrainCellInCache` dibuja las celdas de la caché. Si se cambia aquí
   la apariencia o la clasificación de una celda, actualiza también
   `drawPathCell` y viceversa.
3. En ambas rutas, las conexiones deben salir de los mismos vecinos y las
   plazas/puentes deben conservar sus excepciones. No dibujes después una
   textura de bioma opaca sobre el firme.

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
Para una comprobación visual, genera un mapa con asentamientos y revisa que los
senderos conecten sus edificios y accesos, que las plazas mantengan las losas y
que las curvas sigan visibles al cambiar entre las vistas ortogonal e
isométrica.
