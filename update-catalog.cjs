// Из корня репозитория после изменения каталога: node update-catalog.cjs
// Для готовой версии на хостинге Node.js не нужен.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, 'smolny');
const origin = 'https://smolnyvtk.vercel.app';
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const out = new Map();
const {SHOP, PRODUCTS} = vm.runInNewContext(read('js/products.js') + '\n;({SHOP,PRODUCTS})', {}, {timeout: 1000});
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"','&quot;');
const productPath = p => 'product/' + p.id + '/';
const url = p => origin + '/' + (p ? productPath(p) : '');
const money = n => n.toLocaleString('ru-RU') + ' ' + SHOP.currency;
const photos = p => (p.variants || p.colors || [p])[0].photos || [];
const ids = new Set();
if (SHOP.currency !== '₽') throw Error('Проверьте валюту Offer перед публикацией');
for (const p of PRODUCTS) {
  if (!/^[a-z0-9_-]+$/.test(p.id) || ids.has(p.id)) throw Error('Проверьте id: '+p.id);
  ids.add(p.id);
  if (!p.name || !(p.price > 0) || !Array.isArray(p.sizes)) throw Error(p.id);
  for (const opt of p.variants || p.colors || [p]) {
    for (const file of opt.photos || []) {
      if (!file.startsWith('assets/') || !fs.existsSync(path.join(dir,file))) throw Error('Нет фото '+file);
    }
  }
}

