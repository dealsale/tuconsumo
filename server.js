/* ==========================================================================
   TuConsumo · Landing con Willy — servidor
   - Sirve el sitio estático (index.html, proveedores/, innpulsa.html, assets/).
   - /api/willy: chat de Willy con DeepSeek. La llave vive SOLO aquí (variable
     DEEPSEEK_API_KEY en Railway); el navegador nunca la ve.
   Sin dependencias: solo Node 20+.
   ========================================================================== */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

/* ---------------- Configuración de Willy (variables de entorno) ---------------- */
const DS_KEY = (process.env.DEEPSEEK_API_KEY || "").trim();
const DS_MODEL = (process.env.DEEPSEEK_MODEL || "deepseek-flash").trim();
const DS_URL = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "") + "/chat/completions";
const LIMITE_IP = Number(process.env.WILLY_LIMITE_POR_IP) || 20;          // mensajes por IP…
const VENTANA_IP_MS = 10 * 60 * 1000;                                       // …cada 10 minutos
const LIMITE_DIARIO = Number(process.env.WILLY_LIMITE_DIARIO) || 3000;     // tope global por día (controla el gasto)
const MAX_TOKENS = Number(process.env.WILLY_MAX_TOKENS) || 600;
const MAX_MENSAJES = 16, MAX_CARACTERES = 800;

const INSTRUCCIONES = fs.readFileSync(path.join(ROOT, "willy", "instrucciones.md"), "utf8");

