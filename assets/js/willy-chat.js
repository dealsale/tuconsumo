/* ==========================================================================
   TuConsumo · Chat de Willy (botón flotante)
   Habla con /api/willy (server.js), que conecta con DeepSeek.
   El botón solo aparece si el servidor tiene la llave configurada.
   ========================================================================== */
(() => {
  "use strict";
  const API = "/api/willy";
  const CFG = window.TC_CONFIG || {};
  const WA = (CFG.links && CFG.links.whatsapp) || "573205640519";
  const ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  const AVATAR = new URL("assets/img/willy-avatar.jpg", ROOT).href;
  const PAGE = /\/proveedores(\/|$)/.test(location.pathname) ? "proveedores" : "compradores";
  const KEY = "tc_willy_chat_" + PAGE;
  const SUGERENCIAS = PAGE === "proveedores"
    ? ["¿Cuánto cuesta vender aquí?", "¿Qué necesito para publicar?", "¿Cuándo recibo el dinero?", "¿Quién despacha y factura?"]
    : ["¿Cuánto cuesta inscribirme?", "¿Cómo se calculan los puntos?", "¿Cómo retiro mi dinero?", "¿Qué documentos necesito?"];
  const BIENVENIDA = PAGE === "proveedores"
    ? "¡Hola! Soy **Willy** 👋 Cuéntame de tu negocio o pregúntame cómo vender en TuConsumo."
    : "¡Hola! Soy **Willy** 👋 Pregúntame lo que quieras sobre TuConsumo: cómo funciona, los puntos, la billetera o cómo registrarte.";

  const track = (event, params = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: "tc_" + event }, params));
    if (window.fbq) window.fbq("trackCustom", "tc_" + event, params);
  };

  /* ---------- Texto seguro con un poco de formato ---------- */
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
  }
  function render(text) {
    const out = []; let lista = null;
    for (const raw of text.split("\n")) {
      const l = raw.trim();
      const item = /^([-*•]|\d+[.)])\s+(.*)$/.exec(l);
      if (item) {
        const tag = /\d/.test(item[1]) ? "ol" : "ul";
        if (!lista || lista.tag !== tag) { if (lista) out.push(`</${lista.tag}>`); lista = { tag }; out.push(`<${tag}>`); }
        out.push(`<li>${inline(item[2])}</li>`);
        continue;
      }
      if (lista) { out.push(`</${lista.tag}>`); lista = null; }
      if (l) out.push(`<p>${inline(l.replace(/^#+\s*/, ""))}</p>`);
    }
    if (lista) out.push(`</${lista.tag}>`);
    return out.join("");
  }

  /* ---------- Interfaz ---------- */
  const root = document.createElement("div");
  root.className = "wchat";
  root.innerHTML = `
    <button class="wchat__fab" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="wchatPanel">
      <span class="wchat__fab-img"><img src="${AVATAR}" alt="" width="52" height="52"></span>
      <span class="wchat__fab-txt"><small>¿Tienes dudas?</small>Pregúntale a Willy</span>
      <span class="wchat__fab-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z"/></svg></span>
    </button>
    <section class="wchat__panel" id="wchatPanel" role="dialog" aria-modal="false" aria-label="Chat con Willy" hidden>
      <header class="wchat__head">
        <img src="${AVATAR}" alt="" width="42" height="42">
        <div><b>Willy</b><small><i></i> Asistente virtual de TuConsumo</small></div>
        <button class="wchat__reset" type="button" title="Nueva conversación" aria-label="Nueva conversación"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button>
        <button class="wchat__x" type="button" aria-label="Cerrar chat"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </header>
      <div class="wchat__log" aria-live="polite"></div>
      <div class="wchat__chips"></div>
      <form class="wchat__form" autocomplete="off">
        <textarea rows="1" maxlength="800" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta para Willy"></textarea>
        <button type="submit" aria-label="Enviar"><svg viewBox="0 0 24 24"><path d="M4 12 20 4l-6 16-3-7z"/></svg></button>
      </form>
      <p class="wchat__note">Willy es un asistente con IA y puede equivocarse. Para tu cuenta o pedidos: <a href="https://wa.me/${WA}?text=${encodeURIComponent("Hola, necesito soporte de TuConsumo.")}" target="_blank" rel="noopener">WhatsApp</a>. No compartas datos personales.</p>
    </section>`;

  const fab = root.querySelector(".wchat__fab");
  const panel = root.querySelector(".wchat__panel");
  const log = root.querySelector(".wchat__log");
  const chips = root.querySelector(".wchat__chips");
  const form = root.querySelector(".wchat__form");
  const input = form.querySelector("textarea");
  const send = form.querySelector("button");

  let historia = [];
  try { historia = JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch (e) { historia = []; }
  const guardar = () => { try { sessionStorage.setItem(KEY, JSON.stringify(historia.slice(-30))); } catch (e) { /* sin storage */ } };
  let ocupado = false;

  function burbuja(role, text) {
    const el = document.createElement("div");
    el.className = "wchat__msg wchat__msg--" + (role === "user" ? "yo" : "willy");
    if (role === "user") el.textContent = text; else el.innerHTML = render(text);
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }
  function pintar() {
    log.innerHTML = "";
    burbuja("assistant", BIENVENIDA);
    historia.forEach((m) => burbuja(m.role, m.content));
    chips.hidden = historia.length > 0;
  }
  chips.innerHTML = SUGERENCIAS.map((s) => `<button type="button">${esc(s)}</button>`).join("");
  chips.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) preguntar(b.textContent); });

  function abrir() {
    panel.hidden = false;
    requestAnimationFrame(() => root.classList.add("is-open"));
    fab.setAttribute("aria-expanded", "true");
    log.scrollTop = log.scrollHeight;
    if (matchMedia("(min-width: 641px)").matches) input.focus();
    track("willy_chat_open", { page_type: PAGE });
  }
  function cerrar() {
    root.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!root.classList.contains("is-open")) panel.hidden = true; }, 250);
  }
  fab.addEventListener("click", () => (root.classList.contains("is-open") ? cerrar() : abrir()));
  root.querySelector(".wchat__x").addEventListener("click", () => { cerrar(); fab.focus(); });
  root.querySelector(".wchat__reset").addEventListener("click", () => { if (ocupado) return; historia = []; guardar(); pintar(); input.focus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("is-open")) { cerrar(); fab.focus(); } });

  const ajustar = () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 120) + "px"; };
  input.addEventListener("input", ajustar);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); preguntar(input.value); });

  async function preguntar(texto) {
    texto = (texto || "").trim().slice(0, 800);
    if (!texto || ocupado) return;
    ocupado = true; send.disabled = true; chips.hidden = true;
    input.value = ""; ajustar();
    historia.push({ role: "user", content: texto }); guardar();
    burbuja("user", texto);
    const el = burbuja("assistant", "");
    el.classList.add("is-typing");
    el.innerHTML = "<span></span><span></span><span></span>";
    track("willy_chat_send", { page_type: PAGE, turn: historia.filter((m) => m.role === "user").length });

    let respuesta = "";
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: PAGE, messages: historia.slice(-16) }),
      });
      if (!r.ok || !r.body) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || "No pude responder ahora.");
      }
      const reader = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        respuesta += dec.decode(value, { stream: true });
        el.classList.remove("is-typing");
        el.innerHTML = render(respuesta);
        log.scrollTop = log.scrollHeight;
      }
      respuesta += dec.decode();
      if (!respuesta.trim()) throw new Error("No pude responder ahora.");
      el.innerHTML = render(respuesta);
      historia.push({ role: "assistant", content: respuesta }); guardar();
    } catch (e) {
      historia.pop(); guardar();   // la pregunta no quedó respondida: no se envía otra vez como historia
      el.classList.remove("is-typing");
      el.classList.add("is-error");
      el.innerHTML = render((respuesta ? respuesta + "\n\n" : "") + (e.message || "No pude responder ahora.") +
        `\n[Escríbenos por WhatsApp](https://wa.me/${WA}?text=${encodeURIComponent("Hola, tengo una pregunta: " + texto)})`);
      if (!respuesta) input.value = texto;
    } finally {
      ocupado = false; send.disabled = false;
      log.scrollTop = log.scrollHeight;
    }
  }

  /* ---------- Solo aparece si Willy está conectado ---------- */
  fetch(API + "/estado", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { activo: false }))
    .then((d) => {
      if (!d.activo) return;
      pintar();
      document.body.appendChild(root);
      requestAnimationFrame(() => root.classList.add("is-ready"));
    })
    .catch(() => { /* sin servidor (p. ej. hosting estático): no se muestra el botón */ });
})();
