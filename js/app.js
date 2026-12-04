/* ==========================================================================
   RoomCanvas — app.js
   Shared runtime used by every page: theme handling, sticky navigation,
   scroll reveals, toasts, modals, tooltips and small utilities.
   Exposes a single global: RC.
   ========================================================================== */

var RC = (function () {
  'use strict';

  /* ======================================================================
     Utilities
     ====================================================================== */
  function safeGet(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (e) { return false; }
  }
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* "3 minutes ago" style relative time from a timestamp. */
  function timeAgo(ts) {
    var diff = Date.now() - (Number(ts) || 0);
    if (diff < 45000) return 'just now';
    var mins = Math.round(diff / 60000);
    if (mins < 60) return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
    var hours = Math.round(mins / 60);
    if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
    var days = Math.round(hours / 24);
    if (days < 7) return days + (days === 1 ? ' yesterday' : ' ' + days + ' days ago');
    var weeks = Math.round(days / 7);
    if (weeks < 5) return weeks + (weeks === 1 ? ' week ago' : ' weeks ago');
    return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function formatDate(ts) {
    return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function greeting() {
    var h = new Date().getHours();
    if (h < 5) return 'Still designing?';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }
  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }
  function throttle(fn, wait) {
    var last = 0, timer = null, lastArgs = null;
    return function () {
      var now = Date.now(), self = this;
      lastArgs = arguments;
      if (now - last >= wait) { last = now; fn.apply(self, lastArgs); }
      else if (!timer) {
        timer = setTimeout(function () { timer = null; last = Date.now(); fn.apply(self, lastArgs); }, wait - (now - last));
      }
    };
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function uid(prefix) { return rcNewId(prefix || 'el'); }

  /* ======================================================================
     Theme — dark is the default, light is opt-in and persisted
     ====================================================================== */
  var THEME_KEY = 'roomcanvas.theme';
  function getTheme() { return document.documentElement.getAttribute('data-theme') || 'dark'; }
  function applyTheme(theme, silent) {
    var t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    safeSet(THEME_KEY, t);
    if (typeof RCStorage !== 'undefined' && RCStorage.getSettings) {
      RCStorage.saveSettings({ theme: t });
    }
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      btn.setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
      btn.setAttribute('data-tip', t === 'dark' ? 'Light theme' : 'Dark theme');
    });
    if (!silent) {
      window.dispatchEvent(new CustomEvent('rc:theme', { detail: { theme: t } }));
    }
    return t;
  }
  function toggleTheme() {
    var next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    toast({ type: 'info', title: (next === 'light' ? 'Light' : 'Dark') + ' theme on', message: 'Preference saved to this browser.' });
    return next;
  }
  function initTheme() {
    var stored = safeGet(THEME_KEY, null);
    if (!stored && typeof RCStorage !== 'undefined' && RCStorage.getSettings) {
      try { stored = RCStorage.getSettings().theme; } catch (e) { stored = null; }
    }
    applyTheme(stored === 'light' ? 'light' : 'dark', true);
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-theme-toggle]');
      if (btn) { e.preventDefault(); toggleTheme(); }
    });
  }

  /* ======================================================================
     Navigation — mobile menu + sticky styling
     ====================================================================== */
  function initNav() {
    var nav = document.querySelector('.nav');
    if (nav) {
      var onScroll = throttle(function () {
        nav.classList.toggle('is-stuck', window.scrollY > 12);
      }, 100);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    var burger = document.querySelector('[data-nav-toggle]');
    var menu = document.querySelector('.nav-mobile');
    if (burger && menu) {
      burger.addEventListener('click', function () {
        var open = menu.classList.toggle('is-open');
        burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      menu.addEventListener('click', function (e) {
        if (e.target.closest('a')) {
          menu.classList.remove('is-open');
          burger.setAttribute('aria-expanded', 'false');
        }
      });
    }
    /* Smooth in-page anchors, offset for the sticky header. */
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!href || href === '#') return;
      a.addEventListener('click', function (e) {
        var target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: top, behavior: 'smooth' });
        history.replaceState(null, '', href);
      });
    });
  }

  /* ======================================================================
     Scroll reveal
     ====================================================================== */
  function initReveal(root) {
    var nodes = (root || document).querySelectorAll('.reveal:not(.in)');
    if (!nodes.length) return;
    if (!('IntersectionObserver' in window)) {
      nodes.forEach(function (n) { n.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* ======================================================================
     Toasts
     ====================================================================== */
  var toastHost = null;
  var TOAST_ICON = { success: 'check-circle', error: 'x-circle', warning: 'alert', info: 'info' };

  function ensureToastHost() {
    if (toastHost && document.body.contains(toastHost)) return toastHost;
    toastHost = document.createElement('div');
    toastHost.className = 'toast-host';
    toastHost.setAttribute('role', 'status');
    toastHost.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastHost);
    return toastHost;
  }

  function toast(opts) {
    if (typeof opts === 'string') opts = { title: opts };
    opts = opts || {};
    var type = ['success', 'error', 'warning', 'info'].indexOf(opts.type) >= 0 ? opts.type : 'success';
    var host = ensureToastHost();

    var el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML =
      '<div class="toast-icon">' + rcIcon(TOAST_ICON[type], 18) + '</div>' +
      '<div class="toast-body">' +
        '<p class="toast-title">' + escapeHtml(opts.title || '') + '</p>' +
        (opts.message ? '<p class="toast-msg">' + escapeHtml(opts.message) + '</p>' : '') +
      '</div>' +
      '<button class="toast-close" type="button" aria-label="Dismiss notification">' + rcIcon('x', 16) + '</button>';
    host.appendChild(el);

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.classList.add('is-out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }
    el.querySelector('.toast-close').addEventListener('click', close);
    var timer = setTimeout(close, opts.duration || 4200);

    /* Keep the stack short so it never covers the UI. */
    while (host.children.length > 4) host.removeChild(host.firstChild);
    return el;
  }

  /* ======================================================================
     Tooltips — a single floating element so it can escape overflow clipping
     ====================================================================== */
  var tipEl = null, tipTarget = null;

  function positionTip(target) {
    if (!tipEl) return;
    var r = target.getBoundingClientRect();
    var pos = target.getAttribute('data-tip-pos') || 'top';
    tipEl.style.visibility = 'hidden';
    tipEl.style.left = '0px';
    tipEl.style.top = '0px';
    var tr = tipEl.getBoundingClientRect();
    var x, y;
    if (pos === 'right') { x = r.right + 9; y = r.top + r.height / 2 - tr.height / 2; }
    else if (pos === 'bottom') { x = r.left + r.width / 2 - tr.width / 2; y = r.bottom + 9; }
    else if (pos === 'left') { x = r.left - tr.width - 9; y = r.top + r.height / 2 - tr.height / 2; }
    else { x = r.left + r.width / 2 - tr.width / 2; y = r.top - tr.height - 9; }
    x = clamp(x, 8, window.innerWidth - tr.width - 8);
    y = clamp(y, 8, window.innerHeight - tr.height - 8);
    tipEl.style.left = Math.round(x) + 'px';
    tipEl.style.top = Math.round(y) + 'px';
    tipEl.style.visibility = 'visible';
  }

  function showTip(target) {
    var text = target.getAttribute('data-tip');
    if (!text) return;
    hideTip();
    tipTarget = target;
    tipEl = document.createElement('div');
    tipEl.className = 'rc-tip';
    tipEl.setAttribute('role', 'tooltip');
    tipEl.textContent = text;
    document.body.appendChild(tipEl);
    positionTip(target);
    window.addEventListener('scroll', hideTip, { passive: true, once: true });
  }

  function hideTip() {
    if (tipEl && tipEl.parentNode) tipEl.parentNode.removeChild(tipEl);
    tipEl = null;
    tipTarget = null;
  }

  function tipBind() {
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t && t !== tipTarget) showTip(t);
    });
    document.addEventListener('pointerout', function (e) {
      var t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t && t === tipTarget) hideTip();
    });
    document.addEventListener('focusin', function (e) {
      var t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t) showTip(t);
    });
    document.addEventListener('focusout', hideTip);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
    window.addEventListener('resize', hideTip);
  }

  /* ======================================================================
     Modals
     ====================================================================== */
  function modal(opts) {
    opts = opts || {};
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    var sizeCls = opts.size === 'lg' ? 'modal-lg' : (opts.size === 'xl' ? 'modal-xl' : '');

    var headHtml = '';
    if (opts.title || opts.subtitle || opts.icon) {
      headHtml =
        '<div class="modal-head">' +
          (opts.icon ? '<div class="modal-icon' + (opts.danger ? ' danger' : '') + '">' + rcIcon(opts.icon, 20) + '</div>' : '') +
          '<div class="grow">' +
            (opts.title ? '<h3>' + escapeHtml(opts.title) + '</h3>' : '') +
            (opts.subtitle ? '<p>' + escapeHtml(opts.subtitle) + '</p>' : '') +
          '</div>' +
          '<button class="btn-icon btn-quiet" data-close type="button" aria-label="Close dialog">' + rcIcon('x', 18) + '</button>' +
        '</div>';
    }

    backdrop.innerHTML =
      '<div class="modal ' + sizeCls + '" role="dialog" aria-modal="true" ' +
        (opts.title ? 'aria-label="' + escapeHtml(opts.title) + '"' : '') + '>' +
        headHtml +
        '<div class="modal-body"></div>' +
        '<div class="modal-foot' + (opts.spreadFoot ? ' spread' : '') + '"></div>' +
      '</div>';

    var modalEl = backdrop.querySelector('.modal');
    var bodyEl = backdrop.querySelector('.modal-body');
    var footEl = backdrop.querySelector('.modal-foot');

    if (typeof opts.body === 'string') bodyEl.innerHTML = opts.body;
    else if (opts.body) bodyEl.appendChild(opts.body);
    if (!headHtml) bodyEl.style.paddingTop = '22px';

    document.body.appendChild(backdrop);
    document.body.classList.add('has-modal');

    var settled = false;
    var onCloseFns = [];

    function close() {
      if (!backdrop.parentNode) return;
      backdrop.parentNode.removeChild(backdrop);
      document.removeEventListener('keydown', onKey, true);
      if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('has-modal');
      onCloseFns.forEach(function (fn) { try { fn(); } catch (e) {} });
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        var items = modalEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    var actions = opts.actions || [];
    actions.forEach(function (a) {
      if (!a) return;
      if (a.html) { footEl.insertAdjacentHTML('beforeend', a.html); return; }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ' + (a.variant || 'btn-ghost');
      if (a.icon) btn.innerHTML = rcIcon(a.icon, 17) + '<span>' + escapeHtml(a.label) + '</span>';
      else btn.textContent = a.label;
      btn.addEventListener('click', function () {
        if (a.onClick) a.onClick(ctrl);
        if (a.close !== false) close();
      });
      if (a.align === 'left') footEl.classList.add('spread');
      footEl.appendChild(btn);
    });

    backdrop.addEventListener('mousedown', function (e) {
      if (e.target === backdrop && opts.dismissible !== false) close();
    });
    var closeBtn = backdrop.querySelector('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { close(); });
    document.addEventListener('keydown', onKey, true);

    /* Focus the first sensible control. */
    setTimeout(function () {
      var auto = modalEl.querySelector('[data-autofocus]') ||
                 modalEl.querySelector('.modal-foot .btn-primary, .modal-foot .btn-danger') ||
                 modalEl.querySelector('input, select, textarea, button');
      if (auto) auto.focus();
    }, 30);

    var ctrl = {
      el: modalEl,
      backdrop: backdrop,
      body: bodyEl,
      foot: footEl,
      close: close,
      onClose: function (fn) { onCloseFns.push(fn); },
      isSettled: function () { return settled; },
      settle: function () { settled = true; }
    };

    /* Enter submits when the dialog contains a single-line input. */
    modalEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
        var primary = footEl.querySelector('.btn-primary, .btn-danger');
        if (primary) { e.preventDefault(); primary.click(); }
      }
    });

    return ctrl;
  }

  function confirm(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var ctrl;
      var done = function (v) { if (!ctrl.isSettled()) { ctrl.settle(); resolve(v); } };
      ctrl = modal({
        title: opts.title || 'Are you sure?',
        subtitle: opts.subtitle,
        icon: opts.icon || (opts.danger ? 'alert' : 'info'),
        danger: opts.danger,
        body: opts.body || '',
        actions: [
          { label: opts.cancelText || 'Cancel', variant: 'btn-ghost', onClick: function () { done(false); } },
          { label: opts.confirmText || 'Confirm', variant: opts.danger ? 'btn-danger' : 'btn-primary',
            onClick: function () { done(true); } }
        ]
      });
      ctrl.onClose(function () { done(false); });
    });
  }

  function prompt(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var ctrl;
      var done = function (v) { if (!ctrl.isSettled()) { ctrl.settle(); resolve(v); } };
      var wrap = document.createElement('div');
      wrap.className = 'field';
      wrap.innerHTML =
        '<label class="label" for="rc-prompt-input">' + escapeHtml(opts.label || 'Name') + '</label>' +
        '<input class="input" id="rc-prompt-input" data-autofocus type="text" maxlength="' + (opts.maxLength || 60) +
        '" value="' + escapeHtml(opts.value || '') + '" placeholder="' + escapeHtml(opts.placeholder || '') + '">' +
        (opts.hint ? '<p class="tiny muted" style="margin:0">' + escapeHtml(opts.hint) + '</p>' : '');
      ctrl = modal({
        title: opts.title || 'Rename',
        subtitle: opts.subtitle,
        icon: opts.icon || 'pencil',
        body: wrap,
        actions: [
          { label: 'Cancel', variant: 'btn-ghost', onClick: function () { done(null); } },
          { label: opts.confirmText || 'Save', variant: 'btn-primary', onClick: function () {
              var input = ctrl.body.querySelector('input');
              var v = input ? input.value.trim() : '';
              if (!v) { input.focus(); return; }
              done(v);
            } }
        ]
      });
      ctrl.onClose(function () { done(null); });
      setTimeout(function () {
        var input = ctrl.body.querySelector('input');
        if (input) { input.focus(); input.select(); }
      }, 40);
    });
  }

  /* ======================================================================
     Files
     ====================================================================== */
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function download(content, filename, mime) {
    downloadBlob(new Blob([content], { type: mime || 'text/plain;charset=utf-8' }), filename);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }
  /* Normalise any user text into a safe filename stem. */
  function slug(str, fallback) {
    var s = String(str || '').trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || (fallback || 'roomcanvas');
  }
  function fileName(str, ext) {
    return slug(str) + '.' + (ext || 'png');
  }

  /* ======================================================================
     Boot
     ====================================================================== */
  function init() {
    rcInjectIcons();
    initTheme();
    rcHydrateIcons();
    initNav();
    initReveal();
    tipBind();
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  return {
    /* utilities */
    safeGet: safeGet,
    safeSet: safeSet,
    escapeHtml: escapeHtml,
    timeAgo: timeAgo,
    formatDate: formatDate,
    greeting: greeting,
    debounce: debounce,
    throttle: throttle,
    clamp: clamp,
    uid: uid,
    slug: slug,
    fileName: fileName,
    /* features */
    initTheme: initTheme,
    applyTheme: applyTheme,
    getTheme: getTheme,
    toggleTheme: toggleTheme,
    initNav: initNav,
    initReveal: initReveal,
    init: init,
    tipBind: tipBind,
    showTip: showTip,
    hideTip: hideTip,
    toast: toast,
    modal: modal,
    confirm: confirm,
    prompt: prompt,
    download: download,
    downloadBlob: downloadBlob,
    copyText: copyText
  };
})();

document.addEventListener('DOMContentLoaded', RC.init);
