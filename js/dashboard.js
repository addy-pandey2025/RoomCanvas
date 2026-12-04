/* ==========================================================================
   RoomCanvas — dashboard.js
   The studio home: project management, the creation flow, templates,
   inspiration and settings. Everything is driven by RCStorage (LocalStorage).
   ========================================================================== */

(function () {
  'use strict';

  var els = {};
  var currentView = 'overview';
  var projQuery = '';
  var projSort = 'updated';
  var tplTag = 'All';
  var create = null;          /* live config for the "Create new" view */

  var VIEW_META = {
    overview:    { title: 'Dashboard',          sub: 'A quick look at everything you have designed.' },
    projects:    { title: 'My Projects',        sub: 'Every room you have saved in this browser.' },
    create:      { title: 'Create New Design',  sub: 'Set the room up once, then arrange it in the studio.' },
    templates:   { title: 'Templates',          sub: 'Fully furnished starting points — every object is editable.' },
    inspiration: { title: 'Inspiration',        sub: 'Colour stories, layouts and ideas to spark your design.' },
    settings:    { title: 'Settings',           sub: 'Preferences, defaults and your local data.' }
  };

  var ACTIVITY_ICON = {
    create: 'plus', rename: 'pencil', delete: 'trash', template: 'template',
    import: 'upload', export: 'download', clear: 'refresh'
  };

  var ROOM_PRESETS = [
    { id: 'living',  name: 'Living Room',  icon: 'sofa',   width: 560, height: 440, floorPattern: 'wood',  wallColor: '#26312B', floorColor: '#8A6A4F' },
    { id: 'bedroom', name: 'Bedroom',      icon: 'bed',    width: 420, height: 400, floorPattern: 'oak',   wallColor: '#2A332E', floorColor: '#B99A78' },
    { id: 'dining',  name: 'Dining Room',  icon: 'dining', width: 500, height: 460, floorPattern: 'walnut', wallColor: '#2A2620', floorColor: '#6B4F3A' },
    { id: 'office',  name: 'Home Office',  icon: 'books',  width: 400, height: 380, floorPattern: 'oak',   wallColor: '#242E2A', floorColor: '#7A5C43' },
    { id: 'studio',  name: 'Studio',       icon: 'square', width: 380, height: 380, floorPattern: 'concrete', wallColor: '#2E3A34', floorColor: '#8C8C86' }
  ];

  /* ------------------------------ helpers ------------------------------ */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return RC.escapeHtml(s); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function icon(name, size, cls) { return rcIcon(name, size, cls); }
  function hydrate(root) { rcHydrateIcons(root || document); }

  function sceneFor(t) {
    var tag = t.tags[0];
    return RC_SCENES.filter(function (s) { return s.tags.indexOf(tag) !== -1; })[0] || RC_SCENES[0];
  }
  function svgString(build) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    build(svg);
    return svg.outerHTML;
  }
  function roomThumb(room, items) {
    var b = RCRender.bounds(room, 30);
    return svgString(function (svg) {
      svg.setAttribute('viewBox', b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      RCRender.render(svg, { room: room, items: items || [] }, { grid: false, shadow: true });
    });
  }
  function sceneThumb(cfg) {
    return rcRoomScene(Object.assign({}, cfg, { uid: 'db-' + cfg.id }));
  }
  function objectsOf(p) { return (p.items || []).length; }
  function templateOf(p) {
    if (!p.templateId) return null;
    return RC_TEMPLATES.filter(function (t) { return t.id === p.templateId; })[0] || null;
  }

  /* ====================================================================== */
  /* Navigation                                                             */
  /* ====================================================================== */
  function go(view, push) {
    if (!VIEW_META[view]) view = 'overview';
    currentView = view;
    $$('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== view; });
    $$('.side-link').forEach(function (l) {
      l.classList.toggle('is-active', l.getAttribute('data-view') === view);
    });
    var meta = VIEW_META[view];
    if (els.viewTitle) els.viewTitle.textContent = meta.title;
    if (els.viewSub) els.viewSub.textContent = meta.sub;
    document.title = meta.title + ' · RoomCanvas';
    if (push !== false) {
      try { history.replaceState(null, '', '#' + view); } catch (e) {}
    }
    closeSidebar();
    if (view === 'overview') renderOverview();
    else if (view === 'projects') renderProjects();
    else if (view === 'create') renderCreate();
    else if (view === 'templates') renderTemplates();
    else if (view === 'inspiration') renderInspiration();
    else if (view === 'settings') renderSettings();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openSidebar() {
    if (els.sidebar) els.sidebar.classList.add('is-open');
    if (els.scrim) els.scrim.classList.add('is-open');
  }
  function closeSidebar() {
    if (els.sidebar) els.sidebar.classList.remove('is-open');
    if (els.scrim) els.scrim.classList.remove('is-open');
  }

  /* ====================================================================== */
  /* Project helpers                                                        */
  /* ====================================================================== */
  function openProject(id) {
    window.location.href = 'editor.html?id=' + encodeURIComponent(id);
  }
  function useTemplate(tplId) {
    window.location.href = 'editor.html?template=' + encodeURIComponent(tplId);
  }
  function createProject(opts) {
    var p = RCStorage.createProject(opts);
    if (!p) {
      RC.toast({
        type: 'warning', title: 'Local saving unavailable',
        message: 'This browser is blocking local storage, so nothing will persist.'
      });
      return null;
    }
    RCStorage.logActivity('create', 'Created \u201C' + p.name + '\u201D', p.id);
    return p;
  }
  function askRename(p) {
    RC.prompt({
      title: 'Rename design', label: 'Design name', value: p.name,
      confirmText: 'Save name', icon: 'pencil', maxLength: 60
    }).then(function (name) {
      if (!name) return;
      RCStorage.renameProject(p.id, name);
      RC.toast({ type: 'success', title: 'Renamed', message: '\u201C' + name + '\u201D' });
      refresh();
    });
  }
  function askDelete(p) {
    RC.confirm({
      title: 'Delete \u201C' + p.name + '\u201D?',
      subtitle: 'This removes the design from this browser for good.',
      icon: 'trash', danger: true, confirmText: 'Delete design', cancelText: 'Keep it'
    }).then(function (ok) {
      if (!ok) return;
      RCStorage.deleteProject(p.id);
      RC.toast({ type: 'info', title: 'Design deleted', message: '\u201C' + p.name + '\u201D was removed.' });
      refresh();
    });
  }
  function doDuplicate(p) {
    var copy = RCStorage.duplicateProject(p.id);
    if (copy) {
      RC.toast({ type: 'success', title: 'Duplicated', message: 'Created \u201C' + copy.name + '\u201D.' });
      refresh();
    }
  }

  function handleProjectAction(e) {
    var el = e.target.closest('[data-open],[data-rename],[data-dupe],[data-del]');
    if (!el) return;
    var id = el.getAttribute('data-open') || el.getAttribute('data-rename') ||
             el.getAttribute('data-dupe') || el.getAttribute('data-del');
    var p = RCStorage.getProject(id);
    if (!p) return;
    if (el.hasAttribute('data-open')) openProject(p.id);
    else if (el.hasAttribute('data-rename')) askRename(p);
    else if (el.hasAttribute('data-dupe')) doDuplicate(p);
    else if (el.hasAttribute('data-del')) askDelete(p);
  }

  /* ====================================================================== */
  /* Overview                                                               */
  /* ====================================================================== */
  function computeStats() {
    var projects = RCStorage.getProjects();
    var objects = 0, templates = 0, area = 0;
    projects.forEach(function (p) {
      objects += objectsOf(p);
      if (p.templateId) templates++;
      area += (p.room.width * p.room.height) / 10000;
    });
    return {
      projects: projects, count: projects.length, objects: objects,
      templates: templates, area: area, usage: RCStorage.usage()
    };
  }

  function statCard(o) {
    return '<div class="stat reveal in">' +
      '<div class="stat-top"><div class="stat-icon">' + icon(o.icon, 20) + '</div>' +
        (o.badge ? '<span class="badge ' + (o.badgeClass || 'badge-accent') + '">' + esc(o.badge) + '</span>' : '') +
      '</div>' +
      '<div class="stat-value">' + esc(String(o.value)) + '</div>' +
      '<div class="stat-label">' + esc(o.label) + '</div>' +
      '<div class="stat-foot">' + icon(o.footIcon || 'info', 13) + '<span>' + esc(o.foot) + '</span></div>' +
    '</div>';
  }

  function renderOverview() {
    if (!els.ovStats) return;
    var s = computeStats();
    els.ovGreeting.textContent = RC.greeting() + ' \u2014 ready to design?';
    els.ovSub.textContent = s.count
      ? 'You have ' + s.count + ' design' + (s.count === 1 ? '' : 's') + ' and ' + s.objects +
        ' object' + (s.objects === 1 ? '' : 's') + ' placed in total.'
      : 'Nothing here yet \u2014 start from a template or build a room from scratch.';

    els.ovStats.innerHTML = [
      statCard({ icon: 'folder', value: s.count, label: 'Saved designs',
        foot: s.count ? 'Stored on this device' : 'Create your first one', footIcon: 'info' }),
      statCard({ icon: 'layers', value: s.objects, label: 'Objects placed',
        foot: s.objects ? 'Across every room' : 'Furniture, decor and more', footIcon: 'shapes' }),
      statCard({ icon: 'template', value: s.templates, label: 'From templates',
        foot: s.templates ? 'Editable starting points' : 'Try one to get going', footIcon: 'sparkles' }),
      statCard({ icon: 'scale', value: Math.round(s.area) + ' m\u00B2', label: 'Total floor area',
        foot: 'Roughly ' + s.usage.kb + ' KB stored', footIcon: 'save' })
    ].join('');

    /* Recent projects */
    var recent = s.projects.slice(0, 3);
    if (recent.length) {
      els.ovRecent.hidden = false;
      els.ovRecentEmpty.hidden = true;
      els.ovRecent.innerHTML = recent.map(projectCard).join('');
    } else {
      els.ovRecent.hidden = true;
      els.ovRecentEmpty.hidden = false;
    }

    /* Quick actions */
    els.ovQuick.innerHTML = [
      { icon: 'wand', title: 'Start from scratch', sub: 'A blank room you control', view: 'create' },
      { icon: 'template', title: 'Browse templates', sub: RC_TEMPLATES.length + ' furnished layouts', view: 'templates' },
      { icon: 'folder', title: recent.length ? 'Open latest design' : 'See my projects', sub: recent.length ? recent[0].name : 'Your saved rooms', open: recent[0] ? recent[0].id : null, view: 'projects' },
      { icon: 'bulb', title: 'Get inspired', sub: 'Colours and layout ideas', view: 'inspiration' }
    ].map(function (q) {
      return '<button class="quick" type="button" data-quick="' + (q.open ? 'open:' + q.open : q.view) + '">' +
        '<span class="quick-icon">' + icon(q.icon, 20) + '</span>' +
        '<span><strong>' + esc(q.title) + '</strong><span>' + esc(q.sub) + '</span></span></button>';
    }).join('');

    /* Activity */
    var acts = RCStorage.getActivity();
    els.ovActivity.innerHTML = acts.length ? acts.map(function (a) {
      return '<div class="act-item">' +
        '<div class="act-icon">' + icon(ACTIVITY_ICON[a.type] || 'info', 17) + '</div>' +
        '<div class="act-body"><strong>' + esc(a.text) + '</strong>' +
          '<span>' + esc(a.type ? a.type.charAt(0).toUpperCase() + a.type.slice(1) : 'Activity') + '</span></div>' +
        '<span class="act-time">' + esc(RC.timeAgo(a.at)) + '</span></div>';
    }).join('') : '<p class="small muted" style="margin:0">Nothing yet. Your edits will appear here.</p>';

    hydrate(els.ovStats.parentNode);
  }

  /* ====================================================================== */
  /* Projects                                                               */
  /* ====================================================================== */
  function projectCard(p) {
    var tpl = templateOf(p);
    var tag = tpl ? tpl.name : 'Custom room';
    return '<article class="project-card" data-id="' + esc(p.id) + '">' +
      '<div class="project-thumb">' +
        '<span class="thumb-tag">' + icon(tpl ? 'template' : 'square', 12) + esc(tag) + '</span>' +
        roomThumb(p.room, p.items) +
        '<div class="project-overlay">' +
          '<button class="btn btn-primary btn-sm" type="button" data-open="' + esc(p.id) + '">' +
            icon('wand', 16) + '<span>Open studio</span></button>' +
          '<button class="btn btn-soft btn-sm" type="button" data-dupe="' + esc(p.id) + '">' +
            icon('copy', 16) + '<span>Duplicate</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="project-body">' +
        '<h3 class="project-name truncate">' + esc(p.name) + '</h3>' +
        '<div class="project-meta">' +
          '<span>' + icon('layers', 13) + objectsOf(p) + ' object' + (objectsOf(p) === 1 ? '' : 's') + '</span>' +
          '<span>' + icon('ruler', 13) + Math.round(p.room.width) + '\u00D7' + Math.round(p.room.height) + ' cm</span>' +
          '<span>' + icon('clock', 13) + esc(RC.timeAgo(p.updatedAt)) + '</span>' +
          '<div class="project-actions">' +
            '<button class="icon-btn" type="button" data-rename="' + esc(p.id) + '" data-tip="Rename" aria-label="Rename design">' + icon('pencil', 16) + '</button>' +
            '<button class="icon-btn" type="button" data-dupe="' + esc(p.id) + '" data-tip="Duplicate" aria-label="Duplicate design">' + icon('copy', 16) + '</button>' +
            '<button class="icon-btn danger" type="button" data-del="' + esc(p.id) + '" data-tip="Delete" aria-label="Delete design">' + icon('trash', 16) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function filteredProjects() {
    var list = RCStorage.getProjects();
    var q = projQuery.trim().toLowerCase();
    if (q) list = list.filter(function (p) { return p.name.toLowerCase().indexOf(q) !== -1; });
    if (projSort === 'name') list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (projSort === 'objects') list.sort(function (a, b) { return objectsOf(b) - objectsOf(a); });
    else if (projSort === 'oldest') list.sort(function (a, b) { return a.updatedAt - b.updatedAt; });
    else list.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    return list;
  }

  function renderProjects() {
    if (!els.projGrid) return;
    var list = filteredProjects();
    var total = RCStorage.getProjects().length;
    if (els.projCountLabel) {
      els.projCountLabel.textContent = projQuery
        ? list.length + ' of ' + total + ' design' + (total === 1 ? '' : 's')
        : total + ' design' + (total === 1 ? '' : 's');
    }
    if (list.length) {
      els.projGrid.hidden = false;
      els.projEmpty.hidden = true;
      els.projGrid.innerHTML = list.map(projectCard).join('');
    } else {
      els.projGrid.hidden = true;
      els.projEmpty.hidden = false;
      els.projEmpty.querySelector('h4').textContent = projQuery ? 'No matching designs' : 'No designs yet';
      els.projEmpty.querySelector('p').textContent = projQuery
        ? 'Nothing matched \u201C' + projQuery + '\u201D. Try a different search.'
        : 'Create your first room, or start from one of the furnished templates.';
      els.projEmpty.querySelector('[data-empty-cta]').textContent = projQuery ? 'Clear search' : 'Create a design';
    }
  }

  /* ====================================================================== */
  /* Create new                                                             */
  /* ====================================================================== */
  function defaultCreate() {
    var st = RCStorage.getSettings();
    var r = st.defaultRoom;
    return {
      name: 'New Room', shape: r.shape, width: r.width, height: r.height,
      wallColor: r.wallColor, floorColor: r.floorColor,
      floorPattern: r.floorPattern || 'wood', wallTexture: r.wallTexture || 'solid',
      showGrid: st.showGrid !== false, preset: ''
    };
  }

  function createRoom() {
    return {
      name: create.name, width: create.width, height: create.height, shape: create.shape,
      wallColor: create.wallColor, floorColor: create.floorColor,
      floorPattern: create.floorPattern, wallTexture: create.wallTexture, showGrid: create.showGrid
    };
  }

  function renderCreate() {
    if (!els.crName) return;
    if (!create) create = defaultCreate();
    els.crName.value = create.name;
    els.crShape.value = create.shape;
    els.crWidth.value = Math.round(create.width);
    els.crHeight.value = Math.round(create.height);
    els.crHeight.disabled = create.shape === 'square';
    els.crWall.value = create.wallColor;
    els.crFloor.value = create.floorColor;
    els.crPattern.value = create.floorPattern;
    els.crTexture.value = create.wallTexture;
    els.crGrid.checked = create.showGrid !== false;

    els.crPresets.innerHTML = ROOM_PRESETS.map(function (p) {
      return '<button class="chip' + (create.preset === p.id ? ' is-active' : '') + '" type="button" data-preset="' + p.id + '">' +
        icon(p.icon, 15) + '<span>' + esc(p.name) + '</span></button>';
    }).join('');

    updateCreatePreview();
    hydrate(els.crPresets);
  }

  function updateCreatePreview() {
    if (!els.crPreview) return;
    els.crPreview.innerHTML = roomThumb(createRoom(), []);
    if (els.crPreviewMeta) {
      els.crPreviewMeta.textContent = Math.round(create.width) + ' \u00D7 ' + Math.round(create.height) +
        ' cm \u00B7 ' + ((create.width * create.height) / 10000).toFixed(1) + ' m\u00B2';
    }
  }

  function applyPreset(id) {
    var p = ROOM_PRESETS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    create.preset = id;
    create.width = p.width; create.height = p.height; create.shape = 'rectangular';
    create.floorPattern = p.floorPattern; create.wallColor = p.wallColor; create.floorColor = p.floorColor;
    if (create.name === 'New Room' || ROOM_PRESETS.some(function (x) { return x.name === create.name; })) {
      create.name = p.name;
    }
    renderCreate();
    RC.toast({ type: 'info', title: p.name + ' preset applied', duration: 1800 });
  }

  function submitCreate(blank) {
    var room = createRoom();
    room.name = create.name.trim() || 'New Room';
    var p = createProject({ name: room.name, room: room, items: [] });
    if (!p) return;
    if (blank) RC.toast({ type: 'success', title: 'Room created', message: 'Opening the studio\u2026' });
    window.location.href = 'editor.html?id=' + encodeURIComponent(p.id);
  }

  /* ====================================================================== */
  /* Templates                                                              */
  /* ====================================================================== */
  function renderTemplates() {
    if (!els.tplGrid) return;
    var tags = ['All'];
    RC_TEMPLATES.forEach(function (t) {
      t.tags.forEach(function (tag) { if (tags.indexOf(tag) === -1) tags.push(tag); });
    });
    els.tplTags.innerHTML = tags.map(function (t) {
      return '<button class="chip' + (tplTag === t ? ' is-active' : '') + '" type="button" data-ttag="' + esc(t) + '">' +
        '<span>' + esc(t) + '</span></button>';
    }).join('');

    var list = tplTag === 'All' ? RC_TEMPLATES : RC_TEMPLATES.filter(function (t) { return t.tags.indexOf(tplTag) !== -1; });
    els.tplGrid.innerHTML = list.map(function (t) {
      var scene = sceneFor(t);
      return '<article class="tpl-card">' +
        '<div class="tpl-thumb">' + sceneThumb(scene.cfg) + '</div>' +
        '<div class="tpl-body">' +
          '<h4>' + esc(t.name) + '</h4>' +
          '<p>' + esc(t.description) + '</p>' +
          '<div class="tpl-tags">' + t.tags.map(function (tag) {
            return '<span class="badge badge-outline">' + esc(tag) + '</span>';
          }).join('') + '</div>' +
          '<div class="tpl-foot">' +
            '<button class="btn btn-primary btn-sm" type="button" data-use="' + esc(t.id) + '">' + icon('wand', 15) + '<span>Use template</span></button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-tpl-preview="' + esc(t.id) + '">' + icon('eye', 15) + '<span>Preview</span></button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function previewTemplate(tplId) {
    var t = RC_TEMPLATES.filter(function (x) { return x.id === tplId; })[0];
    if (!t) return;
    var items = t.items.map(function (it) {
      var def = rcFurniture(it.def) || { w: 100, h: 100, color: '#6F9D7B' };
      return { id: 'pv', def: it.def, x: it.x, y: it.y, w: it.w || def.w, h: it.h || def.h,
               rot: it.rot || 0, color: it.color || def.color, z: 0 };
    });
    RC.modal({
      title: t.name,
      subtitle: t.description,
      icon: 'template',
      size: 'lg',
      body: '<div class="export-preview">' + roomThumb(t.room, items) + '</div>' +
            '<div class="tpl-tags" style="margin-top:14px">' + t.tags.map(function (tag) {
              return '<span class="badge badge-outline">' + esc(tag) + '</span>';
            }).join('') + '</div>' +
            '<p class="small muted" style="margin:12px 0 0">Room footprint ' +
              Math.round(t.room.width) + ' \u00D7 ' + Math.round(t.room.height) + ' cm \u00B7 ' +
              t.items.length + ' objects. Everything can be moved, resized or restyled once loaded.</p>',
      actions: [
        { label: 'Close', variant: 'btn-ghost' },
        { label: 'Use this template', variant: 'btn-primary', icon: 'wand',
          onClick: function () { useTemplate(t.id); } }
      ]
    });
  }

  /* ====================================================================== */
  /* Inspiration                                                            */
  /* ====================================================================== */
  function renderInspiration() {
    if (!els.inspScenes) return;
    els.inspScenes.innerHTML = RC_SCENES.map(function (s) {
      return '<article class="tpl-card">' +
        '<div class="tpl-thumb">' + sceneThumb(s.cfg) + '</div>' +
        '<div class="tpl-body">' +
          '<h4>' + esc(s.title) + '</h4>' +
          '<p>' + esc(s.sub) + '</p>' +
          '<div class="tpl-tags"><span class="badge badge-outline">' + esc(s.tags.join(' \u00B7 ')) + '</span></div>' +
          '<div class="tpl-foot"><button class="btn btn-soft btn-sm" type="button" data-scene="' + esc(s.id) + '">' +
            icon('wand', 15) + '<span>Design like this</span></button></div>' +
        '</div>' +
      '</article>';
    }).join('');

    els.inspPalettes.innerHTML = RC_PALETTES.wall.slice(0, 6).map(function (wall, i) {
      var floor = RC_PALETTES.floor[i] || '#8A6A4F';
      var accent = RC_PALETTES.furniture[i] || '#B5E48C';
      return '<button class="card card-hover" type="button" data-palette="' + i + '" ' +
        'style="padding:14px;text-align:left;display:grid;gap:11px">' +
        '<span style="display:flex;gap:8px">' +
          '<span class="swatch swatch-lg" style="background:' + wall + '"></span>' +
          '<span class="swatch swatch-lg" style="background:' + floor + '"></span>' +
          '<span class="swatch swatch-lg" style="background:' + accent + '"></span>' +
        '</span>' +
        '<strong style="font-size:.86rem">Palette ' + (i + 1) + '</strong>' +
        '<span class="tiny muted">Wall \u00B7 floor \u00B7 accent</span>' +
      '</button>';
    }).join('');
  }

  function usePalette(i) {
    var wall = RC_PALETTES.wall[i] || '#26312B';
    var floor = RC_PALETTES.floor[i] || '#8A6A4F';
    create = create || defaultCreate();
    create.wallColor = wall;
    create.floorColor = floor;
    create.preset = '';
    go('create');
    RC.toast({ type: 'success', title: 'Palette ' + (i + 1) + ' applied', message: 'Tweak it in the studio once the room opens.' });
  }

  /* ====================================================================== */
  /* Settings                                                               */
  /* ====================================================================== */
  function renderSettings() {
    if (!els.setWidth) return;
    var st = RCStorage.getSettings();
    var r = st.defaultRoom;
    els.setWidth.value = Math.round(r.width);
    els.setHeight.value = Math.round(r.height);
    els.setShape.value = r.shape;
    els.setHeight.disabled = r.shape === 'square';
    els.setWall.value = r.wallColor;
    els.setFloor.value = r.floorColor;
    els.setGrid.checked = st.showGrid !== false;
    els.setSnap.checked = st.snap !== false;
    els.setThemeLabel.textContent = RC.getTheme() === 'dark' ? 'Dark theme' : 'Light theme';
    var usage = RCStorage.usage();
    els.setUsageBar.style.width = Math.max(2, usage.percent) + '%';
    els.setUsageText.textContent = usage.kb + ' KB used \u00B7 about ' + usage.percent + '% of a typical 5 MB budget';
    els.setStorageNote.textContent = RCStorage.available
      ? 'Stored in this browser on this device only.'
      : 'Local storage is blocked — designs live in memory until you reload.';
  }

  function saveSettingsFromForm() {
    var shape = els.setShape.value === 'square' ? 'square' : 'rectangular';
    var width = clamp(parseInt(els.setWidth.value, 10) || 480, 120, 1400);
    var height = shape === 'square' ? width : clamp(parseInt(els.setHeight.value, 10) || 420, 120, 1400);
    els.setWidth.value = width;
    els.setHeight.value = height;
    RCStorage.saveSettings({
      defaultRoom: {
        width: width, height: height, shape: shape,
        wallColor: els.setWall.value, floorColor: els.setFloor.value,
        floorPattern: RCStorage.getSettings().defaultRoom.floorPattern,
        wallTexture: RCStorage.getSettings().defaultRoom.wallTexture
      }
    });
  }

  function addSamples() {
    [
      { tpl: 'scandi-living', name: 'Sample \u00B7 Scandinavian Living' },
      { tpl: 'home-office',   name: 'Sample \u00B7 Home Office' }
    ].forEach(function (s) {
      var tpl = RC_TEMPLATES.filter(function (t) { return t.id === s.tpl; })[0];
      if (!tpl) return;
      createProject({
        name: s.name,
        room: Object.assign({}, tpl.room, { name: s.name }),
        items: tpl.items, templateId: tpl.id
      });
    });
    RC.toast({ type: 'success', title: 'Sample designs added', message: 'Open one from My Projects to explore.' });
    refresh();
  }

  /* ====================================================================== */
  /* Events                                                                 */
  /* ====================================================================== */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest('.side-link[data-view]');
      if (link) { e.preventDefault(); go(link.getAttribute('data-view')); return; }
      var goto = e.target.closest('[data-goto]');
      if (goto) { e.preventDefault(); go(goto.getAttribute('data-goto')); return; }
      var quick = e.target.closest('[data-quick]');
      if (quick) {
        var v = quick.getAttribute('data-quick');
        if (v.indexOf('open:') === 0) openProject(v.slice(5)); else go(v);
        return;
      }
      var useBtn = e.target.closest('[data-use]');
      if (useBtn) { useTemplate(useBtn.getAttribute('data-use')); return; }
      var prevBtn = e.target.closest('[data-tpl-preview]');
      if (prevBtn) { previewTemplate(prevBtn.getAttribute('data-tpl-preview')); return; }
      var ttag = e.target.closest('[data-ttag]');
      if (ttag) { tplTag = ttag.getAttribute('data-ttag'); renderTemplates(); return; }
      var preset = e.target.closest('[data-preset]');
      if (preset) { applyPreset(preset.getAttribute('data-preset')); return; }
      var scene = e.target.closest('[data-scene]');
      if (scene) {
        var s = RC_SCENES.filter(function (x) { return x.id === scene.getAttribute('data-scene'); })[0];
        var t = s ? RC_TEMPLATES.filter(function (x) { return x.tags[0] === s.tags[0]; })[0] : null;
        if (t) useTemplate(t.id); else go('templates');
        return;
      }
      var pal = e.target.closest('[data-palette]');
      if (pal) { usePalette(parseInt(pal.getAttribute('data-palette'), 10)); return; }
      var emptyCta = e.target.closest('[data-empty-cta]');
      if (emptyCta) {
        if (projQuery) { projQuery = ''; els.projSearch.value = ''; renderProjects(); }
        else go('create');
        return;
      }
    });
    document.addEventListener('click', handleProjectAction);

    var burger = document.querySelector('[data-nav-toggle]');
    if (burger) burger.addEventListener('click', openSidebar);
    if (els.scrim) els.scrim.addEventListener('click', closeSidebar);

    var newBtn = document.getElementById('topbar-new');
    if (newBtn) newBtn.addEventListener('click', function () { go('create'); });
    var projNew = document.getElementById('proj-new');
    if (projNew) projNew.addEventListener('click', function () { go('create'); });

    if (els.projSearch) els.projSearch.addEventListener('input', RC.debounce(function () {
      projQuery = els.projSearch.value; renderProjects();
    }, 140));
    if (els.projSort) els.projSort.addEventListener('change', function () {
      projSort = els.projSort.value; renderProjects();
    });

    if (els.crName) {
      els.crName.addEventListener('input', function () { create.name = els.crName.value; });
      els.crShape.addEventListener('change', function () {
        create.shape = els.crShape.value;
        if (create.shape === 'square') { create.height = create.width; els.crHeight.value = create.width; }
        els.crHeight.disabled = create.shape === 'square';
        updateCreatePreview();
      });
      els.crWidth.addEventListener('input', function () {
        create.width = clamp(parseInt(els.crWidth.value, 10) || 480, 120, 1400);
        if (create.shape === 'square') { create.height = create.width; els.crHeight.value = create.width; }
        updateCreatePreview();
      });
      els.crHeight.addEventListener('input', function () {
        create.height = clamp(parseInt(els.crHeight.value, 10) || 420, 120, 1400);
        updateCreatePreview();
      });
      els.crWall.addEventListener('input', function () { create.wallColor = els.crWall.value; updateCreatePreview(); });
      els.crFloor.addEventListener('input', function () { create.floorColor = els.crFloor.value; updateCreatePreview(); });
      els.crPattern.addEventListener('change', function () { create.floorPattern = els.crPattern.value; updateCreatePreview(); });
      els.crTexture.addEventListener('change', function () { create.wallTexture = els.crTexture.value; updateCreatePreview(); });
      els.crGrid.addEventListener('change', function () { create.showGrid = els.crGrid.checked; });
    }
    var crSubmit = document.getElementById('cr-submit');
    if (crSubmit) crSubmit.addEventListener('click', function () { submitCreate(false); });
    var crBlank = document.getElementById('cr-blank');
    if (crBlank) crBlank.addEventListener('click', function () { submitCreate(true); });

    if (els.setShape) {
      els.setShape.addEventListener('change', function () {
        els.setHeight.disabled = els.setShape.value === 'square';
        if (els.setShape.value === 'square') els.setHeight.value = els.setWidth.value;
        saveSettingsFromForm();
        RC.toast({ type: 'info', title: 'Default room updated', duration: 1600 });
      });
      [els.setWidth, els.setHeight, els.setWall, els.setFloor].forEach(function (el) {
        el.addEventListener('change', function () {
          saveSettingsFromForm();
          RC.toast({ type: 'info', title: 'Default room updated', duration: 1600 });
        });
      });
      els.setGrid.addEventListener('change', function () {
        RCStorage.saveSettings({ showGrid: els.setGrid.checked });
        RC.toast({ type: 'info', title: 'Grid ' + (els.setGrid.checked ? 'shown' : 'hidden') + ' by default', duration: 1800 });
      });
      els.setSnap.addEventListener('change', function () {
        RCStorage.saveSettings({ snap: els.setSnap.checked });
        RC.toast({ type: 'info', title: 'Snapping ' + (els.setSnap.checked ? 'on' : 'off') + ' by default', duration: 1800 });
      });
    }
    var themeBtn = document.getElementById('set-theme');
    if (themeBtn) themeBtn.addEventListener('click', function () { RC.toggleTheme(); renderSettings(); });

    var exportBtn = document.getElementById('set-export');
    if (exportBtn) exportBtn.addEventListener('click', function () {
      RC.download(RCStorage.exportAll(), 'roomcanvas-backup.json', 'application/json');
      RCStorage.logActivity('export', 'Exported a JSON backup', null);
      RC.toast({ type: 'success', title: 'Backup downloaded', message: 'Keep the JSON file somewhere safe.' });
    });
    var importBtn = document.getElementById('set-import');
    if (importBtn) importBtn.addEventListener('click', function () { if (els.setImportFile) els.setImportFile.click(); });
    if (els.setImportFile) els.setImportFile.addEventListener('change', function () {
      var file = els.setImportFile.files && els.setImportFile.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = RCStorage.importAll(String(reader.result), 'merge');
        els.setImportFile.value = '';
        if (res.ok) {
          RC.toast({ type: 'success', title: 'Imported ' + res.count + ' design' + (res.count === 1 ? '' : 's') });
          refresh(); renderSettings();
        } else {
          RC.toast({ type: 'error', title: 'Import failed', message: res.error });
        }
      };
      reader.onerror = function () { RC.toast({ type: 'error', title: 'Could not read that file' }); };
      reader.readAsText(file);
    });
    var clearBtn = document.getElementById('set-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      RC.confirm({
        title: 'Erase all RoomCanvas data?',
        subtitle: 'Every design, setting and activity entry in this browser.',
        icon: 'alert', danger: true, confirmText: 'Erase everything', cancelText: 'Cancel',
        body: '<p class="small muted" style="margin:0">This cannot be undone. Download a backup first if you want to keep anything.</p>'
      }).then(function (ok) {
        if (!ok) return;
        RCStorage.clearAll();
        RC.toast({ type: 'warning', title: 'All data erased', message: 'RoomCanvas is back to a blank slate.' });
        go('overview');
      });
    });
    var reseedBtn = document.getElementById('set-reseed');
    if (reseedBtn) reseedBtn.addEventListener('click', function () {
      RC.confirm({
        title: 'Add sample designs?',
        subtitle: 'Two furnished rooms you can explore and edit.',
        icon: 'sparkles', confirmText: 'Add samples'
      }).then(function (ok) { if (ok) addSamples(); });
    });

    window.addEventListener('hashchange', function () {
      var h = (window.location.hash || '').replace('#', '');
      if (VIEW_META[h] && h !== currentView) go(h, false);
    });
  }

  /* ====================================================================== */
  /* Boot                                                                   */
  /* ====================================================================== */
  function boot() {
    if (!document.getElementById('view-overview')) return;

    els.sidebar = document.getElementById('app-sidebar');
    els.scrim = document.getElementById('app-scrim');
    els.viewTitle = document.getElementById('view-title');
    els.viewSub = document.getElementById('view-sub');
    els.countProjects = document.getElementById('count-projects');

    els.ovGreeting = document.getElementById('ov-greeting');
    els.ovSub = document.getElementById('ov-sub');
    els.ovStats = document.getElementById('ov-stats');
    els.ovRecent = document.getElementById('ov-recent');
    els.ovRecentEmpty = document.getElementById('ov-recent-empty');
    els.ovQuick = document.getElementById('ov-quick');
    els.ovActivity = document.getElementById('ov-activity');

    els.projGrid = document.getElementById('proj-grid');
    els.projEmpty = document.getElementById('proj-empty');
    els.projCountLabel = document.getElementById('proj-count-label');
    els.projSearch = document.getElementById('proj-search');
    els.projSort = document.getElementById('proj-sort');

    els.crName = document.getElementById('cr-name');
    els.crShape = document.getElementById('cr-shape');
    els.crWidth = document.getElementById('cr-width');
    els.crHeight = document.getElementById('cr-height');
    els.crWall = document.getElementById('cr-wall');
    els.crFloor = document.getElementById('cr-floor');
    els.crPattern = document.getElementById('cr-pattern');
    els.crTexture = document.getElementById('cr-texture');
    els.crGrid = document.getElementById('cr-grid');
    els.crPresets = document.getElementById('cr-presets');
    els.crPreview = document.getElementById('cr-preview');
    els.crPreviewMeta = document.getElementById('cr-preview-meta');

    els.tplGrid = document.getElementById('tpl-grid');
    els.tplTags = document.getElementById('tpl-tags');

    els.inspScenes = document.getElementById('insp-scenes');
    els.inspPalettes = document.getElementById('insp-palettes');

    els.setWidth = document.getElementById('set-width');
    els.setHeight = document.getElementById('set-height');
    els.setShape = document.getElementById('set-shape');
    els.setWall = document.getElementById('set-wall');
    els.setFloor = document.getElementById('set-floor');
    els.setGrid = document.getElementById('set-grid');
    els.setSnap = document.getElementById('set-snap');
    els.setThemeLabel = document.getElementById('set-theme-label');
    els.setUsageBar = document.getElementById('set-usage-bar');
    els.setUsageText = document.getElementById('set-usage-text');
    els.setStorageNote = document.getElementById('set-storage-note');
    els.setImportFile = document.getElementById('set-import-file');

    rcInjectIcons();
    RCStorage.seedIfEmpty();
    bindEvents();
    hydrate();

    var hash = (window.location.hash || '').replace('#', '');
    go(VIEW_META[hash] ? hash : 'overview', false);
    refresh();
  }

  function refresh() {
    if (els.countProjects) els.countProjects.textContent = RCStorage.getProjects().length;
    if (currentView === 'overview') renderOverview();
    else if (currentView === 'projects') renderProjects();
    else if (currentView === 'settings') renderSettings();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