/* ---------------- Utilidades HTTP ---------------- */
const SEGURIDAD = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
function json(res, status, obj, extra = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(body) }, SEGURIDAD, extra));
  res.end(body);
}
function ipDe(req) {
  // Railway pone la IP real en X-Real-IP; X-Forwarded-For: la última entrada la agrega el proxy.
  const real = req.headers["x-real-ip"];
  if (real) return String(real).trim();
  const xff = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1] : req.socket.remoteAddress || "?";
}
function leerCuerpo(req, max = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > max) { reject(Object.assign(new Error("muy grande"), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/* ---------------- Límites de uso ---------------- */
const porIp = new Map();
let dia = new Date().toISOString().slice(0, 10), usoDia = 0;
function permitir(ip) {
  const hoy = new Date().toISOString().slice(0, 10);
  if (hoy !== dia) { dia = hoy; usoDia = 0; }
  if (usoDia >= LIMITE_DIARIO) return "dia";
  const ahora = Date.now();
  const lista = (porIp.get(ip) || []).filter((t) => ahora - t < VENTANA_IP_MS);
  if (lista.length >= LIMITE_IP) { porIp.set(ip, lista); return "ip"; }
  lista.push(ahora); porIp.set(ip, lista); usoDia++;
  return "";
}
setInterval(() => {
  const ahora = Date.now();
  for (const [ip, l] of porIp) if (!l.some((t) => ahora - t < VENTANA_IP_MS)) porIp.delete(ip);
}, 60 * 1000).unref();

/* ---------------- /api/willy ---------------- */
const PAGINAS = { compradores: "la landing de compradores y consultores", proveedores: "la landing de proveedores (negocios que quieren vender)" };

async function chatWilly(req, res) {
  // Solo desde este mismo sitio (evita que otras páginas usen el chat y gasten la llave).
  const origin = req.headers.origin;
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch (e) { /* origen inválido */ }
    if (host !== req.headers.host) return json(res, 403, { error: "Origen no permitido." });
  }
  if (!DS_KEY) return json(res, 503, { error: "Willy todavía no está conectado." });

  let datos;
  try { datos = JSON.parse(await leerCuerpo(req)); } catch (e) {
    return json(res, e.status || 400, { error: "Solicitud inválida." });
  }
  const msgs = Array.isArray(datos && datos.messages) ? datos.messages : [];
  const limpios = msgs
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_MENSAJES)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, m.role === "user" ? MAX_CARACTERES : 2000) }));
  while (limpios.length && limpios[0].role !== "user") limpios.shift();
  if (!limpios.length || limpios[limpios.length - 1].role !== "user") return json(res, 400, { error: "Falta tu pregunta." });

  const bloqueo = permitir(ipDe(req));
  if (bloqueo) {
    return json(res, 429, { error: bloqueo === "dia"
      ? "Willy atendió muchísimas preguntas hoy. Escríbenos por WhatsApp y te respondemos."
      : "Vas muy rápido 😅 Espera unos minutos y vuelve a preguntarme." });
  }

  const pagina = PAGINAS[datos.page] || PAGINAS.compradores;
  const sistema = INSTRUCCIONES + `\n\n## Contexto\nLa persona está en ${pagina}. Fecha de hoy: ${new Date().toLocaleDateString("es-CO", { timeZone: "America/Bogota", dateStyle: "long" })}.`;

  const ctrl = new AbortController();
  const corte = setTimeout(() => ctrl.abort(), 45 * 1000);
  req.on("close", () => { if (!res.writableEnded) ctrl.abort(); });

  let r;
  try {
    r = await fetch(DS_URL, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + DS_KEY },
      body: JSON.stringify({
        model: DS_MODEL,
        messages: [{ role: "system", content: sistema }, ...limpios],
        stream: true,
        max_tokens: MAX_TOKENS,
        temperature: 0.6,
        thinking: { type: "disabled" },
      }),
    });
  } catch (e) {
    clearTimeout(corte);
    console.error("[willy] sin conexión con DeepSeek:", e.message);
    return json(res, 502, { error: "No pude conectarme ahora. Intenta de nuevo en un momento." });
  }
  if (!r.ok || !r.body) {
    clearTimeout(corte);
    const detalle = await r.text().catch(() => "");
    console.error("[willy] DeepSeek respondió", r.status, detalle.slice(0, 500));
    return json(res, 502, { error: "Willy tuvo un problema para responder. Intenta de nuevo en un momento." });
  }

  // Reenvía solo el texto, a medida que llega (streaming).
  res.writeHead(200, Object.assign({ "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" }, SEGURIDAD));
  const decoder = new TextDecoder();
  let buffer = "", escrito = 0;
  try {
    for await (const chunk of r.body) {
      buffer += decoder.decode(chunk, { stream: true });
      let i;
      while ((i = buffer.indexOf("\n")) >= 0) {
        const linea = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!linea.startsWith("data:")) continue;
        const dato = linea.slice(5).trim();
        if (dato === "[DONE]") continue;
        try {
          const delta = JSON.parse(dato).choices?.[0]?.delta?.content;
          if (delta) { res.write(delta); escrito += delta.length; }
        } catch (e) { /* línea parcial o keep-alive */ }
      }
    }
  } catch (e) {
    if (!res.writableEnded && !req.destroyed) console.error("[willy] corte del stream:", e.message);
  } finally {
    clearTimeout(corte);
  }
  if (!escrito) res.write("Uy, me quedé sin palabras 😅 ¿Me repites la pregunta?");
  res.end();
}

/* ---------------- Archivos estáticos ---------------- */
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".ico": "image/x-icon", ".avif": "image/avif", ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".woff": "font/woff", ".pdf": "application/pdf",
  ".xml": "application/xml; charset=utf-8", ".webmanifest": "application/manifest+json",
};
const COMPRIMIBLE = /^(text\/|application\/(json|xml|manifest)|image\/svg)/;
const gzCache = new Map();

// Solo se publica lo que es del sitio: páginas .html y la carpeta assets/.
function publicable(rel) {
  const partes = rel.split("/");
  if (partes.some((p) => !p || p.startsWith("."))) return false;
  if (partes[0] === "assets") return true;
  return rel.endsWith(".html");
}

function noEncontrado(res) {
  const body = "404 · Página no encontrada";
  res.writeHead(404, Object.assign({ "Content-Type": "text/plain; charset=utf-8", "Content-Length": Buffer.byteLength(body) }, SEGURIDAD));
  res.end(body);
}

