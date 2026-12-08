// Convierte data/investigacion.json (lo que recopila el agente investigador) en data/contenido.js.
// Uso: node construir-datos.mjs
import { readFile, writeFile } from "node:fs/promises";
import { entidad, imagenDePagina } from "./api/_comun.js";
const inv = JSON.parse(await readFile(new URL("./data/investigacion.json", import.meta.url), "utf8"));
// Foto oficial de cada noticia (og:image de la página del medio) y su protagonista.
await Promise.all((inv.noticias || []).map(async (n) => {
  if (!n.imagen) n.imagen = await imagenDePagina(n.url);
  if (!n.entidad) n.entidad = entidad(n.titulo + " " + (n.resumen || ""));
}));
const supabase = {
  url: "https://nwhupyzdmgglagyibsjb.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53aHVweXpkbWdnbGFneWlic2piIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzNjg2NjcsImV4cCI6MjEwOTk0NDY2N30.VQFU9sgV7Sl6SAi2xeySpWRjo1e3cCzoxEK_VTlK1oA", // clave "anon public" (pública, la misma de disce)
};
const salida = `/* Generado por construir-datos.mjs el ${new Date().toISOString().slice(0, 10)}. No editar a mano: edita data/investigacion.json. */
window.RADAR = ${JSON.stringify({ actualizado: inv.actualizado, noticias: inv.noticias || [], herramientas: inv.herramientas || [], supabase }, null, 1)};
`;
await writeFile(new URL("./data/contenido.js", import.meta.url), salida);
console.log(`contenido.js: ${inv.noticias?.length || 0} noticias, ${inv.herramientas?.length || 0} herramientas`);
