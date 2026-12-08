// Utilidades compartidas (Vercel no publica como ruta los archivos que empiezan con "_").

const TEMAS = [
  ["regulacion", /sanci[oó]n|sancion|bloque[oa]|prohib|\bmulta|demanda|arancel|\bveta\b|vetad|censur|antimonopolio|ley de ia|regulaci[oó]n|investigaci[oó]n contra/i],
  ["cripto", /bitcoin|cripto|ethereum|blockchain|stablecoin|binance|solana|\bbtc\b|\beth\b|tether/i],
  ["ia", /inteligencia artificial|openai|chatgpt|gemini|claude|anthropic|deepseek|copilot|\bllm|modelo de lenguaje|grok|mistral|midjourney|agentes? de ia/i],
  ["ia", /\bIA\b|\bAI\b/],
  ["mercados", /bolsa|acciones|d[oó]lar|\bpeso\b|reserva federal|\bfed\b|\bbce\b|tasas? de inter[eé]s|petr[oó]leo|\boro\b|inflaci[oó]n|wall street|nasdaq|s&p|colcap|banco central|banco de la rep[uú]blica|mercado|econom[ií]a|pib|recesi[oó]n|inversi[oó]n|inversores/i],
  ["tecnologia", /\bMeta\b/],
  ["tecnologia", /apple|iphone|google|microsoft|samsung|nvidia|\bchip|android|windows|tiktok|whatsapp|smartphone|software|ciberataque|hacke|amazon|tesla|spacex|app\b|aplicaci[oó]n/i],
];

// Devuelve el tema de la noticia. Si no coincide con nada: el tema por defecto del medio (o null para descartarla).
// "Sin arancel" o "libre de aranceles" es lo contrario de una sanción: no debe activar la alarma.
const NEUTRALIZAR = /\b(sin|libres? de|elimina(?:n|r)?|exent[oa]s? de)\s+(los\s+)?arancel(es)?/gi;
export function clasificar(texto, porDefecto) {
  texto = texto.replace(NEUTRALIZAR, "");
  for (const [cat, re] of TEMAS) if (re.test(texto)) return cat;
  return porDefecto;
}

const MALAS = /bloque|sanci[oó]n|sancion|prohib|multa|demanda|arancel|ca[ií]da|\bcae\b|\bcaen\b|desplom|p[eé]rdida|hackeo|filtraci[oó]n|fraude|\bveta|recorte|crisis|despid|quiebra|restric|estafa|alerta|\brob(a|an|o|ar|aron)\b|intrusi[oó]n|ciberataque|investigaci[oó]n contra/i;
const BUENAS = /r[eé]cord|\bsube|\bsuben|repunte|lanza|\bnuev[oa]|gratis|\balza|ganancia|crece|aprueba|acuerdo|mejora|disponible|\bllega/i;
// Cosas que son malas cuando suben (inflación, desempleo, riesgo país, precios).
const MALAS_AL_SUBIR = /(inflaci[oó]n|desempleo|riesgo pa[ií]s|precios?|deuda|tarifas?)[^.]*(alza|sube|suben|subi[oó]|aument|dispar|r[eé]cord)|(alza|sube|aument)[^.]*(inflaci[oó]n|desempleo|precios?)/i;
export function tono(titulo) {
  titulo = titulo.replace(NEUTRALIZAR, "");
  if (MALAS.test(titulo) || MALAS_AL_SUBIR.test(titulo)) return "malo";
  if (BUENAS.test(titulo)) return "bueno";
  return "neutral";
}

// Empresa, persona o institución protagonista (la primera que aparezca en el texto).
const ENTIDADES = [
  "OpenAI", "Anthropic", "Google", "Meta", "Apple", "Microsoft", "Nvidia", "Amazon", "Tesla", "SpaceX", "Samsung", "DeepSeek",
  "xAI", "TikTok", "WhatsApp", "Instagram", "Binance", "Coinbase", "Ecopetrol", "Bancolombia", "Netflix", "Intel", "AMD", "Huawei",
  "Elon Musk", "Sam Altman", "Jensen Huang", "Donald Trump", "Gustavo Petro", "Mark Zuckerberg", "Tim Cook", "Sundar Pichai",
  "Reserva Federal", "Banco de la República", "BCE", "Unión Europea", "Comisión Europea", "OPEP", "Bitcoin", "Ethereum", "ChatGPT", "Gemini", "Claude",
];
const RE_ENT = ENTIDADES.map((e) => [e, new RegExp(`\\b${e.replace(/ /g, "\\s+")}\\b`, e.length <= 4 ? "" : "i")]); // nombres cortos (Meta, BCE, AMD) distinguen mayúsculas
export function entidad(texto) {
  let mejor = null, pos = Infinity;
  for (const [e, re] of RE_ENT) { const m = re.exec(texto); if (m && m.index < pos) { mejor = e; pos = m.index; } }
  return mejor || "";
}

// Busca la imagen oficial para compartir (og:image / twitter:image) de una página de noticia.
export async function imagenDePagina(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (IA News reader)" }, signal: AbortSignal.timeout(5000), redirect: "follow" });
    if (!r.ok) return "";
    const html = (await r.text()).slice(0, 200000);
    const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)/i);
    const img = m ? m[1].replace(/&amp;/g, "&") : "";
    return /^https:\/\//.test(img) ? img : "";
  } catch { return ""; }
}
