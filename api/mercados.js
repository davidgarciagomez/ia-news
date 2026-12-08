// /api/mercados · precios para la cinta superior. Fuentes públicas sin clave:
// CoinGecko (cripto), open.er-api.com (divisas) y Yahoo Finance (índices y materias primas).
// Si una fuente falla, simplemente no aparece: la cinta nunca se rompe.

const UA = { headers: { "User-Agent": "Mozilla/5.0 (radar market reader)" } };

async function cripto() {
  const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true", UA);
  const d = await r.json();
  return [["bitcoin", "Bitcoin"], ["ethereum", "Ethereum"], ["solana", "Solana"]]
    .filter(([id]) => d[id])
    .map(([id, nombre]) => ({ nombre, precio: d[id].usd, cambio: d[id].usd_24h_change, moneda: "USD" }));
}

async function divisas() {
  const r = await fetch("https://open.er-api.com/v6/latest/USD", UA);
  const d = await r.json();
  const out = [];
  if (d.rates?.COP) out.push({ nombre: "Dólar en Colombia", precio: d.rates.COP, cambio: null, moneda: "COP" });
  if (d.rates?.EUR) out.push({ nombre: "Euro", precio: 1 / d.rates.EUR, cambio: null, moneda: "USD" });
  if (d.rates?.MXN) out.push({ nombre: "Dólar en México", precio: d.rates.MXN, cambio: null, moneda: "MXN" });
  return out;
}

const SIMBOLOS = [["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["GC=F", "Oro"], ["CL=F", "Petróleo WTI"]];
async function yahoo([simbolo, nombre]) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=1d&interval=1d`, UA);
  const m = (await r.json()).chart.result[0].meta;
  const previo = m.chartPreviousClose || m.previousClose;
  return { nombre, precio: m.regularMarketPrice, cambio: previo ? ((m.regularMarketPrice - previo) / previo) * 100 : null, moneda: simbolo.includes("=") ? "USD" : "" };
}

export default async function handler(req, res) {
  const partes = await Promise.allSettled([...SIMBOLOS.map(yahoo), cripto(), divisas()]);
  const items = partes.flatMap((p) => (p.status === "fulfilled" ? p.value : []));
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.status(items.length ? 200 : 502).json({ actualizado: new Date().toISOString(), items });
}
