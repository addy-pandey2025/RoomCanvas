/* ==========================================================================
   RoomCanvas — editor.js
   The 2D interior design studio: canvas interaction, furniture library,
   room customisation, history, autosave, preview, PNG export and print.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------------------------------------------------------------------- */
  /* Constants                                                              */
  /* ---------------------------------------------------------------------- */
  var SNAP = 5;                 /* grid snap step, in centimetres */
  var MIN_SIZE = 16;
  var MAX_SIZE = 2000;
  var MAX_HISTORY = 60;

  /* ---------------------------------------------------------------------- */
  /* Module state                                                           */
  /* ---------------------------------------------------------------------- */
  var els = {};
  var project = null;           /* { id, name, createdAt, templateId } */
  var state = null;             /* { room, items } */
  var selection = null;         /* item id */
  var view = { x: 0, y: 0, w: 100, h: 100 };
  var fitW = 100;               /* viewBox width when the room is fitted */
  var hist = { stack: [], index: -1 };
  var drag = null;
  var spaceDown = false;
  var previewMode = false;
  var dirty = false;
  var snapOn = true;

  /* ---------------------------------------------------------------------- */
  /* Small helpers                                                          */
  /* ---------------------------------------------------------------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function snap(v) { return snapOn ? Math.round(v / SNAP) * SNAP : round1(v); }
  function isTyping(e) {
    var t = e.target;
    if (!t) return false;
    var tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }
  function iconMarkup(name, size, cls) { return rcIcon(name, size, cls); }

  /* ---------------------------------------------------------------------- */
  /* Item access                                                            */
  /* ---------------------------------------------------------------------- */
  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }
  function selectedItem() { return selection ? findItem(selection) : null; }

  function makeItem(defId, x, y, overrides) {
    var def = rcFurniture(defId);
    if (!def) return null;
    var it = {
      id: rcNewId('item'),
      def: defId,
      x: Math.round(x),
      y: Math.round(y),
      w: def.w, h: def.h, rot: 0,
      color: def.color,
      z: state.items.length
    };
    if (overrides) Object.assign(it, overrides);
    return it;
  }

  /* ---------------------------------------------------------------------- */
  /* Coordinate maths                                                       */
  /* ---------------------------------------------------------------------- */
  function clientToRoom(clientX, clientY) {
    var m = els.svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    var pt = els.svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    var p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  /* How many centimetres one screen pixel currently represents. */
  function unitsPerPixel() {
    var rect = els.svg.getBoundingClientRect();
    return rect.width > 0 ? view.w / rect.width : 1;
  }
  function itemTransform(it) {
    return 'translate(' + it.x + ' ' + it.y + ') rotate(' + (it.rot || 0) + ') scale(' +
           (it.w / 100) + ' ' + (it.h / 100) + ') translate(-50 -50)';
  }
  /* The four corners of an item, in room coordinates, after rotation. */
  function itemCorners(it) {
    var hw = it.w / 2, hh = it.h / 2;
    var rad = (it.rot || 0) * Math.PI / 180;
    var c = Math.cos(rad), s = Math.sin(rad);
    var local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    return local.map(function (l) {
      return { x: it.x + l[0] * c - l[1] * s, y: it.y + l[0] * s + l[1] * c };
    });
  }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  /* ---------------------------------------------------------------------- */
  /* View: zoom + pan                                                       */
  /* ---------------------------------------------------------------------- */
  function applyView() {
    els.svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h);
    renderRulers();
    syncSelectionActions();
  }
  function updateZoomLabel() {
    var pct = Math.round(fitW / view.w * 100);
    if (els.zoomLevel) els.zoomLevel.textContent = pct + '%';
  }
  function fitToRoom(animate) {
    var b = RCRender.bounds(state.room, 34);
    view = RCRender.fitView(els.svg, b);
    fitW = view.w;
    applyView();
    updateZoomLabel();
    if (animate) flashCanvas();
  }
  function zoomBy(factor, anchorX, anchorY) {
    var rect = els.svg.getBoundingClientRect();
    var ax = (anchorX == null) ? rect.left + rect.width / 2 : anchorX;
    var ay = (anchorY == null) ? rect.top + rect.height / 2 : anchorY;
    var before = clientToRoom(ax, ay);
    var nextW = clamp(view.w / factor, 40, 8000);
    var scale = nextW / view.w;
    view.w = nextW;
    view.h = view.h * scale;
    var after = clientToRoom(ax, ay);
    view.x += before.x - after.x;
    view.y += before.y - after.y;
    applyView();
    updateZoomLabel();
  }
  /* ---------------------------------------------------------------------- */
  /* Rulers — a fixed screen-space scale in centimetres along the top/left  */
  /* ---------------------------------------------------------------------- */
  var RULER_SIZE = 24;
  function rulerStep(scale) {
    var steps = [5, 10, 25, 50, 100, 200, 500, 1000, 2000];
    for (var i = 0; i < steps.length; i++) {
      if (steps[i] * scale >= 58) return steps[i];
    }
    return 5000;
  }
  function renderRulers() {
    if (!els.rulerX || !els.rulerY || previewMode) return;
    var rect = els.svg.getBoundingClientRect();
    var width = Math.round(rect.width);
    var height = Math.round(rect.height);
    if (!width || !height) return;

    var scale = width / view.w;              /* screen pixels per centimetre */
    var step = rulerStep(scale);
    var minor = step / 5;
    var S = RULER_SIZE;
    var firstX = Math.ceil(view.x / minor);
    var lastX = Math.floor((view.x + view.w) / minor);
    var firstY = Math.ceil(view.y / minor);
    var lastY = Math.floor((view.y + view.h) / minor);
    var xMarkup = '';
    var yMarkup = '';

    for (var ix = firstX; ix <= lastX; ix++) {
      var x = ix * minor;
      var sx = Math.round((x - view.x) * scale) + 0.5;
      var major = ix % 5 === 0;
      var len = major ? 11 : 5;
      xMarkup += '<line x1="' + sx + '" y1="' + S + '" x2="' + sx + '" y2="' + (S - len) +
        '" stroke="currentColor" stroke-width="1"/>';
      if (major) {
        xMarkup += '<text x="' + sx + '" y="' + (S - 14) + '" text-anchor="middle" font-size="9" ' +
          'font-family="Inter,sans-serif" fill="currentColor">' + Math.round(x) + '</text>';
      }
    }
    for (var iy = firstY; iy <= lastY; iy++) {
      var y = iy * minor;
      var sy = Math.round((y - view.y) * scale) + 0.5;
      var majorY = iy % 5 === 0;
      var lenY = majorY ? 11 : 5;
      yMarkup += '<line x1="' + S + '" y1="' + sy + '" x2="' + (S - lenY) + '" y2="' + sy +
        '" stroke="currentColor" stroke-width="1"/>';
      if (majorY) {
        yMarkup += '<text x="' + (S - 14) + '" y="' + sy + '" text-anchor="middle" font-size="9" ' +
          'font-family="Inter,sans-serif" fill="currentColor" transform="rotate(-90 ' + (S - 14) + ' ' + sy + ')">' +
          Math.round(y) + '</text>';
      }
    }

    els.rulerX.innerHTML = '<svg width="' + width + '" height="' + S + '" viewBox="0 0 ' + width + ' ' + S +
      '" aria-hidden="true">' + xMarkup + '</svg>';
    els.rulerY.innerHTML = '<svg width="' + S + '" height="' + height + '" viewBox="0 0 ' + S + ' ' + height +
      '" aria-hidden="true">' + yMarkup + '</svg>';
  }

  function flashCanvas() {
    els.wrap.style.transition = 'none';
    els.wrap.style.opacity = '0.86';
    requestAnimationFrame(function () {
      els.wrap.style.transition = 'opacity .28s ease';
      els.wrap.style.opacity = '1';
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Rendering                                                              */
  /* ---------------------------------------------------------------------- */
  function overlayInner() {
    if (previewMode) return '';
    var it = selectedItem();
    if (!it) return '';
    var k = unitsPerPixel();
    var c = itemCorners(it);
    var hs = clamp(5.5 * k, 1.5, 90);
    var stroke = clamp(1.6 * k, 0.4, 20);
    var out = '';

    /* selection outline */
    out += '<polygon points="' + c.map(function (p) { return round1(p.x) + ',' + round1(p.y); }).join(' ') +
           '" fill="none" pointer-events="none" stroke="#B5E48C" stroke-width="' + stroke +
           '" stroke-dasharray="' + (6 * k) + ' ' + (4 * k) + '" opacity="0.95"/>';

    /* rotate handle */
    var rad = (it.rot || 0) * Math.PI / 180;
    var upX = Math.sin(rad), upY = -Math.cos(rad);
    var topMid = mid(c[0], c[1]);
    var rx = topMid.x + upX * 26 * k;
    var ry = topMid.y + upY * 26 * k;
    out += '<line x1="' + round1(topMid.x) + '" y1="' + round1(topMid.y) + '" x2="' + round1(rx) + '" y2="' + round1(ry) +
           '" stroke="#B5E48C" pointer-events="none" stroke-width="' + stroke + '" opacity="0.85"/>';
    out += handleCircle(rx, ry, hs, 'rot');

    /* resize handles */
    var handles = [
      ['nw', c[0]], ['ne', c[1]], ['se', c[2]], ['sw', c[3]],
      ['n', mid(c[0], c[1])], ['e', mid(c[1], c[2])],
      ['s', mid(c[2], c[3])], ['w', mid(c[3], c[0])]
    ];
    handles.forEach(function (h) { out += handleCircle(h[1].x, h[1].y, hs, h[0]); });
    return out;
  }
  function handleCircle(x, y, r, kind) {
    return '<circle data-handle="' + kind + '" cx="' + round1(x) + '" cy="' + round1(y) + '" r="' + r +
           '" fill="#B5E48C" stroke="#101312" stroke-width="' + Math.max(0.4, r * 0.28) +
           '" style="cursor:' + (kind === 'rot' ? 'grab' : 'nwse-resize') + '"/>';
  }
  function render() {
    RCRender.render(els.svg, state, {
      selectedId: selection,
      overlayMarkup: overlayInner(),
      emptyHint: false,
      shadow: true
    });
    updateHint();
  }
  /* Cheap update used while dragging: move the node and refresh the overlay. */
  function renderFast() {
    var it = selectedItem();
    if (it) {
      var g = els.svg.querySelector('[data-item][data-id="' + it.id + '"]');
      if (g) g.setAttribute('transform', itemTransform(it));
    }
    var ov = els.svg.querySelector('[data-ui="overlay"]');
    if (ov) ov.innerHTML = overlayInner();
  }
  function updateHint() {
    if (!els.hint) return;
    els.hint.hidden = !(state.items.length === 0);
  }

  /* ---------------------------------------------------------------------- */
  /* Selection                                                              */
  /* ---------------------------------------------------------------------- */
  function select(id) {
    if (selection === id) return;
    selection = id;
    render();
    syncInspector();
    syncSelectionActions();
  }
  function syncSelectionActions() {
    var it = selectedItem();
    if (!els.selActions) return;
    els.selActions.hidden = !it || previewMode;
    if (!it) return;
    var rect = els.svg.getBoundingClientRect();
    var scale = rect.width / view.w;
    var c = itemCorners(it);
    var minY = Math.min.apply(null, c.map(function (p) { return p.y; }));
    var maxX = Math.max.apply(null, c.map(function (p) { return p.x; }));
    var sx = (maxX - view.x) * scale;
    var sy = (minY - view.y) * scale;
    els.selActions.style.left = clamp(sx, 46, rect.width - 46) + 'px';
    els.selActions.style.top = clamp(sy - 12, 34, rect.height) + 'px';
  }

  /* ---------------------------------------------------------------------- */
  /* Canvas interaction: select, move, resize, rotate, pan, zoom            */
  /* ---------------------------------------------------------------------- */
  var panStart = null;

  function defName(it) {
    var d = rcFurniture(it.def);
    return d ? d.name : 'Object';
  }

  function bindCanvas() {
    els.svg.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    els.svg.addEventListener('wheel', onWheel, { passive: false });
    els.svg.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    els.svg.addEventListener('dblclick', function (e) {
      if (!e.target.closest || !e.target.closest('[data-item]')) fitToRoom(true);
    });
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && !isTyping(e)) {
        spaceDown = true;
        els.svg.style.cursor = 'grab';
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space') { spaceDown = false; els.svg.style.cursor = ''; }
    });
    window.addEventListener('blur', function () { spaceDown = false; els.svg.style.cursor = ''; });
  }

  function onPointerDown(e) {
    if (previewMode) return;
    if (panStart || drag) return;

    if (e.button === 1 || e.button === 2 || spaceDown) { startPan(e); return; }
    if (e.button !== 0) return;

    var handleEl = e.target.closest ? e.target.closest('[data-handle]') : null;
    if (handleEl && selection) { startHandle(e, handleEl.getAttribute('data-handle')); return; }

    var itemEl = e.target.closest ? e.target.closest('[data-item]') : null;
    if (itemEl) {
      var id = itemEl.getAttribute('data-id');
      if (selection !== id) {
        selection = id;
        render();
        syncInspector();
      }
      startMove(e);
      syncSelectionActions();
      return;
    }
    if (selection) select(null);
  }

  function startPan(e) {
    panStart = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    els.svg.classList.add('is-panning');
  }

  function startMove(e) {
    var it = selectedItem();
    if (!it) return;
    if (it.locked) {
      RC.toast({ type: 'info', title: defName(it) + ' is locked', message: 'Unlock it in the inspector to move it.', duration: 2200 });
      return;
    }
    drag = {
      mode: 'move', id: it.id, label: 'Moved ' + defName(it),
      start: clientToRoom(e.clientX, e.clientY),
      orig: { x: it.x, y: it.y }
    };
  }

  function startHandle(e, kind) {
    var it = selectedItem();
    if (!it) return;
    if (it.locked) {
      RC.toast({ type: 'info', title: defName(it) + ' is locked', message: 'Unlock it in the inspector to resize or rotate it.', duration: 2200 });
      return;
    }
    var p = clientToRoom(e.clientX, e.clientY);
    if (kind === 'rot') {
      drag = {
        mode: 'rotate', id: it.id, label: 'Rotated ' + defName(it),
        orig: { rot: it.rot || 0 },
        startAngle: Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI
      };
    } else {
      drag = {
        mode: 'resize', kind: kind, id: it.id, label: 'Resized ' + defName(it),
        start: p, orig: { x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rot || 0 }
      };
    }
  }

  function onPointerMove(e) {
    if (panStart) {
      var rect = els.svg.getBoundingClientRect();
      var scale = view.w / Math.max(1, rect.width);
      view.x = panStart.vx - (e.clientX - panStart.x) * scale;
      view.y = panStart.vy - (e.clientY - panStart.y) * scale;
      applyView();
      return;
    }
    if (!drag) return;
    if (drag.mode === 'move') doMove(e);
    else if (drag.mode === 'resize') doResize(e);
    else if (drag.mode === 'rotate') doRotate(e);
  }

  function onPointerUp() {
    if (panStart) { panStart = null; els.svg.classList.remove('is-panning'); return; }
    if (!drag) return;
    var label = drag.label;
    drag = null;
    pushHistory(label);
    render();
    syncInspector();
    syncSelectionActions();
    markDirty();
  }

  function doMove(e) {
    var it = findItem(drag.id);
    if (!it) return;
    var p = clientToRoom(e.clientX, e.clientY);
    it.x = clamp(snap(drag.orig.x + (p.x - drag.start.x)), -it.w / 2, state.room.width + it.w / 2);
    it.y = clamp(snap(drag.orig.y + (p.y - drag.start.y)), -it.h / 2, state.room.height + it.h / 2);
    renderFast();
    updateInspectorFields();
    syncSelectionActions();
  }

  function doResize(e) {
    var it = findItem(drag.id);
    if (!it) return;
    var o = drag.orig;
    var p = clientToRoom(e.clientX, e.clientY);
    var dx = p.x - drag.start.x;
    var dy = p.y - drag.start.y;

    /* Rotate the pointer delta into the item's own frame. */
    var rad = o.rot * Math.PI / 180;
    var c = Math.cos(-rad), s = Math.sin(-rad);
    var lx = dx * c - dy * s;
    var ly = dx * s + dy * c;

    var kind = drag.kind;
    var east = kind.indexOf('e') !== -1, west = kind.indexOf('w') !== -1;
    var north = kind.indexOf('n') !== -1, south = kind.indexOf('s') !== -1;

    var nw = o.w, nh = o.h;
    if (east) nw = o.w + lx;
    if (west) nw = o.w - lx;
    if (south) nh = o.h + ly;
    if (north) nh = o.h - ly;

    nw = clamp(nw, MIN_SIZE, MAX_SIZE);
    nh = clamp(nh, MIN_SIZE, MAX_SIZE);

    /* Shift keeps the original aspect ratio. */
    if (e.shiftKey && (east || west) && (north || south)) {
      var ratio = o.w / o.h;
      if (Math.abs(nw - o.w) >= Math.abs(nh - o.h) * ratio) nh = clamp(nw / ratio, MIN_SIZE, MAX_SIZE);
      else nw = clamp(nh * ratio, MIN_SIZE, MAX_SIZE);
    }
    nw = Math.round(nw); nh = Math.round(nh);

    var sx = 0, sy = 0;
    if (east) sx = (nw - o.w) / 2;
    else if (west) sx = -(nw - o.w) / 2;
    if (south) sy = (nh - o.h) / 2;
    else if (north) sy = -(nh - o.h) / 2;

    var c2 = Math.cos(rad), s2 = Math.sin(rad);
    it.w = nw; it.h = nh;
    it.x = round1(o.x + sx * c2 - sy * s2);
    it.y = round1(o.y + sx * s2 + sy * c2);
    renderFast();
    updateInspectorFields();
    syncSelectionActions();
  }

  function doRotate(e) {
    var it = findItem(drag.id);
    if (!it) return;
    var p = clientToRoom(e.clientX, e.clientY);
    var angle = Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI;
    var next = drag.orig.rot + (angle - drag.startAngle);
    if (e.shiftKey) next = Math.round(next / 15) * 15;
    it.rot = Math.round(((next % 360) + 360) % 360);
    renderFast();
    updateInspectorFields();
    syncSelectionActions();
  }

  function onWheel(e) {
    e.preventDefault();
    /* Shift/Alt + wheel pans the view; plain wheel (and ctrl/pinch) zooms at
       the pointer. This matches the on-canvas hints and the README. */
    if (e.shiftKey || e.altKey) {
      var rect = els.svg.getBoundingClientRect();
      var scale = view.w / Math.max(1, rect.width);
      view.x += (e.deltaX || e.deltaY) * scale;
      if (!e.shiftKey) view.y += e.deltaY * scale;
      applyView();
      return;
    }
    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;        /* lines */
    else if (e.deltaMode === 2) dy *= 120;  /* pages */
    zoomBy(clamp(Math.pow(1.0016, -dy), 0.45, 2.2), e.clientX, e.clientY);
  }

  /* ---------------------------------------------------------------------- */
  /* Adding furniture                                                       */
  /* ---------------------------------------------------------------------- */
  function addItem(defId, x, y, overrides) {
    var def = rcFurniture(defId);
    if (!def) return null;
    var it = makeItem(defId, x, y, overrides);
    it.x = clamp(it.x, it.w / 2, Math.max(it.w / 2, state.room.width - it.w / 2));
    it.y = clamp(it.y, it.h / 2, Math.max(it.h / 2, state.room.height - it.h / 2));
    it.z = state.items.length;
    state.items.push(it);
    selection = it.id;
    pushHistory('Added ' + def.name);
    render();
    syncInspector();
    syncSelectionActions();
    markDirty();
    return it;
  }
  function addItemAtCenter(defId) {
    var it = addItem(defId, state.room.width / 2, state.room.height / 2);
    if (it) {
      RC.toast({
        type: 'success', title: rcFurniture(defId).name + ' added',
        message: 'Drag it into place, or resize with the corner handles.', duration: 2200
      });
    }
  }
  function bindLibraryDrag() {
    els.svg.addEventListener('dragover', function (e) {
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {}
      els.wrap.classList.add('drop-active');
    });
    els.svg.addEventListener('dragleave', function () { els.wrap.classList.remove('drop-active'); });
    els.svg.addEventListener('drop', function (e) {
      e.preventDefault();
      els.wrap.classList.remove('drop-active');
      var defId = '';
      try {
        defId = e.dataTransfer.getData('text/rc-furniture') || e.dataTransfer.getData('text/plain');
      } catch (err) { defId = ''; }
      if (!defId || !rcFurniture(defId)) return;
      var p = clientToRoom(e.clientX, e.clientY);
      addItem(defId, p.x, p.y);
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Left sidebar: furniture library                                        */
  /* ---------------------------------------------------------------------- */
  var libCat = 'all';

  function colorize(svg, color) {
    return String(svg)
      .replace(/var\(--fill-2\)/g, RCRender.shade(color, -0.3))
      .replace(/var\(--fill-3\)/g, RCRender.shade(color, 0.42))
      .replace(/var\(--stroke\)/g, RCRender.shade(color, -0.62))
      .replace(/var\(--fill\)/g, color);
  }

  function libCard(f) {
    return '<button class="lib-item" type="button" draggable="true" data-def="' + f.id +
      '" data-tip="' + f.name + ' · ' + f.w + '×' + f.h + ' cm" data-tip-pos="top" ' +
      'aria-label="Add ' + f.name + '">' +
      '<svg viewBox="0 0 100 100" aria-hidden="true">' + colorize(f.svg, f.color) + '</svg>' +
      '<span>' + f.name + '</span></button>';
  }

  function renderLibItems() {
    var list = rcFurnitureByCategory(libCat).filter(function (f) { return f.category !== 'decor'; });
    els.libGrid.innerHTML = list.map(libCard).join('') ||
      '<p class="tiny muted" style="grid-column:1/-1;text-align:center;padding:14px 0">No items in this category.</p>';
  }

  function buildLibrary() {
    var chips = [{ id: 'all', name: 'All', icon: 'shapes' }]
      .concat(RC_CATEGORIES.filter(function (c) { return c.id !== 'decor'; }));
    els.libCats.innerHTML = chips.map(function (c) {
      return '<button class="chip' + (c.id === libCat ? ' is-active' : '') + '" data-cat="' + c.id +
        '" type="button">' + iconMarkup(c.icon, 15) + '<span>' + c.name + '</span></button>';
    }).join('');

    renderLibItems();
    els.decorGrid.innerHTML = RC_FURNITURE.filter(function (f) { return f.category === 'decor'; })
      .map(libCard).join('');

    els.libCats.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      libCat = b.getAttribute('data-cat');
      $$('[data-cat]', els.libCats).forEach(function (c) { c.classList.toggle('is-active', c === b); });
      renderLibItems();
      rcHydrateIcons(els.libGrid);
    });

    [els.libGrid, els.decorGrid].forEach(bindLibDelegates);
    rcHydrateIcons(els.libCats);
  }

  function bindLibDelegates(container) {
    if (!container) return;
    container.addEventListener('click', function (e) {
      var b = e.target.closest('[data-def]');
      if (!b) return;
      addItemAtCenter(b.getAttribute('data-def'));
    });
    container.addEventListener('dragstart', function (e) {
      var b = e.target.closest('[data-def]');
      if (!b) return;
      var id = b.getAttribute('data-def');
      try {
        e.dataTransfer.setData('text/rc-furniture', id);
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'copy';
      } catch (err) {}
      b.classList.add('is-drag');
    });
    container.addEventListener('dragend', function (e) {
      var b = e.target.closest('[data-def]');
      if (b) b.classList.remove('is-drag');
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Room customisation                                                     */
  /* ---------------------------------------------------------------------- */
  function patternSwatch(pattern, color) {
    var uid = rcNewId('pv');
    var def = RCRender.floorPatternDef(uid, pattern, color);
    var fill = pattern === 'solid' ? color : 'url(#' + uid + '-floor)';
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs>' + def + '</defs>' +
           '<rect width="100" height="100" fill="' + fill + '"/></svg>';
  }

  function buildPatternOptions() {
    els.patternGrid.innerHTML = RCRender.FLOOR_PATTERNS.map(function (p) {
      return '<button class="pattern-opt" type="button" data-pattern="' + p.id +
        '" aria-label="Floor pattern: ' + p.name + '">' +
        '<span class="sw">' + patternSwatch(p.id, state.room.floorColor) + '</span>' +
        '<b>' + p.name + '</b></button>';
    }).join('');

    els.textureGrid.innerHTML = RCRender.WALL_TEXTURES.map(function (t) {
      return '<button class="pattern-opt" type="button" data-texture="' + t.id +
        '" aria-label="Wall texture: ' + t.name + '">' +
        '<span class="sw">' + textureSwatch(t.id, state.room.wallColor) + '</span>' +
        '<b>' + t.name + '</b></button>';
    }).join('');
  }
  function textureSwatch(texture, color) {
    var uid = rcNewId('tv');
    var def = RCRender.wallTextureDef(uid, texture, color);
    var fill = texture === 'solid' ? color : 'url(#' + uid + '-wall)';
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs>' + def + '</defs>' +
           '<rect width="100" height="100" fill="' + fill + '"/></svg>';
  }
  function refreshPatternSwatches() {
    $$('[data-pattern]', els.patternGrid).forEach(function (b) {
      var p = b.getAttribute('data-pattern');
      b.classList.toggle('is-active', p === state.room.floorPattern);
      var sw = $('.sw', b);
      if (sw) sw.innerHTML = patternSwatch(p, state.room.floorColor);
    });
    $$('[data-texture]', els.textureGrid).forEach(function (b) {
      var t = b.getAttribute('data-texture');
      b.classList.toggle('is-active', t === state.room.wallTexture);
      var sw = $('.sw', b);
      if (sw) sw.innerHTML = textureSwatch(t, state.room.wallColor);
    });
  }

  function buildSwatches() {
    els.wallSwatches.innerHTML = RC_PALETTES.wall.map(function (c) {
      return '<button class="swatch" type="button" data-wall="' + c + '" style="background:' + c +
        '" aria-label="Wall colour ' + c + '"></button>';
    }).join('');
    els.floorSwatches.innerHTML = RC_PALETTES.floor.map(function (c) {
      return '<button class="swatch" type="button" data-floor="' + c + '" style="background:' + c +
        '" aria-label="Floor colour ' + c + '"></button>';
    }).join('');

    els.wallSwatches.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wall]');
      if (!b) return;
      setRoom({ wallColor: b.getAttribute('data-wall') }, 'Changed wall colour');
      els.wallColorInput.value = state.room.wallColor;
      refreshPatternSwatches();
    });
    els.floorSwatches.addEventListener('click', function (e) {
      var b = e.target.closest('[data-floor]');
      if (!b) return;
      setRoom({ floorColor: b.getAttribute('data-floor') }, 'Changed floor colour');
      els.floorColorInput.value = state.room.floorColor;
      refreshPatternSwatches();
    });
    els.patternGrid.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pattern]');
      if (!b) return;
      setRoom({ floorPattern: b.getAttribute('data-pattern') }, 'Changed floor pattern');
      refreshPatternSwatches();
    });
    els.textureGrid.addEventListener('click', function (e) {
      var b = e.target.closest('[data-texture]');
      if (!b) return;
      setRoom({ wallTexture: b.getAttribute('data-texture') }, 'Changed wall texture');
      refreshPatternSwatches();
    });
    els.wallColorInput.addEventListener('input', function () {
      setRoom({ wallColor: els.wallColorInput.value }, 'Changed wall colour', false, true);
      refreshPatternSwatches();
    });
    els.floorColorInput.addEventListener('input', function () {
      setRoom({ floorColor: els.floorColorInput.value }, 'Changed floor colour', false, true);
      refreshPatternSwatches();
    });
    /* Native colour pickers fire `change` once the user commits (closes the
       picker), so that is the right moment to record one undo step and save. */
    els.wallColorInput.addEventListener('change', function () {
      pushHistory('Changed wall colour');
      markDirty();
    });
    els.floorColorInput.addEventListener('change', function () {
      pushHistory('Changed floor colour');
      markDirty();
    });
  }

  /* Apply a room change. `live` skips the history entry (colour pickers drag
     continuously, so we commit one entry when the picker closes). */
  function setRoom(patch, label, refit, live) {
    Object.assign(state.room, patch);
    if (state.room.shape === 'square') state.room.height = state.room.width;
    if (state.room.width < 120) state.room.width = 120;
    if (state.room.height < 120) state.room.height = 120;
    if (live) {
      render();
      syncRoomUI();
      return;
    }
    pushHistory(label || 'Changed room');
    render();
    syncRoomUI();
    if (refit) fitToRoom(false);
    markDirty();
  }

  function bindRoomSettings() {
    els.roomName.addEventListener('input', function () {
      state.room.name = els.roomName.value;
      project.name = els.roomName.value || 'Untitled Room';
      els.nameInput.value = project.name;
      document.title = project.name + ' · RoomCanvas Studio';
      markDirty();
      clearTimeout(els.roomName._t);
      els.roomName._t = setTimeout(function () { pushHistory('Renamed room'); }, 700);
    });
    els.roomName.addEventListener('change', function () {
      if (!els.roomName.value.trim()) {
        els.roomName.value = 'Untitled Room';
        state.room.name = 'Untitled Room';
        project.name = 'Untitled Room';
        els.nameInput.value = 'Untitled Room';
      }
      pushHistory('Renamed room');
      markDirty();
    });

    els.roomWidth.addEventListener('change', function () {
      var w = clamp(parseInt(els.roomWidth.value, 10) || 460, 120, 1400);
      els.roomWidth.value = w;
      setRoom({ width: w }, 'Changed room size');
    });
    els.roomHeight.addEventListener('change', function () {
      var h = clamp(parseInt(els.roomHeight.value, 10) || 400, 120, 1400);
      els.roomHeight.value = h;
      setRoom({ height: h }, 'Changed room size');
    });
    els.roomShape.addEventListener('change', function () {
      var shape = els.roomShape.value === 'square' ? 'square' : 'rectangular';
      setRoom({ shape: shape, height: shape === 'square' ? state.room.width : state.room.height },
        'Changed room shape');
    });
    els.gridToggle.addEventListener('change', function () {
      setRoom({ showGrid: els.gridToggle.checked }, 'Toggled grid');
      RCStorage.saveSettings({ showGrid: els.gridToggle.checked });
      syncGridButton();
    });
    els.snapToggle.addEventListener('change', function () {
      snapOn = els.snapToggle.checked;
      RCStorage.saveSettings({ snap: snapOn });
      RC.toast({
        type: 'info', title: 'Grid snapping ' + (snapOn ? 'on' : 'off'),
        message: snapOn ? 'Objects lock to a 5 cm grid.' : 'Objects move freely.', duration: 2200
      });
    });
    els.clearRoom.addEventListener('click', clearRoom);
  }

  function syncRoomUI() {
    if (!els.roomName) return;
    els.roomName.value = state.room.name;
    els.roomWidth.value = Math.round(state.room.width);
    els.roomHeight.value = Math.round(state.room.height);
    els.roomShape.value = state.room.shape;
    els.roomHeight.disabled = state.room.shape === 'square';
    els.gridToggle.checked = state.room.showGrid !== false;
    els.snapToggle.checked = snapOn;
    els.wallColorInput.value = state.room.wallColor;
    els.floorColorInput.value = state.room.floorColor;
    $$('[data-wall]', els.wallSwatches).forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-wall') === state.room.wallColor);
    });
    $$('[data-floor]', els.floorSwatches).forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-floor') === state.room.floorColor);
    });
    refreshPatternSwatches();
    syncGridButton();
    updateRoomStats();
  }

  function updateRoomStats() {
    var area = (state.room.width * state.room.height) / 10000;
    var cats = {};
    state.items.forEach(function (i) {
      var d = rcFurniture(i.def);
      if (!d) return;
      cats[d.category] = (cats[d.category] || 0) + 1;
    });
    var catCount = Object.keys(cats).length;
    if (els.statItems) els.statItems.textContent = state.items.length;
    if (els.statArea) els.statArea.textContent = area.toFixed(1) + ' m²';
    if (els.statCats) els.statCats.textContent = catCount;
    if (els.statDim) els.statDim.textContent = Math.round(state.room.width) + '×' + Math.round(state.room.height);
    if (els.statStatus) {
      els.statStatus.textContent = state.items.length
        ? state.items.length + ' object' + (state.items.length === 1 ? '' : 's')
        : 'Empty room';
    }
  }

  function syncGridButton() {
    if (!els.btnGrid) return;
    var on = state.room.showGrid !== false;
    els.btnGrid.classList.toggle('btn-soft', on);
    els.btnGrid.classList.toggle('btn-quiet', !on);
    els.btnGrid.setAttribute('aria-pressed', on ? 'true' : 'false');
    els.btnGrid.setAttribute('data-tip', on ? 'Hide grid (G)' : 'Show grid (G)');
  }

  function clearRoom() {
    if (!state.items.length) {
      RC.toast({ type: 'info', title: 'The room is already empty' });
      return;
    }
    RC.confirm({
      title: 'Clear this room?',
      subtitle: 'All ' + state.items.length + ' objects will be removed.',
      danger: true,
      icon: 'trash',
      body: '<p class="small muted" style="margin:0">The room size, colours and floor pattern stay as they are. ' +
            'You can undo this with <span class="kbd">Ctrl</span> <span class="kbd">Z</span>.</p>',
      confirmText: 'Clear room',
      cancelText: 'Keep objects'
    }).then(function (ok) {
      if (!ok) return;
      state.items = [];
      selection = null;
      pushHistory('Cleared room');
      render();
      syncInspector();
      syncSelectionActions();
      markDirty();
      RC.toast({ type: 'success', title: 'Room cleared', message: 'Undo is available.' });
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Templates (left panel)                                                 */
  /* ---------------------------------------------------------------------- */
  function sceneForTemplate(t) {
    var tag = t.tags[0];
    var found = RC_SCENES.filter(function (s) { return s.tags.indexOf(tag) !== -1; })[0];
    return found || RC_SCENES[0];
  }
  function buildTemplateList() {
    els.tplList.innerHTML = RC_TEMPLATES.map(function (t) {
      var scene = sceneForTemplate(t);
      var cfg = Object.assign({}, scene.cfg, { uid: 'tl-' + t.id });
      return '<button class="tpl-mini" type="button" data-template="' + t.id + '" ' +
        'aria-label="Load template: ' + t.name + '">' +
        '<span class="tm-thumb">' + rcRoomScene(cfg) + '</span>' +
        '<span><strong>' + t.name + '</strong><span>' + t.tags.join(' · ') + '</span></span>' +
        '</button>';
    }).join('');
    els.tplList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-template]');
      if (!b) return;
      applyTemplate(b.getAttribute('data-template'));
    });
  }

  function applyTemplate(tplId) {
    var tpl = RC_TEMPLATES.filter(function (t) { return t.id === tplId; })[0];
    if (!tpl) return;
    var apply = function () {
      var next = templateToState(tpl);
      state.room = next.room;
      state.items = next.items;
      project.name = tpl.room.name;
      project.templateId = tpl.id;
      selection = null;
      els.nameInput.value = project.name;
      document.title = project.name + ' · RoomCanvas Studio';
      pushHistory('Loaded “' + tpl.name + '”');
      render();
      syncRoomUI();
      syncInspector();
      syncSelectionActions();
      fitToRoom(false);
      markDirty();
      RCStorage.logActivity('template', 'Loaded the “' + tpl.name + '” template', project.id);
      RC.toast({ type: 'success', title: tpl.name + ' loaded', message: 'Everything is editable — move, resize or restyle it.' });
    };
    if (state.items.length) {
      RC.confirm({
        title: 'Load “' + tpl.name + '”?',
        subtitle: 'This replaces the current room contents.',
        icon: 'template',
        body: '<p class="small muted" style="margin:0">Your current arrangement will be replaced. You can undo it with ' +
              '<span class="kbd">Ctrl</span> <span class="kbd">Z</span>.</p>',
        confirmText: 'Load template'
      }).then(function (ok) { if (ok) apply(); });
    } else {
      apply();
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Right sidebar: inspector                                               */
  /* ---------------------------------------------------------------------- */
  function categoryName(id) {
    var c = RC_CATEGORIES.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : 'Object';
  }

  function inspectorMarkup(it, def) {
    var rot = Math.round(it.rot || 0);
    return '' +
    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('move', 14) + 'Position</p>' +
      '<div class="num-grid">' +
        '<div class="num-field"><label for="ip-x">X (cm)</label>' +
          '<input class="input" id="ip-x" type="number" step="1" value="' + Math.round(it.x) + '"></div>' +
        '<div class="num-field"><label for="ip-y">Y (cm)</label>' +
          '<input class="input" id="ip-y" type="number" step="1" value="' + Math.round(it.y) + '"></div>' +
      '</div>' +
    '</div>' +

    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('ruler', 14) + 'Size</p>' +
      '<div class="num-grid">' +
        '<div class="num-field"><label for="ip-w">Width (cm)</label>' +
          '<input class="input" id="ip-w" type="number" step="1" min="16" value="' + Math.round(it.w) + '"></div>' +
        '<div class="num-field"><label for="ip-h">Height (cm)</label>' +
          '<input class="input" id="ip-h" type="number" step="1" min="16" value="' + Math.round(it.h) + '"></div>' +
      '</div>' +
      '<button class="btn btn-ghost btn-sm btn-block" data-ip="reset-size" type="button">' +
        iconMarkup('refresh', 15) + '<span>Reset to ' + def.w + '×' + def.h + '</span></button>' +
    '</div>' +

    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('rotate', 14) + 'Rotation</p>' +
      '<div class="slider-field">' +
        '<div class="slider-top"><span>Angle</span><b id="ip-rot-label">' + rot + '°</b></div>' +
        '<input type="range" id="ip-rot" min="0" max="359" step="1" value="' + rot + '" aria-label="Rotation angle">' +
      '</div>' +
      '<div class="layer-row">' +
        '<button class="btn btn-soft btn-xs" data-ip="rot-45" type="button">−45°</button>' +
        '<button class="btn btn-soft btn-xs" data-ip="rot-0" type="button">0°</button>' +
        '<button class="btn btn-soft btn-xs" data-ip="rot-90" type="button">90°</button>' +
        '<button class="btn btn-soft btn-xs" data-ip="rot-45p" type="button">+45°</button>' +
      '</div>' +
    '</div>' +

    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('palette', 14) + 'Colour</p>' +
      '<div class="swatches" id="ip-colors">' +
        RC_PALETTES.furniture.map(function (c) {
          return '<button class="swatch' + (c.toLowerCase() === String(it.color).toLowerCase() ? ' is-active' : '') +
            '" type="button" data-color="' + c + '" style="background:' + c + '" aria-label="Colour ' + c + '"></button>';
        }).join('') +
      '</div>' +
      '<label class="color-input"><input type="color" id="ip-color" value="' + it.color +
        '" aria-label="Custom colour"><span>Custom colour</span></label>' +
    '</div>' +

    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('layers', 14) + 'Arrangement</p>' +
      '<div class="layer-row">' +
        '<button class="btn btn-ghost btn-xs" data-ip="front" type="button">' + iconMarkup('chevron-up', 14) + '<span>Forward</span></button>' +
        '<button class="btn btn-ghost btn-xs" data-ip="back" type="button">' + iconMarkup('chevron-down', 14) + '<span>Backward</span></button>' +
      '</div>' +
      '<label class="switch"><input type="checkbox" id="ip-lock"' + (it.locked ? ' checked' : '') + '>' +
        '<span class="switch-track"></span><span>Lock position</span></label>' +
    '</div>' +

    '<div class="insp-section">' +
      '<p class="insp-title">' + iconMarkup('sliders', 14) + 'Object</p>' +
      '<div class="layer-row">' +
        '<button class="btn btn-ghost btn-sm" data-ip="dup" type="button">' + iconMarkup('copy', 15) + '<span>Duplicate</span></button>' +
        '<button class="btn btn-danger btn-sm" data-ip="del" type="button">' + iconMarkup('trash', 15) + '<span>Delete</span></button>' +
      '</div>' +
      '<p class="tiny muted" style="margin:0">' + iconMarkup('keyboard', 13) +
        ' Ctrl+D duplicate · Del remove · Arrows nudge</p>' +
    '</div>';
  }

  function syncInspector() {
    if (!els.inspBody) return;
    var it = selectedItem();
    if (!it) {
      els.inspEmpty.hidden = false;
      els.inspBody.hidden = true;
      els.inspHead.hidden = true;
      els.inspHead.innerHTML = '';
      els.inspBody.innerHTML = '';
      updateRoomStats();
      return;
    }
    var def = rcFurniture(it.def) || { name: it.def, svg: '', w: 0, h: 0, category: '' };
    els.inspEmpty.hidden = true;
    els.inspBody.hidden = false;
    els.inspHead.hidden = false;
    els.inspHead.innerHTML =
      '<span class="thumb"><svg viewBox="0 0 100 100" aria-hidden="true">' +
        colorize(def.svg || '', it.color) + '</svg></span>' +
      '<span class="grow" style="min-width:0">' +
        '<strong class="truncate">' + def.name + '</strong>' +
        '<span>' + categoryName(def.category) + ' · ' + Math.round(it.w) + '×' + Math.round(it.h) + ' cm</span>' +
      '</span>' +
      (it.locked ? '<span class="badge badge-warning">' + iconMarkup('lock', 12) + 'Locked</span>' : '');
    els.inspBody.innerHTML = inspectorMarkup(it, def);
    bindInspector(it, def);
    if (it.locked) {
      ['ip-x', 'ip-y', 'ip-w', 'ip-h', 'ip-rot'].forEach(function (id) {
        var field = document.getElementById(id);
        if (field) {
          field.disabled = true;
          field.title = 'Unlock this item to change its geometry';
        }
      });
      els.inspBody.querySelectorAll('[data-ip="reset-size"], [data-ip^="rot-"]').forEach(function (b) { b.disabled = true; });
    }
    updateRoomStats();
  }

  function updateInspectorFields() {
    var it = selectedItem();
    if (!it || els.inspBody.hidden) return;
    var set = function (id, v) { var el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
    set('ip-x', Math.round(it.x));
    set('ip-y', Math.round(it.y));
    set('ip-w', Math.round(it.w));
    set('ip-h', Math.round(it.h));
    set('ip-rot', Math.round(it.rot || 0));
    var lbl = document.getElementById('ip-rot-label');
    if (lbl) lbl.textContent = Math.round(it.rot || 0) + '°';
  }

  function bindInspector(it, def) {
    var onNum = function (id, key, label, min, max) {
      var el = document.getElementById(id);
      if (!el) return;
      var commit = function () {
        var v = Number(el.value);
        if (!isFinite(v)) { updateInspectorFields(); return; }
        if (min != null) v = clamp(v, min, max);
        el.value = Math.round(v);
        it[key] = Math.round(v);
        pushHistory(label);
        render();
        syncInspector();
        syncSelectionActions();
        markDirty();
      };
      el.addEventListener('change', commit);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    };
    onNum('ip-x', 'x', 'Moved ' + def.name, -it.w, state.room.width + it.w);
    onNum('ip-y', 'y', 'Moved ' + def.name, -it.h, state.room.height + it.h);
    onNum('ip-w', 'w', 'Resized ' + def.name, MIN_SIZE, MAX_SIZE);
    onNum('ip-h', 'h', 'Resized ' + def.name, MIN_SIZE, MAX_SIZE);

    var rotSlider = document.getElementById('ip-rot');
    if (rotSlider) {
      rotSlider.addEventListener('input', function () {
        it.rot = Number(rotSlider.value);
        var lbl = document.getElementById('ip-rot-label');
        if (lbl) lbl.textContent = Math.round(it.rot) + '°';
        renderFast();
        syncSelectionActions();
      });
      rotSlider.addEventListener('change', function () {
        pushHistory('Rotated ' + def.name);
        markDirty();
        syncInspector();
      });
    }

    var colors = document.getElementById('ip-colors');
    if (colors) {
      colors.addEventListener('click', function (e) {
        var b = e.target.closest('[data-color]');
        if (!b) return;
        it.color = b.getAttribute('data-color');
        pushHistory('Recoloured ' + def.name);
        render();
        syncInspector();
        markDirty();
      });
    }
    var colorInput = document.getElementById('ip-color');
    if (colorInput) {
      colorInput.addEventListener('input', function () {
        it.color = colorInput.value;
        render();
      });
      colorInput.addEventListener('change', function () {
        pushHistory('Recoloured ' + def.name);
        syncInspector();
        markDirty();
      });
    }

    els.inspBody.querySelectorAll('[data-ip]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-ip');
        if (act === 'reset-size') {
          it.w = def.w; it.h = def.h;
          pushHistory('Reset ' + def.name + ' size');
        } else if (act === 'rot-0') { it.rot = 0; pushHistory('Rotated ' + def.name); }
        else if (act === 'rot-45') { it.rot = ((it.rot || 0) - 45 + 360) % 360; pushHistory('Rotated ' + def.name); }
        else if (act === 'rot-45p') { it.rot = ((it.rot || 0) + 45) % 360; pushHistory('Rotated ' + def.name); }
        else if (act === 'rot-90') { it.rot = ((it.rot || 0) + 90) % 360; pushHistory('Rotated ' + def.name); }
        else if (act === 'front') { moveLayer(it, 1); return; }
        else if (act === 'back') { moveLayer(it, -1); return; }
        else if (act === 'dup') { duplicateSelected(); return; }
        else if (act === 'del') { deleteSelected(); return; }
        render();
        syncInspector();
        syncSelectionActions();
        markDirty();
      });
    });

    var lock = document.getElementById('ip-lock');
    if (lock) {
      lock.addEventListener('change', function () {
        it.locked = lock.checked;
        pushHistory((it.locked ? 'Locked ' : 'Unlocked ') + def.name);
        syncInspector();
        markDirty();
        RC.toast({
          type: 'info', duration: 1800,
          title: def.name + (it.locked ? ' locked' : ' unlocked'),
          message: it.locked ? 'It can no longer be dragged.' : 'It can be moved again.'
        });
      });
    }
  }

  function moveLayer(it, dir) {
    state.items.slice().sort(function (a, b) { return (a.z || 0) - (b.z || 0); })
      .forEach(function (o, i) { o.z = i; });
    var target = (it.z || 0) + dir;
    if (target < 0 || target >= state.items.length) {
      RC.toast({ type: 'info', title: dir > 0 ? 'Already at the front' : 'Already at the back', duration: 1600 });
      return;
    }
    state.items.forEach(function (o) { if (o.z === target) o.z = it.z; });
    it.z = target;
    pushHistory(dir > 0 ? 'Brought ' + defName(it) + ' forward' : 'Sent ' + defName(it) + ' backward');
    render();
    syncInspector();
    markDirty();
  }

  function duplicateSelected() {
    var it = selectedItem();
    if (!it) return;
    var copy = Object.assign({}, it, {
      id: rcNewId('item'),
      x: clamp(it.x + 30, 0, state.room.width),
      y: clamp(it.y + 30, 0, state.room.height),
      z: state.items.length
    });
    state.items.push(copy);
    selection = copy.id;
    pushHistory('Duplicated ' + defName(it));
    render();
    syncInspector();
    syncSelectionActions();
    markDirty();
    RC.toast({ type: 'success', title: defName(it) + ' duplicated', duration: 1800 });
  }

  function deleteSelected() {
    var it = selectedItem();
    if (!it) return;
    var name = defName(it);
    state.items = state.items.filter(function (o) { return o.id !== it.id; });
    selection = null;
    pushHistory('Deleted ' + name);
    render();
    syncInspector();
    syncSelectionActions();
    markDirty();
    RC.toast({ type: 'info', title: name + ' deleted', message: 'Undo with Ctrl + Z.', duration: 2600 });
  }

  /* ---------------------------------------------------------------------- */
  /* Keyboard                                                               */
  /* ---------------------------------------------------------------------- */
  var nudgeTimer = null;

  function nudge(key, step) {
    var it = selectedItem();
    if (!it || it.locked) return;
    if (key === 'ArrowLeft') it.x -= step;
    if (key === 'ArrowRight') it.x += step;
    if (key === 'ArrowUp') it.y -= step;
    if (key === 'ArrowDown') it.y += step;
    it.x = clamp(it.x, -it.w / 2, state.room.width + it.w / 2);
    it.y = clamp(it.y, -it.h / 2, state.room.height + it.h / 2);
    renderFast();
    updateInspectorFields();
    syncSelectionActions();
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(function () {
      pushHistory('Nudged ' + defName(it));
      markDirty();
    }, 420);
  }

  function bindKeyboard() {
    window.addEventListener('keydown', function (e) {
      if (isTyping(e)) return;
      var mod = e.ctrlKey || e.metaKey;
      var key = (e.key || '').toLowerCase();

      if (mod && key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && key === 'y') { e.preventDefault(); redo(); return; }
      if (mod && key === 's') { e.preventDefault(); saveProject(false); return; }
      if (mod && key === 'd') { e.preventDefault(); duplicateSelected(); return; }
      if (mod && key === 'p') { e.preventDefault(); printRoom(); return; }
      if (mod && key === 'e') { e.preventDefault(); exportPNG(); return; }
      if (mod && (e.key === '0' || key === '0')) { e.preventDefault(); fitToRoom(true); return; }
      if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomBy(1.2); return; }
      if (mod && e.key === '-') { e.preventDefault(); zoomBy(1 / 1.2); return; }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) { e.preventDefault(); deleteSelected(); }
        return;
      }
      if (e.key === 'Escape') {
        if (previewMode) exitPreview();
        else if (selection) select(null);
        return;
      }
      if (key === 'g' && !mod) { toggleGrid(); return; }
      if (key === 'l' && !mod && selection) {
        var it = selectedItem();
        it.locked = !it.locked;
        pushHistory((it.locked ? 'Locked ' : 'Unlocked ') + defName(it));
        syncInspector();
        return;
      }
      if (e.key.indexOf('Arrow') === 0) {
        if (!selection) return;
        e.preventDefault();
        nudge(e.key, e.shiftKey ? 10 : 1);
      }
    });
  }

  function toggleGrid() {
    setRoom({ showGrid: !(state.room.showGrid !== false) }, 'Toggled grid');
    RCStorage.saveSettings({ showGrid: state.room.showGrid !== false });
  }

  /* ---------------------------------------------------------------------- */
  /* Toolbar + tabs                                                         */
  /* ---------------------------------------------------------------------- */
  function bindToolbar() {
    var map = {
      'back': goBack,
      'undo': undo,
      'redo': redo,
      'zoom-in': function () { zoomBy(1.2); },
      'zoom-out': function () { zoomBy(1 / 1.2); },
      'fit': function () { fitToRoom(true); },
      'grid': toggleGrid,
      'preview': enterPreview,
      'preview-exit': exitPreview,
      'print': printRoom,
      'export': exportPNG,
      'save': function () { saveProject(false); },
      'compare': openCompare,
      'panels-left': function () { toggleMobilePanel(els.left, els.scrim); },
      'panels-right': function () { toggleMobilePanel(els.right, els.scrim); }
    };
    $$('[data-act]').forEach(function (btn) {
      var act = btn.getAttribute('data-act');
      if (!map[act]) return;
      btn.addEventListener('click', function (e) { e.preventDefault(); map[act](); });
    });
  }

  function bindTabs() {
    els.tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      var tab = b.getAttribute('data-tab');
      $$('[data-tab]', els.tabs).forEach(function (t) { t.classList.toggle('is-active', t === b); });
      $$('[data-panel]', els.panels).forEach(function (p) {
        p.hidden = p.getAttribute('data-panel') !== tab;
      });
      if (tab === 'room') syncRoomUI();
      if (window.innerWidth <= 1024) closeMobilePanels();
    });
  }

  function toggleMobilePanel(panel, scrim) {
    if (!panel) return;
    var other = panel === els.left ? els.right : els.left;
    if (other) other.classList.remove('is-open');
    var open = panel.classList.toggle('is-open');
    if (scrim) scrim.classList.toggle('is-open', open);
  }
  function closeMobilePanels() {
    if (els.left) els.left.classList.remove('is-open');
    if (els.right) els.right.classList.remove('is-open');
    if (els.scrim) els.scrim.classList.remove('is-open');
  }

  /* ---------------------------------------------------------------------- */
  /* History — full JSON snapshots so undo/redo is always exact             */
  /* ---------------------------------------------------------------------- */
  function snapshot() {
    return JSON.stringify({ room: state.room, items: state.items, selection: selection });
  }

  function pushHistory(label) {
    var snap = snapshot();
    var top = hist.stack[hist.index];
    if (top && top.snap === snap) { updateHistoryButtons(); return; }
    /* Drop any redo tail before recording a new branch. */
    if (hist.index < hist.stack.length - 1) hist.stack = hist.stack.slice(0, hist.index + 1);
    hist.stack.push({ snap: snap, label: label || 'Edit', at: Date.now() });
    if (hist.stack.length > MAX_HISTORY) hist.stack.shift();
    hist.index = hist.stack.length - 1;
    updateHistoryButtons();
    markDirty();
  }

  function applySnapshot(entry) {
    var data;
    try { data = JSON.parse(entry.snap); } catch (e) { return; }
    state.room = data.room;
    state.items = data.items;
    selection = (data.selection && findItem(data.selection)) ? data.selection : null;
    /* Undoing a rename should also update the project title in the toolbar. */
    if (state.room && state.room.name && project) {
      project.name = state.room.name;
      if (els.nameInput) els.nameInput.value = project.name;
      document.title = project.name + ' · RoomCanvas Studio';
    }
    render();
    syncRoomUI();
    syncInspector();
    syncSelectionActions();
    updateHistoryButtons();
  }

  function undo() {
    if (hist.index <= 0) {
      RC.toast({ type: 'info', title: 'Nothing to undo', duration: 1600 });
      return;
    }
    var label = hist.stack[hist.index].label;
    hist.index--;
    applySnapshot(hist.stack[hist.index]);
    markDirty();
    RC.toast({ type: 'info', title: 'Undo · ' + label, duration: 1800 });
  }

  function redo() {
    if (hist.index >= hist.stack.length - 1) {
      RC.toast({ type: 'info', title: 'Nothing to redo', duration: 1600 });
      return;
    }
    hist.index++;
    applySnapshot(hist.stack[hist.index]);
    markDirty();
    RC.toast({ type: 'info', title: 'Redo · ' + hist.stack[hist.index].label, duration: 1800 });
  }

  function updateHistoryButtons() {
    if (els.btnUndo) {
      var canUndo = hist.index > 0;
      els.btnUndo.disabled = !canUndo;
      els.btnUndo.classList.toggle('is-disabled', !canUndo);
    }
    if (els.btnRedo) {
      var canRedo = hist.index < hist.stack.length - 1;
      els.btnRedo.disabled = !canRedo;
      els.btnRedo.classList.toggle('is-disabled', !canRedo);
    }
  }

  /* Seed the history with the freshly opened design as the baseline. */
  function resetHistory() {
    hist = { stack: [], index: -1 };
    pushHistory('Opened design');
    dirty = false;
    clearTimeout(saveTimer);
    updateSaveState('saved');
  }

  /* ---------------------------------------------------------------------- */
  /* Saving, autosave, preview, export, print and compare                   */
  /* ---------------------------------------------------------------------- */
  var saveTimer = null;
  var SAVE_DELAY = 900;

  function markDirty() {
    dirty = true;
    updateSaveState('unsaved');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveProject(true); }, SAVE_DELAY);
  }

  /* Persist the whole design to LocalStorage. Never throws: a failure just
     flips the save indicator so the user is told the truth. */
  function saveProject(silent) {
    clearTimeout(saveTimer);
    if (!project || !project.id) return { ok: false, error: 'No project' };
    var res = RCStorage.saveProject({
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      templateId: project.templateId,
      room: state.room,
      items: state.items
    });
    if (res && res.ok) {
      dirty = false;
      updateSaveState('saved');
      if (!silent) {
        RC.toast({
          type: 'success', title: 'Saved',
          message: '\u201C' + project.name + '\u201D is stored in this browser.', duration: 2600
        });
      }
    } else {
      updateSaveState('error');
      if (!silent) {
        RC.toast({
          type: 'error', title: 'Could not save',
          message: (res && res.error) || 'Local storage is unavailable in this browser.'
        });
      }
    }
    return res;
  }

  function updateSaveState(kind) {
    if (!els.saveState) return;
    var states = {
      saved:   { icon: 'check-circle', text: 'Saved',    cls: 'is-saved' },
      unsaved: { icon: 'refresh',      text: 'Saving\u2026', cls: 'is-unsaved' },
      error:   { icon: 'alert',        text: 'Not saved', cls: 'is-error' }
    };
    var s = states[kind] || states.saved;
    els.saveState.className = 'save-state ' + s.cls;
    els.saveState.innerHTML = iconMarkup(s.icon, 14) + '<span>' + s.text + '</span>';
    els.saveState.setAttribute('data-tip', kind === 'error'
      ? 'Local storage is unavailable — changes will not persist.'
      : (kind === 'unsaved' ? 'Saving to this browser\u2026' : 'Saved to this browser'));
  }

  function goBack() {
    var leave = function () {
      saveProject(true);
      window.location.href = 'dashboard.html';
    };
    if (!dirty) { leave(); return; }
    RC.confirm({
      title: 'Leave the studio?',
      subtitle: 'Your design is saved automatically.',
      icon: 'arrow-left',
      body: '<p class="small muted" style="margin:0">\u201C' + RC.escapeHtml(project.name) +
            '\u201D is stored in this browser, so you can pick it up again from your dashboard.</p>',
      confirmText: 'Save & leave',
      cancelText: 'Stay here'
    }).then(function (ok) { if (ok) leave(); });
  }

  function enterPreview() {
    if (previewMode) return;
    previewMode = true;
    selection = null;
    document.body.classList.add('preview-mode');
    render();
    fitToRoom(true);
    syncSelectionActions();
    RC.toast({ type: 'info', title: 'Preview mode', message: 'Press Esc to return to editing.', duration: 3200 });
  }
  function exitPreview() {
    if (!previewMode) return;
    previewMode = false;
    document.body.classList.remove('preview-mode');
    render();
    fitToRoom(false);
    syncSelectionActions();
  }

  /* Render any state into a standalone SVG string (used by compare). */
  function renderToSvgString(st, viewBox, opts) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    RCRender.render(svg, st, Object.assign({ grid: false, shadow: true }, opts || {}));
    return svg.outerHTML;
  }

  function openCompare() {
    if (hist.stack.length < 2) {
      RC.toast({
        type: 'info', title: 'Nothing to compare yet',
        message: 'Make a few changes, then compare the before and after.'
      });
      return;
    }
    var before;
    try { before = JSON.parse(hist.stack[0].snap); } catch (e) { before = null; }
    if (!before) return;
    var after = { room: state.room, items: state.items };

    var b1 = RCRender.bounds(before.room, 34);
    var b2 = RCRender.bounds(after.room, 34);
    var x = Math.min(b1.x, b2.x), y = Math.min(b1.y, b2.y);
    var x2 = Math.max(b1.x + b1.w, b2.x + b2.w);
    var y2 = Math.max(b1.y + b1.h, b2.y + b2.h);
    var vb = x + ' ' + y + ' ' + (x2 - x) + ' ' + (y2 - y);

    var beforeSvg = renderToSvgString(before, vb, { selectedId: null });
    var afterSvg = renderToSvgString(after, vb, { selectedId: null });

    var ctrl = RC.modal({
      title: 'Before & after',
      subtitle: 'Drag the slider to reveal how the room changed.',
      icon: 'eye',
      size: 'lg',
      body:
        '<div class="compare-stage">' +
          '<div style="position:absolute;inset:0">' + afterSvg + '</div>' +
          '<div class="compare-top" style="position:absolute;inset:0">' + beforeSvg + '</div>' +
          '<div class="compare-handle"></div>' +
          '<span class="compare-tag l">Before</span>' +
          '<span class="compare-tag r">After</span>' +
        '</div>' +
        '<div class="field" style="margin-top:14px">' +
          '<label class="label" for="cmp-range">Reveal</label>' +
          '<input id="cmp-range" type="range" min="0" max="100" value="50" aria-label="Reveal slider">' +
        '</div>',
      actions: [
        { label: 'Download PNG', variant: 'btn-soft', icon: 'download', close: false,
          onClick: function () { exportPNG(); } },
        { label: 'Close', variant: 'btn-primary', icon: 'check' }
      ]
    });

    var top = ctrl.body.querySelector('.compare-top');
    var handle = ctrl.body.querySelector('.compare-handle');
    var range = ctrl.body.querySelector('#cmp-range');
    if (range) {
      range.addEventListener('input', function () {
        var v = Number(range.value);
        if (top) top.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
        if (handle) handle.style.left = v + '%';
      });
    }
  }

  /* Rasterise the room to a PNG with no third-party dependency. */
  function exportPNG() {
    var b = RCRender.bounds(state.room, 34);
    var clone = els.svg.cloneNode(true);
    Array.prototype.slice.call(clone.querySelectorAll('[data-ui]')).forEach(function (n) {
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.setAttribute('viewBox', b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h);
    clone.setAttribute('width', Math.round(b.w));
    clone.setAttribute('height', Math.round(b.h));
    var xml = new XMLSerializer().serializeToString(clone);
    var src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    var scale = 2;

    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(b.w * scale);
      canvas.height = Math.round(b.h * scale);
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#101312';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      var finish = function (blob) {
        if (!blob) {
          RC.toast({ type: 'error', title: 'Export failed', message: 'The browser could not build the image.' });
          return;
        }
        RC.downloadBlob(blob, RC.fileName(project.name, 'png'));
        RC.toast({ type: 'success', title: 'PNG exported', message: 'Saved to your downloads folder.' });
      };
      if (canvas.toBlob) canvas.toBlob(finish, 'image/png');
      else {
        try {
          var url = canvas.toDataURL('image/png');
          var a = document.createElement('a');
          a.href = url; a.download = RC.fileName(project.name, 'png');
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          finish(new Blob([], { type: 'image/png' }));
        } catch (e) {
          RC.toast({ type: 'error', title: 'Export failed' });
        }
      }
    };
    img.onerror = function () {
      RC.toast({ type: 'error', title: 'Export failed', message: 'The browser could not rasterise the room.' });
    };
    img.src = src;
  }

  var printView = null;
  function printRoom() {
    /* Print the whole room, not whatever slice the user has zoomed into. */
    if (!printView) {
      printView = { view: { x: view.x, y: view.y, w: view.w, h: view.h }, fitW: fitW };
    }
    fitToRoom(false);
    render();
    RC.toast({ type: 'info', title: 'Preparing the print view\u2026', duration: 1600 });
    setTimeout(function () { window.print(); }, 260);
  }
  function restoreAfterPrint() {
    if (!printView) return;
    view = printView.view;
    fitW = printView.fitW;
    printView = null;
    applyView();
    updateZoomLabel();
    render();
    syncSelectionActions();
  }
  window.addEventListener('afterprint', restoreAfterPrint);

  /* ---------------------------------------------------------------------- */
  /* Init                                                                   */
  /* ---------------------------------------------------------------------- */
  function bindSelectionActions() {
    if (!els.selActions) return;
    els.selActions.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sel]');
      if (!b) return;
      e.preventDefault();
      var it = selectedItem();
      if (!it) return;
      var act = b.getAttribute('data-sel');
      if (act === 'dup') { duplicateSelected(); return; }
      if (act === 'del') { deleteSelected(); return; }
      if (act === 'front') { moveLayer(it, 1); return; }
      if (act === 'back') { moveLayer(it, -1); return; }
      if (act === 'rot') {
        it.rot = ((it.rot || 0) + 90) % 360;
        pushHistory('Rotated ' + defName(it));
        render();
        syncInspector();
        syncSelectionActions();
        markDirty();
      }
    });
  }

  function boot() {
    var svgEl = document.getElementById('room-svg');
    if (!svgEl) return;

    els.svg = svgEl;
    els.wrap = svgEl.parentNode;
    els.hint = document.getElementById('canvas-hint');
    els.selActions = document.getElementById('sel-actions');
    els.zoomLevel = document.getElementById('zoom-level');
    els.rulerX = document.getElementById('ruler-x');
    els.rulerY = document.getElementById('ruler-y');
    els.nameInput = document.getElementById('project-name-input');
    els.saveState = document.getElementById('save-state');
    els.panels = document.getElementById('ed-panels');
    els.inspEmpty = document.getElementById('insp-empty');
    els.inspBody = document.getElementById('insp-body');
    els.inspHead = document.getElementById('insp-head');
    els.tabs = document.getElementById('ed-tabs');
    els.left = document.getElementById('ed-left');
    els.right = document.getElementById('ed-right');
    els.scrim = document.getElementById('ed-scrim');
    /* left sidebar — library + room panels */
    els.libCats = document.getElementById('lib-cats');
    els.libGrid = document.getElementById('lib-grid');
    els.decorGrid = document.getElementById('decor-grid');
    els.patternGrid = document.getElementById('pattern-grid');
    els.textureGrid = document.getElementById('texture-grid');
    els.wallSwatches = document.getElementById('wall-swatches');
    els.floorSwatches = document.getElementById('floor-swatches');
    els.wallColorInput = document.getElementById('wall-color-input');
    els.floorColorInput = document.getElementById('floor-color-input');
    els.roomName = document.getElementById('room-name');
    els.roomWidth = document.getElementById('room-width');
    els.roomHeight = document.getElementById('room-height');
    els.roomShape = document.getElementById('room-shape');
    els.gridToggle = document.getElementById('grid-toggle');
    els.snapToggle = document.getElementById('snap-toggle');
    els.clearRoom = document.getElementById('clear-room');
    els.tplList = document.getElementById('tpl-list');
    els.statItems = document.getElementById('stat-items');
    els.statArea = document.getElementById('stat-area');
    els.statCats = document.getElementById('stat-cats');
    els.statDim = document.getElementById('stat-dim');
    els.statStatus = document.getElementById('stat-status');
    /* toolbar buttons (cached so their disabled state can be toggled) */
    els.btnGrid = document.querySelector('[data-act="grid"]');
    els.btnUndo = document.querySelector('[data-act="undo"]');
    els.btnRedo = document.querySelector('[data-act="redo"]');

    loadProject();
    buildLibrary();
    buildPatternOptions();
    buildSwatches();
    buildTemplateList();
    bindToolbar();
    bindTabs();
    bindCanvas();
    bindKeyboard();
    bindRoomSettings();
    bindLibraryDrag();
    bindSelectionActions();
    bindProjectName();
    if (els.scrim) els.scrim.addEventListener('click', closeMobilePanels);

    syncAll();
    requestAnimationFrame(function () {
      fitToRoom(false);
      render();
      syncInspector();
      renderRulers();
    });

    window.addEventListener('resize', RC.debounce(function () {
      if (els.svg.getBoundingClientRect().width > 0) {
        fitToRoom(false);
      }
      renderRulers();
      syncSelectionActions();
    }, 180));

    RC.initReveal();
    document.body.classList.add('ready');
    window.addEventListener('beforeunload', function () {
      if (dirty) saveProject(true);
    });
  }

  function bindProjectName() {
    if (!els.nameInput) return;
    var commit = function () {
      var v = els.nameInput.value.trim() || 'Untitled Room';
      project.name = v;
      state.room.name = v;
      if (els.roomName) els.roomName.value = v;
      document.title = v + ' · RoomCanvas Studio';
      markDirty();
    };
    els.nameInput.addEventListener('input', commit);
    els.nameInput.addEventListener('change', function () {
      els.nameInput.value = els.nameInput.value.trim() || 'Untitled Room';
      commit();
      pushHistory('Renamed design');
    });
  }

  function syncAll() {
    if (els.nameInput) els.nameInput.value = project.name;
    document.title = project.name + ' · RoomCanvas Studio';
    syncRoomUI();
    resetHistory();
    updateSaveState('saved');
  }

  /* ---------------------------------------------------------------------- */
  /* Project loading                                                        */
  /* ---------------------------------------------------------------------- */
  function templateToState(tpl) {
    var items = tpl.items.map(function (it, i) {
      var def = rcFurniture(it.def) || { w: 100, h: 100, color: '#6F9D7B' };
      return {
        id: rcNewId('item'), def: it.def, x: it.x, y: it.y,
        w: it.w || def.w, h: it.h || def.h, rot: it.rot || 0,
        color: it.color || def.color, z: i
      };
    });
    return rcNormalizeState({ room: Object.assign({}, tpl.room), items: items });
  }

  function ensureProject(name, room, items, templateId) {
    var created = RCStorage.createProject({ name: name, room: room, items: items, templateId: templateId });
    if (created) return created;
    /* Storage unavailable — keep a fully working in-memory session. */
    RC.toast({
      type: 'warning', title: 'Local saving unavailable',
      message: 'This browser is blocking local storage, so changes will not persist after a refresh.'
    });
    return RCStorage.newProject({ name: name, room: room, items: items, templateId: templateId });
  }

  function loadProject() {
    var params = new URLSearchParams(window.location.search);
    var wantedId = params.get('id');
    var tplId = params.get('template');

    var stored = wantedId ? RCStorage.getProject(wantedId) : null;
    if (stored) {
      project = { id: stored.id, name: stored.name, createdAt: stored.createdAt, templateId: stored.templateId };
      state = rcNormalizeState({ room: stored.room, items: stored.items });
    } else {
      var tpl = tplId ? RC_TEMPLATES.filter(function (t) { return t.id === tplId; })[0] : null;
      if (tpl) {
        state = templateToState(tpl);
        project = ensureProject(tpl.room.name, state.room, state.items, tpl.id);
        RCStorage.logActivity('template', 'Started from the “' + tpl.name + '” template', project.id);
      } else {
        var settings = RCStorage.getSettings();
        var room = Object.assign({}, settings.defaultRoom, {
          name: params.get('name') || 'New Room',
          showGrid: settings.showGrid !== false
        });
        state = rcNormalizeState({ room: room, items: [] });
        project = ensureProject(state.room.name, state.room, state.items, null);
      }
    }
    if (wantedId && !stored) {
      RC.toast({ type: 'warning', title: 'Design not found', message: 'A new room was opened instead.' });
    }
    snapOn = RCStorage.getSettings().snap !== false;
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
