import fs from "node:fs";
import path from "node:path";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const slugify = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function extractBalanced(source, marker, opening, closing) {
  const markerAt = source.indexOf(marker);
  if (markerAt < 0) throw new Error("No aparece " + marker + " en private.html");
  const start = source.indexOf(opening, markerAt + marker.length);
  if (start < 0) throw new Error("No se encontró " + opening + " en " + marker);
  let depth = 0, quote = null, escaped = false, lineComment = false, blockComment = false;
  for (let i = start; i < source.length; i++) {
    const c = source[i], n = source[i + 1];
    if (lineComment) { if (c === "\n") lineComment = false; continue; }
    if (blockComment) { if (c === "*" && n === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "/" && n === "/") { lineComment = true; i++; continue; }
    if (c === "/" && n === "*") { blockComment = true; i++; continue; }
    if (c === '"' || c === "'" || c === "\`") { quote = c; continue; }
    if (c === opening) depth++;
    else if (c === closing) { depth--; if (depth === 0) return source.slice(start, i + 1); }
  }
  throw new Error("Literal sin cerrar: " + marker);
}

function extractObjects(arraySource) {
  const out = [];
  let depth = 0, quote = null, escaped = false, start = -1;
  for (let i = 0; i < arraySource.length; i++) {
    const c = arraySource[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "\`") { quote = c; continue; }
    if (c === "{") { if (depth === 0) start = i; depth++; }
    else if (c === "}") { depth--; if (depth === 0 && start >= 0) { out.push(arraySource.slice(start, i + 1)); start = -1; } }
  }
  return out;
}

function readStringProp(source, property) {
  const match = source.match(new RegExp("\\\\b" + property + "\\\\s*:\\\\s*(\\"(?:\\\\\\\\.|[^\\"\\\\\\\\])*\\")"));
  return match ? JSON.parse(match[1]) : null;
}

function buildPrivateSharePages(root, site) {
  const privateHtml = fs.readFileSync(path.join(root, "private.html"), "utf8");
  const images = JSON.parse(extractBalanced(privateHtml, "const _0xc229af", "[", "]"));
  const posters = JSON.parse(extractBalanced(privateHtml, "const _0x9f3eae", "[", "]"));
  const source = extractBalanced(privateHtml, "const _0x29200c", "[", "]");
  const bpmSource = extractBalanced(privateHtml, "const _0xcfde69", "{", "}");
  const bpmMap = new Map();
  const bpmPattern = /(?:^|[,\\s{])(?:"([^"]+)"|([a-z0-9-]+))\\s*:\\s*\\{\\s*bpm:\\s*(\\d+)\\s*,\\s*key:\\s*("(?:\\\\.|[^"\\\\])*")\\s*\\}/g;
  for (const m of bpmSource.matchAll(bpmPattern)) bpmMap.set(m[1] || m[2], {bpm:Number(m[3]),key:JSON.parse(m[4])});

  const records = extractObjects(source).map(obj => {
    const name = readStringProp(obj, "n");
    if (!name) return null;
    const imgRef = obj.match(/\\bimg\\s*:\\s*_0x(c229af|9f3eae)\\[(\\d+)\\]/);
    const image = imgRef ? (imgRef[1] === "c229af" ? images : posters)[Number(imgRef[2])] : readStringProp(obj, "img");
    if (!image) throw new Error("No se pudo resolver la portada de " + name);
    const slug = slugify(name);
    return {name,slug,category:readStringProp(obj,"g")||"beat",duration:readStringProp(obj,"d")||"",image,...(bpmMap.get(slug)||{})};
  }).filter(Boolean);

  if (!records.length) throw new Error("No se encontraron beats privados para generar sus previews.");
  const base = String(site.url || "https://ronallprod.github.io").replace(/\\/+$/, "");
  const brand = String(site.brand && site.brand.name || "RONALL PROD");
  const output = path.join(root, "private-beats");
  fs.mkdirSync(output, {recursive:true});
  const keep = new Set();

  for (const beat of records) {
    if (!beat.slug || keep.has(beat.slug)) throw new Error("Slug vacío o duplicado: " + beat.slug);
    keep.add(beat.slug);
    const originalPath = beat.image.split("?")[0].replace(/^\\/+/, "");
    const jpgPath = originalPath.replace(/\\.webp$/i, ".jpg");
    const coverPath = fs.existsSync(path.join(root,jpgPath)) ? jpgPath : originalPath;
    const imageFile = path.join(root,coverPath);
    if (!fs.existsSync(imageFile)) throw new Error("No existe portada: " + coverPath);
    if (!/\\.jpe?g$/i.test(coverPath)) throw new Error("Falta JPG para preview de WhatsApp: " + beat.name);
    if (fs.statSync(imageFile).size > 600000) throw new Error("Portada superior a 600 KB: " + coverPath);

    const shareUrl = base + "/private-beats/" + beat.slug + "/";
    const targetUrl = base + "/private.html#" + beat.slug;
    const kind = beat.category === "trap" ? "Trap" : "Beat";
    const details = [kind,beat.bpm ? beat.bpm + " BPM" : "",beat.key || "",beat.duration || ""].filter(Boolean);
    const description = "Beat privado de " + brand + " · " + details.join(" · ") + ". Abre el catálogo privado para escuchar el preview y solicitarlo.";
    const title = beat.name + " · Beat privado | " + brand;
    const imageUrl = base + "/" + coverPath;
    const seconds = beat.duration.split(":").reduce((sum,part) => sum*60 + Number(part || 0),0);
    const isoDuration = seconds ? "PT" + Math.floor(seconds/60) + "M" + Math.round(seconds%60) + "S" : "";
    const jsonLd = {"@context":"https://schema.org","@type":"MusicRecording",name:beat.name,url:shareUrl,image:imageUrl,genre:kind,byArtist:{"@type":"MusicGroup",name:brand},...(isoDuration?{duration:isoDuration}:{}),description};
    const page = [
      "<!doctype html>",
      '<html lang="es">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<title>" + escapeHtml(title) + "</title>",
      '<meta name="description" content="' + escapeHtml(description) + '">',
      '<meta name="robots" content="noindex,nofollow">',
      '<link rel="canonical" href="' + shareUrl + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="' + escapeHtml(brand) + '">',
      '<meta property="og:locale" content="es_CO">',
      '<meta property="og:url" content="' + shareUrl + '">',
      '<meta property="og:title" content="' + escapeHtml(title) + '">',
      '<meta property="og:description" content="' + escapeHtml(description) + '">',
      '<meta property="og:image" content="' + imageUrl + '">',
      '<meta property="og:image:secure_url" content="' + imageUrl + '">',
      '<meta property="og:image:type" content="image/jpeg">',
      '<meta property="og:image:alt" content="Portada de ' + escapeHtml(beat.name) + ' · ' + escapeHtml(brand) + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + escapeHtml(title) + '">',
      '<meta name="twitter:description" content="' + escapeHtml(description) + '">',
      '<meta name="twitter:image" content="' + imageUrl + '">',
      '<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/</g, "\\\\u003c") + '</script>',
      '<style>:root{color-scheme:dark;background:#050505;color:#f4f1ed;font-family:Arial,Helvetica,sans-serif}*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:28px;background:radial-gradient(ellipse at 50% 5%,#24201b 0,transparent 52%),#050505}main{width:min(100%,390px);text-align:center}img{display:block;width:min(100%,340px);aspect-ratio:720/896;object-fit:cover;margin:0 auto 24px;border-radius:15px;box-shadow:0 18px 70px #000}small{letter-spacing:.2em;font-size:10px;color:#aaa;text-transform:uppercase}h1{font-size:clamp(26px,7vw,38px);line-height:1;margin:12px 0;text-transform:uppercase}p{color:#b6b3af;line-height:1.55;font-size:14px}a{display:inline-block;margin-top:12px;padding:13px 20px;border:1px solid #777;border-radius:999px;color:#fff;text-decoration:none;font-size:13px}</style>',
      '<script>(function(){var target=' + JSON.stringify(targetUrl) + ';var ua=navigator.userAgent||"";var bot=/WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Discordbot|Slackbot|LinkedInBot/i.test(ua);if(!bot)window.location.replace(target)})();</script>',
      "</head>",
      "<body><main><img src=\"" + imageUrl + "\" alt=\"Portada de " + escapeHtml(beat.name) + "\" width=\"720\" height=\"896\"><small>" + escapeHtml(brand) + " · CATÁLOGO PRIVADO</small><h1>" + escapeHtml(beat.name) + "</h1><p>" + escapeHtml(description) + '</p><a href="' + targetUrl + '">Abrir beat en el catálogo privado</a></main></body>',
      "</html>"
    ].join("\\n");
    fs.mkdirSync(path.join(output,beat.slug),{recursive:true});
    fs.writeFileSync(path.join(output,beat.slug,"index.html"),page,"utf8");
  }
  for (const entry of fs.readdirSync(output,{withFileTypes:true})) {
    if (entry.isDirectory() && !keep.has(entry.name)) fs.rmSync(path.join(output,entry.name),{recursive:true,force:true});
  }
  console.log("OK · " + records.length + " preview(s) privado(s) generados en /private-beats/");
}

export {buildPrivateSharePages};
