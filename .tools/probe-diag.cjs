const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: 'new',
    args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox','--window-size=1400,900',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1276, height: 821 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('http://localhost:4321/?debug=1', { waitUntil: 'networkidle2', timeout: 60000 });
  await page.bringToFront();
  await sleep(2500);
  await page.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}))`);
  await sleep(600);
  await page.evaluate(`document.getElementById('menu-new')?.click()`);
  await sleep(1500);
  await page.evaluate(`(() => { for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('button,[role=button]')].find(x => x.offsetParent !== null && /^(EMPEZAR|COMENZAR|JUGAR|CREAR|CONTINUAR)/i.test(x.textContent.trim())); if (!b) break; b.click(); } })()`);
  await sleep(3500);
  const st = () => page.evaluate(`(() => ({
    started: !!window._gameStarted, hold: !!window._holdReadyForStart,
    zoom: window.MESO_DEBUG ? MESO_DEBUG.testDraw.zoom.get() : null,
    canvas: (() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height] : null; })(),
    pixi: window.MESO_PIXI ? MESO_PIXI.status().canvasSize : null,
    frames: (() => { const h = document.getElementById('debug-hud'); return h ? h.innerText.split('\\n')[0] : null; })(),
    text: document.body.innerText.slice(0, 120)
  }))()`);
  console.log('A', JSON.stringify(await st()));
  await page.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Space',code:'Space',bubbles:true}))`);
  await sleep(1200);
  console.log('B', JSON.stringify(await st()));
  await page.evaluate(`MESO_DEBUG.testDraw.zoom.set(0.35)`);
  await sleep(1800);
  console.log('C', JSON.stringify(await st()));
  const r = await page.evaluate(`(() => { const p = MESO_DEBUG.testDraw.perf; const s = p.sections(); return { f: p.frame(10), sec: s.secciones, frames: s.frames }; })()`);
  console.log('D', JSON.stringify(r));
  await page.screenshot({ path: process.env.TEMP + '\\meso-diag.png' });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
