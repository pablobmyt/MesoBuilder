const { app, BrowserWindow, Menu, globalShortcut, protocol, net, ipcMain, session } = require('electron')
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')
const { clearElectronCache } = require('./clear-cache')

const clearCacheOnly = process.argv.includes('--mesobuilder-clear-cache')
if (clearCacheOnly) app.disableHardwareAcceleration()

// ── Chromium GPU / rendering switches ──────────────────────────────
// Conservative GPU tuning for Electron game canvas.
// Previous aggressive switches (disable-software-rasterizer, enable-zero-copy)
// were causing silent canvas drawImage failures on many systems.
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('enable-gpu-rasterization')
// Only use zero-copy if available; don't force it as it can break on some drivers
// app.commandLine.appendSwitch('enable-zero-copy')
// DO NOT disable software rasterizer — it's the fallback that saves us when GPU ops fail

// ── Custom protocol: meso-local:// → serves local project files ─────
// Este permite que fetch() funcione en el renderer incluso desde file:// origin,
// proporcionando un respaldo cuando el preload falla o no tiene los datos.
//
// IMPORTANTE (dos pasos obligatorios):
//   1) registerSchemesAsPrivileged() DEBE llamarse antes de app.whenReady(),
//      si no, el renderer no puede usar el esquema con fetch()
//      ("URL scheme \"meso-local\" is not supported").
//   2) protocol.handle() debe llamarse DESPUÉS de app.whenReady() para tener sesión.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'meso-local',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  }
])

let _projectRoot = null;
function resolveProjectRoot() {
  if (_projectRoot) return _projectRoot;
  if (app.isPackaged) {
    _projectRoot = app.getAppPath();
    return _projectRoot;
  }
  const envPath = process.env.MESOBUILDER_EXTERNAL_PATH;
  if (envPath && fs.existsSync(path.join(envPath, 'index.html'))) {
    _projectRoot = envPath;
    return _projectRoot;
  }
  // Try cwd, then electron app root
  for (const candidate of [process.cwd(), path.join(__dirname, '..')]) {
    try { if (fs.existsSync(path.join(candidate, 'index.html'))) { _projectRoot = candidate; return _projectRoot; } } catch (e) {}
  }
  _projectRoot = process.cwd();
  return _projectRoot;
}

ipcMain.handle('mesobuilder-save-sprite-adjustments', async (_event, jsonText) => {
  try {
    if (typeof jsonText !== 'string') throw new Error('El contenido no es texto JSON.');
    const payload = JSON.parse(jsonText);
    const root = resolveProjectRoot();
    const dataDir = path.join(app.isPackaged ? app.getPath('userData') : root, 'data');
    const target = path.join(dataDir, 'sprite-adjustments.json');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', 'utf-8');
    return { ok: true, path: target };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  }
});

function registerLocalProtocol() {
  try {
    protocol.handle('meso-local', async (request) => {
      try {
        const url = new URL(request.url);
        // Con esquemas "standard" el primer segmento se interpreta como host:
        // meso-local://data/entity-pixels.json → host='data', pathname='/entity-pixels.json'.
        // Si el esquema se tratara como opaco, host='' y pathname='//data/...'.
        // Esta construcción funciona en ambos casos.
        let filePath = decodeURIComponent((url.host || '') + url.pathname).replace(/^\/+/, '');
        if (!filePath) filePath = 'index.html';
        const raiz = resolveProjectRoot();
        const savedAdjustments = path.join(app.getPath('userData'), 'data', 'sprite-adjustments.json');
        const fullPath = app.isPackaged &&
          filePath === 'data/sprite-adjustments.json' &&
          fs.existsSync(savedAdjustments)
          ? savedAdjustments
          : path.join(raiz, filePath);
        const allowedRoots = [raiz, path.dirname(savedAdjustments)];
        const insideAllowedRoot = allowedRoots.some(root => {
          const relative = path.relative(root, fullPath);
          return relative !== '..' &&
            !relative.startsWith(`..${path.sep}`) &&
            !path.isAbsolute(relative);
        });
        // Sin esta comprobación, un fichero que no existe (p. ej. una hoja de sprites
        // que falta) hacía que `net.fetch` reventara con ERR_FILE_NOT_FOUND y ensuciara
        // la consola con un error en vez de un 404 normal. Es un 404 y ya está.
        if (!insideAllowedRoot || !fs.existsSync(fullPath)) {
          console.warn('[meso-local] no existe en el proyecto:', filePath);
          return new Response('Not found', {
            status: 404,
            headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }
          });
        }
        console.log('[meso-local] serving:', filePath, '→', fullPath);
        const res = await net.fetch(pathToFileURL(fullPath).href);
        // CABECERAS CORS, imprescindibles: el motor carga las hojas de sprites con
        // `img.crossOrigin = 'anonymous'` (para poder leer los píxeles con
        // getImageData y recortar las vistas del editor de entidades). Sin
        // `Access-Control-Allow-Origin` la imagen no carga (o el lienzo queda
        // «tainted» y getImageData lanza), así que en Electron NO se veía nada del
        // arte nuevo: ni los árboles del PNG, ni las vistas recortadas. En el
        // navegador no pasaba porque allí las hojas se sirven por http normal.
        const cabeceras = new Headers(res.headers);
        cabeceras.set('Access-Control-Allow-Origin', '*');
        cabeceras.set('Cross-Origin-Resource-Policy', 'cross-origin');
        const ext = path.extname(filePath).toLowerCase();
        cabeceras.set('Cache-Control',
          ext === '.js' || ext === '.mjs' || ext === '.json' || ext === '.html'
            ? 'no-cache'
            : 'public, max-age=86400');
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers: cabeceras });
      } catch (e) {
        console.warn('[meso-local] error:', e.message);
        return new Response('Not found', { status: 404, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
    });
    console.log('[meso-local] Custom protocol registered: meso-local://');
  } catch (e) {
    console.warn('[meso-local] Failed to register custom protocol:', e.message);
  }
}

