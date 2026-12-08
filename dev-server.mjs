// Servidor local para ver el sitio igual que en Vercel (estáticos + /api/*). Uso: node dev-server.mjs
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL(".", import.meta.url));
const tipos = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
const PUERTO = process.env.PORT || 5173;

http.createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (ruta.startsWith("/api/")) {
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(o)); };
    try {
      const mod = await import(pathToFileURL(join(raiz, "api", ruta.slice(5).replace(/[^\w-]/g, "") + ".js")).href);
      return await mod.default(req, res);
    } catch (e) { res.statusCode = 500; return res.end(String(e)); }
  }
  const archivo = normalize(join(raiz, ruta === "/" ? "index.html" : ruta));
  if (!archivo.startsWith(raiz)) { res.statusCode = 403; return res.end(); }
  try {
    const cuerpo = await readFile(archivo);
    res.setHeader("Content-Type", tipos[extname(archivo)] || "application/octet-stream");
    res.end(cuerpo);
  } catch { res.statusCode = 404; res.end("No encontrado"); }
}).listen(PUERTO, () => console.log(`disce radar en http://localhost:${PUERTO}`));