function servirArchivo(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname).replace(/^\/+/, ""); } catch (e) { return noEncontrado(res); }
  if (rel.includes("\0") || rel.includes("\\")) return noEncontrado(res);
  let abs = path.join(ROOT, rel);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return noEncontrado(res);

  let st;
  try { st = fs.statSync(abs); } catch (e) { return noEncontrado(res); }
  if (st.isDirectory()) {
    if (rel && !pathname.endsWith("/")) {
      const q = req.url.indexOf("?");
      res.writeHead(308, { Location: pathname + "/" + (q >= 0 ? req.url.slice(q) : "") });
      return res.end();
    }
    rel = (rel ? rel.replace(/\/$/, "") + "/" : "") + "index.html";
    abs = path.join(ROOT, rel);
    try { st = fs.statSync(abs); } catch (e) { return noEncontrado(res); }
  }
  if (!st.isFile() || !publicable(rel.split(path.sep).join("/"))) return noEncontrado(res);

  const ext = path.extname(abs).toLowerCase();
  const tipo = TIPOS[ext] || "application/octet-stream";
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers = Object.assign({
    "Content-Type": tipo,
    "ETag": etag,
    "Last-Modified": st.mtime.toUTCString(),
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    "Accept-Ranges": "bytes",
  }, SEGURIDAD);

  if (req.headers["if-none-match"] === etag) { res.writeHead(304, headers); return res.end(); }

  // Rangos (necesarios para que los videos y audios se reproduzcan bien, sobre todo en iPhone).
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    let ini, fin;
    if (m && (m[1] || m[2])) {
      if (m[1]) { ini = Number(m[1]); fin = m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1; }
      else { ini = Math.max(0, st.size - Number(m[2])); fin = st.size - 1; }
    }
    if (ini === undefined || ini > fin || ini >= st.size) {
      res.writeHead(416, Object.assign({}, headers, { "Content-Range": `bytes */${st.size}` }));
      return res.end();
    }
    res.writeHead(206, Object.assign(headers, { "Content-Range": `bytes ${ini}-${fin}/${st.size}`, "Content-Length": fin - ini + 1 }));
    if (req.method === "HEAD") return res.end();
    return fs.createReadStream(abs, { start: ini, end: fin }).pipe(res);
  }

  const gzip = COMPRIMIBLE.test(tipo) && /\bgzip\b/.test(req.headers["accept-encoding"] || "") && st.size > 1024;
  if (gzip) {
    let gz = gzCache.get(abs);
    if (!gz || gz.etag !== etag) { gz = { etag, buf: zlib.gzipSync(fs.readFileSync(abs), { level: 6 }) }; gzCache.set(abs, gz); }
    res.writeHead(200, Object.assign(headers, { "Content-Encoding": "gzip", "Vary": "Accept-Encoding", "Content-Length": gz.buf.length }));
    return res.end(req.method === "HEAD" ? undefined : gz.buf);
  }
  res.writeHead(200, Object.assign(headers, { "Content-Length": st.size }));
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(abs).pipe(res);
}

/* ---------------- Rutas ---------------- */
const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, "http://x"); } catch (e) { res.writeHead(400); return res.end(); }
  const p = url.pathname;

  if (p === "/api/willy") {
    if (req.method !== "POST") return json(res, 405, { error: "Usa POST." }, { Allow: "POST" });
    return chatWilly(req, res).catch((e) => {
      console.error("[willy] error:", e);
      if (!res.headersSent) json(res, 500, { error: "Algo salió mal. Intenta de nuevo." }); else res.end();
    });
  }
  if (p === "/api/willy/estado") return json(res, 200, { activo: Boolean(DS_KEY) });
  if (p === "/salud") return json(res, 200, { ok: true });

  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
  servirArchivo(req, res, p);
});

server.keepAliveTimeout = 65 * 1000;
server.listen(PORT, () => {
  console.log(`TuConsumo · Willy escuchando en el puerto ${PORT} · chat ${DS_KEY ? "ACTIVO con " + DS_MODEL : "APAGADO (falta DEEPSEEK_API_KEY)"}`);
});
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => server.close(() => process.exit(0)));
