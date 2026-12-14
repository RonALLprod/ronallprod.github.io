import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const S = new Function('window', fs.readFileSync(R + '/config/site-config.js', 'utf8') + ';return window.SITE')({});
const cat = JSON.parse(fs.readFileSync(R + '/data/catalog.json', 'utf8'));
const BUILD = 'V100.0';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const live = cat.beats.filter(b => b.visibility === 'public' && b.active !== false);

fs.writeFileSync(R + '/data/beats.public.json', JSON.stringify({ beats: live }));
const bd = R + '/beats';
fs.mkdirSync(bd, { recursive: true });
for (const d of fs.readdirSync(bd)) {
  if (!live.some(b => b.slug === d)) fs.rmSync(path.join(bd, d), { recursive: true, force: true });
}

const jpg = p => { const j = p.replace(/\.webp$/, '.jpg'); return fs.existsSync(R + '/' + j) ? j : p; };
const slugOf = b => b.slug || b.id;
const price = b => b.prices?.basic ?? S.licenses.basic.price;
const styleOf = b => [b.type, b.genre].filter(Boolean).join(' · ') || 'Instrumental';
const specs = b => [b.bpm && b.bpm + ' BPM', b.key].filter(Boolean).join(' · ');
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const nameOf = b => /type beat/i.test(b.type) ? `${b.name} | ${b.type}` : `${b.name} | Beat ${b.genre || b.type || 'instrumental'}`;
const card = b => `<a class="c" href="${S.url}/beats/${slugOf(b)}/"><img src="${S.url}/${b.thumb}" alt="Portada del beat ${esc(b.name)}" width="640" height="640" loading="lazy"><b>${esc(b.name)}</b><span>${esc(styleOf(b))}</span></a>`;
const CSS = `@font-face{font-family:K;src:url(${S.url}/assets/fonts/kosmos.woff2) format("woff2");font-display:swap}
*{box-sizing:border-box}body{margin:0;background:#07060a;color:#f4f1f8;font:16px/1.6 system-ui,sans-serif;overflow-x:hidden}a{color:inherit}
.bg{position:fixed;inset:-60px;z-index:-1;background:center/cover;filter:blur(60px) saturate(1.7) brightness(.3)}
main,header{max-width:1040px;margin:auto;padding:20px}header{display:flex;justify-content:space-between;gap:16px}header a{text-decoration:none;font-weight:700}
h1{font:clamp(2.6rem,9vw,6rem)/.95 K,Impact,sans-serif;margin:0 0 16px;overflow-wrap:anywhere}h2{margin:56px 0 16px}
.hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:40px;align-items:center}img{max-width:100%;height:auto;display:block;border-radius:6px}
.hero img{box-shadow:0 30px 90px #000c}.btn{display:inline-block;padding:16px 30px;background:#fff;color:#000;border-radius:99px;font-weight:800;text-decoration:none;margin:8px 8px 0 0}.btn.o{background:none;color:#fff;border:1px solid #fff8}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px}.c{text-decoration:none}.c b,.c span{display:block}.c span,small{color:#bdb6c9}
li{margin:4px 0}a:focus-visible{outline:3px solid #fff;outline-offset:3px}`;
const page = ({ title, desc, url, img, type, data, body }) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large"><meta name="theme-color" content="#07060a"><link rel="icon" href="${S.url}/favicon.png">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(S.brand.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${img}">
<style>${CSS}</style>${data.map(ld).join('')}</head><body><div class="bg" style="background-image:url('${img}')"></div>
<header><a href="${S.url}/">${esc(S.brand.name)}</a><a href="${S.url}/beats/">Todos los beats</a></header><main>${body}</main></body></html>`;

for (const b of live) {
  const url = `${S.url}/beats/${slugOf(b)}/`, img = `${S.url}/${jpg(b.cover)}`, buy = `${S.url}/?beat=${encodeURIComponent(slugOf(b))}`;
  const desc = `Escucha ${b.name}, ${styleOf(b)}${specs(b) ? ' a ' + specs(b) : ''} de ${S.brand.name}. Beat con licencias desde ${S.currency} ${price(b)}.`;
  const others = live.filter(x => x !== b).slice(0, 8);
  const lic = (b.licenses || []).map(k => `<li><b>${S.licenses[k]?.name || k}</b>: ${S.currency} ${b.prices?.[k] ?? S.licenses[k]?.price} (${(S.licenses[k]?.formats || []).join(', ')})</li>`).join('');
  const prices = (b.licenses || []).map(k => b.prices?.[k] ?? S.licenses[k]?.price).filter(Number.isFinite);
  const dir = path.join(bd, slugOf(b));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    title: `${nameOf(b)} - ${S.brand.name}`, desc, url, img, type: 'music.song',
    data: [
      { '@context': 'https://schema.org', '@type': 'MusicRecording', name: b.name, url, image: img, genre: b.genre || undefined, duration: `PT${Math.round(b.duration)}S`, datePublished: b.created, byArtist: { '@type': 'MusicGroup', name: S.brand.name, url: S.url + '/' } },
      { '@context': 'https://schema.org', '@type': 'Product', name: `Beat ${b.name}`, image: img, description: desc, brand: { '@type': 'Brand', name: S.brand.name }, offers: { '@type': 'AggregateOffer', priceCurrency: S.currency, lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Inicio', S.url + '/'], ['Beats', S.url + '/beats/'], [b.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }],
    body: `<div class="hero"><img src="${S.url}/${b.cover}" alt="Portada del beat ${esc(b.name)}, ${esc(styleOf(b))}" width="1200" height="1200" fetchpriority="high"><div><h1>${esc(b.name)}</h1><p>${esc(styleOf(b))}${specs(b) ? '<br>' + esc(specs(b)) : ''}</p><a class="btn" href="${buy}">Escuchar el beat</a><a class="btn o" href="${buy}#comprar">Comprar licencia</a></div></div>
