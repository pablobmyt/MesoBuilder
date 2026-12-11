// tools/bench-zoom.mjs
// Banco de pruebas de rendimiento por niveles de zoom.
// Uso:
//   1) npm run dev            (en otra terminal; anota el puerto)
//   2) node tools/bench-zoom.mjs [url] [--pixi]
// Ejemplo: node tools/bench-zoom.mjs http://localhost:4324/ --pixi
//
// Lanza Edge con GPU real, crea una partida, recorre varios zooms y mide:
//   - tiempo real entre fotogramas (rAF) -> FPS medio y percentil 95
//   - desglose por secciones del motor (MESO_DEBUG.perf.sections)
//   - entidades dibujadas y llamadas drawImage
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const baseUrl = args.find(a => a.startsWith('http')) || 'http://localhost:4324/';
const usePixi = args.includes('--pixi');
const outDir = path.resolve('tools', 'bench-out');
fs.mkdirSync(outDir, { recursive: true });

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const url = baseUrl + (baseUrl.includes('?') ? '&' : '?') + (usePixi ? 'pixiTerrain=1' : 'pixiTerrain=0');
const ZOOMS = (args.find(a => a.startsWith('--zooms=')) || '--zooms=1.5,1,0.8,0.6,0.45,0.3,0.2,0.12')
  .slice(8).split(',').map(Number);

const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: false,
  defaultViewport: { width: 1280, height: 800 },
  args: ['--window-size=1300,900', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows']
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

console.log('[bench] abriendo', url);
await page.goto(url, { waitUntil: 'domcontentloaded' });

// Arranque: intro -> nueva partida -> pasos -> crear mundo
await sleep(1500);
await page.evaluate(() => { const b = document.querySelector('.splash-skip'); if (b) b.click(); });
await page.waitForSelector('#menu-new', { visible: true, timeout: 30000 });
await sleep(500);
await page.click('#menu-new');
for (let i = 0; i < 8; i++) {
  await sleep(500);
  const txt = await page.evaluate(() => {
    const b = document.getElementById('menu-start-confirm');
    if (!b || b.offsetParent === null) return null;
    const t = b.textContent.trim(); b.click(); return t;
  });
  if (!txt || txt === 'Crear mundo') break;
}
console.log('[bench] creando mundo...');
const t0 = Date.now();
await page.waitForFunction(() => window._gameStarted && window._mesoEngineReadyReported, { timeout: 180000, polling: 500 });
console.log('[bench] mundo listo en', ((Date.now() - t0) / 1000).toFixed(1), 's');
await sleep(1500);
// Entrar al mundo (la vista inicial bloquea la cÃ¡mara hasta pulsar E)
await page.focus('#gameCanvas').catch(() => {});
await page.keyboard.press('KeyE');
await sleep(2500);

// Medidor de fotogramas en la pÃ¡gina
await page.evaluate(() => {
  window.__bench = { frames: [] , on: false, last: 0 };
  const loop = (t) => {
    const b = window.__bench;
    if (b.on && b.last) b.frames.push(t - b.last);
    b.last = t;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});

const results = [];
for (const z of ZOOMS) {
  await page.evaluate((z) => { window.MESO_DEBUG.testDraw.zoom.set(z); }, z);
  await sleep(1200); // dejar que se construyan cachÃ©s del nuevo zoom
  await page.evaluate(() => {
    window._perfSections = true;
    window._perfSectionsAcc = { frames: 0, sum: {} };
    window.__bench.frames = []; window.__bench.on = true;
  });
  await sleep(3000);
  const r = await page.evaluate(() => {
    window.__bench.on = false;
    const f = window.__bench.frames.slice().sort((a, b) => a - b);
    const avg = f.reduce((s, x) => s + x, 0) / Math.max(1, f.length);
    const p95 = f[Math.floor(f.length * 0.95)] || 0;
    const acc = window._perfSectionsAcc || { frames: 0, sum: {} };
    const sec = {};
    for (const k in acc.sum) {
      const v = acc.sum[k] / Math.max(1, acc.frames);
      if (v >= 0.05) sec[k] = +v.toFixed(2);
    }
    let pixi = null;
    try { pixi = window.MESO_DEBUG && window.MESO_DEBUG.pixi ? window.MESO_DEBUG.pixi() : null; } catch (e) {}
    return {
      zoom: window.MESO_DEBUG.testDraw.zoom.get(),
      frames: f.length, avgMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1), p95Ms: +p95.toFixed(2),
      sections: sec,
      entitiesDrawn: window._entitiesDrawn, drawImageCalls: window._drawImageCalls,
      renderCandidates: window._entityRenderCandidates,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null
    };
  });
  window_shot: {
    await page.screenshot({ path: path.join(outDir, `zoom-${String(z).replace('.', '_')}.png`) });
  }
  results.push(r);
  console.log(`[bench] zoom ${r.zoom.toFixed(2)}  fps=${r.fps}  avg=${r.avgMs}ms  p95=${r.p95Ms}ms  ent=${r.entitiesDrawn}  img=${r.drawImageCalls}`);
  console.log('         secciones(ms):', JSON.stringify(r.sections));
}

// TransiciÃ³n de zoom continua (rueda simulada) para medir tirones
await page.evaluate(() => { window.MESO_DEBUG.testDraw.zoom.set(1.2); });
await sleep(1500);
await page.evaluate(() => { window.__bench.frames = []; window.__bench.on = true; });
const box = await page.$eval('#gameCanvas', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await page.mouse.move(box.x, box.y);
for (let i = 0; i < 30; i++) { await page.mouse.wheel({ deltaY: 240 }); await sleep(60); }
for (let i = 0; i < 30; i++) { await page.mouse.wheel({ deltaY: -240 }); await sleep(60); }
await sleep(500);
const trans = await page.evaluate(() => {
  window.__bench.on = false;
  const f = window.__bench.frames.slice().sort((a, b) => a - b);
  const avg = f.reduce((s, x) => s + x, 0) / Math.max(1, f.length);
  return { frames: f.length, avgMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1),
    p95Ms: +(f[Math.floor(f.length * 0.95)] || 0).toFixed(2), maxMs: +(f[f.length - 1] || 0).toFixed(2),
    over50: f.filter(x => x > 50).length };
});
console.log('[bench] transiciÃ³n zoom (rueda):', JSON.stringify(trans));

const report = { url, usePixi, date: new Date().toISOString(), results, transition: trans, errors: errors.slice(0, 30) };
fs.writeFileSync(path.join(outDir, `report-${usePixi ? 'pixi' : 'canvas'}.json`), JSON.stringify(report, null, 2));
console.log('[bench] errores:', errors.length ? errors.slice(0, 10) : 'ninguno');
console.log('[bench] informe en', path.join(outDir, `report-${usePixi ? 'pixi' : 'canvas'}.json`));
await browser.close();

