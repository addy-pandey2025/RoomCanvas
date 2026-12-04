/* ==========================================================================
   RoomCanvas — storage.js
   LocalStorage persistence for projects, settings and recent activity.

   Honest scope note: everything here lives in THIS browser on THIS device.
   There is no account, no server and no cross-device sync. Clearing browser
   data removes the projects, so the Settings view offers a JSON backup.
   ========================================================================== */

var RCStorage = (function () {
  var KEY = 'roomcanvas.store.v1';
  var VERSION = 1;
  var listeners = [];
  var memoryFallback = null;   /* used when localStorage is unavailable */

  /* --------------------------- low level io ---------------------------- */
  function canUseLocalStorage() {
    try {
      var t = '__rc_test__';
      window.localStorage.setItem(t, '1');
      window.localStorage.removeItem(t);
      return true;
    } catch (e) { return false; }
  }
  var HAS_LS = canUseLocalStorage();

  function defaults() {
    return {
      version: VERSION,
      projects: [],
      activity: [],
      settings: {
        theme: 'dark',
        snap: true,
        showGrid: true,
        defaultRoom: {
          width: 480, height: 420, shape: 'rectangular',
          wallColor: '#26312B', floorColor: '#8A6A4F',
          floorPattern: 'wood', wallTexture: 'solid'
        }
      },
      seeded: false
    };
  }

  function read() {
    if (!HAS_LS) return memoryFallback || (memoryFallback = defaults());
    var raw;
    try { raw = window.localStorage.getItem(KEY); }
    catch (e) { return defaults(); }
    if (!raw) return defaults();
    var parsed;
    try { parsed = JSON.parse(raw); }
    catch (e) {
      console.warn('[RoomCanvas] Stored data was unreadable — starting fresh.');
      return defaults();
    }
    if (!parsed || typeof parsed !== 'object') return defaults();
    var base = defaults();
    base.version = parsed.version || VERSION;
    base.projects = Array.isArray(parsed.projects) ? parsed.projects : [];
    base.activity = Array.isArray(parsed.activity) ? parsed.activity : [];
    base.seeded = !!parsed.seeded;
    if (parsed.settings && typeof parsed.settings === 'object') {
      base.settings = Object.assign(base.settings, parsed.settings);
      base.settings.defaultRoom = Object.assign(defaults().settings.defaultRoom,
        parsed.settings.defaultRoom || {});
    }
    /* Sanitise every project so a corrupted entry can never break a page. */
    base.projects = base.projects
      .filter(function (p) { return p && typeof p === 'object' && p.id; })
      .map(function (p) { return normaliseProject(p); });
    return base;
  }

  function write(data) {
    if (!HAS_LS) { memoryFallback = data; emit(); return { ok: true, memoryOnly: true }; }
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
      emit();
      return { ok: true };
    } catch (e) {
      console.error('[RoomCanvas] Could not write to localStorage:', e);
      return { ok: false, error: e };
    }
  }

  function emit() { listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); }

  /* --------------------------- normalisation --------------------------- */
  function normaliseProject(p) {
    var st = rcNormalizeState({ room: p.room, items: p.items });
    return {
      id: p.id,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Untitled Design',
      createdAt: Number(p.createdAt) || Date.now(),
      updatedAt: Number(p.updatedAt) || Number(p.createdAt) || Date.now(),
      templateId: p.templateId || null,
      room: st.room,
      items: st.items
    };
  }

  /* ------------------------------ projects ----------------------------- */
  function newProject(opts) {
    opts = opts || {};
    var st = rcNormalizeState({ room: opts.room, items: opts.items });
    if (opts.name) st.room.name = opts.name;
    var now = Date.now();
    return {
      id: opts.id || rcNewId('proj'),
      name: opts.name || st.room.name || 'Untitled Design',
      createdAt: now,
      updatedAt: now,
      templateId: opts.templateId || null,
      room: st.room,
      items: st.items
    };
  }

  function getProjects() {
    return read().projects.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  }
  function getProject(id) {
    var found = read().projects.filter(function (p) { return p.id === id; })[0];
    return found || null;
  }
  function saveProject(project) {
    if (!project || !project.id) return { ok: false, error: 'missing id' };
    var data = read();
    var idx = -1;
    for (var i = 0; i < data.projects.length; i++) {
      if (data.projects[i].id === project.id) { idx = i; break; }
    }
    var clean = normaliseProject(project);
    clean.updatedAt = Date.now();
    if (idx === -1) {
      data.projects.push(clean);
      logActivityInto(data, 'create', 'Created “' + clean.name + '”', clean.id);
    } else {
      clean.createdAt = data.projects[idx].createdAt;
      data.projects[idx] = clean;
    }
    var res = write(data);
    return res.ok ? { ok: true, project: clean } : res;
  }
  function createProject(opts) {
    var p = newProject(opts);
    var res = saveProject(p);
    return res.ok ? res.project : null;
  }
  function renameProject(id, name) {
    var data = read();
    var p = data.projects.filter(function (x) { return x.id === id; })[0];
    if (!p) return false;
    p.name = String(name || '').trim() || p.name;
    p.room.name = p.name;
    p.updatedAt = Date.now();
    logActivityInto(data, 'rename', 'Renamed a design to “' + p.name + '”', p.id);
    return write(data).ok;
  }
  function deleteProject(id) {
    var data = read();
    var p = data.projects.filter(function (x) { return x.id === id; })[0];
    data.projects = data.projects.filter(function (x) { return x.id !== id; });
    if (p) logActivityInto(data, 'delete', 'Deleted “' + p.name + '”', null);
    return write(data).ok;
  }
  function duplicateProject(id) {
    var src = getProject(id);
    if (!src) return null;
    var copy = newProject({
      name: src.name + ' copy',
      room: src.room,
      items: src.items.map(function (it) { return Object.assign({}, it, { id: rcNewId('item') }); }),
      templateId: src.templateId
    });
    var res = saveProject(copy);
    return res.ok ? res.project : null;
  }
  function clearProjects() {
    var data = read();
    data.projects = [];
    return write(data).ok;
  }

  /* ------------------------------ activity ----------------------------- */
  function logActivityInto(data, type, text, projectId) {
    data.activity.unshift({ id: rcNewId('act'), type: type, text: text, projectId: projectId || null, at: Date.now() });
    if (data.activity.length > 24) data.activity.length = 24;
  }
  function logActivity(type, text, projectId) {
    var data = read();
    logActivityInto(data, type, text, projectId);
    return write(data).ok;
  }
  function getActivity() { return read().activity.slice(0, 12); }

  /* ------------------------------ settings ----------------------------- */
  function getSettings() { return read().settings; }
  function saveSettings(patch) {
    var data = read();
    data.settings = Object.assign(data.settings, patch || {});
    return write(data).ok;
  }

  /* ------------------------------ seeding ------------------------------ */
  /* Two clearly-labelled sample designs so a first-time visitor sees the
     product working instead of a blank dashboard. Fully deletable. */
  function seedIfEmpty() {
    var data = read();
    if (data.seeded || data.projects.length) return false;
    data.seeded = true;
    var now = Date.now();
    var samples = [
      { tpl: 'scandi-living', name: 'Sample · Scandinavian Living', age: 1000 * 60 * 60 * 26 },
      { tpl: 'home-office',   name: 'Sample · Home Office',         age: 1000 * 60 * 90 }
    ];
    samples.forEach(function (s) {
      var tpl = RC_TEMPLATES.filter(function (t) { return t.id === s.tpl; })[0];
      if (!tpl) return;
      var p = newProject({
        name: s.name,
        room: Object.assign({}, tpl.room, { name: s.name }),
        items: tpl.items.map(function (it) {
          return { id: rcNewId('item'), def: it.def, x: it.x, y: it.y, w: it.w, h: it.h,
                   rot: it.rot, color: it.color };
        }),
        templateId: tpl.id
      });
      p.createdAt = now - s.age;
      p.updatedAt = now - s.age;
      data.projects.push(p);
    });
    logActivityInto(data, 'create', 'Added two sample designs to explore', null);
    return write(data).ok;
  }

  /* ------------------------- backup / restore -------------------------- */
  function exportAll() {
    var data = read();
    return JSON.stringify({
      app: 'RoomCanvas', version: VERSION, exportedAt: new Date().toISOString(),
      projects: data.projects, settings: data.settings, activity: data.activity
    }, null, 2);
  }
  function importAll(json, mode) {
    var parsed;
    try { parsed = typeof json === 'string' ? JSON.parse(json) : json; }
    catch (e) { return { ok: false, error: 'That file is not valid JSON.' }; }
    if (!parsed || !Array.isArray(parsed.projects)) {
      return { ok: false, error: 'No RoomCanvas projects found in that file.' };
    }
    var data = read();
    var incoming = parsed.projects.filter(function (p) { return p && p.id; }).map(normaliseProject);
    if (mode === 'replace') data.projects = incoming;
    else {
      var existing = {};
      data.projects.forEach(function (p) { existing[p.id] = true; });
      incoming.forEach(function (p) {
        if (existing[p.id]) p.id = rcNewId('proj');
        data.projects.push(p);
      });
    }
    if (parsed.settings) data.settings = Object.assign(data.settings, parsed.settings);
    logActivityInto(data, 'import', 'Imported ' + incoming.length + ' design(s)', null);
    var res = write(data);
    return res.ok ? { ok: true, count: incoming.length } : { ok: false, error: 'Could not save the import.' };
  }

  function clearAll() {
    if (HAS_LS) { try { window.localStorage.removeItem(KEY); } catch (e) {} }
    memoryFallback = null;
    emit();
    return true;
  }

  function usage() {
    var raw = '';
    if (HAS_LS) { try { raw = window.localStorage.getItem(KEY) || ''; } catch (e) {} }
    else raw = JSON.stringify(memoryFallback || {});
    var bytes = raw.length;
    /* localStorage stores UTF-16, so the practical budget is about 5 MB. */
    return { bytes: bytes, kb: Math.round(bytes / 1024 * 10) / 10, percent: Math.min(100, Math.round(bytes / (5 * 1024 * 1024) * 1000) / 10) };
  }

  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }

  return {
    KEY: KEY,
    available: HAS_LS,
    onChange: onChange,
    getProjects: getProjects,
    getProject: getProject,
    newProject: newProject,
    saveProject: saveProject,
    createProject: createProject,
    renameProject: renameProject,
    deleteProject: deleteProject,
    duplicateProject: duplicateProject,
    clearProjects: clearProjects,
    getActivity: getActivity,
    logActivity: logActivity,
    getSettings: getSettings,
    saveSettings: saveSettings,
    seedIfEmpty: seedIfEmpty,
    exportAll: exportAll,
    importAll: importAll,
    clearAll: clearAll,
    usage: usage,
    normaliseProject: normaliseProject
  };
})();
