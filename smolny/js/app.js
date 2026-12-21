/* =========================================================
   СМОЛЬНЫЙ — логика сайта
   Править этот файл не нужно: товары и ник Telegram
   находятся в js/products.js
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var money = function (n) { return n.toLocaleString('ru-RU') + ' ' + SHOP.currency; };
  var find = function (id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var productId = document.body.dataset.product;
  var root = productId ? '../../' : '';
  var local = location.protocol === 'file:';
  var home = root + (local ? 'index.html' : '');
  function productUrl(id) {
    return root + 'product/' + encodeURIComponent(id) + '/' + (local ? 'index.html' : '');
  }
  var tgUrl = 'https://t.me/' + SHOP.telegram;

  /* ---------- изображение товара с запасным вариантом ---------- */
  /* источник фото и цвета: выбранный цвет товара или сам товар */
  /* варианты товара: colors (цвета) или variants (комплектация, у каждой своя цена) */
  function opts(p) { return p.colors || p.variants || null; }
  function src(p, ci) { var o = opts(p); return o && o[ci || 0] ? o[ci || 0] : p; }
  function colorIdx(p, name) {
    var o = opts(p);
    if (!o) return 0;
    for (var i = 0; i < o.length; i++) if (o[i].name === name) return i;
    return 0;
  }
  function unit(p, name) { var o = opts(p); return o && name ? (o[colorIdx(p, name)].price || p.price) : p.price; }
  function priceText(p) {
    return money(p.price);
  }
  function visual(p, idx, ci) {
    idx = idx || 0;
    var s = src(p, ci), f = s.fabric || p.fabric;
    if (s.photos && s.photos[idx]) {
      return '<img src="' + esc(root + s.photos[idx]) + '" alt="' + esc(p.name + (opts(p) ? ', ' + s.name : '')) + '" loading="lazy" ' +
        'data-fb="' + esc(f[0]) + '|' + esc(f[1]) + '">';
    }
    return fabric(f, idx);
  }
  function fabric(f, idx) {
    var a = [155, 35, 105, 200][(idx || 0) % 4];
    return '<div class="fabric" style="background:linear-gradient(' + a + 'deg,' + f[0] + ',' + f[1] + ' 78%)"></div>' +
      '<div class="fabric__mark"><img src="' + root + 'assets/crest-gold.png" alt=""></div>';
  }
  /* если фото не загрузилось — подставляем фактуру */
  function hookImages(root) {
    $$('img[data-fb]', root).forEach(function (img) {
      img.onerror = function () {
        var c = img.getAttribute('data-fb').split('|');
        var wrap = img.parentNode;
        wrap.innerHTML = '<div class="fabric" style="background:linear-gradient(155deg,' + c[0] + ',' + c[1] + ' 78%)"></div>' +
          '<div class="fabric__mark"><img src="' + root + 'assets/crest-gold.png" alt=""></div>';
      };
    });
  }

  /* =======================================================
     КАТАЛОГ
     ======================================================= */
  var cats = ['Всё'];
  PRODUCTS.forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
  var activeCat = 'Всё';

  function drawFilters() {
    $('#filters').innerHTML = cats.map(function (c) {
      return '<button class="chip' + (c === activeCat ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
  }

  function dots(p) {
    if (!p.colors || p.colors.length < 2) return '';
    return '<span class="dots" title="' + esc(p.colors.map(function (c) { return c.name; }).join(', ')) + '">' +
      p.colors.map(function (c) { return '<i style="background:' + esc(c.hex) + '"></i>'; }).join('') + '</span>';
  }

  function drawGrid() {
    var list = PRODUCTS.filter(function (p) { return activeCat === 'Всё' || p.cat === activeCat; });
    $('#empty').hidden = list.length > 0;
    $('#empty').textContent = PRODUCTS.length
      ? 'В этой категории пока пусто. Выберите другую.'
      : 'Коллекция скоро появится. Напишите нам в Telegram — расскажем о новинках первыми.';
    $('#filters').hidden = PRODUCTS.length < 2;
    $('#grid').innerHTML = list.map(function (p, i) {
      return '<a class="card" href="' + productUrl(p.id) + '" style="animation-delay:' + (i * 45) + 'ms">' +
        '<div class="card__frame">' + visual(p, 0) +
        '<span class="card__peek">Посмотреть вещь</span></div>' +
        '<div class="card__body"><div><div class="card__name">' + esc(p.name) + '</div>' +
        '<div class="card__cat">' + esc(p.cat) + dots(p) + '</div></div>' +
        '<div class="card__price">' + priceText(p) + '</div></div></a>';
    }).join('');
    hookImages($('#grid'));
  }

  if (!productId) $('#filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    activeCat = b.dataset.cat; drawFilters(); drawGrid();
  });

  /* переходы из подвала сразу в нужную категорию */
  $$('[data-jump]').forEach(function (a) {
    a.addEventListener('click', function () {
      activeCat = a.dataset.jump; drawFilters(); drawGrid();
    });
  });

  /* =======================================================
     КАРТОЧКА ТОВАРА
     ======================================================= */
  var current = null, size = null, qty = 1, ci = 0, sel = [];

  function drawProduct(p) {
    current = p; size = null; qty = 1; ci = 0; sel = [];
    var only = p.sizes.length === 1 && p.sizes[0].in && !(parts(p));
    if (only) { sel[0] = p.sizes[0].s; calcSize(); }

    $('#productBody').innerHTML =
      '<div class="gallery" id="gallery">' + galleryHtml(p) + '</div>' +
      '<div class="pd">' +
        '<div class="pd__cat">' + esc(p.cat) + '</div>' +
        '<h1 class="pd__name">' + esc(p.name) + '</h1>' +
        '<div class="pd__price" id="pdPrice">' + (p.variants ? money(p.variants[0].price) : money(p.price)) + '</div>' +
        '<p class="pd__desc">' + esc(p.desc) + '</p>' +

        (p.colors ? '<div class="label"><span>Цвет: <b id="colorName">' + esc(p.colors[0].name) + '</b></span></div>' +
        '<div class="swatches" id="swatches">' + p.colors.map(function (c, i) {
          return '<button class="swatch' + (i === 0 ? ' on' : '') + '" data-color="' + i + '" style="--sw:' + esc(c.hex) + '" ' +
            'aria-label="' + esc(c.name) + '" title="' + esc(c.name) + '"></button>';
        }).join('') + '</div>' : '') +

        (p.variants ? '<div class="label"><span>Комплектация: <b id="colorName">' + esc(p.variants[0].name) + '</b></span></div>' +
        '<div class="sizes" id="variants">' + p.variants.map(function (v, i) {
          return '<button class="size wide' + (i === 0 ? ' on' : '') + '" data-variant="' + i + '">' + esc(v.name) + '</button>';
        }).join('') + '</div>' : '') +

        '<div id="sizeBox">' + sizesHtml(p) + '</div>' +

        '<div class="label"><span>Количество</span></div>' +
        '<div class="qty"><button id="minus" aria-label="Убавить">−</button>' +
        '<span id="qtyNum">1</span><button id="plus" aria-label="Прибавить">+</button></div>' +

        '<div class="buy">' +
          '<button class="btn btn--fill" id="add">Добавить в корзину</button>' +
          '<a class="btn btn--ghost" href="' + tgUrl + '" target="_blank" rel="noopener">Спросить о вещи</a>' +
        '</div>' +
        '<p class="hint" id="hint"></p>' +

        '<div class="acc">' +
          acc('Состав и ткань', '<p>' + esc(p.comp) + '</p>', true) +
          acc('Характеристики', '<dl>' + Object.keys(p.spec).map(function (k) {
            return '<dt>' + esc(k) + '</dt><dd>' + esc(p.spec[k]) + '</dd>';
          }).join('') + '</dl>') +
          acc('Уход', '<p>' + esc(p.care) + '</p>') +
          acc('Доставка и возврат', '<p>По России бесплатно, 2–5 дней. 30 дней на возврат, если вещь не носили. Подгонка по фигуре бесплатно.</p>') +
        '</div>' +
      '</div>';

    var also = PRODUCTS.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 3);
    if (!also.length) also = PRODUCTS.filter(function (x) { return x.id !== p.id; }).slice(0, 3);
    $('#also').innerHTML = '<hr class="rule"><h2 class="h2">К этой вещи</h2><div class="grid">' +
      also.map(function (x) {
        return '<a class="card" href="' + productUrl(x.id) + '">' +
          '<div class="card__frame">' + visual(x, 0) + '<span class="card__peek">Посмотреть вещь</span></div>' +
          '<div class="card__body"><div><div class="card__name">' + esc(x.name) + '</div>' +
          '<div class="card__cat">' + esc(x.cat) + dots(x) + '</div></div>' +
          '<div class="card__price">' + priceText(x) + '</div></div></a>';
      }).join('') + '</div>';

    hookImages($('#productBody'));
    hookImages($('#also'));

    $('#sbName').textContent = p.name;
    $('#sbPrice').textContent = p.variants ? money(p.variants[0].price) : money(p.price);
    $('#stickybuy').classList.add('show');

    bind(p);
    sync();
  }

  function parts(p) { var o = opts(p); return o && o[ci] && o[ci].parts ? o[ci].parts : null; }

  function sizesHtml(p) {
    var pr = parts(p) || [null];
    return pr.map(function (name, gi) {
      return '<div class="label"><span>' + (name ? esc(name) + ' — размер' : 'Размер') + '</span>' +
        (gi === 0 ? '<button class="sizeLink">Размерная сетка</button>' : '') + '</div>' +
        '<div class="sizes" data-part="' + gi + '">' + p.sizes.map(function (s) {
          return '<button class="size' + (sel[gi] === s.s ? ' on' : '') + '" data-size="' + esc(s.s) + '"' +
            (s.in ? '' : ' disabled title="Нет в наличии"') + '>' + esc(s.s) + '</button>';
        }).join('') + '</div>';
    }).join('');
  }

  function calcSize() {
    var pr = parts(current);
    if (!pr) { size = sel[0] || null; return; }
    for (var i = 0; i < pr.length; i++) if (!sel[i]) { size = null; return; }
    size = pr.map(function (n, i) { return n.toLowerCase() + ' ' + sel[i]; }).join(', ');
  }

  function bindSizes() {
    $('#sizeBox').onclick = function (e) {
      var b = e.target.closest('.size'), l = e.target.closest('.sizeLink');
      if (l) return openSize();
      if (!b || b.disabled) return;
      var row = b.parentNode, gi = +row.dataset.part;
      sel[gi] = b.dataset.size;
      $$('.size', row).forEach(function (x) { x.classList.toggle('on', x === b); });
      calcSize(); sync();
    };
  }

  function galleryHtml(p) {
    var n = (src(p, ci).photos || []).length || 3;
    var t = '';
    for (var i = 0; i < n; i++) {
      t += '<button class="thumb' + (i === 0 ? ' on' : '') + '" data-shot="' + i + '" aria-label="Вид ' + (i + 1) + '">' + visual(p, i, ci) + '</button>';
    }
    return '<div class="gallery__main" id="shot">' + visual(p, 0, ci) + '</div><div class="thumbs">' + t + '</div>';
  }

  function bindGallery(p) {
    hookImages($('#gallery'));
    $$('.thumb').forEach(function (t) {
      t.onclick = function () {
        var i = +t.dataset.shot;
        $('#shot').innerHTML = visual(p, i, ci);
        hookImages($('#shot'));
        $$('.thumb').forEach(function (x) { x.classList.toggle('on', x === t); });
      };
    });
  }

  function acc(title, inner, open) {
    return '<div class="acc__item' + (open ? ' open' : '') + '">' +
      '<button class="acc__btn">' + title + '<i>+</i></button>' +
      '<div class="acc__panel"' + (open ? ' style="max-height:500px"' : '') + '>' + inner + '</div></div>';
  }

  function sync() {
    var ok = !!size;
    $('#add').disabled = !ok;
    $('#sbAdd').disabled = !ok;
    $('#hint').textContent = ok
      ? (opts(current) ? opts(current)[ci].name + ', размер ' : 'Размер ') + size + ' в наличии. Отправим в течение суток.'
      : (parts(current) && parts(current).length > 1 ? 'Выберите размер для пиджака и для брюк.' : 'Выберите размер.');
  }

  function bind(p) {
    bindSizes();
    $('#plus').onclick = function () { if (qty < 9) { qty++; $('#qtyNum').textContent = qty; } };
    $('#minus').onclick = function () { if (qty > 1) { qty--; $('#qtyNum').textContent = qty; } };
    $('#add').onclick = function () { add(p, size, qty, opts(p) ? opts(p)[ci].name : ''); };

    bindGallery(p);

    if (p.variants) {
      $('#variants').addEventListener('click', function (e) {
        var b = e.target.closest('[data-variant]'); if (!b) return;
        ci = +b.dataset.variant; sel = []; calcSize();
        $$('#variants .size').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('#colorName').textContent = p.variants[ci].name;
        $('#pdPrice').textContent = money(p.variants[ci].price);
        $('#sbPrice').textContent = money(p.variants[ci].price);
        $('#gallery').innerHTML = galleryHtml(p);
        bindGallery(p);
        $('#sizeBox').innerHTML = sizesHtml(p);
        sync();
      });
    }

    if (p.colors) {
      $('#swatches').addEventListener('click', function (e) {
        var b = e.target.closest('.swatch'); if (!b) return;
        ci = +b.dataset.color;
        $$('.swatch').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('#colorName').textContent = p.colors[ci].name;
        $('#gallery').innerHTML = galleryHtml(p);
        bindGallery(p);
        sync();
      });
    }

    $$('.acc__btn').forEach(function (b) {
      b.onclick = function () {
        var item = b.parentNode, panel = item.lastElementChild, open = item.classList.contains('open');
        item.classList.toggle('open', !open);
        panel.style.maxHeight = open ? 0 : panel.scrollHeight + 'px';
      };
    });
  }

  if (productId) $('#sbAdd').onclick = function () {
    if (current) add(current, size, qty, opts(current) ? opts(current)[ci].name : '');
  };

  // Старые ссылки из соцсетей и закладок.
  function legacyProduct() {
    var m = location.hash.match(/^#\/product\/([\w-]+)\/?(?:\?.*)?$/);
    if (!m || !find(m[1])) return;
    var target = new URL(productUrl(m[1]), location.href);
    target.search = location.search;
    location.replace(target.href);
  }
  window.addEventListener('hashchange', legacyProduct);

  /* =======================================================
     КОРЗИНА
     ======================================================= */
  var cart = [];
  function readCart() {
    var stored;
    try { stored = JSON.parse(localStorage.getItem('smolny_cart') || '[]'); } catch (e) { return; }
    cart = Array.isArray(stored) ? stored.filter(function (l) { return l && find(l.id); }) : [];
  }
  readCart();
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) { readCart(); drawCart(); }
  });
  window.addEventListener('storage', function (e) {
    if (e.key === 'smolny_cart') { readCart(); drawCart(); }
  });

  function save() {
    try { localStorage.setItem('smolny_cart', JSON.stringify(cart)); } catch (e) { }
  }

  function add(p, s, n, color) {
    if (!s) { toast('Выберите размер', 'Без размера не оформим'); return; }
    color = color || '';
    var key = p.id + '|' + color + '|' + s, line = null;
    cart.forEach(function (l) { if (l.key === key) line = l; });
    if (line) line.n = Math.min(9, line.n + n); else cart.push({ key: key, id: p.id, color: color, size: s, n: n });
    save(); drawCart(); bump();
    toast('В корзине', p.name + ' · ' + (color ? color + ' · ' : '') + s);
  }

  function drawCart() {
    var count = cart.reduce(function (a, l) { return a + l.n; }, 0);
    $$('#badge, #badge2').forEach(function (b) {
      b.textContent = count; b.classList.toggle('on', count > 0);
    });

    if (!cart.length) {
      $('#lines').innerHTML =
        '<div class="blank">' +
        '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="margin:0 auto;opacity:.5"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>' +
        '<p>Пока пусто. Начните с коллекции сезона.</p>' +
        '<button class="btn btn--ghost" id="goShop">Открыть коллекцию</button></div>';
      $('#foot').hidden = true;
      $('#goShop').onclick = function () { closeCart(); location.href = home + '#collection'; };
      return;
    }

    $('#lines').innerHTML = cart.map(function (l) {
      var p = find(l.id);
      return '<div class="line" data-key="' + esc(l.key) + '">' +
        '<div class="line__img">' + visual(p, 0, colorIdx(p, l.color)) + '</div>' +
        '<div><div class="line__name">' + esc(p.name) + '</div>' +
        '<div class="line__meta">' + (l.color ? esc(l.color) + ' · ' : '') + 'Размер: ' + esc(l.size) + '</div>' +
        '<div class="line__ctrl">' +
        '<button data-act="minus" aria-label="Убавить">−</button>' +
        '<span>' + l.n + '</span>' +
        '<button data-act="plus" aria-label="Прибавить">+</button></div></div>' +
        '<div class="line__right"><div class="line__price">' + money(unit(p, l.color) * l.n) + '</div>' +
        '<button class="line__del" data-act="del">Убрать</button></div></div>';
    }).join('');
    hookImages($('#lines'));

    $('#total').textContent = money(cart.reduce(function (a, l) { return a + unit(find(l.id), l.color) * l.n; }, 0));
    $('#foot').hidden = false;
  }

  $('#lines').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var key = b.closest('.line').dataset.key, i = -1;
    cart.forEach(function (l, j) { if (l.key === key) i = j; });
    if (i < 0) return;
    var act = b.dataset.act;
    if (act === 'plus' && cart[i].n < 9) cart[i].n++;
    else if (act === 'minus') { cart[i].n--; if (cart[i].n < 1) cart.splice(i, 1); }
    else if (act === 'del') cart.splice(i, 1);
    save(); drawCart();
  });

  function bump() {
    $$('#badge, #badge2').forEach(function (b) {
      b.style.transform = 'scale(1.35)';
      setTimeout(function () { b.style.transform = ''; }, 200);
    });
  }

  function openCart() {
    $('#drawer').classList.add('open'); $('#scrim').classList.add('open');
    document.body.classList.add('locked'); $('#cartClose').focus();
  }
  function closeCart() {
    $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open');
    if (!productId) document.body.classList.remove('locked');
  }
  if ($('#cartBtn')) $('#cartBtn').onclick = openCart;
  if ($('#cartBtn2')) $('#cartBtn2').onclick = openCart;
  $('#cartClose').onclick = closeCart;
  $('#scrim').onclick = closeCart;

  /* =======================================================
     ЗАКАЗ В TELEGRAM
     ======================================================= */
  function orderText() {
    var lines = ['Здравствуйте! Хочу заказать:', ''];
    var total = 0;
    cart.forEach(function (l, i) {
      var p = find(l.id), sum = unit(p, l.color) * l.n;
      total += sum;
      lines.push((i + 1) + '. ' + p.name + (l.color ? ' — ' + l.color : '') + ' — размер: ' + l.size + ', ' + l.n + ' шт. — ' + money(sum));
    });
    lines.push('', 'Итого: ' + money(total), '', 'Имя:', 'Город и адрес доставки:', 'Телефон:');
    return lines.join('\n');
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(fallback);
    }
    return fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta);
    }
  }

  $('#checkout').onclick = function () {
    if (!cart.length) return;
    var text = orderText();
    $('#orderText').textContent = text;
    copy(text);
    closeCart();
    $('#orderModal').classList.add('open');
    document.body.classList.add('locked');
    var first = $('#orderModal .contact'); if (first) first.focus();
  };
  $('#orderCopy').onclick = function () {
    copy($('#orderText').textContent);
    toast('Скопировано', 'Вставьте сообщение в чат');
  };
  function closeOrder() {
    $('#orderModal').classList.remove('open');
    if (!productId) document.body.classList.remove('locked');
  }
  $('#orderClose').onclick = closeOrder;
  $('#orderModal').addEventListener('click', function (e) { if (e.target === this) closeOrder(); });

  /* ссылки «написать в Telegram» */
  var ICONS = {
    tg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 12.8l-4.8-1.5c-1-.3-1-1 .2-1.5l18.8-7.2c.9-.3 1.6.2 1.4 1.7z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".8" fill="currentColor"/></svg>',
    mx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3.5c-4.7 0-8.5 3.4-8.5 7.6 0 2.4 1.2 4.5 3.2 5.9L6 20.5l3.6-1.8c.8.2 1.6.3 2.4.3 4.7 0 8.5-3.4 8.5-7.6S16.7 3.5 12 3.5z"/></svg>'
  };
  var CONTACTS = [
    { name: 'Telegram', note: '@' + SHOP.telegram, url: tgUrl, icon: ICONS.tg },
    { name: 'Instagram', note: '@smolnyru', url: SHOP.instagram, icon: ICONS.ig },
    { name: 'Max', note: 'Написать в Max', url: SHOP.max, icon: ICONS.mx }
  ];
  $$('[data-contacts]').forEach(function (box) {
    box.innerHTML = CONTACTS.map(function (c) {
      return '<a class="contact" href="' + esc(c.url) + '" target="_blank" rel="noopener">' +
        '<span class="contact__ic">' + c.icon + '</span>' +
        '<span class="contact__tx"><b>' + esc(c.name) + '</b><small>' + esc(c.note) + '</small></span>' +
        '<span class="contact__go" aria-hidden="true">→</span></a>';
    }).join('');
  });
  $$('[data-tg]').forEach(function (a) { a.href = tgUrl; a.target = '_blank'; a.rel = 'noopener'; });

  /* =======================================================
     РАЗМЕРНАЯ СЕТКА
     ======================================================= */
  function openSize() { $('#sizeModal').classList.add('open'); document.body.classList.add('locked'); $('#sizeClose').focus(); }
  function closeSize() {
    $('#sizeModal').classList.remove('open');
    if (!productId && !$('#drawer').classList.contains('open')) document.body.classList.remove('locked');
  }
  $('#sizeClose').onclick = closeSize;
  if ($('#sizeOpen')) $('#sizeOpen').onclick = openSize;
  if ($('#sizeOpen2')) $('#sizeOpen2').onclick = openSize;
  $('#sizeModal').addEventListener('click', function (e) { if (e.target === this) closeSize(); });

  /* =======================================================
     ТЕМА
     ======================================================= */
  var dark = true;
  try { if (localStorage.getItem('smolny_theme') === 'light') dark = false; } catch (e) { }
  applyTheme();

  function applyTheme() {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#0A1330' : '#F3EDE2');
    var b = $('#themeBtn');
    if (!b) return;
    b.setAttribute('aria-label', dark ? 'Светлая тема' : 'Тёмная тема');
    b.title = dark ? 'Светлая тема' : 'Тёмная тема';
    $('#themeIcon').innerHTML = dark
      ? '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
      : '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M19.1 4.9l-1.9 1.9M6.8 17.2l-1.9 1.9"/>';
  }
  if ($('#themeBtn')) $('#themeBtn').onclick = function () {
    dark = !dark; applyTheme();
    try { localStorage.setItem('smolny_theme', dark ? 'dark' : 'light'); } catch (e) { }
  };

  /* =======================================================
     МЕНЮ, УВЕДОМЛЕНИЕ, КЛАВИАТУРА
     ======================================================= */
  if ($('#burger')) $('#burger').onclick = function () {
    var open = $('#nav').classList.toggle('open');
    this.setAttribute('aria-expanded', open);
  };
  $$('#nav a').forEach(function (a) {
    a.onclick = function () { $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', false); };
  });

  var timer;
  function toast(title, text) {
    var t = $('#toast');
    t.innerHTML = '<b>' + esc(title) + '</b><span>' + esc(text) + '</span>';
    t.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#orderModal').classList.contains('open')) return closeOrder();
    if ($('#sizeModal').classList.contains('open')) return closeSize();
    if ($('#drawer').classList.contains('open')) return closeCart();
    if (productId) $('#back').click();
  });

  /* битая картинка не должна рисовать рамку-заглушку браузера */
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && !t.hasAttribute('data-fb')) t.style.visibility = 'hidden';
  }, true);

  legacyProduct();
  if (productId) {
    var item = find(productId);
    if (item) drawProduct(item);
    else location.replace(home + '#collection');
    if (local) $('#back').href = home + '#collection';
  } else {
    $('#year').textContent = new Date().getFullYear();
    drawFilters();
    drawGrid();
  }
  drawCart();
})();