function insert(html, tag, body) {
  const start = '<!-- ' + tag + ':begin -->', stop = '<!-- ' + tag + ':end -->';
  const a = html.indexOf(start), b = html.indexOf(stop);
  if (a < 0 || b <= a) throw Error('Нет меток '+tag);
  return html.slice(0,a + start.length) + '\n' + body + '\n' + html.slice(b);
}
function head(p) {
  const title = p ? p.name + (p.name.includes('Смольный') ? '' : ' — Смольный') :
    'Смольный — мужские костюмы и трикотажные поло';
  const description = p ? [p.name + '.', 'Состав — ' + (p.spec['Состав'] || p.comp.split('.')[0]) + '.', 'Цена ' + money(p.price) + '.',
      p.variants ? 'Пиджак и брюки можно заказать отдельно.' : 'Размеры ' + p.sizes.map(s=>s.s).join(', ') + '.',
      'Бесплатная доставка по России.'].join(' ') :
    'Коллекция мужской одежды «Смольный». Трикотажные поло с длинным рукавом и шерстяные костюмы. Выбор размера и бесплатная доставка по России.';
  const image = p && photos(p).length ? photos(p)[0] : 'assets/logo-gold.png';
  const ld = p ? {
    '@context':'https://schema.org','@type':'Product', name:p.name, url:url(p),
    brand:{'@type':'Brand',name:'Смольный'}, category:p.cat, description:p.desc,
    image:photos(p).map(f=>url()+f), color:p.spec['Цвет'], material:p.spec['Состав'],
    offers:{'@type':'Offer', url:url(p), priceCurrency:'RUB',price:p.price,
      availability:'https://schema.org/'+(p.sizes.some(s=>s.in)?'InStock':'OutOfStock')}
  } : {
    '@context':'https://schema.org','@type':'WebSite',name:'Смольный',url:url(),inLanguage:'ru'
  };
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url(p)}">
<meta property="og:locale" content="ru_RU">
<meta property="og:type" content="${p ? 'product' : 'website'}">
<meta property="og:site_name" content="Смольный">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(p)}">
<meta property="og:image" content="${esc(url() + image)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>`;
}
function card(p,prefix='') {
  return `<a class="card" href="${prefix}${productPath(p)}">
  <div class="card__frame"><img src="${esc(prefix+(photos(p)[0] || 'assets/crest-gold.png'))}" alt="${esc(p.name)}" loading="lazy"><span class="card__peek">Посмотреть вещь</span></div>
  <div class="card__body"><div><div class="card__name">${esc(p.name)}</div><div class="card__cat">${esc(p.cat)}</div></div>
  <div class="card__price">${money(p.price)}</div></div>
</a>`;
}
const main = insert(insert(read('index.html'),'SEO',head()),'GRID',PRODUCTS.map(p=>card(p)).join('\n'));
out.set('index.html',main);
const headEnd = main.indexOf('<body>'), common = main.indexOf('<div class="scrim"');
if (headEnd < 0 || common < headEnd) throw Error('Проверьте структуру index.html');
const header = main.slice(0,headEnd).replaceAll('href="assets/', 'href="../../assets/').replaceAll('href="css/', 'href="../../css/');
const dialogs = main.slice(common).replaceAll('src="js/', 'src="../../js/');
for (const p of PRODUCTS) {
  const others = PRODUCTS.filter(x=>x.id!==p.id);
  const related = others.filter(x=>x.cat===p.cat);
  const links = (related.length ? related : others).slice(0,3).map(x=>card(x,'../../')).join('\n');
  out.set(productPath(p)+'index.html',`${insert(header,'SEO',head(p))}<body data-product="${p.id}" class="locked">
<!-- Сгенерировано update-catalog.cjs -->
<main class="product open" id="product">
  <div class="product__bar">
    <a class="back" id="back" href="../../#collection">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M15 5l-7 7 7 7"/></svg>
      <span>В коллекцию</span>
    </a>
    <img src="../../assets/crest-gold.png" alt="Смольный" class="only-dark" width="22" height="26">
    <img src="../../assets/crest-dark.png" alt="Смольный" class="only-light" width="22" height="26">
    <button class="icon icon--cart" id="cartBtn2" aria-label="Корзина">
      <svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>
      <em class="badge" id="badge2">0</em>
    </button>
  </div>
  <div class="product__grid" id="productBody">
    <div class="gallery"><div class="gallery__main"><img src="../../${esc(photos(p)[0] || 'assets/crest-gold.png')}" alt="${esc(p.name)}"></div></div>
    <div class="pd">
      <div class="pd__cat">${esc(p.cat)}</div>
      <h1 class="pd__name">${esc(p.name)}</h1>
      <div class="pd__price">${money(p.price)}</div>
      <p class="pd__desc">${esc(p.desc)}</p>
      <p>${esc(p.comp)}</p>
      <p>Размеры в наличии — ${esc(p.sizes.filter(s=>s.in).map(s=>s.s).join(', ') || 'нет')}</p>
      <p>${esc(p.care)}</p>
      <a class="btn btn--ghost" href="https://t.me/${encodeURIComponent(SHOP.telegram)}">Спросить о вещи</a>
    </div>
  </div>
  <div class="also" id="also">${links ? '<hr class="rule"><h2 class="h2">К этой вещи</h2><div class="grid">'+links+'</div>' : ''}</div>
  <div class="stickybuy" id="stickybuy">
    <div><div class="stickybuy__name" id="sbName"></div><div class="stickybuy__price" id="sbPrice"></div></div>
    <button class="btn btn--fill" id="sbAdd">В корзину</button>
  </div>
</main>
${dialogs}`);
}
out.set('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: '+url()+'sitemap.xml\n');
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[null,...PRODUCTS].map(p=>'  <url><loc>'+url(p)+'</loc></url>').join('\n')}
</urlset>
`);
for (const [file,body] of out) {
  const dest = path.join(dir,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest, body);
}
if (fs.existsSync(path.join(dir,'product'))) for (const entry of fs.readdirSync(path.join(dir,'product'),{withFileTypes:true})) {
  if (entry.isDirectory() && !ids.has(entry.name)) console.warn('Проверьте старую папку smolny/product/'+entry.name);
}
console.log('Готово. Товаров в каталоге:', PRODUCTS.length);

