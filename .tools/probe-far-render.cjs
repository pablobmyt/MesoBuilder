// Sonda temporal de rendimiento del mapa lejano (Pixi). No forma parte del juego.
// Uso: node .tools/probe-far-render.cjs <url> <carpeta-salida> <zooms>
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = process.argv[2] || 'http://localhost:4321';
const OUT = process.argv[3] || path.join(process.env.TEMP || '.', 'meso-far-probe');
const ZOOMS = (process.argv[4] || '0.35,0.2,0.15,0.1,0.06,0.03').split(',').map(Number);
try { fs.mkdirSync(OUT, { recursive: true }); } catch (e) {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const headless = process.env.PROBE_HEADFUL !== '1';
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless,
    args: [
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--disable-gpu-sandbox',
      '--no-sandbox',
      '--window-size=1400,900',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1276, height: 821, deviceScaleFactor: 1 });
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error' || t === 'warning') console.log('[console:' + t + ']', m.text());
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('error', (e) => console.log('[crash]', e.message || String(e)));
  await page.goto(BASE + '/?debug=1', { waitUntil: 'networkidle2', timeout: 120000 });
  await page.bringToFront();

  // Perfil limpio: hay que crear una partida desde el menú principal.
  await page.waitForFunction('!!document.getElementById("menu-new")', { timeout: 60000, polling: 200 });
  await page.evaluate(`(() => { const s = document.querySelector('.splash-skip'); if (s) s.click(); })()`);
  await sleep(400);
  await page.evaluate(`document.getElementById('menu-new').click()`);
  for (let step = 0; step < 12; step++) {
    const started = await page.evaluate('window._gameStarted === true');
    if (started) break;
    const label = await page.evaluate(`(() => {
      const b = document.getElementById('menu-start-confirm');
      return b && b.offsetParent !== null ? b.textContent.trim() : null;
    })()`);
    if (label === null) { await sleep(300); continue; }
    await page.evaluate(`document.getElementById('menu-start-confirm').click()`);
    await sleep(500);
  }
  await page.waitForFunction('window._gameStarted === true', { timeout: 30000, polling: 200 });
  // En este entorno (GPU por software) el mapa general se construye a trompicones
  // y la carga se queda esperándolo. Se fuerza una pasada síncrona para poder
  // probar el render lejano sin esperar minutos.
  await sleep(2500);
  try {
    if (process.env.PROBE_FORCE_OVERVIEW !== '0') {
      await page.evaluate(`(() => {
        const info = MESO_DEBUG.testDraw.perf.info();
        if (!info.overviewTerreno.listo) MESO_DEBUG.testDraw.perf.overviewSync();
      })()`);
    }
  } catch (e) {}

  // Esperar a que aparezca el aviso de "Pulsa cualquier tecla" del cargador.
  try {
    await page.waitForFunction(`(() => {
      const p = document.getElementById('global-loading-prompt');
      return !!(p && !p.hidden);
    })()`, { timeout: 300000, polling: 500 });
  } catch (e) {
    const diag = await page.evaluate(`(() => ({
      body: document.body.innerText.slice(0, 300),
      hold: !!window._holdReadyForStart,
      hud: (document.getElementById('debug-hud') || {}).innerText,
      worldReady: !!window._worldReadyAt,
      release: !!window._mesoReleaseAfterFrame,
      canvas: (() => { const c = document.getElementById('gameCanvas'); return c ? [c.width, c.height] : null; })(),
      pixi: window.MESO_PIXI ? MESO_PIXI.status() : null
    }))()`);
    console.log('[diag] el cargador no terminó:', JSON.stringify(diag, null, 2));
    await browser.close();
    process.exit(1);
  }
  await page.evaluate(`document.getElementById('global-loading-prompt').click()`);
  // La portada encadena una animación de zoom de revelado: dejarla terminar.
  await page.waitForFunction('window._holdReadyForStart === false', { timeout: 30000, polling: 200 });
  await sleep(4500);

  const results = [];
  for (const z of ZOOMS) {
    // Fijar el zoom y comprobar que se queda (la animación de revelado lo pisa).
    let applied = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      applied = await page.evaluate(`(() => {
        MESO_DEBUG.testDraw.zoom.set(${z});
        return MESO_DEBUG.testDraw.zoom.get();
      })()`);
      await sleep(700);
      const after = await page.evaluate(`MESO_DEBUG.testDraw.zoom.get()`);
      if (Math.abs(after - z) < 0.004) { applied = after; break; }
      applied = after;
    }
    await sleep(1600);
    await page.evaluate(`window._perfSections = true; MESO_DEBUG.testDraw.perf.sections(true);`);
    if (z < 0.48) {
      try {
        await page.waitForFunction(`(() => {
          const a = MESO_DEBUG.testDraw.perf.info().atlasLejano;
          return a && a.listo === true;
        })()`, { timeout: 120000, polling: 400 });
      } catch (e) { console.log('[aviso] el atlas lejano no llegó a estar listo a z=' + z); }
      await sleep(600);
    }
    const r = await page.evaluate(`(() => {
      const p = MESO_DEBUG.testDraw.perf;
      const s = p.sections();
      return {
        z: ${z},
        applied: MESO_DEBUG.testDraw.zoom.get(),
        f: p.frame(20),
        sec: s.secciones,
        secFrames: s.frames,
        hud: (document.getElementById('debug-hud') || {}).innerText,
        cands: window._entityRenderCandidates,
        atlas: p.info().atlasLejano,
        pixi: window.MESO_PIXI ? MESO_PIXI.status() : null,
        statics: {
          ready: window._staticWorldOverviewReady,
          objects: window._staticWorldOverviewObjects,
          ms: window._staticWorldOverviewMs
        }
      };
    })()`);
    results.push(r);
    try {
      await page.screenshot({ path: path.join(OUT, 'far-' + z + '.png') });
    } catch (e) {}
  }
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
