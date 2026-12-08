// /api/noticias · junta noticias en español de los feeds RSS oficiales de cada medio,
// con su foto original (crédito al medio) y la empresa o persona de la que habla.
// Vercel lo guarda en caché 15 min, así que el sitio siempre está al día sin gastar de más.
import { clasificar, tono, entidad, imagenDePagina } from "./_comun.js";

// general: true → el medio publica de todo; solo se toman las noticias de nuestros temas.
const FEEDS = [
  { fuente: "El País", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/economia/portada", base: "mercados" },
  { fuente: "El País", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/tecnologia/portada", base: "tecnologia" },
  { fuente: "Infobae", url: "https://www.infobae.com/arc/outboundfeeds/rss/category/economia/", base: "mercados", general: true },
  { fuente: "Portafolio", url: "https://www.portafolio.co/rss/economia", base: "mercados" },
  { fuente: "La República", url: "https://www.larepublica.co/rss/", base: "mercados", general: true },
  { fuente: "BeInCrypto", url: "https://es.beincrypto.com/feed/", base: "cripto", general: true },
  { fuente: "DiarioBitcoin", url: "https://www.diariobitcoin.com/feed/", base: "cripto", general: true },
  { fuente: "Xataka", url: "https://www.xataka.com/feedburner.xml", base: "tecnologia", general: true },
  { fuente: "Genbeta", url: "https://www.genbeta.com/feedburner.xml", base: "tecnologia" },
  { fuente: "Hipertextual", url: "https://hipertextual.com/feed", base: "tecnologia", general: true },
  { fuente: "WWWhatsnew", url: "https://wwwhatsnew.com/feed/", base: "ia" },
  { fuente: "BBC Mundo", url: "https://feeds.bbci.co.uk/mundo/rss.xml", base: "mercados", general: true },
];

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#0?39;|&apos;|&#8217;/g, "'").replace(/&#822[01];/g, '"').replace(/&#8230;/g, "…").replace(/&nbsp;/g, " ").trim();
const tag = (xml, t) => { const m = xml.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? decode(m[1]) : ""; };
const sinHtml = (s) => decode(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const recortar = (s, n) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + "…" : s);

function imagenDelItem(it) {
  const urls = [...it.matchAll(/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/g), ...it.matchAll(/<img[^>]*src=["']([^"']+)/g)]
    .map((m) => decode(m[1]));
  const url = urls.find((u) => /^https:/.test(u) && !/\.(mp4|mp3|m3u8)|imrworldwide|pixel|feedburner|gravatar/i.test(u)) || "";
  // BBC Mundo entrega miniaturas de 240 px; su servidor de imágenes da el mismo archivo a 800 px.
  return url.replace(/(ichef\.bbci\.co\.uk\/ace\/ws\/)\d+\//, "$1800/");
}

async function leer(feed) {
  const r = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0 (IA News reader)" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${feed.fuente}: ${r.status}`);
  const xml = await r.text();
  const hace3dias = Date.now() - 3 * 864e5;
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const titulo = sinHtml(tag(it, "title"));
    const resumen = recortar(sinHtml(tag(it, "description")), 180);
    const categoria = clasificar(titulo + " " + resumen, feed.general ? null : feed.base);
    const fecha = new Date(tag(it, "pubDate") || tag(it, "dc:date"));
    return {
      titulo, resumen, categoria, tono: tono(titulo), entidad: entidad(titulo + " " + resumen),
      fecha: isNaN(fecha) ? new Date().toISOString() : fecha.toISOString(),
      fuente: feed.fuente, url: tag(it, "link") || tag(it, "guid"), imagen: imagenDelItem(it),
    };
  }).filter((n) => n.titulo && n.url && n.categoria && new Date(n.fecha).getTime() > hace3dias).slice(0, 10);
}

export default async function handler(req, res) {
  const resultados = await Promise.allSettled(FEEDS.map(leer));
  let noticias = resultados.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  // Las que no traen foto en el feed: se busca la foto oficial (og:image) en la página de la noticia.
  const sinFoto = noticias.filter((n) => !n.imagen).slice(0, 25);
  await Promise.allSettled(sinFoto.map(async (n) => { n.imagen = await imagenDePagina(n.url); }));
  if (!noticias.length) return res.status(502).json({ error: "Sin noticias por ahora" });
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  res.status(200).json({ actualizado: new Date().toISOString(), fuentes: new Set(noticias.map((n) => n.fuente)).size, noticias });
}
