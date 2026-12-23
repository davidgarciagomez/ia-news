# IA News · Powered by Disco Studio

Noticias de mercados, cripto, tecnología e inteligencia artificial en español claro: lo bueno, los bloqueos y sanciones, y herramientas de IA poco conocidas.

## Cómo funciona
- `index.html`, `css/`, `js/`: sitio en HTML, CSS y JS puro (sin frameworks ni build).
- `api/noticias.js`: junta los feeds RSS oficiales de 11 medios en español, con foto (crédito al medio), tema, tono y protagonista. Caché de 15 min en Vercel.
- `api/mercados.js`: precios para la cinta (índices, oro, petróleo, cripto, divisas). Caché de 5 min.
- `data/investigacion.json`: noticias verificadas y directorio de herramientas de IA que recopila el agente investigador. Después de editarlo: `node construir-datos.mjs`.
- `supabase/suscriptores.sql`: tabla del boletín (ejecutar una vez en el panel de Supabase).

## Ver en local
```
node dev-server.mjs
```
Abre http://localhost:5173

## Publicar
`git push` a `main`: Vercel despliega solo.

La información es educativa y no constituye asesoría financiera.

## Íconos de la cinta de mercados (`assets/iconos/`)
- Bitcoin y Ethereum: [cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons) (CC0).
- Banderas de EE. UU., Colombia y la Unión Europea: [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Solana, bandera de México (versión liviana), barril de petróleo y lingote de oro: dibujados para IA News.

## Fuente
Space Grotesk (SIL Open Font License 1.1), alojada en `assets/fuentes/`.

## Fotos de noticias
Se muestran achicadas en WebP mediante [wsrv.nl](https://wsrv.nl) (servicio libre de redimensionado); si falla, se carga la foto original del medio.
