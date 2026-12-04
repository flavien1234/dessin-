(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const MODELS = window.MODELS || [];

  // ================= Toile =================
  // Le dessin est un carré assez grand pour les deux orientations : tourner l'iPad ne perd rien.
  const S = Math.ceil(Math.max(screen.width, screen.height, innerWidth, innerHeight));
  const SMIN = Math.min(screen.width, screen.height, Math.max(innerWidth, innerHeight));
  const DPR = Math.min(window.devicePixelRatio || 1, 2, 2400 / S);
  const GDPR = Math.min(DPR, 1.5);
  const ART = Math.max(260, Math.min(SMIN - 210, 900)); // taille des modèles
  const board = $('#board'), stage = $('#stage');
  board.style.width = board.style.height = S + 'px';

  // couches, de bas en haut : couleur (paint), croquis (sketch), encre (ink), modèle de leçon (guide)
  const Z = { paint: 1, sketch: 3, ink: 5, guide: 7 };
  const cv = {}, cx = {};
  function mk(name, z, dpr) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(S * dpr);
    c.style.zIndex = z;
    board.appendChild(c);
    cv[name] = c; cx[name] = c.getContext('2d');
    cx[name].setTransform(dpr, 0, 0, dpr, 0, 0);
    cx[name].lineCap = cx[name].lineJoin = 'round';
  }
  mk('paint', Z.paint, DPR); mk('sketch', Z.sketch, DPR); mk('ink', Z.ink, DPR); mk('guide', Z.guide, GDPR); mk('temp', 2, DPR);
  cv.temp.style.display = 'none';
  const W = cv.paint.width; // taille réelle en pixels
  const LAYERS = ['paint', 'sketch', 'ink'];

  const state = {
    mode: null, tool: 'graphite', color: '#5b5b66', size: 3,
    page: 'blank', lesson: null, sketchVisible: true, penSeen: false, hue: 0,
  };
  const MODES = {
    sketch: { layer: 'sketch', tool: 'graphite', color: '#5b5b66', size: 3 },
    ink: { layer: 'ink', tool: 'pen', color: '#1d1d1f', size: 3 },
    color: { layer: 'paint', tool: 'fill', color: '#e63946', size: 12 },
  };

  // ================= Palette, tailles, outils =================
  const COLORS = ['#1d1d1f', '#5b5b66', '#a0a0aa', '#ffffff', '#9b2226', '#e63946', '#ff7b9c', '#ff9f1c', '#ffd23f',
    '#a7c957', '#2d6a4f', '#2a9d8f', '#7ad3f7', '#3a86ff', '#1d3557', '#8338ec', '#c77dff', '#8d5524', '#d4a373', '#ffdbac'];
  const bottom = $('#bottom');
  for (const col of COLORS) {
    const b = document.createElement('div');
    b.className = 'swatch'; b.style.background = col; b.dataset.color = col;
    b.addEventListener('pointerdown', () => setColor(col));
    bottom.appendChild(b);
  }
  const custom = document.createElement('label');
  custom.className = 'swatch'; custom.id = 'custom';
  custom.innerHTML = '<input type="color" value="#ff6600">';
  bottom.appendChild(custom);
  custom.querySelector('input').addEventListener('input', e => setColor(e.target.value));

  const SIZES = [1.5, 3, 6, 12, 24, 48];
  const sizesEl = $('#sizes');
  for (const s of SIZES) {
    const b = document.createElement('button');
    b.className = 'sz'; b.dataset.size = s;
    const d = Math.max(3, Math.min(30, s * 0.75 + 2));
    b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
    b.addEventListener('click', () => { state.size = s; refreshUI(); });
    sizesEl.appendChild(b);
  }

  const TOOLS = {
    graphite: { alpha: .6, w: (s, p) => s * (0.35 + p * 0.9) },
    pen: { w: (s, p) => s * (0.2 + p * 1.6) },
    marker: { w: s => s },
    water: { alpha: .35, w: (s, p) => s * 2 * (0.6 + p * 0.6) },
    rainbow: { w: (s, p) => s * (0.5 + p) },
    eraser: { w: s => s * 2.5 },
    fill: {},
    hand: {},
  };

  function setColor(col) {
    state.color = col;
    if (state.tool === 'eraser' || state.tool === 'rainbow' || state.tool === 'hand') state.tool = defaultDrawTool();
    refreshUI();
  }
  function defaultDrawTool() { return state.mode === 'sketch' ? 'graphite' : state.mode === 'ink' ? 'pen' : 'marker'; }
  function setTool(t) {
    if (t === 'fill' && state.mode !== 'color') setMode('color');
    state.tool = t; refreshUI();
  }
  $$('#side [data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

  function setMode(m) {
    if (state.mode) Object.assign(MODES[state.mode], { tool: state.tool, color: state.color, size: state.size });
    state.mode = m;
    const M = MODES[m];
    state.tool = M.tool; state.color = M.color; state.size = M.size;
    if (m === 'sketch' && !state.sketchVisible) setSketchVisible(true);
    refreshUI();
  }
  $$('#modes button').forEach(b => b.addEventListener('click', () => { setMode(b.dataset.mode); autosave(); }));

  function setSketchVisible(v) {
    state.sketchVisible = v;
    cv.sketch.style.display = v ? '' : 'none';
    refreshUI();
  }
  $('#sketchVis').addEventListener('click', () => { setSketchVisible(!state.sketchVisible); autosave(); });

  function refreshUI() {
    $$('#modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === state.mode));
    $$('#side [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === state.tool));
    let best = SIZES[0];
    for (const s of SIZES) if (Math.abs(Math.log(s / state.size)) < Math.abs(Math.log(best / state.size))) best = s;
    $$('.sz').forEach(b => b.classList.toggle('on', +b.dataset.size === best));
    $$('.sz i').forEach(i => { i.style.background = state.tool === 'eraser' ? '#fff' : state.tool === 'rainbow' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : state.color;
      i.style.boxShadow = '0 0 0 1px rgba(0,0,0,.25)'; });
    const known = COLORS.includes(state.color);
    $$('#bottom .swatch').forEach(s => s.classList.toggle('on', s === custom ? !known : s.dataset.color === state.color));
    $('#sketchVis').classList.toggle('off', !state.sketchVisible);
    $('#sketchVis small').textContent = state.sketchVisible ? 'Croquis' : 'Caché';
  }

  // ================= Photo (sur la couche couleur) =================
  let photoBg = null, base = null, eraserPattern = null;
  function photoRect() {
    const box = Math.max(260, SMIN - 180);
    const k = box / Math.max(photoBg.width, photoBg.height);
    const w = photoBg.width * k, h = photoBg.height * k;
    return [(S - w) / 2, (S - h) / 2, w, h];
  }
  // ce qu'il y a "sous" la couleur : du blanc, ou la photo. La gomme et "Effacer" le font réapparaître.
  function buildBase() {
    base = null; eraserPattern = null;
    if (state.page !== 'photo' || !photoBg) return;
    base = document.createElement('canvas'); base.width = base.height = W;
    const b = base.getContext('2d');
    b.fillStyle = '#fff'; b.fillRect(0, 0, W, W);
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    b.drawImage(photoBg, ...photoRect());
    try { eraserPattern = cx.paint.createPattern(base, 'no-repeat'); eraserPattern.setTransform(new DOMMatrix([1 / DPR, 0, 0, 1 / DPR, 0, 0])); }
    catch { eraserPattern = null; }
  }
  function resetLayer(n) {
    const c = cx[n];
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv[n].width, cv[n].height);
    if (n === 'paint') { c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); if (base) c.drawImage(base, 0, 0); }
    c.restore();
  }

  // ================= Dessin des modèles =================
  function drawModel(ctx, m, size, ox, oy, opt = {}) {
    ctx.save();
    ctx.translate(ox, oy); ctx.scale(size / 100, size / 100);
    ctx.lineCap = ctx.lineJoin = 'round';
    const st = m.steps;
    if (opt.lesson == null) {
      ctx.strokeStyle = opt.color || '#222'; ctx.lineWidth = opt.lw || .6;
      for (const s of st) s.d && s.d(ctx);
    } else {
      const k = opt.lesson, n = st.length;
      if (k < n) {
        ctx.setLineDash([1.3, 1.5]); ctx.strokeStyle = 'rgba(40,130,255,.6)'; ctx.lineWidth = .35;
        for (let i = 0; i <= k; i++) st[i].g && st[i].g(ctx);
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = 'rgba(110,120,140,.5)'; ctx.lineWidth = .5;
      for (let i = 0; i < Math.min(k, n); i++) st[i].d && st[i].d(ctx);
      if (k < n && st[k].d) { ctx.strokeStyle = 'rgba(30,123,240,.95)'; ctx.lineWidth = .8; st[k].d(ctx); }
    }
    ctx.restore();
  }
  const modelById = id => MODELS.find(m => m.id === id);

  // ================= Vue : zoom et déplacement à deux doigts =================
  const view = { z: 1, tx: 0, ty: 0 };
  const ZMIN = .4, ZMAX = 8;
  function applyView() {
    // la feuille ne peut pas sortir complètement de l'écran
    const lim = S * view.z / 2 + 40;
    view.tx = Math.max(-lim, Math.min(lim, view.tx)); view.ty = Math.max(-lim, Math.min(lim, view.ty));
    board.style.transform = `translate(-50%,-50%) translate(${view.tx}px,${view.ty}px) scale(${view.z})`;
    $('#zPct').textContent = Math.round(view.z * 100) + ' %';
  }
  function resetView() { view.z = 1; view.tx = view.ty = 0; applyView(); }
  // zoom autour d'un point de l'écran (relatif au centre de la zone de dessin)
  function zoomAt(z, px = 0, py = 0) {
    z = Math.max(ZMIN, Math.min(ZMAX, z));
    const qx = (px - view.tx) / view.z, qy = (py - view.ty) / view.z;
    view.z = z; view.tx = px - z * qx; view.ty = py - z * qy; applyView();
  }
  $('#zIn').addEventListener('click', () => zoomAt(view.z * 1.4));
  $('#zOut').addEventListener('click', () => zoomAt(view.z / 1.4));
  $('#zPct').addEventListener('click', resetView);
  applyView();
  const rel = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };

  // ================= Traits =================
  let cur = null;
  const touches = new Map();
  let pinch = null, pan = null; // pan = déplacement de la feuille avec un doigt / l'outil main

  function toBoard(e) {
    const r = board.getBoundingClientRect();
    return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height };
  }
  function pressure(e) { return e.pointerType === 'pen' ? Math.max(.08, e.pressure || .5) : .5; }
  function strokeStyleFor(dist) {
    if (state.tool === 'rainbow') { state.hue = (state.hue + dist * .6) % 360; return `hsl(${state.hue},90%,55%)`; }
    return state.color;
  }

  function startStroke(e) {
    const p = toBoard(e);
    if (state.tool === 'fill') { floodFill(p.x, p.y); return; }
    const layer = MODES[state.mode].layer, T = TOOLS[state.tool];
    let ctx = cx[layer];
    const translucent = !!T.alpha;
    if (translucent) {
      // trait transparent : on le dessine opaque à part, puis on le pose d'un coup avec la transparence
      ctx = cx.temp;
      cv.temp.style.zIndex = Z[layer] + 1; cv.temp.style.opacity = T.alpha; cv.temp.style.display = '';
    }
    ctx.save();
    if (state.tool === 'eraser') {
      if (layer === 'paint') ctx.strokeStyle = ctx.fillStyle = eraserPattern || '#ffffff';
      else { ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = ctx.fillStyle = '#000'; }
    } else ctx.strokeStyle = ctx.fillStyle = strokeStyleFor(0);
    const w = T.w(state.size, pressure(e));
    ctx.beginPath(); ctx.arc(p.x, p.y, w / 2, 0, Math.PI * 2); ctx.fill();
    cur = { id: e.pointerId, type: e.pointerType, ctx, layer, T, translucent, last: { ...p, w }, mid: { ...p, w } };
  }
  function moveStroke(e) {
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const ev of (evs.length ? evs : [e])) {
      const p = toBoard(ev), L = cur.last;
      const dist = Math.hypot(p.x - L.x, p.y - L.y);
      if (dist < 0.4) continue;
      p.w = L.w * 0.6 + cur.T.w(state.size, pressure(ev)) * 0.4;
      const mid = { x: (L.x + p.x) / 2, y: (L.y + p.y) / 2, w: (L.w + p.w) / 2 };
      const c = cur.ctx;
      if (state.tool !== 'eraser') c.strokeStyle = strokeStyleFor(dist);
      c.lineWidth = (cur.mid.w + mid.w) / 2;
      c.beginPath(); c.moveTo(cur.mid.x, cur.mid.y); c.quadraticCurveTo(L.x, L.y, mid.x, mid.y); c.stroke();
      cur.mid = mid; cur.last = p;
    }
  }
  function endStroke() {
    const c = cur.ctx, L = cur.last;
    c.lineWidth = L.w;
    c.beginPath(); c.moveTo(cur.mid.x, cur.mid.y); c.lineTo(L.x, L.y); c.stroke();
    c.restore();
    if (cur.translucent) {
      const d = cx[cur.layer];
      d.save(); d.setTransform(1, 0, 0, 1, 0, 0); d.globalAlpha = cur.T.alpha; d.drawImage(cv.temp, 0, 0); d.restore();
      clearTemp();
    }
    const layer = cur.layer; cur = null;
    commit([layer]);
  }
  function abortStroke() {
    if (!cur) return;
    cur.ctx.restore();
    if (cur.translucent) clearTemp(); else loadLayer(cur.layer, last[cur.layer]);
    cur = null;
  }
  function clearTemp() {
    cx.temp.save(); cx.temp.setTransform(1, 0, 0, 1, 0, 0); cx.temp.clearRect(0, 0, W, W); cx.temp.restore();
    cv.temp.style.display = 'none';
  }

  const inUI = e => e.target.closest && e.target.closest('.floating');
  stage.addEventListener('pointerdown', e => {
    if (inUI(e)) return;
    if (e.pointerType === 'pen') {
      state.penSeen = true;
      // la paume a touché juste avant le Pencil : on annule ce petit déplacement involontaire
      if (pan && pan.type === 'touch') { Object.assign(view, pan.v0); applyView(); pan = null; }
    }
    if (e.pointerType === 'touch') {
      if (cur && cur.type === 'pen') return; // on dessine au Pencil : la main est ignorée
      if (e.isPrimary) { touches.clear(); pinch = null; pan = null; } // premier doigt d'un nouveau geste
      touches.set(e.pointerId, rel(e));
      try { stage.setPointerCapture(e.pointerId); } catch {}
      if (touches.size === 2) {
        // deux doigts : zoomer et déplacer
        if (cur) abortStroke();
        pan = null;
        const [a, b] = [...touches.values()];
        pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v0: { ...view } };
        return;
      }
      if (touches.size > 2) return;
      // un doigt : déplace la feuille quand le Pencil sert à dessiner (ou avec l'outil main)
      if (state.penSeen || state.tool === 'hand') { pan = { id: e.pointerId, type: 'touch', p0: rel(e), v0: { ...view } }; return; }
    }
    if (cur || pan || (e.button && e.button !== 0)) return;
    e.preventDefault();
    try { stage.setPointerCapture(e.pointerId); } catch {}
    if (state.tool === 'hand') { pan = { id: e.pointerId, type: e.pointerType, p0: rel(e), v0: { ...view } }; return; }
    startStroke(e);
  });
  stage.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) {
      touches.set(e.pointerId, rel(e));
      if (pinch && touches.size >= 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const v0 = pinch.v0, z = Math.min(ZMAX, Math.max(ZMIN, v0.z * d / pinch.d0));
        const qx = (pinch.m0.x - v0.tx) / v0.z, qy = (pinch.m0.y - v0.ty) / v0.z;
        view.z = z; view.tx = m.x - z * qx; view.ty = m.y - z * qy;
        applyView();
        return;
      }
    }
    if (pan && e.pointerId === pan.id) {
      const q = rel(e);
      view.tx = pan.v0.tx + q.x - pan.p0.x; view.ty = pan.v0.ty + q.y - pan.p0.y; applyView();
      return;
    }
    if (cur && e.pointerId === cur.id) { e.preventDefault(); moveStroke(e); }
  });
  const up = e => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (pan && e.pointerId === pan.id) pan = null;
    if (cur && e.pointerId === cur.id) endStroke();
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('lostpointercapture', e => { if (touches.has(e.pointerId)) up(e); });
  // souris / trackpad : molette = déplacer, Ctrl + molette (ou pincement du trackpad) = zoomer
  stage.addEventListener('wheel', e => {
    if (inUI(e)) return;
    e.preventDefault();
    if (e.ctrlKey) { const q = rel(e); zoomAt(view.z * Math.exp(-e.deltaY * .01), q.x, q.y); }
    else { view.tx -= e.deltaX; view.ty -= e.deltaY; applyView(); }
  }, { passive: false });
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick'])
    stage.addEventListener(t, e => { if (!inUI(e)) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());

  // ================= Pot de peinture =================
  function hexToRGB(hex) {
    if (hex.length === 4) hex = '#' + [...hex.slice(1)].map(c => c + c).join('');
    const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function floodFill(px, py) {
    const x0 = Math.floor(px * DPR), y0 = Math.floor(py * DPR);
    if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= W) return;
    const img = cx.paint.getImageData(0, 0, W, W), d = img.data;
    const ink = cx.ink.getImageData(0, 0, W, W).data;
    const sk = state.sketchVisible ? cx.sketch.getImageData(0, 0, W, W).data : null;
    const N = W * W;
    const wall = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (ink[i * 4 + 3] > 90 || (sk && sk[i * 4 + 3] > 110)) wall[i] = 1;
    const start = y0 * W + x0;
    if (wall[start]) return;
    const r0 = d[start * 4], g0 = d[start * 4 + 1], b0 = d[start * 4 + 2];
    const [fr, fg, fb] = hexToRGB(state.color);
    if (Math.abs(fr - r0) + Math.abs(fg - g0) + Math.abs(fb - b0) < 6) return;
    const TOL = state.page === 'photo' ? 60 : 90;
    const mark = new Uint8Array(N);
    const ok = i => !mark[i] && !wall[i] && Math.abs(d[i * 4] - r0) + Math.abs(d[i * 4 + 1] - g0) + Math.abs(d[i * 4 + 2] - b0) <= TOL;
    const stack = new Int32Array(N);
    let sp = 0; stack[sp++] = start; mark[start] = 1;
    while (sp) {
      const i = stack[--sp], x = i % W;
      if (x > 0 && ok(i - 1)) { mark[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < W - 1 && ok(i + 1)) { mark[i + 1] = 1; stack[sp++] = i + 1; }
      if (i >= W && ok(i - W)) { mark[i - W] = 1; stack[sp++] = i - W; }
      if (i < N - W && ok(i + W)) { mark[i + W] = 1; stack[sp++] = i + W; }
    }
    // déborde un peu sous les traits pour ne pas laisser de liseré blanc
    const grow = Math.ceil(DPR * 1.5);
    for (let k = 0; k < grow; k++) {
      const add = [];
      for (let i = W; i < N - W; i++) if (!mark[i] && (mark[i - 1] || mark[i + 1] || mark[i - W] || mark[i + W])) add.push(i);
      for (const i of add) mark[i] = 1;
    }
    for (let i = 0; i < N; i++) if (mark[i]) { d[i * 4] = fr; d[i * 4 + 1] = fg; d[i * 4 + 2] = fb; d[i * 4 + 3] = 255; }
    cx.paint.putImageData(img, 0, 0);
    commit(['paint']);
  }

  // ================= Annuler / refaire =================
  const snap = n => new Promise(r => cv[n].toBlob(r, 'image/png'));
  let last = {}, hist = [], hi = -1;
  function resetHistory() { hist = []; hi = -1; for (const n of LAYERS) last[n] = snap(n); updateHistBtns(); }
  function commit(names) {
    const ch = names.map(n => { const before = last[n], after = snap(n); last[n] = after; return { n, before, after }; });
    hist = hist.slice(0, hi + 1); hist.push(ch);
    if (hist.length > 60) hist.shift();
    hi = hist.length - 1;
    updateHistBtns(); autosave();
  }
  async function loadLayer(n, blobP) {
    const blob = await blobP;
    const bmp = blob ? await createImageBitmap(blob) : null;
    const c = cx[n];
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W);
    if (bmp) c.drawImage(bmp, 0, 0); else if (n === 'paint') { c.fillStyle = '#fff'; c.fillRect(0, 0, W, W); }
    c.restore();
  }
  function updateHistBtns() { $('#undo').disabled = hi < 0; $('#redo').disabled = hi >= hist.length - 1; }
  $('#undo').addEventListener('click', () => {
    if (hi < 0) return;
    for (const c of hist[hi]) { last[c.n] = c.before; loadLayer(c.n, c.before); }
    hi--; updateHistBtns(); autosave();
  });
  $('#redo').addEventListener('click', () => {
    if (hi >= hist.length - 1) return;
    hi++; for (const c of hist[hi]) { last[c.n] = c.after; loadLayer(c.n, c.after); }
    updateHistBtns(); autosave();
  });

  // ================= Sauvegarde automatique =================
  const dbP = new Promise(res => {
    try { const r = indexedDB.open('dessin', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }
    catch { res(null); }
  });
  async function dbSet(k, v) { const db = await dbP; if (!db) return; try { db.transaction('s', 'readwrite').objectStore('s').put(v, k); } catch {} }
  async function dbGet(k) {
    const db = await dbP; if (!db) return null;
    return new Promise(res => { try { const r = db.transaction('s').objectStore('s').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
  }
  let saveT = null;
  async function saveNow() {
    clearTimeout(saveT); saveT = null;
    if (state.mode) Object.assign(MODES[state.mode], { tool: state.tool, color: state.color, size: state.size });
    const [paint, sketch, ink] = await Promise.all(LAYERS.map(n => last[n]));
    dbSet('doc', { v: 2, w: W, page: state.page, lesson: state.lesson, sketchVisible: state.sketchVisible, mode: state.mode, modes: MODES, paint, sketch, ink });
  }
  function autosave() { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
  // l'appli passe en arrière-plan : on enregistre tout de suite
  document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) saveNow(); });
  addEventListener('pagehide', () => { if (saveT) saveNow(); });

  // ================= Nouvelle page =================
  function newPage(id) {
    state.page = id;
    endLesson();
    if (id !== 'photo') photoBg = null;
    buildBase();
    for (const n of LAYERS) resetLayer(n);
    const m = modelById(id);
    if (m) drawModel(cx.ink, m, ART, (S - ART) / 2, (S - ART) / 2);
    clearGuide();
    resetHistory();
    setSketchVisible(true);
    if (m) setMode('color');
    else if (id === 'photo') { setMode('color'); if (state.tool === 'fill') setTool('marker'); }
    else setMode('sketch');
    closeDialogs(); resetView(); autosave();
  }
  function clearGuide() {
    const g = cx.guide; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.guide.width, cv.guide.height); g.restore();
  }

  // ================= Leçons =================
  const lessonEl = $('#lesson');
  function startLesson(id) {
    newPage('blank');
    state.lesson = { id, step: 0, show: true };
    setMode('sketch');
    lessonEl.classList.remove('mini');
    renderLesson(); autosave();
  }
  function endLesson() {
    state.lesson = null; lessonEl.classList.remove('show'); clearGuide();
  }
  function lessonTexts(m) {
    return [
      ...m.steps.map(s => s.t),
      '✒️ <b>Passe à l\'encre !</b> L\'étape Encre est choisie pour toi. Repasse proprement sur les traits du croquis que tu veux garder, avec des traits longs et sûrs. Pense à bien <b>fermer les formes</b> : le pot de peinture en aura besoin. Le modèle complet est affiché en gris pour t\'aider ; tu peux le cacher avec 👁 Modèle.',
      '🎨 <b>La couleur !</b> Le croquis est caché : il ne reste que ton encre. Prends le 🪣 pot de peinture pour remplir les grandes zones, puis l\'🖌️ aquarelle ou le 🖊️ stylo pour les ombres et les détails. (Le bouton 👁 Croquis en haut réaffiche le brouillon.)',
      '🎉 <b>Bravo, ton dessin est fini !</b> Garde-le avec 💾 Enregistrer. Ensuite, essaie une autre leçon… ou refais celle-ci sur une page blanche, sans le modèle !',
    ];
  }
  function renderLesson() {
    const L = state.lesson; if (!L) return;
    const m = modelById(L.id); if (!m) { endLesson(); return; }
    const texts = lessonTexts(m), n = m.steps.length, total = texts.length;
    lessonEl.classList.add('show');
    $('#lessonTitle').textContent = 'Leçon : ' + m.name;
    $('#lessonCount').textContent = `Étape ${L.step + 1} sur ${total}`;
    $('#lessonText').innerHTML = (L.step < n ? '' : '') + texts[L.step];
    $('#lessonDots').innerHTML = texts.map((_, i) => `<i class="${i <= L.step ? 'done' : ''}"></i>`).join('');
    $('#lessonPrev').disabled = L.step === 0;
    $('#lessonNext').textContent = L.step === total - 1 ? 'Terminer ✓' : 'Suivant ▶';
    $('#lessonShow').classList.toggle('on', L.show);
    $('#lessonShow').style.visibility = L.step <= n ? '' : 'hidden';
    const t = $('#lessonThumb').getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0); t.fillStyle = '#fff'; t.fillRect(0, 0, 108, 108);
    drawModel(t, m, 100, 4, 4, { lw: 1.2 });
    clearGuide();
    if (L.show && L.step <= n) drawModel(cx.guide, m, ART, (S - ART) / 2, (S - ART) / 2, { lesson: L.step });
  }
  function goStep(k) {
    const L = state.lesson; const m = modelById(L.id), n = m.steps.length;
    const prev = L.step; L.step = k;
    if (k < n && prev >= n) { setMode('sketch'); }
    if (k === n) { setMode('ink'); setSketchVisible(true); }
    if (k === n + 1) { setMode('color'); setSketchVisible(false); }
    renderLesson(); autosave();
  }
  $('#lessonNext').addEventListener('click', () => {
    const L = state.lesson; if (!L) return;
    const total = lessonTexts(modelById(L.id)).length;
    if (L.step >= total - 1) { endLesson(); autosave(); return; }
    goStep(L.step + 1);
  });
  $('#lessonPrev').addEventListener('click', () => { const L = state.lesson; if (L && L.step > 0) goStep(L.step - 1); });
  $('#lessonShow').addEventListener('click', () => { const L = state.lesson; if (!L) return; L.show = !L.show; renderLesson(); autosave(); });
  $('#lessonMini').addEventListener('click', () => { lessonEl.classList.toggle('mini'); $('#lessonMini').textContent = lessonEl.classList.contains('mini') ? '▴' : '▾'; });
  $('#lessonQuit').addEventListener('click', () => { endLesson(); autosave(); });

  // ================= Fenêtres =================
  function openDlg(id) { $('#' + id).classList.add('show'); }
  function closeDialogs() { $$('.dlg').forEach(d => d.classList.remove('show')); }
  $$('.dlg').forEach(d => {
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.classList.remove('show'); });
  });
  $('#modelsBtn').addEventListener('click', () => openDlg('models'));
  $('#guideBtn').addEventListener('click', () => openDlg('guide'));
  $$('#tabs button').forEach(b => b.addEventListener('click', () => {
    $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('#guideBody section').forEach(s => s.classList.toggle('on', s.dataset.tab === b.dataset.tab));
    $('#guideBody').scrollTop = 0;
  }));

  // cartes des modèles
  function thumb(m) {
    const c = document.createElement('canvas'); c.width = c.height = 300;
    const t = c.getContext('2d'); t.fillStyle = '#fff'; t.fillRect(0, 0, 300, 300);
    drawModel(t, m, 280, 10, 10, { lw: .9 });
    return c;
  }
  const startCards = $('#startCards');
  const bigCard = (emo, title, onClick) => {
    const d = document.createElement('div'); d.className = 'card big';
    d.innerHTML = `<div class="emo">${emo}</div><b>${title}</b>`;
    d.addEventListener('click', onClick); startCards.appendChild(d);
  };
  bigCard('✨', 'Page blanche', () => newPage('blank'));
  bigCard('📷', 'Ma photo', () => pickPhoto());
  bigCard('📖', 'Lire le guide', () => { closeDialogs(); openDlg('guide'); });
  const cats = $('#modelCats');
  for (const cat of [...new Set(MODELS.map(m => m.cat))]) {
    const h = document.createElement('h3'); h.className = 'cat'; h.textContent = cat; cats.appendChild(h);
    const g = document.createElement('div'); g.className = 'grid'; cats.appendChild(g);
    for (const m of MODELS.filter(m => m.cat === cat)) {
      const card = document.createElement('div'); card.className = 'card';
      card.appendChild(thumb(m));
      const b = document.createElement('b'); b.textContent = m.name; card.appendChild(b);
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<button class="c">🎨 Colorier</button><button class="l">✏️ Leçon</button>';
      row.querySelector('.c').addEventListener('click', () => newPage(m.id));
      row.querySelector('.l').addEventListener('click', () => startLesson(m.id));
      card.appendChild(row); g.appendChild(card);
    }
  }

  // photo
  const photoInput = document.createElement('input');
  photoInput.type = 'file'; photoInput.accept = 'image/*'; photoInput.style.display = 'none';
  document.body.appendChild(photoInput);
  function pickPhoto() { photoInput.value = ''; photoInput.click(); }
  photoInput.addEventListener('change', () => {
    const f = photoInput.files && photoInput.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => { photoBg = img; newPage('photo'); dbSet('photoBg', f); };
    img.src = URL.createObjectURL(f);
  });

  // effacer
  $('#clear').addEventListener('click', () => openDlg('clearDlg'));
  $$('[data-clear]').forEach(b => b.addEventListener('click', () => {
    const which = b.dataset.clear === 'all' ? LAYERS : [b.dataset.clear];
    for (const n of which) resetLayer(n);
    commit(which); closeDialogs();
  }));

  // enregistrer : la partie visible au départ (sans zoom), sans le modèle de leçon
  $('#save').addEventListener('click', async () => {
    const sw = Math.min(S, stage.clientWidth), shh = Math.min(S, stage.clientHeight);
    const x = (S - sw) / 2, y = (S - shh) / 2;
    const out = document.createElement('canvas');
    out.width = Math.round(sw * DPR); out.height = Math.round(shh * DPR);
    const o = out.getContext('2d');
    const layers = ['paint', ...(state.sketchVisible ? ['sketch'] : []), 'ink'];
    for (const n of layers) o.drawImage(cv[n], x * DPR, y * DPR, sw * DPR, shh * DPR, 0, 0, out.width, out.height);
    const blob = await new Promise(r => out.toBlob(r, 'image/png'));
    const file = new File([blob], 'mon-dessin.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Mon dessin' }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    const img = $('#saveImg');
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob);
    openDlg('saveDlg');
  });

  // ================= Démarrage =================
  (async () => {
    const doc = await dbGet('doc');
    if (doc && doc.v === 2 && doc.w === W && doc.paint) {
      state.page = doc.page || 'blank';
      if (state.page === 'photo') {
        const pb = await dbGet('photoBg');
        try { photoBg = pb ? await createImageBitmap(pb) : null; } catch { photoBg = null; }
      }
      buildBase();
      await Promise.all(LAYERS.map(n => loadLayer(n, doc[n])));
      for (const n of LAYERS) last[n] = Promise.resolve(doc[n]);
      hist = []; hi = -1; updateHistBtns();
      if (doc.modes) for (const k in MODES) Object.assign(MODES[k], doc.modes[k] || {});
      state.mode = null; setMode(doc.mode || 'color');
      setSketchVisible(doc.sketchVisible !== false);
      if (doc.lesson && modelById(doc.lesson.id)) { state.lesson = doc.lesson; renderLesson(); }
    } else {
      newPage('blank');
      openDlg('models');
    }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.host))
    navigator.serviceWorker.register('sw.js').catch(() => {});
})();
