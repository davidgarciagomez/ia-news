/* =========================================================
   IA News · temporada navideña (mismo patrón que disce)
   Se activa sola del 1 de diciembre al 6 de enero (Reyes).
   Para verla fuera de temporada: agrega ?navidad=1 a la dirección.
   - Ícono de la pestaña con la bufanda de Disco.
   - Guirnalda de luces bajo el encabezado.
   - Nieve suave con botón para apagarla (y respeta "reducir movimiento").
   - Tarjeta de Disco con sus velitas que se puede cerrar.
   ========================================================= */
(function () {
  "use strict";
  const hoy = new Date();
  const m = hoy.getMonth(), d = hoy.getDate();
  const enTemporada = m === 11 || (m === 0 && d <= 6);
  const forzada = /[?&]navidad=1\b/.test(location.search);
  if (!enTemporada && !forzada) return;

  const raiz = document.documentElement;
  raiz.classList.add("es-navidad");
  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };

  /* ---------- Ícono de la pestaña ---------- */
  const icono = document.querySelector('link[rel="icon"]');
  if (icono) icono.href = "assets/favicon-navidad.svg";

  /* ---------- Guirnalda de luces ---------- */
  const header = document.querySelector(".header");
  if (header) {
    const luces = document.createElement("div");
    luces.className = "luces";
    luces.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 48; i++) luces.append(document.createElement("i"));
    header.append(luces);
  }

  /* ---------- Etiqueta en la portada ---------- */
  const eyebrow = document.querySelector(".hero .eyebrow");
  if (eyebrow) {
    const tag = document.createElement("span");
    tag.className = "navidad-tag";
    tag.textContent = "Edición de fiestas";
    eyebrow.append(tag);
  }

  /* ---------- Tarjeta de Disco ---------- */
  const grid = document.querySelector(".hero__grid");
  if (grid && leer("ianews-navidad-tarjeta") !== "cerrada") {
    const t = document.createElement("aside");
    t.className = "navidad-tarjeta";
    t.setAttribute("aria-label", "Saludo de temporada");
    const img = document.createElement("img");
    img.src = "assets/img/navidad-disco-tarjeta.webp";
    img.alt = "Disco, el rinoceronte de disce, con bufanda navideña y velitas";
    img.width = 400; img.height = 239;
    const texto = document.createElement("div");
    const titulo = document.createElement("strong");
    titulo.textContent = "¡Felices fiestas!";
    const p = document.createElement("p");
    p.textContent = "Disco ya prendió sus velitas. Que este diciembre te llegue con luz, descanso y muchas buenas noticias.";
    texto.append(titulo, p);
    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.className = "navidad-tarjeta__cerrar";
    cerrar.setAttribute("aria-label", "Cerrar saludo");
    cerrar.textContent = "×";
    cerrar.addEventListener("click", () => { t.remove(); guardar("ianews-navidad-tarjeta", "cerrada"); });
    t.append(img, texto, cerrar);
    grid.after(t);
  }

  /* ---------- Botón de nieve en el encabezado ---------- */
  const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let nieveOn = leer("ianews-nieve") ? leer("ianews-nieve") === "si" : !calma;
  const acciones = document.querySelector(".header__actions");
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "icon-btn icon-btn--nieve";
  boton.textContent = "❄";
  boton.addEventListener("click", () => {
    nieveOn = !nieveOn;
    guardar("ianews-nieve", nieveOn ? "si" : "no");
    pintarBoton();
    nieveOn ? encender() : apagar();
  });
  if (acciones) acciones.prepend(boton);
  function pintarBoton() {
    boton.setAttribute("aria-pressed", String(nieveOn));
    boton.setAttribute("aria-label", nieveOn ? "Apagar la nieve" : "Encender la nieve");
    boton.title = nieveOn ? "Apagar la nieve" : "Encender la nieve";
  }
  pintarBoton();

  /* ---------- Nieve (canvas, sin librerías) ---------- */
  let lienzo = null, ctx = null, copos = [], cuadro = 0, antes = 0;
  const dpr = () => (window.innerWidth < 700 ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  let ultimoAncho = 0, ultimoAlto = 0;

  function nuevoCopo(cualquierAltura) {
    return {
      x: Math.random() * lienzo.width,
      y: cualquierAltura ? Math.random() * lienzo.height : -10,
      r: (Math.random() * 2 + 1) * dpr(),
      v: (Math.random() * 0.6 + 0.35) * dpr(),
      o: Math.random() * 0.5 + 0.35,
      f: Math.random() * Math.PI * 2,
    };
  }
  function crearCopos() { copos = Array.from({ length: window.innerWidth < 700 ? 35 : 70 }, () => nuevoCopo(true)); }
  function medir() {
    ultimoAncho = innerWidth; ultimoAlto = innerHeight;
    lienzo.width = innerWidth * dpr();
    lienzo.height = innerHeight * dpr();
  }
  function paso(t) {
    cuadro = 0;
    if (document.hidden) { antes = 0; return; }
    const k = antes ? Math.min((t - antes) / 16.67, 3) : 1;
    antes = t;
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    // Blancos en oscuro; lilas en claro (sobre fondo claro el blanco no se ve)
    const oscuro = raiz.getAttribute("data-theme") === "dark";
    for (const c of copos) {
      c.y += c.v * k;
      c.f += 0.015 * k;
      c.x += Math.sin(c.f) * 0.3 * dpr() * k;
      if (c.y > lienzo.height + 10) Object.assign(c, nuevoCopo(false));
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = oscuro ? `rgba(255,255,255,${c.o})` : `rgba(151,125,255,${c.o * 0.7})`;
      ctx.fill();
    }
    cuadro = requestAnimationFrame(paso);
  }
  function encender() {
    if (!lienzo) {
      lienzo = document.createElement("canvas");
      lienzo.className = "nieve";
      lienzo.setAttribute("aria-hidden", "true");
      document.body.append(lienzo);
      ctx = lienzo.getContext("2d");
      medir();
      crearCopos();
      window.addEventListener("resize", () => {
        if (!lienzo) return;
        if (innerWidth !== ultimoAncho || Math.abs(innerHeight - ultimoAlto) > 150) requestAnimationFrame(medir);
      });
      document.addEventListener("visibilitychange", () => { if (nieveOn && lienzo && !cuadro && !document.hidden) cuadro = requestAnimationFrame(paso); });
    }
    lienzo.hidden = false;
    if (!cuadro) cuadro = requestAnimationFrame(paso);
  }
  function apagar() {
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    if (lienzo) lienzo.hidden = true;
  }
  if (nieveOn) encender();

  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
    if (e.matches && !leer("ianews-nieve")) { nieveOn = false; pintarBoton(); apagar(); }
  });
})();
