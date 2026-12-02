/* ==========================================================================
   TuConsumo · Landing con Willy — interacciones
   ========================================================================== */
(() => {
  "use strict";
  const CFG = window.TC_CONFIG || {};
  // Raíz del sitio (carpeta que contiene assets/): permite usar el mismo config.js desde subpáginas como /proveedores/
  const ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  // Rutas relativas de config.js ("assets/...") se resuelven desde la raíz; URLs absolutas quedan igual.
  const asset = (p) => (p && !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(p) ? new URL(p, ROOT).href : p);
  const PLAN = CFG.plan;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // La experiencia es 100% animada por decisión de marca (no se apaga con "reducir movimiento" del sistema).
  const reduced = false;
  const nf = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
  const fmt = (n) => nf.format(Math.round(n));
  const money = (n) => "$" + fmt(n);

  /* ------------------------------------------------------------------
     1. Medición de campaña (GTM / GA4 / Meta Pixel) + UTMs
     ------------------------------------------------------------------ */
  window.dataLayer = window.dataLayer || [];
  const T = CFG.tracking || {};
  if (T.gtmId) {
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(T.gtmId);
    document.head.appendChild(s);
  } else if (T.ga4Id) {
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(T.ga4Id);
    document.head.appendChild(s);
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", T.ga4Id);
  }
  if (T.metaPixelId) {
    /* Código base estándar de Meta Pixel */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", T.metaPixelId); window.fbq("track", "PageView");
  }
  const LEAD_EVENTS = /registro|whatsapp|reunion/;
  function track(event, params = {}) {
    const data = Object.assign({ page_chapter: currentChapterTitle() }, utms, params);
    window.dataLayer.push(Object.assign({ event: "tc_" + event }, data));
    if (window.gtag && !T.gtmId) window.gtag("event", "tc_" + event, data);
    if (window.fbq) {
      window.fbq("trackCustom", "tc_" + event, data);
      if (LEAD_EVENTS.test(event)) window.fbq("track", "Lead", { content_name: event });
    }
  }

  // Guarda UTMs/clids de la campaña y los pasa a los enlaces de salida
  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid", "ref"];
  let utms = {};
  try { utms = JSON.parse(sessionStorage.getItem("tc_utms") || "{}"); } catch (e) { /* sin storage */ }
  const qs = new URLSearchParams(location.search);
  UTM_KEYS.forEach((k) => { if (qs.get(k)) utms[k] = qs.get(k); });
  try { sessionStorage.setItem("tc_utms", JSON.stringify(utms)); } catch (e) { /* sin storage */ }

  function withUtms(url) {
    try {
      const u = new URL(url, location.href);
      Object.entries(utms).forEach(([k, v]) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
      return u.toString();
    } catch (e) { return url; }
  }
  $$(".js-out").forEach((a) => {
    const key = a.dataset.link;
    if (CFG.links && CFG.links[key]) a.href = withUtms(CFG.links[key]);
  });
  const waUrl = (msg) => "https://wa.me/" + (CFG.links.whatsapp || "") + "?text=" + encodeURIComponent(msg);
  $$(".js-wa").forEach((a) => { a.href = waUrl(a.dataset.msg || "Hola, quiero información de TuConsumo."); });

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-track]");
    if (el) track(el.dataset.track, { label: (el.textContent || "").trim().slice(0, 60) });
  });

  /* ------------------------------------------------------------------
     2. Utilidades visuales: toast, contadores, máquina de escribir
     ------------------------------------------------------------------ */
  const toastEl = $("#toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("is-on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 3200);
  }

  function countUp(el) {
    if (el.dataset.done) return; el.dataset.done = "1";
    const end = parseFloat(el.dataset.count), pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    if (reduced || end === 0) { el.textContent = pre + fmt(end) + suf; return; }
    const dur = 1600, t0 = performance.now();
    const step = (t) => {
      const p = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + fmt(end * e) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const typers = new WeakMap();
  function typeInto(el, text, speed = 22) {
    const prev = typers.get(el); if (prev) clearInterval(prev);
    el.classList.remove("done");
    if (reduced) { el.textContent = text; el.classList.add("done"); return; }
    el.textContent = ""; let i = 0;
    const id = setInterval(() => {
      el.textContent = text.slice(0, ++i);
      if (i >= text.length) { clearInterval(id); el.classList.add("done"); }
    }, speed);
    typers.set(el, id);
  }

  /* ------------------------------------------------------------------
     3. Revelado al hacer scroll
     ------------------------------------------------------------------ */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add("is-in");
      $$("[data-count]", el).forEach(countUp);
      if (el.matches("[data-count]")) countUp(el);
      $$(".type[data-type]", el).forEach((t) => { if (!t.dataset.started) { t.dataset.started = 1; setTimeout(() => typeInto(t, t.dataset.type), 600); } });
      io.unobserve(el);
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -4% 0px" });
  $$(".reveal, .reveal-stagger, [data-count], .hero__stage").forEach((el) => io.observe(el));

  /* ------------------------------------------------------------------
     4. Hero: palabras animadas y texto rotativo
     ------------------------------------------------------------------ */
  $$(".hero__title .word").forEach((w, i) => { w.style.animationDelay = 0.15 + i * 0.07 + "s"; });
  const rot = $("#rotator");
  const phrases = ["compra tu comunidad.", "compran tus amigos.", "compra tu familia.", "recomiendas hoy."];
  let ri = 0;
  if (rot && !reduced) {
    setInterval(() => {
      rot.classList.add("out");
      setTimeout(() => {
        ri = (ri + 1) % phrases.length; rot.textContent = phrases[ri];
        rot.classList.remove("out"); rot.classList.add("pre");
        void rot.offsetWidth; rot.classList.remove("pre");
      }, 480);
    }, 3200);
  }

  /* Tilt 3D de la tarjeta de Willy */
  const tiltEl = $(".tilt");
  if (tiltEl && matchMedia("(hover:hover)").matches && !reduced) {
    const stage = tiltEl.parentElement;
    stage.addEventListener("pointermove", (e) => {
      const r = tiltEl.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tiltEl.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 10}deg) rotateX(${(0.5 - y) * 10}deg)`;
      tiltEl.style.setProperty("--mx", x * 100 + "%"); tiltEl.style.setProperty("--my", y * 100 + "%");
    });
    stage.addEventListener("pointerleave", () => { tiltEl.style.transform = ""; });
  }
  /* Botones magnéticos */
  if (matchMedia("(hover:hover)").matches && !reduced) {
    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.15}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
      });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
  }

  /* ------------------------------------------------------------------
     5. Capítulos: puntos laterales, progreso, nav, Willy narrador
     ------------------------------------------------------------------ */
  const chapters = $$("section.chapter");
  const dotsNav = $("#dots");
  chapters.forEach((ch, i) => {
    const a = document.createElement("a");
    a.href = "#" + ch.id; a.setAttribute("aria-label", ch.dataset.title);
    a.innerHTML = `<span>${String(i + 1).padStart(2, "0")} · ${ch.dataset.title}</span>`;
    dotsNav.appendChild(a);
  });
  const dotLinks = $$("a", dotsNav);
  $("#chapTotal").textContent = String(chapters.length).padStart(2, "0");
  let current = -1;
  function currentChapterTitle() { return chapters[current] ? chapters[current].dataset.title : "Inicio"; }

  const dock = $("#willyDock"), wText = $("#willyText"), wChap = $("#willyChapter"), wVideo = $("#willyVideoBtn");
  // Willy aparece en cada capítulo y se oculta solo; si el usuario lo abre, se queda fijo.
  let dockDismissed = false, dockPinned = false, dockTimer;
  function openDock() { dock.classList.add("is-open"); }
  function closeDock() { dock.classList.remove("is-open"); clearTimeout(dockTimer); }
  function autoShow(text) {
    if (dockDismissed) return;
    openDock(); clearTimeout(dockTimer);
    if (!dockPinned) dockTimer = setTimeout(closeDock, innerWidth < 641 ? 3200 + text.length * 22 : 4500 + text.length * 40);
  }
  $("#willyClose").addEventListener("click", () => { dockDismissed = true; dockPinned = false; closeDock(); track("willy_close"); });
  $("#willyAvatar").addEventListener("click", () => {
    if (dock.classList.contains("is-open")) { dockPinned = false; closeDock(); return; }
    dockDismissed = false; dockPinned = true; openDock(); sayChapter(current, true); track("willy_open");
  });
  $("#willyNext").addEventListener("click", () => {
    const next = chapters[current + 1] || chapters[0];
    next.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    track("willy_next");
  });
  function chapterVideoKey(ch) {
    const v = $(".video-slot[data-video], .js-video[data-video]", ch);
    return v ? v.dataset.video : null;
  }
  function sayChapter(i, force) {
    const ch = chapters[i]; if (!ch) return;
    wChap.textContent = String(i + 1).padStart(2, "0") + " · " + ch.dataset.title;
    const key = chapterVideoKey(ch);
    wVideo.classList.toggle("is-hidden", !key);
    if (key) {
      wVideo.dataset.video = key;
      const v = (CFG.videos || {})[key];
      wVideo.textContent = v && !v.src && v.audio ? "🎧 Escuchar a Willy" : "▶ Ver video";
    }
    const text = ch.dataset.willy || "";
    if (!force && i > 0) autoShow(text);
    if (dock.classList.contains("is-open")) typeInto(wText, text, 16);
    else wText.textContent = text;
  }

  const nav = $("#nav"), bar = $("#progressBar"), chapNow = $("#chapNow"), mobileCta = $("#mobileCta");
  const navLinks = $$(".nav__links a");
  let lastY = scrollY;
  function onScroll() {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    nav.classList.toggle("is-hidden", y > lastY && y > 400 && !dock.matches(":hover"));
    lastY = y;
    mobileCta.classList.toggle("is-on", y > innerHeight * 0.7);

    let idx = 0;
    for (let i = 0; i < chapters.length; i++) if (chapters[i].getBoundingClientRect().top < innerHeight * 0.45) idx = i;
    if (idx !== current) {
      current = idx;
      dotLinks.forEach((d, i) => d.classList.toggle("is-on", i === idx));
      chapNow.textContent = String(idx + 1).padStart(2, "0");
      navLinks.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + chapters[idx].id));
      sayChapter(idx);
      track("chapter_view", { chapter: chapters[idx].dataset.title, chapter_index: idx + 1 });
    }
    hScroll(); parallax();
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener("resize", () => { setupHScroll(); onScroll(); });

  /* Parallax suave en imágenes */
  const pars = $$(".parallax");
  function parallax() {
    if (reduced) return;
    pars.forEach((p) => {
      const r = p.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const off = (r.top + r.height / 2 - innerHeight / 2) * -0.05;
      p.style.setProperty("--py", off.toFixed(1) + "px");
    });
  }

  /* ------------------------------------------------------------------
     6. Scroll horizontal "Cómo funciona"
     ------------------------------------------------------------------ */
  const htrack = $("#htrack"), hs = htrack && htrack.closest(".hscroll"), hbar = $("#hbar");
  let hDist = 0, hActive = false;
  function setupHScroll() {
    if (!hs) return;
    hActive = innerWidth > 900;
    htrack.classList.toggle("is-scrollable", !hActive);
    if (!hActive) { hs.style.removeProperty("--hs-h"); htrack.style.transform = ""; return; }
    htrack.scrollLeft = 0;
    hDist = Math.max(0, htrack.scrollWidth - innerWidth);
    hs.style.setProperty("--hs-h", hDist + innerHeight * 1.15 + "px");
  }
  // Botones ← → del carrusel de pasos
  const hsPrev = $("#hsPrev"), hsNext = $("#hsNext");
  function hStep() { const c = htrack.children[1]; return c ? c.offsetWidth + 22 : 340; }
  function hProgress() {
    if (hActive) { const r = hs.getBoundingClientRect(); return clamp(-r.top / (hs.offsetHeight - innerHeight), 0, 1); }
    const m = htrack.scrollWidth - htrack.clientWidth; return m > 0 ? htrack.scrollLeft / m : 0;
  }
  function hGo(dir) {
    if (hActive) {
      const p = clamp(hProgress() + (dir * hStep()) / Math.max(hDist, 1), 0, 1);
      const top = hs.getBoundingClientRect().top + scrollY + Math.max(p, 0.001) * (hs.offsetHeight - innerHeight);
      scrollTo({ top, behavior: "smooth" });
    } else htrack.scrollBy({ left: dir * hStep(), behavior: "smooth" });
    track("steps_nav", { dir });
  }
  let drag = null;
  if (hs) {
  hsPrev.addEventListener("click", () => hGo(-1));
  hsNext.addEventListener("click", () => hGo(1));
  // Arrastrar con el mouse cuando el carrusel es deslizable
  htrack.addEventListener("pointerdown", (e) => {
    if (hActive || e.pointerType !== "mouse") return;
    drag = { x: e.clientX, left: htrack.scrollLeft, moved: false }; htrack.classList.add("is-drag");
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    htrack.style.scrollBehavior = "auto"; htrack.scrollLeft = drag.left - dx;
  });
  addEventListener("pointerup", () => { if (drag) { htrack.classList.remove("is-drag"); htrack.style.scrollBehavior = ""; drag = null; } });
  htrack.addEventListener("scroll", hScroll, { passive: true });
  }
  function hScroll() {
    if (!hs) return;
    const p = hProgress();
    if (hActive) htrack.style.transform = `translate3d(${-p * hDist}px,0,0)`;
    hbar.style.transform = `scaleX(${p})`;
    hsPrev.disabled = p <= 0.005; hsNext.disabled = p >= 0.995;
  }

  /* ------------------------------------------------------------------
     7. La perla de 5 capas (canvas)
     ------------------------------------------------------------------ */
  const LAYER_COLORS = ["#2b6fe0", "#22c3c6", "#ff5b47", "#ffc43d", "#8b6cff"];
  const LAYERS = [
    { n: 4, rings: [62], size: 7 },
    { n: 16, rings: [102], size: 5 },
    { n: 64, rings: [140], size: 3.3 },
    { n: 256, rings: [174, 188], size: 2.4 },
    { n: 1024, rings: [212, 224, 236, 248], size: 1.75 }
  ];
  // rango "derramado": reparte cada capa uniformemente entre las ramas (dígitos base 4 invertidos)
  function rev4(j, digits) { let r = 0; for (let d = 0; d < digits; d++) { r = r * 4 + (j & 3); j >>= 2; } return r; }
  LAYERS.forEach((L, k) => { L.rank = Array.from({ length: L.n }, (_, j) => rev4(j, k + 1)); });
  const capacity = LAYERS.reduce((s, L) => s + L.n, 0); // 1364

  function layerFill(total) {
    let left = Math.max(0, Math.floor(total));
    return LAYERS.map((L) => { const f = Math.min(left, L.n); left -= f; return f; });
  }

  function makePearl(canvas) {
    const ctx = canvas.getContext("2d");
    const S = 560, C = S / 2;
    let dpr = 1, angle = 0, running = false, filled = capacity, highlight = 0, anim = null;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = S * dpr; canvas.height = S * dpr;
    }
    function pos(k, j) {
      const L = LAYERS[k], a = ((j + 0.5) / L.n) * Math.PI * 2 + angle;
      const r = L.rings[j % L.rings.length];
      return [C + Math.cos(a) * r, C + Math.sin(a) * r];
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S, S);
      const fill = layerFill(filled);
      // guías
      ctx.lineWidth = 1;
      LAYERS.forEach((L) => L.rings.forEach((r) => { ctx.strokeStyle = "rgba(255,255,255,.05)"; ctx.beginPath(); ctx.arc(C, C, r, 0, Math.PI * 2); ctx.stroke(); }));
      // conexiones padre → hijo (capas 1-3)
      for (let k = 0; k < 3; k++) {
        const L = LAYERS[k];
        for (let j = 0; j < L.n; j++) {
          const on = L.rank[j] < fill[k];
          const dim = highlight && highlight !== k + 1;
          ctx.strokeStyle = on ? `rgba(127,240,230,${dim ? 0.06 : 0.28})` : "rgba(255,255,255,.05)";
          const [x, y] = pos(k, j);
          const [px, py] = k === 0 ? [C, C] : pos(k - 1, j >> 2);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        }
      }
      // puntos
      LAYERS.forEach((L, k) => {
        const dim = highlight && highlight !== k + 1;
        for (let j = 0; j < L.n; j++) {
          const on = L.rank[j] < fill[k];
          const [x, y] = pos(k, j);
          ctx.globalAlpha = on ? (dim ? 0.18 : 1) : 0.14;
          ctx.fillStyle = on ? LAYER_COLORS[k] : "#ffffff";
          if (on && !dim && L.size > 3) { ctx.shadowColor = LAYER_COLORS[k]; ctx.shadowBlur = 12; } else ctx.shadowBlur = 0;
          ctx.beginPath(); ctx.arc(x, y, highlight === k + 1 && on ? L.size * 1.35 : L.size, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      // ondas que salen del núcleo
      const now = performance.now() / 1000;
      for (let w = 0; w < 3; w++) {
        const ph = ((now * 0.35 + w / 3) % 1), r = 30 + ph * 230;
        ctx.strokeStyle = `rgba(127,240,230,${(1 - ph) * 0.35})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(C, C, r, 0, Math.PI * 2); ctx.stroke();
      }
    }
    function loop() { if (!running) return; angle += 0.0012; draw(); requestAnimationFrame(loop); }
    size(); draw();
    return {
      start() { if (!running) { running = true; requestAnimationFrame(loop); } },
      stop() { running = false; },
      set(n) { filled = n; if (!running) draw(); },
      get() { return filled; },
      highlight(k) { highlight = k; if (!running) draw(); },
      animateTo(to, ms, onStep) {
        cancelAnimationFrame(anim);
        const from = filled, t0 = performance.now();
        const step = (t) => {
          const p = clamp((t - t0) / ms, 0, 1), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          filled = from + (to - from) * e; if (onStep) onStep(filled); if (!running) draw();
          if (p < 1) anim = requestAnimationFrame(step);
        };
        anim = requestAnimationFrame(step);
      },
      resize() { size(); draw(); }
    };
  }

  const pearlCanvas = $("#pearl");
  if (pearlCanvas) {
    const pearl = makePearl(pearlCanvas);
    const readout = $("#pearlCount");
    new IntersectionObserver(([en]) => { en.isIntersecting ? pearl.start() : pearl.stop(); }).observe(pearlCanvas);
    let played = false;
    const play = () => {
      pearl.set(0); readout.textContent = "0";
      pearl.animateTo(capacity, reduced ? 1 : 5200, (v) => { readout.textContent = fmt(v); });
    };
    new IntersectionObserver(([en], obs) => { if (en.isIntersecting && !played) { played = true; play(); obs.disconnect(); } }, { threshold: 0.4 }).observe(pearlCanvas);
    $(".js-pearl-play").addEventListener("click", play);
    $$("#layerList .layer").forEach((b) => {
      const k = +b.dataset.layer;
      const on = () => { $$("#layerList .layer").forEach((x) => x.classList.toggle("is-on", x === b)); pearl.highlight(k); };
      b.addEventListener("mouseenter", on); b.addEventListener("focus", on);
      b.addEventListener("click", () => { on(); track("pearl_layer", { layer: k }); });
      b.addEventListener("mouseleave", () => { b.classList.remove("is-on"); pearl.highlight(0); });
      b.addEventListener("blur", () => { b.classList.remove("is-on"); pearl.highlight(0); });
    });
    addEventListener("resize", () => pearl.resize());
  }

  /* ------------------------------------------------------------------
     8. Mini calculadora de puntos
     ------------------------------------------------------------------ */
  const ptCompra = $("#ptCompra"), ptDesc = $("#ptDesc"), ptOut = $("#ptOut"), ptDescOut = $("#ptDescOut");
  const parseMoney = (s) => parseInt(String(s).replace(/\D/g, ""), 10) || 0;
  function rangeFill(r) { r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min)) * 100 + "%"); }
  // Liquidación de puntos TuConsumo: redondear(descuento × 40% ÷ 360)
  function pointsRaw(compra, descPct) { return (compra * (descPct / 100) * PLAN.porcentajeUtilidad) / PLAN.divisorPuntos; }
  function points(compra, descPct) { return Math.round(pointsRaw(compra, descPct) + 1e-9); }
  const dec2 = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function updPoints() {
    const v = parseMoney(ptCompra.value), d = +ptDesc.value, desc = v * d / 100;
    ptDescOut.textContent = d + "%";
    ptOut.textContent = fmt(points(v, d));
    $("#ptStep1").textContent = money(desc);
    $("#ptStep2").textContent = money(desc * PLAN.porcentajeUtilidad);
    $("#ptStep3").textContent = dec2.format(pointsRaw(v, d));
    $("#ptStep4").textContent = fmt(points(v, d)) + " puntos";
    rangeFill(ptDesc);
  }
  if (ptCompra) {
    ptCompra.addEventListener("input", () => {
      const v = parseMoney(ptCompra.value);
      ptCompra.value = v ? fmt(Math.min(v, 99999999)) : "";
      updPoints();
    });
    ptDesc.addEventListener("input", updPoints);
    updPoints();
  }

  // Simulador de venta para proveedores (misma liquidación de puntos)
  const pvPrice = $("#pvPrice"), pvDisc = $("#pvDisc");
  if (pvPrice && pvDisc) {
    let pvTracked = false;
    const updProv = () => {
      const v = parseMoney(pvPrice.value), d = +pvDisc.value, desc = v * d / 100;
      $("#pvDiscOut").textContent = d + "%";
      $("#pvDesc").textContent = money(desc);
      $("#pvBonus").textContent = money(desc * PLAN.porcentajeUtilidad);
      $("#pvPts").textContent = fmt(points(v, d)) + " puntos";
      rangeFill(pvDisc);
    };
    const onProv = () => { if (!pvTracked) { pvTracked = true; track("prov_sim_start"); } updProv(); };
    pvPrice.addEventListener("input", () => {
      const v = parseMoney(pvPrice.value);
      pvPrice.value = v ? fmt(Math.min(v, 99999999)) : "";
      onProv();
    });
    pvDisc.addEventListener("input", onProv);
    updProv();
  }

  /* ------------------------------------------------------------------
     9. Calculadora principal
     ------------------------------------------------------------------ */
  const cM = $("#cMembers"), cB = $("#cBuy"), cD = $("#cDisc"), cO = $("#cOwn");
  if (cM) {
  const out = {
    m: $("#cMembersOut"), b: $("#cBuyOut"), d: $("#cDiscOut"), o: $("#cOwnOut"),
    total: $("#cTotal"), bank: $("#cBank"), rebuy: $("#cRebuy"), net: $("#cNet"), cash: $("#cCash"),
    pts: $("#cPts"), year: $("#cYear"), says: $("#calcSays"), share: $("#calcShare")
  };
  const calcLayers = $("#calcLayers"), calcBars = $("#calcBars");
  LAYERS.forEach((L, k) => {
    calcLayers.insertAdjacentHTML("beforeend",
      `<div class="cl"><span>Capa ${k + 1}</span><div class="cl__track"><div class="cl__fill" style="background:${LAYER_COLORS[k]};transform:scaleX(0)"></div></div><span>0 / ${fmt(L.n)}</span></div>`);
    calcBars.insertAdjacentHTML("beforeend",
      `<div class="cb"><em>$0</em><i style="background:${LAYER_COLORS[k]};height:0%"></i><small>Capa ${k + 1}</small></div>`);
  });
  const clRows = $$(".cl", calcLayers), cbCols = $$(".cb", calcBars);
  let shown = 0, totalAnim;
  function animateTotal(to) {
    cancelAnimationFrame(totalAnim);
    const from = shown, t0 = performance.now();
    const step = (t) => {
      const p = clamp((t - t0) / 500, 0, 1), e = 1 - Math.pow(1 - p, 3);
      shown = from + (to - from) * e; out.total.textContent = money(shown);
      if (p < 1) totalAnim = requestAnimationFrame(step);
    };
    totalAnim = requestAnimationFrame(step);
    out.total.parentElement.classList.remove("bump"); void out.total.offsetWidth; out.total.parentElement.classList.add("bump");
  }
  function willySays(n, total) {
    const fill = layerFill(n), active = fill.filter(Boolean).length;
    if (n === 0) return "Empieza compartiendo tu enlace: tus primeras 4 personas activan tu capa 1.";
    if (n <= 4) return `¡Tu primera capa ya está en marcha! Cuando cada uno traiga a 4 más, se activa la capa 2.`;
    if (n < 84) return `Con ${fmt(n)} personas ya tienes ${active} capas en movimiento. ¡La capa 3 es la que mejor paga por punto!`;
    if (n < 340) return `¡Con ${fmt(n)} personas ya tienes ${active} capas en movimiento! Cada compra suma puntos para ti.`;
    if (n < capacity) return `¡Tu comunidad ya llega a la capa ${active}! Aquí el crecimiento se multiplica por 4.`;
    return `¡Comunidad completa! 1.364 personas comprando: eso es una perla de gran valor. 💎`;
  }
  let calcTouched = false;
  function calc(fromUser) {
    const n = +cM.value, buy = +cB.value, disc = +cD.value / 100, own = +cO.value;
    [cM, cB, cD, cO].forEach(rangeFill);
    out.m.textContent = fmt(n); out.b.textContent = money(buy); out.d.textContent = cD.value + "%"; out.o.textContent = money(own);

    const pts = points(buy, +cD.value);
    const fill = layerFill(n);
    const per = fill.map((f, k) => f * PLAN.basePorPunto[k] * pts);
    const net = per.reduce((a, b) => a + b, 0);
    const cash = own * PLAN.cashbackPersonal;
    const total = net + cash;

    animateTotal(total);
    out.bank.textContent = money(total * PLAN.retiroBanco);
    out.rebuy.textContent = money(total * PLAN.recompra);
    out.net.textContent = money(net); out.cash.textContent = money(cash);
    out.pts.textContent = fmt(pts); out.year.textContent = money(total * 12);
    out.says.textContent = own === 0
      ? "Recuerda: necesitas una compra personal al mes para mantenerte activo y poder retirar."
      : willySays(n, total);

    const maxPer = Math.max(...per, 1);
    fill.forEach((f, k) => {
      clRows[k].querySelector(".cl__fill").style.transform = `scaleX(${f / LAYERS[k].n})`;
      clRows[k].lastElementChild.textContent = `${fmt(f)} / ${fmt(LAYERS[k].n)}`;
      cbCols[k].querySelector("i").style.height = (per[k] / maxPer) * 100 + "%";
      cbCols[k].querySelector("em").textContent = per[k] >= 1e6 ? "$" + (per[k] / 1e6).toFixed(1).replace(".", ",") + "M" : per[k] >= 1000 ? "$" + Math.round(per[k] / 1000) + "k" : money(per[k]);
    });
    $$(".chips .chip[data-members]").forEach((c) => c.classList.toggle("is-on", +c.dataset.members === n));

    const msg = `Hola, usé la calculadora de Willy en TuConsumo:\n• Comunidad: ${fmt(n)} personas\n• Compra promedio: ${money(buy)} (${cD.value}% de descuento)\n• Mi compra personal: ${money(own)}\n• Estimado mensual: ${money(total)} (${money(total * PLAN.retiroBanco)} a mi banco)\nQuiero saber cómo empezar.`;
    out.share.href = waUrl(msg);
    if (fromUser && !calcTouched) { calcTouched = true; track("calc_start"); }
  }
  let calcDebounce;
  [cM, cB, cD, cO].forEach((r) => r.addEventListener("input", () => {
    calc(true);
    clearTimeout(calcDebounce);
    calcDebounce = setTimeout(() => track("calc_change", { members: +cM.value, buy: +cB.value, disc: +cD.value, own: +cO.value }), 1200);
  }));
  $$(".chips .chip[data-members]").forEach((c) => c.addEventListener("click", () => {
    cM.value = c.dataset.members; calc(true); track("calc_scenario", { members: +c.dataset.members });
    if (+c.dataset.members === capacity) confetti(c);
  }));
  cM.addEventListener("change", () => { if (+cM.value === capacity) confetti(out.total); });
  calc(false);
  }

  /* ------------------------------------------------------------------
     10. Espacios de video de Willy + modal
     ------------------------------------------------------------------ */
  const VIDEOS = CFG.videos || {};
  const POSTER = asset("assets/img/willy-hero.webp");
  // Textos que dicen "video" y cambian a "audio" mientras ese espacio solo tiene audio
  $$("[data-av]").forEach((el) => {
    const v = VIDEOS[el.dataset.av];
    if (v && !v.src && v.audio && el.dataset.avAudio) el.textContent = el.dataset.avAudio;
  });
  $$(".video-slot[data-video]").forEach((slot) => {
    const key = slot.dataset.video, v = VIDEOS[key] || { title: "Video de Willy" };
    const isAudio = !v.src && !!v.audio, ready = !!v.src || isAudio;
    slot.innerHTML = `
      <button class="vcard ${ready ? "is-ready" : "is-soon"} js-video" data-video="${key}" data-track="video_${key}">
        <span class="vcard__thumb"><img src="${asset(v.poster) || POSTER}" alt="" loading="lazy"><span class="vcard__btn"><span class="play-ic"></span></span></span>
        <span class="vcard__meta">
          <small>${isAudio ? "🎧 Audio de Willy" : ready ? "▶ Video de Willy" : "🎬 Video próximamente"}</small>
          <b>${v.title || "Video de Willy"}</b>
          <span>${ready ? (v.duration ? v.duration + " min" : "Reproducir") : "Willy está grabando este video"}</span>
        </span>
      </button>`;
  });

  const modal = $("#videoModal"), frame = $("#videoFrame"), vTitle = $("#videoTitle"), mBox = $(".modal__box", modal);
  let lastFocus = null;
  function embedFor(src, poster) {
    let m;
    if ((m = src.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{6,})/)))
      return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video de Willy"></iframe>`;
    if ((m = src.match(/vimeo\.com\/(?:video\/)?(\d+)/)))
      return `<iframe src="https://player.vimeo.com/video/${m[1]}?autoplay=1&title=0&byline=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Video de Willy"></iframe>`;
    // Se devuelve el elemento mismo (no su outerHTML): un <video> con autoplay que se crea y no se
    // inserta igual se reproduce en segundo plano, y se oía doble y seguía sonando al cerrar.
    const vid = document.createElement("video");
    vid.controls = true; vid.playsInline = true; vid.preload = "auto"; vid.poster = poster || POSTER;
    vid.src = src;
    return vid;
  }
  // Detiene y descarga todo lo que esté sonando en el modal antes de vaciarlo
  function stopMedia() {
    $$("video, audio", frame).forEach((m) => { m.pause(); m.removeAttribute("src"); m.load(); });
    frame.innerHTML = "";
  }
  function openVideo(key) {
    const v = VIDEOS[key];
    const isAudio = v && !v.src && !!v.audio;
    if (!v || (!v.src && !isAudio)) { toast("🎬 Willy está grabando este video. ¡Muy pronto lo verás aquí!"); return; }
    stopMedia();
    if (modal.hidden) lastFocus = document.activeElement;
    vTitle.textContent = v.title || "Video de Willy";
    mBox.classList.toggle("is-audio", isAudio);
    mBox.classList.toggle("is-vertical", !isAudio && !!v.vertical && !v.ratio);
    mBox.classList.toggle("is-custom", !isAudio && !!v.ratio);
    if (v.ratio && !isAudio) mBox.style.setProperty("--vr", v.ratio); else mBox.style.removeProperty("--vr");
    if (isAudio) {
      frame.innerHTML = `<div class="audio-player"><img src="${asset(v.poster) || POSTER}" alt="Willy"><p>🎧 Escucha a Willy mientras termina de grabar el video</p></div>`;
      const au = document.createElement("audio");
      au.controls = true; au.preload = "auto"; au.src = asset(v.audio);
      frame.firstChild.appendChild(au);
    } else {
      const el = embedFor(asset(v.src), asset(v.poster));
      if (typeof el === "string") frame.innerHTML = el; else frame.appendChild(el);
    }
    modal.hidden = false; document.body.style.overflow = "hidden";
    // Arranca solo el reproductor que quedó dentro del modal (uno a la vez)
    const media = $("video, audio", frame);
    if (media) { const p = media.play(); if (p && p.catch) p.catch(() => {}); }
    $(".modal__x", modal).focus();
    track("video_play", { video: key });
  }
  function closeVideo() {
    stopMedia(); modal.hidden = true; document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".js-video");
    if (b) { e.preventDefault(); openVideo(b.dataset.video); }
    if (e.target.closest("[data-close]")) closeVideo();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeVideo(); });

  /* ------------------------------------------------------------------
     11. Pestañas de documentos
     ------------------------------------------------------------------ */
  $$(".tabs .tab").forEach((t) => t.addEventListener("click", () => {
    $$(".tabs .tab").forEach((x) => {
      const on = x === t;
      x.classList.toggle("is-on", on); x.setAttribute("aria-selected", on);
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
  }));

  /* FAQ: registra qué preguntas se abren */
  $$(".faq details").forEach((d) => d.addEventListener("toggle", () => {
    if (d.open) track("faq_open", { question: d.querySelector("summary").textContent });
  }));


  /* ------------------------------------------------------------------
     12. Capa de efectos (v2)
     ------------------------------------------------------------------ */
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;

  // Confeti
  function confetti(from) {
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colors = ["#ff5b47", "#22c3c6", "#ffc43d", "#2b6fe0", "#8b6cff"];
    for (let i = 0; i < 70; i++) {
      const el = document.createElement("i"); el.className = "confetti";
      el.style.background = colors[i % colors.length]; el.style.left = cx + "px"; el.style.top = cy + "px";
      document.body.appendChild(el);
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 260;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 220;
      el.animate([
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${dx}px,${dy + 420}px) rotate(${Math.random() * 900 - 450}deg)`, opacity: 0 }
      ], { duration: 1400 + Math.random() * 800, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => el.remove();
    }
  }
  window.tcConfetti = confetti;

  // Títulos palabra por palabra
  $$(".title, .final__title").forEach((t) => {
    // Agrupa en "palabras" todo lo que no está separado por espacios (así "ganancias?" no se parte).
    const words = []; let cur = null;
    const push = (node) => { if (!cur) { cur = []; words.push(cur); } cur.push(node); };
    [...t.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { cur = null; words.push(" "); } else push(document.createTextNode(w));
        });
      } else if (n.nodeName === "BR") { cur = null; words.push(n); }
      else push(n);
    });
    t.textContent = "";
    let i = 0;
    words.forEach((w) => {
      if (w === " ") { t.appendChild(document.createTextNode(" ")); return; }
      if (w.nodeName === "BR") { t.appendChild(w); return; }
      const o = document.createElement("span"); o.className = "sw";
      const inn = document.createElement("span"); inn.style.setProperty("--i", i++);
      w.forEach((n) => inn.appendChild(n)); o.appendChild(inn); t.appendChild(o);
    });
    if (!t.classList.contains("reveal") && !t.closest(".reveal")) io.observe(t);
  });

  // Brillo que sigue el mouse + tilt 3D en tarjetas
  const glowSel = ".role, .hcard, .flow li, .status__card, .dos__col, .prov-stats div, .who > div, .wfeat, .layer, .vs__col, .mini-calc, .base, .docs, .rut, .zero, .calc__inputs, .prov-flow li, .donut-card, .prov-why li, .prov-steps li, .prov-ops article, .prov-team__card, .prov-sim";
  $$(glowSel).forEach((el) => {
    el.classList.add("glow");
    const fx = document.createElement("span"); fx.className = "glow-fx"; el.prepend(fx);
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--gx", e.clientX - r.left + "px"); el.style.setProperty("--gy", e.clientY - r.top + "px");
    });
  });
  if (fine) {
    $$(".hcard, .role, .status__card, .prov-stats div, .donut-card, .media-card, .dos__col, .zero, .rut, .prov-team__card").forEach((el) => {
      el.classList.add("tilt3d");
      const lift = el.matches(".hcard, .prov-stats div") ? -8 : -4;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add("is-tilting");
        el.style.transform = `perspective(900px) translateY(${lift}px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.classList.remove("is-tilting"); el.style.transform = ""; });
    });
    $$(".btn--lg").forEach((b) => {
      if (b.classList.contains("magnetic")) return;
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.12}px, ${(e.clientY - r.top - r.height / 2) * 0.2 - 3}px)`;
      });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
  }

  // Ripple en botones
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn, .hs-btn, .chip");
    if (!b || !b.classList.contains("btn")) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height);
    const s = document.createElement("span"); s.className = "ripple";
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(s); setTimeout(() => s.remove(), 700);
  });

  // Parallax del mouse en el hero
  const heroEl = $(".hero");
  if (fine && heroEl) heroEl.addEventListener("pointermove", (e) => {
    heroEl.style.setProperty("--hx", (e.clientX / innerWidth - 0.5).toFixed(3));
    heroEl.style.setProperty("--hy", (e.clientY / innerHeight - 0.5).toFixed(3));
  });

  // Partículas: monedas y destellos que suben
  $$(".hero .hero__bg, .final .hero__bg").forEach((bg) => {
    const cv = document.createElement("canvas"); cv.className = "hero-particles"; bg.appendChild(cv);
    const ctx = cv.getContext("2d"); let W = 0, H = 0, dpr = 1, on = false, mx = -999, my = -999;
    const cols = ["#ff5b47", "#22c3c6", "#ffc43d", "#2b6fe0", "#8b6cff"];
    const P = Array.from({ length: 46 }, () => ({}));
    const reset = (p, init) => {
      p.x = Math.random() * W; p.y = init ? Math.random() * H : H + 20;
      p.r = 2 + Math.random() * 6; p.v = 0.25 + Math.random() * 0.7; p.s = Math.random() * Math.PI * 2;
      p.c = cols[(Math.random() * cols.length) | 0]; p.coin = Math.random() < 0.28; p.a = 0.25 + Math.random() * 0.5;
    };
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = bg.clientWidth; H = bg.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); P.forEach((p) => reset(p, true));
    addEventListener("resize", size);
    bg.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    const tick = () => {
      if (!on) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      P.forEach((p) => {
        p.y -= p.v; p.s += 0.02; p.x += Math.sin(p.s) * 0.4;
        const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
        if (d < 110) { p.x += (dx / d) * 2.2; p.y += (dy / d) * 2.2; }
        if (p.y < -20) reset(p);
        ctx.globalAlpha = p.a;
        if (p.coin) {
          ctx.fillStyle = "#ffc43d"; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r + 4, (p.r + 4) * Math.abs(Math.cos(p.s)) + 1, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e09b00"; ctx.font = `800 ${p.r + 5}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          if (Math.abs(Math.cos(p.s)) > 0.4) ctx.fillText("$", p.x, p.y + 0.5);
        } else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
      });
      ctx.globalAlpha = 1; requestAnimationFrame(tick);
    };
    new IntersectionObserver(([en]) => { const was = on; on = en.isIntersecting; if (on && !was) { size(); requestAnimationFrame(tick); } }).observe(bg);
  });

  // Cursor personalizado
  if (fine) {
    const ring = document.createElement("div"), dot = document.createElement("div");
    ring.className = "cursor"; dot.className = "cursor-dot"; document.body.append(ring, dot);
    let tx = 0, ty = 0, cx = 0, cy = 0;
    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY; ring.classList.add("is-on"); dot.classList.add("is-on");
      dot.style.transform = `translate(${tx}px,${ty}px)`;
      ring.classList.toggle("is-hover", !!e.target.closest("a, button, summary, input, .layer, .hcard"));
    });
    document.addEventListener("pointerleave", () => { ring.classList.remove("is-on"); dot.classList.remove("is-on"); });
    (function follow() { cx += (tx - cx) * 0.18; cy += (ty - cy) * 0.18; ring.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(follow); })();
  }

  $("#year").textContent = new Date().getFullYear();

  /* Arranque */
  setupHScroll();
  onScroll();
  addEventListener("load", () => { setupHScroll(); onScroll(); });
})();