function findExternalIndex() {
  if (app.isPackaged) return null;

  // Priority: environment variable MESOBUILDER_EXTERNAL_PATH
  const envPath = process.env.MESOBUILDER_EXTERNAL_PATH
  if (envPath) {
    const candidate = path.join(envPath, 'index.html')
    if (fs.existsSync(candidate)) return candidate
  }

  // Common candidate locations relative to current working directory or exec path
  const candidates = [
    path.join(process.cwd(), 'index.html'),
    path.join(process.cwd(), '..', 'index.html'),
    path.join(process.execPath, '..', '..', 'index.html')
  ]
  for (const c of candidates) {
    try { if (fs.existsSync(c)) return c } catch (e) {}
  }
  return null
}

function getLaunchOptions() {
  const args = process.argv.slice(2);
  const searchParams = new URLSearchParams();
  const usePixi = process.env.MESOBUILDER_USE_PIXI === '1' ||
    args.includes('-p') ||
    args.includes('--pixi');
  const useNaram = process.env.MESOBUILDER_USE_NARAM === '1' ||
    args.includes('-e') ||
    args.includes('--naram') ||
    args.includes('--dialog-engine');

  if (usePixi) searchParams.set('pixiTerrain', '1');
  if (useNaram) searchParams.set('naram', '1');
  const search = searchParams.toString();
  return search ? `?${search}` : '';
}

function createWindow () {
  const isPackagedRun = app.isPackaged;
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    frame: !isPackagedRun,       // ventana normal en desarrollo
    fullscreen: isPackagedRun,   // experiencia inmersiva sólo en el portable
    resizable: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),  // inject JSON data for file:// compatibility
      devTools: !app.isPackaged,
      additionalArguments: isPackagedRun ? ['--mesobuilder-packaged'] : [],
      nodeIntegration: false,    // security & performance
      contextIsolation: true,    // isolate renderer context (required for contextBridge)
      sandbox: false,
      backgroundThrottling: false // prevent slowdown when app loses focus (important for games)
    }
  })

  // Remove the native menu bar entirely
  Menu.setApplicationMenu(null)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) require('electron').shell.openExternal(url);
    return { action: 'deny' };
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!/^(file|meso-local):/i.test(url)) event.preventDefault()
  })

  // Prefer an external index.html when available (so packaged app can reference project files)
  const external = findExternalIndex()
  if (external) {
    console.log('Loading external index.html from', external)
    win.loadFile(external, { search: getLaunchOptions() })
  } else {
    const indexPath = path.join(resolveProjectRoot(), 'index.html')
    console.log('Loading bundled index.html from', indexPath)
    win.loadFile(indexPath)
  }

  // Register Alt+F4 / Cmd+Q as a safe quit shortcut for frameless window
  try {
    globalShortcut.register('Alt+F4', () => { app.quit() })
  } catch (e) {}

  if (!app.isPackaged && process.env.MESOBUILDER_DEBUG) {
    win.webContents.openDevTools({ mode: 'detach' })
  }
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  if (clearCacheOnly) {
    console.error('[clean-cache] Cierra MesoBuilder antes de limpiar su caché.')
    app.exit(1)
  } else {
    app.quit()
  }
} else if (clearCacheOnly) {
  app.whenReady().then(async () => {
    const result = await clearElectronCache(session.defaultSession, app.getPath('userData'))
    console.log(`[clean-cache] Caché HTTP anterior: ${result.httpBytes} bytes.`)
    console.log('[clean-cache] Limpias las cachés HTTP, de shaders, Cache Storage y compilación.')
    console.log('[clean-cache] Partidas, ajustes y caché de sprites en localStorage conservados.')
    app.exit(0)
  }).catch(error => {
    console.error('[clean-cache] No se pudo limpiar la caché:', error.message)
    app.exit(1)
  })
} else {
  app.on('second-instance', () => {})

  app.whenReady().then(() => {
    // El protocolo debe registrarse DESPUÉS de que la app esté lista:
    // protocol.handle() necesita una sesión válida (antes fallaba con
    // "Session can only be received when app is ready" y el fallback
    // meso-local:// nunca quedaba disponible).
    registerLocalProtocol();
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
