# Análisis Exhaustivo de Rendimiento — MesoBuilder

## 1. Puente Canvas 2D → PixiJS (`engine/pixi-sprite-renderer.js`)
**Impacto: Crítico (CPU + GPU)**

- En lugar de mantener `PIXI.Sprite` persistentes en un grafo de escena, `render()` reconstruye la escena cada frame mediante llamadas a Canvas 2D (`ctx`), que `pixi-sprite-renderer.js` intercepta entre `beginSprites` y `endSprites`.
- **Rupturas de batch (`flush()`):** Cualquier primitiva 2D (`fill`, `arc`, `fillRect`, `stroke`, `fillText`, `ellipse`) intercalada entre llamadas `drawImage` vacía el batch actual, rasteriza un `<canvas>` temporal en CPU (`replay`) y sube la textura resultante a la GPU.
- **Filtros:** Si `globalCompositeOperation !== 'source-over'` o `filter !== 'none'`, el renderer de sprites de Pixi se desactiva. El uso de `ctx.shadowBlur` en HUD/elementos también penaliza cada frame.

## 2. Terreno celda a celda sin Overview/Cache (`pixiTerrain=0`, `iso` o zoom medio)
**Impacto: Crítico a poco zoom (CPU)**

- Cuando el mapa no está cubierto por el `StaticWorldOverview` (vista isométrica, `pixiTerrain=0`, o `zoom >= 0.48`), el bucle recorre todas las celdas visibles `(r, c)` en cada frame ejecutando `paintSmoothNaturalBiome`, `drawPathCell`, `drawWaterLiveCell`, `textures.drawDetailTile`, `drawLiveBiomeTransition` y `drawRainFloodCell`.
- A poco zoom esto multiplica el coste por miles de celdas visibles cada frame.

## 3. Bosque (`drawTreesVisible`) recalculado por celda cada frame
**Impacto: Alto a zoom medio/lejano (CPU)**

- Cuando `_staticOverviewActive` es `false`, `drawTreesVisible()` recorre cada celda visible de tipo `'forest'` en cada frame y ejecuta 4× `worldTileNoise`, `pickForestTreeTemplateIndex`, `arteDeArbolPara`, `getRegisteredSpriteAspect` y `treeSwayPhase` por celda antes de dibujar el árbol.

## 4. Generación de bitmaps y remuestreo `'high'` en CPU
**Impacto: Alto al hacer zoom y con sprites sin `sourceImage` (CPU + VRAM)**

- `drawSourceImageSprite` activa `ctx.imageSmoothingQuality = 'high'` siempre que `reducing` es `true` (todo zoom medio/lejano).
- `getSpriteBitmap` crea un `<canvas>` nuevo por cada tamaño cuantizado `(bw, bh)` para sprites basados en `pixels`, generando nuevas texturas GPU en `pixi-sprite-renderer.js` al cambiar el zoom.

## 5. Ordenación de entidades con `localeCompare`
**Impacto: Medio-Alto con muchas entidades visibles (CPU)**

- `_sortEntities` usa `String(A.id || '').localeCompare(String(B.id || ''))` en desempates dentro de `.sort()` cada frame.

## 6. Motor nuevo (`engine/NewEngine/game-engine-refactor/game-engine.js`)
- Hereda los mismos cuellos de botella (LOD desactivado con `pixiTerrainRenderer.isEnabled()`, sombras con `ellipse`, `localeCompare`, etc.).

---

## Plan de Optimización
1. **Sombras como sprite compartido (`drawImage`)** en lugar de `ctx.ellipse` + `ctx.fill()`, eliminando las rupturas de batch por entidad. *(Aplicado en `game-engine.js`, pendiente en `NewEngine`).*
2. **Mantener sprites visibles en todo momento:** eliminar la sustitución por `ctx.arc()` en `veryLowDetail` para recursos, dibujando el sprite real en batch.
3. **Cachear metadatos de árboles de bosque** para evitar recalcular ruido y aspectos por celda cada frame en `drawTreesVisible()`.
4. **Reemplazar `localeCompare`** por comparación lexicográfica directa en `_sortEntities`.
5. **Ajustar `imageSmoothingQuality`** a `'medium'` cuando `zoom < 0.6` para reducir coste de CPU en Canvas 2D sin pérdida apreciable de calidad.
6. **Replicar las mejoras en `NewEngine/game-engine-refactor/game-engine.js`**.
