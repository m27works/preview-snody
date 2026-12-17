/* SNODY preview page — cart with size variants + in-page order preview.
   Nothing here sends anything: the checkout renders the order as a
   WhatsApp-ready message inside the page. */
(function () {
  'use strict';

  var KEY = 'snody-cart-v1';
  var MAX_QTY = 99;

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
      if (it.variants[v].label === label) { return { id: id, label: label, price: it.variants[v].price, item: it }; }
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
    var out = ['طلب من صفحة SNODY (معاينة)', ''];
    list.forEach(function (k) {
      var p = parseKey(k);
      out.push(state[k] + ' × ' + p.item.name + (p.label ? ' (' + p.label + ')' : '') + ' — ' + (p.price * state[k]) + ' ج.م');
    });
    out.push('');
    out.push('الإجمالي التقديري: ' + total() + ' ج.م');
    out.push('الأسعار تقريبية للعرض وليست أسعار المتجر.');
    return out.join('\n');
  }

  /* ---------- paint ---------- */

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

  function unitsForItem(id) {
    var it = catalog[id];
    return it.variants.reduce(function (n, v) { return n + qtyFor(id, v.label); }, 0);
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
    var btn = document.getElementById('cartPreview');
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
    if (btn) { btn.disabled = list.length === 0; }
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
    if (previewOpen()) { paintPreview(); }
  }

  /* ---------- cart drawer ---------- */

  var cartEl = document.getElementById('cart');
  var backdrop = document.getElementById('cartBackdrop');

  function cartOpen() { return document.body.classList.contains('cart-open'); }
  function previewOpen() { return document.body.classList.contains('pv-open'); }

  function openCart() {
    if (!cartEl) { return; }
    document.body.classList.add('cart-open', 'is-locked');
    cartEl.setAttribute('aria-hidden', 'false');
    if (backdrop) { backdrop.hidden = false; }
    cartEl.focus({ preventScroll: true });
  }

  function closeCart() {
    if (!cartEl) { return; }
    document.body.classList.remove('cart-open');
    if (!previewOpen()) { document.body.classList.remove('is-locked'); }
    cartEl.setAttribute('aria-hidden', 'true');
    if (backdrop) { backdrop.hidden = true; }
    var b = document.getElementById('cartBtn');
    if (b) { b.focus({ preventScroll: true }); }
  }

  /* ---------- order preview ---------- */

  var pvEl = document.getElementById('pv');
  var pvBackdrop = document.getElementById('pvBackdrop');

  function paintPreview() {
    var bubble = document.getElementById('pvBubble');
    if (bubble) { bubble.textContent = message(); }
  }

  function openPreview() {
    if (!keys().length) { return; }
    paintPreview();
    document.body.classList.add('pv-open', 'is-locked');
    if (pvEl) { pvEl.setAttribute('aria-hidden', 'false'); pvEl.focus({ preventScroll: true }); }
    if (pvBackdrop) { pvBackdrop.hidden = false; }
  }

  function closePreview() {
    document.body.classList.remove('pv-open');
    if (!cartOpen()) { document.body.classList.remove('is-locked'); }
    if (pvEl) { pvEl.setAttribute('aria-hidden', 'true'); }
    if (pvBackdrop) { pvBackdrop.hidden = true; }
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
      var iId = inc.getAttribute('data-inc');
      var iIt = catalog[iId];
      if (!iIt) { return; }
      var iKey = keyOf(iId, current(iIt).label);
      setQty(iKey, (state[iKey] || 0) + 1);
      return;
    }

    var dec = t.closest('[data-dec]');
    if (dec) {
      ev.preventDefault();
      var dId = dec.getAttribute('data-dec');
      var dIt = catalog[dId];
      if (!dIt) { return; }
      var dKey = keyOf(dId, current(dIt).label);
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

    if (t.closest('#cartPreview')) {
      ev.preventDefault();
      if (!t.closest('#cartPreview').disabled) { openPreview(); }
      return;
    }
    if (t.closest('#pvClose') || t.closest('#pvBackdrop')) { ev.preventDefault(); closePreview(); return; }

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

    if (t.closest('#pvCopy')) { ev.preventDefault(); copyMessage(t.closest('#pvCopy')); return; }
  });

  function copyMessage(btn) {
    var text = message();
    var done = function () {
      var old = btn.textContent;
      btn.textContent = 'اتنقلت ✓';
      window.setTimeout(function () { btn.textContent = old; }, 1800);
    };
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') { return; }
    if (previewOpen()) { closePreview(); }
    else if (cartOpen()) { closeCart(); }
  });

  paint();
})();
