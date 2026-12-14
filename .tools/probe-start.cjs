const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox','--window-size=1400,900'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1276, height: 821 });
  page.on('console', m => console.log('[c:' + m.type() + ']', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto((process.argv[2] || 'http://localhost:4321') + '/?debug=1', { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 4000));
  const info = await page.evaluate(() => ({
    started: !!window._gameStarted,
    hold: !!window._holdReadyForStart,
    text: document.body.innerText.slice(0, 400),
    buttons: [...document.querySelectorAll('button,[role=button],a')].filter(b => b.offsetParent !== null).map(b => (b.id || '') + '|' + b.textContent.trim().slice(0, 40)).slice(0, 30)
  }));
  console.log(JSON.stringify(info, null, 2));
  await page.screenshot({ path: process.argv[3] || 'probe-start.png' });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
