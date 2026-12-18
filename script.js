/* SNODY page — cart with size variants, and an order message sent through
   WhatsApp's own "choose a chat" screen (no number is baked in, so nothing
   ever goes to the store on its own). */
(function () {
  'use strict';

  var KEY = 'snody-cart-v1';
  var MAX_QTY = 99;

  /* ---------- catalog ---------- */

  var catalog = {};
  var order = [];
  Array.prototype.slice.call(document.querySelectorAll('.item[data-id]')).forEach(function (el) {
    var id = el.getAttribute('data-id');
    var base = parseInt(el.getAttribute('data-price'), 10) || 0;
    var variants = [];
    Array.prototype.slice.call(el.querySelectorAll('.vchip')).forEach(function (chip) {
      variants.push({
        label: chip.getAttribute('data-var').split('|')[1] || '',
        price: parseInt(chip.getAttribute('data-vprice'), 10) || 0
      });
    });
    if (!variants.length) { variants.push({ label: '', price: base }); }
    var selected = 0;
    variants.forEach(function (v, i) { if (v.price === base) { selected = i; } });
    catalog[id] = {
      id: id,
      name: el.getAttribute('data-name') || '',
      note: el.getAttribute('data-note') || '',
      base: base,
      variants: variants,
      selected: selected,
      el: el
    };
    order.push(id);
  });

  function keyOf(id, vLabel) { return id + '|' + vLabel; }

  function parseKey(key) {
    var i = key.indexOf('|');
    if (i < 0) { return null; }
    var id = key.slice(0, i);
    var label = key.slice(i + 1);
    var it = catalog[id];
    if (!it) { return null; }
    for (var v = 0; v < it.variants.length; v++) {
      if (it.variants[v].label === label) {
        return { id: id, label: label, price: it.variants[v].price, item: it };
      }
    }
    return null;
  }

  var state = load();

  function load() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { raw = null; }
    var parsed = {};
    if (raw) { try { parsed = JSON.parse(raw) || {}; } catch (e) { parsed = {}; } }
    var clean = {};
    Object.keys(parsed).forEach(function (k) {
      var q = parseInt(parsed[k], 10);
      if (q > 0 && parseKey(k)) { clean[k] = Math.min(q, MAX_QTY); }
    });
    return clean;
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function keys() { return Object.keys(state).filter(function (k) { return state[k] > 0 && parseKey(k); }); }
  function units() { return keys().reduce(function (n, k) { return n + state[k]; }, 0); }
  function total() { return keys().reduce(function (n, k) { return n + state[k] * parseKey(k).price; }, 0); }
  function qtyFor(id, label) { return state[keyOf(id, label)] || 0; }
  function current(it) { return it.variants[it.selected]; }

  function setQty(key, q) {
    if (!parseKey(key)) { return; }
    q = Math.max(0, Math.min(MAX_QTY, q | 0));
    if (q === 0) { delete state[key]; } else { state[key] = q; }
    save();
    paint();
  }

  function lineLabel(id, label) {
    var it = catalog[id];
    return it.name + (label ? ' — ' + label : '');
  }

  function message() {
    var list = keys();
    var out = ['طلب من صفحة SNODY', ''];
    list.forEach(function (k) {
      var p = parseKey(k);
      out.push(state[k] + ' × ' + p.item.name + (p.label ? ' (' + p.label + ')' : '') +
        ' — ' + (p.price * state[k]) + ' ج.م');
    });
    out.push('');
    out.push('الإجمالي: ' + total() + ' ج.م');
    return out.join('\n');
  }

  var NOTICE = 'دي معاينة غير رسمية — الطلب بيتفعّل لما الموقع يبقى رسمي.';
  var noticeTimer = null;
  function showPreviewNotice() {
    var el = document.getElementById('previewNotice');
    if (!el) {
      el = document.createElement('div');
      el.id = 'previewNotice';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:min(92vw,440px);background:#2b1a12;color:#fff;padding:14px 18px;border-radius:14px;font-size:15px;line-height:1.65;box-shadow:0 14px 34px rgba(0,0,0,.3);z-index:9999;text-align:center;direction:rtl;opacity:0;pointer-events:none;transition:opacity .18s ease;font-family:inherit;';
      document.body.appendChild(el);
    }
    el.textContent = NOTICE;
    el.style.opacity = '1';
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(function () { el.style.opacity = '0'; }, 4600);
  }

  /* ---------- paint ---------- */

  function unitsForItem(id) {
    var it = catalog[id];
    return it.variants.reduce(function (n, v) { return n + qtyFor(id, v.label); }, 0);
  }

  function paintItems() {
    order.forEach(function (id) {
      var it = catalog[id];
      var v = current(it);
      var q = qtyFor(id, v.label);
      var add = it.el.querySelector('[data-add]');
      var step = it.el.querySelector('.stepper');
      var qEl = it.el.querySelector('[data-qty]');
      var priceOut = it.el.querySelector('[data-price-out]');
      if (priceOut) { priceOut.textContent = v.price; }
      if (add) { add.hidden = q > 0; }
      if (step) { step.hidden = q === 0; }
      if (qEl) { qEl.textContent = q; }
      Array.prototype.slice.call(it.el.querySelectorAll('.vchip')).forEach(function (chip) {
        var lbl = chip.getAttribute('data-var').split('|')[1] || '';
        chip.classList.toggle('is-on', lbl === v.label);
      });
      it.el.classList.toggle('in-cart', unitsForItem(id) > 0);
    });
  }

  function paintBadge() {
    var n = units();
    var c = document.getElementById('cartCount');
    var fab = document.getElementById('fab');
    var label = document.getElementById('fabLabel');
    if (c) { c.textContent = n; c.classList.toggle('is-zero', n === 0); }
    if (fab) { fab.classList.toggle('has-items', n > 0); }
    if (label) { label.textContent = n === 0 ? 'السلة فاضية' : 'السلة · ' + n + ' قطعة'; }
  }

  function paintCart() {
    var body = document.getElementById('cartBody');
    var totalEl = document.getElementById('cartTotal');
    var send = document.getElementById('cartOrder');
    var clear = document.getElementById('cartClear');
    if (!body) { return; }

    var list = keys();
    if (!list.length) {
      body.innerHTML =
        '<div class="cart-empty">' +
        '<p class="cart-empty-t">السلة فاضية</p>' +
        '<p class="cart-empty-s">اختار من التشكيلة وحط الأصناف اللي عايزها.</p>' +
        '<a class="btn btn-solid cart-empty-btn" href="#menu" data-close-cart>شوف التشكيلة</a>' +
        '</div>';
    } else {
      var html = '<ul class="cart-lines">';
      list.forEach(function (k) {
        var p = parseKey(k);
        html +=
          '<li class="cart-line" data-key="' + k + '">' +
          '<div class="cl-txt"><span class="cl-name">' + p.item.name +
          (p.label ? ' <em class="cl-var">' + p.label + '</em>' : '') + '</span>' +
          '<span class="cl-meta">' + p.price + ' ج.م' + (p.item.note ? ' · ' + p.item.note : '') + '</span></div>' +
          '<div class="stepper cl-step">' +
          '<button class="st-btn" type="button" data-kinc="' + k + '" aria-label="زود كمية ' + lineLabel(p.id, p.label) + '">+</button>' +
          '<span class="st-qty">' + state[k] + '</span>' +
          '<button class="st-btn" type="button" data-kdec="' + k + '" aria-label="قلل كمية ' + lineLabel(p.id, p.label) + '">−</button>' +
          '</div>' +
          '<span class="cl-sum">' + (p.price * state[k]) + '</span>' +
          '</li>';
      });
      html += '</ul>';
      body.innerHTML = html;
    }

    if (totalEl) { totalEl.textContent = total(); }
    if (send) {
      var empty = list.length === 0;
      send.setAttribute('aria-disabled', empty ? 'true' : 'false');
      send.classList.toggle('is-disabled', empty);
      send.setAttribute('href', empty ? '#' : waHref());
    }
    if (clear) {
      clear.hidden = list.length === 0;
      clear.textContent = 'مسح السلة';
      clear.removeAttribute('data-armed');
    }
  }

  function paint() {
    paintItems();
    paintBadge();
    paintCart();
  }

  /* ---------- cart drawer ---------- */

  var cartEl = document.getElementById('cart');
  var backdrop = document.getElementById('cartBackdrop');

  function cartOpen() { return document.body.classList.contains('cart-open'); }

  function openCart() {
    if (!cartEl) { return; }
    document.body.classList.add('cart-open', 'is-locked');
    cartEl.setAttribute('aria-hidden', 'false');
    if (backdrop) { backdrop.hidden = false; }
    cartEl.focus({ preventScroll: true });
  }

  function closeCart() {
    if (!cartEl) { return; }
    document.body.classList.remove('cart-open', 'is-locked');
    cartEl.setAttribute('aria-hidden', 'true');
    if (backdrop) { backdrop.hidden = true; }
    var b = document.getElementById('cartBtn');
    if (b) { b.focus({ preventScroll: true }); }
  }

  /* ---------- events ---------- */

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) { return; }

    var chip = t.closest('[data-var]');
    if (chip) {
      ev.preventDefault();
      var parts = chip.getAttribute('data-var').split('|');
      var it = catalog[parts[0]];
      if (it) {
        it.variants.forEach(function (v, i) { if (v.label === (parts[1] || '')) { it.selected = i; } });
        paint();
      }
      return;
    }

    var add = t.closest('[data-add]');
    if (add) {
      ev.preventDefault();
      var aId = add.getAttribute('data-add');
      var aIt = catalog[aId];
      if (!aIt) { return; }
      var aKey = keyOf(aId, current(aIt).label);
      setQty(aKey, (state[aKey] || 0) + 1);
      return;
    }

    var inc = t.closest('[data-inc]');
    if (inc) {
      ev.preventDefault();
      var iIt = catalog[inc.getAttribute('data-inc')];
      if (!iIt) { return; }
      var iKey = keyOf(iIt.id, current(iIt).label);
      setQty(iKey, (state[iKey] || 0) + 1);
      return;
    }

    var dec = t.closest('[data-dec]');
    if (dec) {
      ev.preventDefault();
      var dIt = catalog[dec.getAttribute('data-dec')];
      if (!dIt) { return; }
      var dKey = keyOf(dIt.id, current(dIt).label);
      setQty(dKey, (state[dKey] || 0) - 1);
      return;
    }

    var kinc = t.closest('[data-kinc]');
    if (kinc) {
      ev.preventDefault();
      var k1 = kinc.getAttribute('data-kinc');
      setQty(k1, (state[k1] || 0) + 1);
      return;
    }

    var kdec = t.closest('[data-kdec]');
    if (kdec) {
      ev.preventDefault();
      var k2 = kdec.getAttribute('data-kdec');
      setQty(k2, (state[k2] || 0) - 1);
      return;
    }

    if (t.closest('[data-close-cart]')) { closeCart(); return; }
    if (t.closest('#cartBtn') || t.closest('#fab')) { ev.preventDefault(); openCart(); return; }
    if (t.closest('#cartClose') || t.closest('#cartBackdrop')) { ev.preventDefault(); closeCart(); return; }

    if (t.closest('#cartOrder')) {
      ev.preventDefault();
      if (keys().length) { showPreviewNotice(); }
      return;
    }

    if (t.closest('#cartClear')) {
      var clr = t.closest('#cartClear');
      ev.preventDefault();
      if (clr.getAttribute('data-armed') === '1') {
        state = {};
        save();
        paint();
      } else {
        clr.setAttribute('data-armed', '1');
        clr.textContent = 'متأكد؟ اضغط تاني';
        window.clearTimeout(clr._t);
        clr._t = window.setTimeout(function () {
          clr.removeAttribute('data-armed');
          clr.textContent = 'مسح السلة';
        }, 4000);
      }
      return;
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && cartOpen()) { closeCart(); }
  });

  /* ---------- reveal on scroll, with a hard fallback ---------- */

  function initReveal() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!els.length) { return; }
    var show = function (el) { el.classList.add('is-in'); };

    if (!('IntersectionObserver' in window)) {
      els.forEach(show);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

    els.forEach(function (el) { io.observe(el); });

    // Nothing stays hidden: after a second, show whatever is still waiting.
    window.setTimeout(function () {
      els.forEach(function (el) {
        if (!el.classList.contains('is-in')) { show(el); io.unobserve(el); }
      });
    }, 1000);
  }

  paint();
  initReveal();
})();
