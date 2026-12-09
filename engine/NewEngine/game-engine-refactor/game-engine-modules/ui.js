// Extraido automaticamente: revisar antes de integrar.
export function _updateSelectionOverlay(rect) {
  try {
    const so = document.getElementById('selection-overlay');
    const box = document.getElementById('selection-overlay-box');
    const lbl = document.getElementById('selection-overlay-label');
    if (!so || !box || !lbl) return;
    if (!rect) { so.style.display = 'none'; return; }
    so.style.display = 'block';
    const cv = document.getElementById('gameCanvas');
    const cvRect = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
    const left = cvRect.left + (rect.xCss !== undefined ? rect.xCss : rect.x);
    const top = cvRect.top + (rect.yCss !== undefined ? rect.yCss : rect.y);
    const width = Math.max(1, rect.wCss !== undefined ? rect.wCss : rect.w);
    const height = Math.max(1, rect.hCss !== undefined ? rect.hCss : rect.h);
    box.style.left = left + 'px'; box.style.top = top + 'px'; box.style.width = width + 'px'; box.style.height = height + 'px';
    const count = window._selectPreviewCount || 0; lbl.textContent = count ? `Seleccionando: ${count}` : 'Seleccionando';
  } catch (e) {}
}

export function restoreRegisteredPanelsFromState(savedPanels) {
  try {
    if (!savedPanels || typeof savedPanels !== 'object') return;
    Object.keys(window.FLOATING_PANELS || {}).forEach(id => {
      const el = window.FLOATING_PANELS[id];
      const saved = savedPanels[id];
      if (!el || !saved) return;
      if (saved.left) el.style.left = saved.left;
      if (saved.top) el.style.top = saved.top;
      if (saved.right) el.style.right = saved.right;
      if (saved.bottom) el.style.bottom = saved.bottom;
      if (saved.width) el.style.width = saved.width;
      if (saved.height) el.style.height = saved.height;
      if (saved.transform) el.style.transform = saved.transform;
      el.style.display = saved.display === 'none' ? 'none' : '';
      if (saved.dragMoved) el.dataset.dragMoved = '1';
      const body = el.querySelector && el.querySelector('.floating-body');
      if (body) body.style.display = saved.minimized ? 'none' : '';
      const minBtn = el.querySelector && el.querySelector('.btn-minimize');
      if (minBtn) minBtn.textContent = saved.minimized ? '+' : '—';
    });
  } catch (e) {}
}

export function hudVisibleAhora() {
  try {
    return window._hudVisible !== false && !document.body.classList.contains('meso-world-loading');
  } catch (e) { return false; }
}

export function stylePanel(el) {
  el.style.background = 'rgba(18,18,18,0.95)';
  el.style.color = '#fff';
  el.style.padding = '10px';
  el.style.borderRadius = '4px';
  el.style.border = '1px solid #FFD27A';
  el.style.boxShadow = '0 6px 18px rgba(0,0,0,0.45)';
}

export function revealBottomHudDock(duration = 1800) {
  const dock = document.getElementById('bottom-hud-dock');
  if (!dock) return;
  dock.classList.add('dock-open');
  clearTimeout(dock._hideTimer);
  if (!dock.matches(':hover') && !dock.contains(document.activeElement)) {
    dock._hideTimer = setTimeout(() => {
      if (!dock.matches(':hover') && !dock.contains(document.activeElement)) dock.classList.remove('dock-open');
    }, duration);
  }
}

export function positionEditModeButton(btn) {
  try {
    if (!btn) return;
    const topbar = document.getElementById('topbar');
    const r = topbar ? topbar.getBoundingClientRect() : null;
    const bar = document.getElementById('top-menubar');
    const barraAbierta = !!(bar && bar.style.pointerEvents === 'auto');
    // `r.bottom` YA incluye el hueco del menú cuando está abierto: en ese estado
    // la tarjeta baja por CSS (`body.menubar-open #topbar`) y el menú queda POR
    // ENCIMA, así que no hay que sumar su alto otra vez.
    // Sin tarjeta (colonia: los contadores viven en `#res-float`), el botón va
    // arriba, bajo el menú si está desplegado.
    const hayTarjeta = !!(r && r.height > 0 && r.width > 0);
    const top = hayTarjeta ? Math.round(r.bottom + 8) : (barraAbierta ? 34 + 8 : 8);
    const left = hayTarjeta ? Math.round(r.left + 6) : 12;
    btn.style.top = Math.max(8, top) + 'px';
    btn.style.left = Math.max(8, left) + 'px';
  } catch (e) {}
}

export function createBuildPanelControls() {
  try {
    const panel = document.getElementById('panel'); if (!panel) return;
    // find the first panel-section that has title text 'Construir'
    const sections = panel.querySelectorAll('.panel-section');
    let target = null;
    sections.forEach(s => {
      const t = s.querySelector('.panel-title'); if (t && t.textContent && t.textContent.trim().toLowerCase().startsWith('constru')) target = s;
    });
    if (!target) target = sections[0];
    if (!target) return;
    // avoid double-insert
    if (target.querySelector('.panel-controls')) return;
    const ctrl = document.createElement('div'); ctrl.className = 'panel-controls'; ctrl.style.float = 'right'; ctrl.style.display = 'inline-block'; ctrl.style.marginLeft = '8px';
    const collapse = document.createElement('button'); collapse.textContent = '—'; collapse.title = 'Contraer'; collapse.className = 'tool-btn'; collapse.style.padding='2px 6px'; collapse.style.fontSize='0.8rem';
    const minimize = document.createElement('button'); minimize.textContent = '▢'; minimize.title = 'Minimizar panel'; minimize.className = 'tool-btn'; minimize.style.padding='2px 6px'; minimize.style.fontSize='0.8rem'; minimize.style.marginLeft='6px';
    ctrl.appendChild(collapse); ctrl.appendChild(minimize);
    const title = target.querySelector('.panel-title'); if (title) title.appendChild(ctrl);

    collapse.addEventListener('click', () => {
      target.classList.toggle('collapsed');
    });
    minimize.addEventListener('click', () => {
      // hide the whole right panel and show restore button
      const p = document.getElementById('panel'); if (!p) return;
      p.style.display = 'none';
      const rb = document.getElementById('panel-restore-btn'); if (rb) rb.style.display = 'block';
    });
  } catch (e) { /* ignore */ }
}

export function isCinematicDialogueActive() {
  try {
    const dlg = window._activeDialogue;
    return !!(dlg && (dlg.isCinematic || dlg.npcType === 'cinematic' || dlg.mapTriggerRef));
  } catch (e) { return false; }
}

export function prepararEscrituraDialogo(dlg) {
  try {
    if (!dlg) return;
    const line = String((dlg.lines && dlg.lines[dlg.idx]) || '');
    const key = `${dlg.idx}:${line.length}:${line}`;
    if (dlg._typeKey === key) return;
    dlg._typeKey = key;
    dlg._typeStartedAt = performance.now();
    dlg._typeComplete = line.length === 0;
    dlg._typeChars = line.length === 0 ? 0 : 1;
  } catch (e) {}
}

export function rewindDialogue() {
  const dlg = window._activeDialogue;
  if (!dlg) return;
  if (dlg.idx > 0) {
    dlg.idx--;
    if (dlg.npcRef) dlg.npcRef._dialogueLine = dlg.idx;
  }
}