<h2>Licencias de ${esc(b.name)}</h2><ul>${lic}</ul><h2>Más beats</h2><div class="g">${others.map(card).join('')}</div>`
  }));
}

const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: live.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, url: `${S.url}/beats/${slugOf(b)}/` })) };
const styles = [...new Set(live.flatMap(b => [b.type, b.genre]).filter(Boolean))].join(', ');
fs.writeFileSync(bd + '/index.html', page({
  title: `Beats e instrumentales: ${styles} | ${S.brand.name}`, desc: `Catálogo de beats de ${S.brand.name}: ${styles}. Escucha y compra tu licencia.`,
  url: S.url + '/beats/', img: S.url + '/og.jpg', type: 'website', data: [list],
  body: `<h1>Beats</h1><p>Instrumentales de ${esc(S.brand.name)}: ${esc(styles)}. Elige uno para escucharlo.</p><div class="g">${live.map(card).join('')}</div>`
}));

const HT = `${S.brand.name} | Beats e instrumentales: Trap, Detroit y Type Beats`;
const HD = `Beats de ${S.brand.name}: trap latino, Detroit trap y YN Jay type beats. Escucha y compra tu licencia online.`;
let home = fs.readFileSync(R + '/index.html', 'utf8')
  .replace(/<title>.*?<\/title>/, `<title>${esc(HT)}</title>`)
  .replace(/(<meta (?:name|property)="(?:og:|twitter:)?title" content=")[^"]*/g, `$1${esc(HT)}`)
  .replace(/(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*/g, `$1${esc(HD)}`)
  .replace(/<script type="application\/ld\+json">\{"@context": ?"https:\/\/schema.org", ?"@type": ?"ItemList".*?<\/script>/, ld(list));
const block = `<!--seo--><div class="wrap"><h2 class="sec-h">Beats e instrumentales de ${esc(S.brand.name)}</h2><p>${live.map(b => `<a style="color:inherit;display:inline-block;margin:0 16px 8px 0" href="beats/${slugOf(b)}/">${esc(b.name)}, ${esc(styleOf(b))}</a>`).join('')}<a style="color:inherit" href="beats/">Ver todos los beats</a></p></div><!--/seo-->`;
home = home.includes('<!--seo-->') ? home.replace(/<!--seo-->.*?<!--\/seo-->/s, () => block)
  : home.replace('<div class="marq" id="marq"', () => block + '\n  <div class="marq" id="marq"');
fs.writeFileSync(R + '/index.html', home);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(R + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n<url><loc>${S.url}/</loc><lastmod>${today}</lastmod></url>\n<url><loc>${S.url}/beats/</loc><lastmod>${today}</lastmod></url>\n${live.map(b => `<url><loc>${S.url}/beats/${slugOf(b)}/</loc><lastmod>${b.created || today}</lastmod><image:image><image:loc>${S.url}/${jpg(b.cover)}</image:loc></image:image></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(R + '/robots.txt', `User-agent: *\nAllow: /\nDisallow: /private.html\nDisallow: /panel.html\nSitemap: ${S.url}/sitemap.xml\n`);
console.log(`OK · ${live.length} beat(s) con página propia:`, live.map(b => `${S.url}/beats/${b.slug}/`).join('\n  '));
