/* IA News · lógica principal (sin frameworks).
   Fuentes: /api/noticias (RSS en vivo), /api/mercados (precios) y data/contenido.js (selección curada). */
(function () {
  "use strict";
  const DATA = window.RADAR || { noticias: [], herramientas: [] };
  const $ = (s) => document.querySelector(s);

  const CATS = { mercados: "Mercados", cripto: "Cripto", regulacion: "Bloqueos y sanciones", ia: "Inteligencia artificial", tecnologia: "Tecnología" };
  const TONOS = { bueno: "Buena", malo: "Ojo", neutral: "Para saber" };
  const CATS_IA = { video: "Video", imagen: "Imagen y foto", audio: "Voz y música", escritura: "Escritura", diseno: "Diseño y presentaciones", productividad: "Productividad" };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const urlSegura = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : "#"; } catch { return "#"; } };

  function haceCuanto(fecha) {
    const t = new Date(fecha).getTime();
    if (!t) return "";
    const min = Math.round((Date.now() - t) / 60000);
    if (min < 60) return `hace ${Math.max(min, 1)} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? "ayer" : d < 7 ? `hace ${d} días` : new Date(t).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  }

  /* ---------- Tema y menú ---------- */
  $("#tema").addEventListener("click", () => {
    const nuevo = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nuevo);
    try { localStorage.setItem("disce-tema", nuevo); } catch {}
  });
  const menu = $("#menu"), nav = $("#nav");
  menu.addEventListener("click", () => {
    const abierto = nav.classList.toggle("is-open");
    menu.setAttribute("aria-expanded", String(abierto));
  });
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("is-open"); menu.setAttribute("aria-expanded", "false"); } });
  $("#hora").textContent = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

  /* ---------- Noticias ---------- */
  let todas = [];
  let filtro = "todas", texto = "", visibles = 9;

  function normalizar(lista) {
    const vistos = new Set();
    return lista
      .filter((n) => n && n.titulo && n.url)
      .filter((n) => { const k = n.titulo.toLowerCase().slice(0, 60); if (vistos.has(k)) return false; vistos.add(k); return true; })
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }

  // Variedad de medios: en cada bloque de 9 noticias, máximo 2 del mismo medio
  // (algunos medios publican muy seguido y llenaban la portada). Se conserva el orden por fecha.
  function diversificar(lista, porBloque = 2, bloque = 9) {
    const salida = [], espera = [...lista];
    while (espera.length) {
      const inicio = salida.length - (salida.length % bloque);
      const cuenta = (f) => salida.slice(inicio).filter((n) => n.fuente === f).length;
      const i = espera.findIndex((n) => cuenta(n.fuente) < porBloque);
      salida.push(espera.splice(i === -1 ? 0 : i, 1)[0]);
    }
    return salida;
  }

  // Las fotos de los medios pueden pesar más de 1 MB: se piden achicadas (WebP) a wsrv.nl,
  // un servicio libre de redimensionado. Si falla, se carga la foto original (ver el manejador de errores).
  const achicar = (url, ancho) => `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${ancho}&we&output=webp&q=72`;
  function imgMedio(url, ancho, extra = "") {
    return `<img src="${esc(achicar(url, ancho))}" data-orig="${esc(url)}" alt="" decoding="async" referrerpolicy="no-referrer" ${extra}>`;
  }

  // Foto original del medio (con crédito) y, encima, la empresa o persona protagonista.
  // Si no hay foto o no carga, se muestra un fondo de la paleta con el nombre del protagonista.
  function foto(n, destacada) {
    const img = n.imagen ? urlSegura(n.imagen) : "";
    return `<figure class="noticia__foto${img && img !== "#" ? "" : " sin-foto"}">
      ${img && img !== "#" ? imgMedio(img, destacada ? 1000 : 720, destacada ? 'fetchpriority="high"' : 'loading="lazy" fetchpriority="low"') : ""}
      <span class="noticia__fondo" aria-hidden="true">${esc(n.entidad || CATS[n.categoria] || "IA News")}</span>
      ${n.entidad ? `<span class="noticia__entidad">${esc(n.entidad)}</span>` : ""}
      ${img && img !== "#" ? `<figcaption>Foto: ${esc(n.fuente || "medio original")}</figcaption>` : ""}
    </figure>`;
  }

  function tarjeta(n, destacada) {
    return `<a class="noticia${destacada ? " noticia--destacada" : ""}" href="${esc(urlSegura(n.url))}" target="_blank" rel="noopener">
      ${foto(n, destacada)}
      <div class="noticia__cuerpo">
        <div class="noticia__meta"><span class="noticia__cat">${esc(CATS[n.categoria] || "General")}</span>
          <span class="chip chip--${esc(n.tono in TONOS ? n.tono : "neutral")}">${esc(TONOS[n.tono] || TONOS.neutral)}</span></div>
        <h3>${esc(n.titulo)}</h3>
        ${n.resumen ? `<p>${esc(n.resumen)}</p>` : ""}
        <div class="noticia__pie"><span>${esc(n.fuente || "")}</span><span>${esc(haceCuanto(n.fecha))}</span></div>
      </div>
    </a>`;
  }

  // Si una foto falla (enlace roto o bloqueado), se cambia por el fondo de la paleta.
  document.addEventListener("error", (e) => {
    if (e.target.tagName === "IMG" && e.target.closest(".ia__logo")) {
      const caja = e.target.closest(".ia__logo"); e.target.remove(); caja.classList.add("sin-logo"); return;
    }
    // Si falla la versión achicada, se intenta una vez con la foto original del medio.
    if (e.target.tagName === "IMG" && e.target.dataset.orig) {
      const orig = e.target.dataset.orig; delete e.target.dataset.orig; e.target.src = orig; return;
    }
    if (e.target.tagName === "IMG" && e.target.closest(".noticia__foto, .alerta__foto")) {
      const fig = e.target.closest("figure, span"); e.target.remove(); fig.classList.add("sin-foto");
      fig.querySelector("figcaption")?.remove();
    }
  }, true);

  function pintarNoticias() {
    const q = texto.trim().toLowerCase();
    const lista = todas.filter((n) => (filtro === "todas" || n.categoria === filtro) &&
      (!q || (n.titulo + " " + (n.resumen || "") + " " + (n.fuente || "")).toLowerCase().includes(q)));
    $("#lista").innerHTML = lista.length
      ? lista.slice(0, visibles).map((n, i) => tarjeta(n, i === 0 && filtro === "todas" && !q)).join("")
      : `<p class="vacio">No encontramos noticias con ese filtro. Prueba con otra palabra.</p>`;
    $("#mas").hidden = lista.length <= visibles;
  }

  function pintarAlertas() {
    const malas = todas.filter((n) => n.categoria === "regulacion" || n.tono === "malo").slice(0, 6);
    $("#alertas-lista").innerHTML = malas.length ? malas.map((n) => `
      <a class="alerta" href="${esc(urlSegura(n.url))}" target="_blank" rel="noopener">
        <span class="alerta__foto${n.imagen && urlSegura(n.imagen) !== "#" ? "" : " sin-foto"}" aria-hidden="true">${n.imagen && urlSegura(n.imagen) !== "#" ? imgMedio(urlSegura(n.imagen), 200, 'loading="lazy" fetchpriority="low"') : ""}<b>⚠</b></span>
        <div><h3>${esc(n.titulo)}</h3><p>${esc(n.resumen || n.fuente || "")} · ${esc(haceCuanto(n.fecha))}</p></div>
      </a>`).join("") : `<p class="lead--claro">Sin alertas importantes por ahora.</p>`;
  }

  function pintarPulso() {
    const hoy = todas.slice(0, 40);
    ["bueno", "malo", "neutral"].forEach((t) => { $("#cnt-" + t).textContent = hoy.filter((n) => (n.tono || "neutral") === t).length; });
  }

  function pintarTodo() { pintarNoticias(); pintarAlertas(); pintarPulso(); }

  $("#filtros").addEventListener("click", (e) => {
    const b = e.target.closest(".filtro"); if (!b) return;
    document.querySelectorAll("#filtros .filtro").forEach((x) => x.classList.toggle("is-on", x === b));
    filtro = b.dataset.cat; visibles = 9; pintarNoticias();
  });
  $("#buscar").addEventListener("input", (e) => { texto = e.target.value; visibles = 9; pintarNoticias(); });
  $("#mas").addEventListener("click", () => { visibles += 9; pintarNoticias(); });

  $("#lista").innerHTML = '<div class="esqueleto"></div>'.repeat(6);
  todas = diversificar(normalizar(DATA.noticias || []));

  fetch("/api/noticias")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      todas = diversificar(normalizar([...(d.noticias || []), ...(DATA.noticias || [])]));
      $("#estado").textContent = `Noticias en vivo de ${d.fuentes || "varios"} medios · se actualizan cada 15 minutos.`;
    })
    .catch(() => { $("#estado").textContent = "Mostrando la selección curada del equipo (el feed en vivo no respondió)."; })
    .finally(pintarTodo);

  /* ---------- Mercados (ticker) ---------- */
  function formato(v, moneda) {
    const op = v >= 1000 ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 2 };
    return (moneda === "USD" ? "$" : "") + Number(v).toLocaleString("es-CO", op) + (moneda && moneda !== "USD" ? " " + moneda : "");
  }
  fetch("/api/mercados")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const items = (d.items || []).map((m) => {
        const c = m.cambio == null ? NaN : Number(m.cambio);
        const flecha = isNaN(c) ? "" : `<span class="${c >= 0 ? "sube" : "baja"}">${c >= 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(2)}%</span>`;
        const ic = /^[a-z0-9-]+$/.test(m.icono || "") ? `<img class="ticker__icono" src="assets/iconos/${m.icono}.svg" alt="" width="20" height="20">` : "";
        return `<span class="ticker__item">${ic}<b>${esc(m.nombre)}</b>${esc(formato(m.precio, m.moneda))} ${flecha}</span>`;
      }).join("");
      if (items) $("#ticker").innerHTML = items + items; // duplicado para el bucle continuo
    })
    .catch(() => { $("#ticker").innerHTML = '<span class="ticker__item muted">Mercados no disponibles en este momento.</span>'; });

  /* ---------- Herramientas IA ---------- */
  function pintarIA(cat) {
    const lista = (DATA.herramientas || []).filter((h) => cat === "todas" || h.categoria === cat);
    $("#ia-lista").innerHTML = lista.map((h) => `
      <a class="ia" href="${esc(urlSegura(h.url))}" target="_blank" rel="noopener">
        <div class="ia__top"><span class="ia__logo${h.logo ? " ia__logo--img" : ""}" aria-hidden="true">${h.logo && /^assets\/logos\/[\w.-]+$/.test(h.logo) ? `<img src="${esc(h.logo)}" alt="" width="44" height="44" loading="lazy">` : ""}<b>${esc(h.nombre.charAt(0))}</b></span>
          ${h.gratis ? '<span class="chip chip--bueno">Plan gratis</span>' : '<span class="chip chip--neutral">De pago</span>'}</div>
        <h3>${esc(h.nombre)}</h3><p>${esc(h.descripcion)}</p>
        <span class="ia__cat">${esc(CATS_IA[h.categoria] || "")}</span>
      </a>`).join("") || '<p class="vacio">Pronto agregaremos herramientas en esta categoría.</p>';
  }
  $("#filtros-ia").addEventListener("click", (e) => {
    const b = e.target.closest(".filtro"); if (!b) return;
    document.querySelectorAll("#filtros-ia .filtro").forEach((x) => x.classList.toggle("is-on", x === b));
    pintarIA(b.dataset.cat);
  });
  pintarIA("todas");

  /* ---------- Boletín (Supabase) ---------- */
  $("#form-boletin").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#boletin-msg"), input = $("#correo"), boton = e.target.querySelector("button");
    const correo = input.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) { msg.textContent = "Revisa tu correo, parece incompleto."; input.focus(); return; }
    const sb = DATA.supabase || {};
    if (!sb.url || !sb.anonKey) { msg.textContent = "El boletín se activa muy pronto."; return; }
    boton.disabled = true; msg.textContent = "Guardando…";
    try {
      const r = await fetch(`${sb.url}/rest/v1/radar_suscriptores`, {
        method: "POST",
        headers: { apikey: sb.anonKey, Authorization: `Bearer ${sb.anonKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ correo }),
      });
      if (r.ok || r.status === 409) { msg.textContent = "¡Listo! Te llegará el resumen cada lunes."; e.target.reset(); }
      else throw new Error(r.status);
    } catch { msg.textContent = "No pudimos guardar tu correo. Intenta de nuevo en un rato."; }
    finally { boton.disabled = false; }
  });

  /* ---------- Radar del logo: en cada vuelta "detecta" un punto en un lugar al azar ---------- */
  (function radar() {
    const barrido = document.querySelector(".brand__barrido");
    const punto = document.querySelector(".brand__punto");
    if (!barrido || !punto) return;
    const VUELTA = 6; // segundos; igual que --vuelta en el CSS
    function nuevoPunto() {
      const angulo = Math.random() * 360;          // 0° = derecha, sentido horario (igual que el barrido)
      const radio = 22 + Math.random() * 20;       // % del radar, para que quede dentro del círculo
      const rad = angulo * Math.PI / 180;
      punto.style.setProperty("--x", (50 + radio * Math.cos(rad)).toFixed(1) + "%");
      punto.style.setProperty("--y", (50 + radio * Math.sin(rad)).toFixed(1) + "%");
      const momento = angulo / 360 * VUELTA * 1000;  // ms desde el inicio de la vuelta en que el barrido pasa por ahí
      punto.style.animationDelay = "0s";
      punto.classList.remove("detectado");
      void punto.offsetWidth; // reinicia la animación
      punto.classList.add("detectado");
      // Se enciende justo cuando el barrido pasa por ese ángulo: ambos usan el mismo reloj
      const giro = barrido.getAnimations ? barrido.getAnimations()[0] : null;
      const brillo = punto.getAnimations ? punto.getAnimations()[0] : null;
      if (giro && brillo && giro.startTime != null && document.timeline) {
        const ahora = document.timeline.currentTime;
        const inicioVuelta = giro.startTime + Math.floor((ahora - giro.startTime) / (VUELTA * 1000)) * VUELTA * 1000;
        let enciende = inicioVuelta + momento;
        if (enciende < ahora) enciende += VUELTA * 1000; // ya pasó en esta vuelta: queda para la siguiente
        brillo.startTime = enciende;
      } else {
        punto.style.animationDelay = (momento / 1000).toFixed(2) + "s";
      }
    }
    nuevoPunto();
    barrido.addEventListener("animationiteration", (e) => { if (e.target === barrido) nuevoPunto(); });
  })();
})();
