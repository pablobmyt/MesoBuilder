const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: false,
    args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox','--window-size=1400,900',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1276, height: 821 });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning') console.log('[c:' + t + ']', m.text().slice(0, 200)); });
  await page.goto('http://localhost:4321/?debug=1', { waitUntil: 'networkidle2', timeout: 120000 });
  await page.bringToFront();
  await page.waitForFunction('!!document.getElementById("menu-new")', { timeout: 60000 });
  await page.evaluate(`(() => { const s = document.querySelector('.splash-skip'); if (s) s.click(); })()`);
  await sleep(400);
  await page.evaluate(`document.getElementById('menu-new').click()`);
  for (let i = 0; i < 12; i++) {
    if (await page.evaluate('window._gameStarted === true')) break;
    const label = await page.evaluate(`(() => { const b = document.getElementById('menu-start-confirm'); return b && b.offsetParent !== null ? b.textContent.trim() : null; })()`);
    if (label === null) { await sleep(300); continue; }
    await page.evaluate(`document.getElementById('menu-start-confirm').click()`);
    await sleep(500);
  }
  const snap = async (tag) => {
    const s = await page.evaluate(`(() => {
      const now = Date.now();
      return {
        tag: ${JSON.stringify(tag)},
        now,
        started: !!window._gameStarted,
        hold: !!window._holdReadyForStart,
        release: !!window._mesoReleaseAfterFrame,
        releaseReported: !!window._mesoEngineReadyReported,
        stable: window._mesoReadyStableFrames,
        worldReadyAt: window._worldReadyAt,
        lastRenderAgo: now - (window._lastRenderAt || 0),
        rafPendiente: !!window._rafPendiente,
        cacheShown: !!window._terrainCacheShownOnce,
        cachePartial: !!window._terrainCachePartial,
        terrBusy: !!window._terrCacheBusy,
        pixiFrame: !!window._pixiTerrainFrame,
        overview: {
          canvas: !!window._terrainOverviewCanvas,
          dirty: window._terrainOverviewDirty,
          building: window._terrainOverviewBuilding
        },
        info: (() => {
          try {
            const i = MESO_DEBUG.testDraw.perf.info();
            return {
              cacheTerrenoLista: i.cacheTerrenoLista,
              cacheTerrenoParcial: i.cacheTerrenoParcial,
              framesConCache: i.framesConCache,
              atlas: i.atlasLejano,
              overview: i.overviewTerreno
            };
          } catch (e) { return String(e); }
        })(),
        atlas: { ready: !!window._staticWorldOverviewReady, building: window._staticWorldOverviewBuilding },
        zoom: window.MESO_DEBUG ? MESO_DEBUG.testDraw.zoom.get() : null,
        body: document.body.innerText.slice(0, 160),
        classes: document.body.className,
        hud: (document.getElementById('debug-hud') || {}).innerText
      };
    })()`);
    console.log(JSON.stringify(s));
  };
  await sleep(8000); await snap('8s');
  await sleep(12000); await snap('20s');
  await sleep(20000); await snap('40s');
  try { await page.screenshot({ path: process.env.TEMP + '\\meso-state.png' }); } catch (e) {}
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
