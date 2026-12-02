/* ==========================================================================
   CONFIGURACIÓN DE LA LANDING · TuConsumo con Willy
   Este es el ÚNICO archivo que necesitas editar para:
   - Subir / cambiar los videos de Willy
   - Cambiar enlaces de registro, compra y WhatsApp
   - Activar Google Tag Manager / Meta Pixel / GA4 para la campaña
   ========================================================================== */
window.TC_CONFIG = {
  /* ---------- Enlaces principales ---------- */
  links: {
    marketplace: "https://tuconsumo.com.co/",
    // Enlace de "Compra, recomienda y gana" → "Regístrame para recibir bonificación"
    registro: "https://tuconsumo.com.co/",
    // Registro de proveedores (vendedores)
    proveedores: "https://tuconsumo.com.co/",
    whatsapp: "573205640519",
    email: "info@tuconsumo.com.co"
  },

  /* ---------- Videos de Willy ----------
     Cada espacio de video de la página tiene un id. Para activarlo, pon en `src`:
       - Un enlace de YouTube  (https://youtu.be/XXXX o https://www.youtube.com/watch?v=XXXX)
       - Un enlace de YouTube Shorts (https://youtube.com/shorts/XXXX)
       - Un enlace de Vimeo    (https://vimeo.com/123456)
       - Un archivo propio     ("assets/video/bienvenida.mp4")
     Si `src` está vacío, el espacio muestra "Video próximamente".
     `vertical: true` para videos 9:16 (Reels / TikTok / Shorts).
     `ratio` (ancho ÷ alto) para videos con otra proporción, y `poster` para la
     imagen de portada (opcional).
     `audio`: TEMPORAL (voz "El Faraon", ElevenLabs). Mientras `src` esté vacío se reproduce este audio de
     Willy; en cuanto pongas el video en `src`, se muestra el video.        */
  videos: {
    // Videos 16:9 de Willy con la voz "El Faraon" (HeyGen Avatar 6 Turbo vía ElevenLabs).
    // Pendientes con otra cuenta: puntos, calculadora y registro (siguen con audio mientras tanto).
    bienvenida:  { src: "assets/video/bienvenida.mp4?v=3",   audio: "assets/audio/bienvenida.mp3?v=2",   poster: "assets/img/poster-willy.jpg", title: "Willy te da la bienvenida", duration: "0:35" },
    ecosistema:  { src: "assets/video/ecosistema.mp4?v=3",   audio: "assets/audio/ecosistema.mp3?v=2",   poster: "assets/img/poster-willy.jpg", title: "¿Qué es TuConsumo?",               duration: "0:44" },
    comoFunciona:{ src: "assets/video/comoFunciona.mp4?v=3", audio: "assets/audio/comoFunciona.mp3?v=2", poster: "assets/img/poster-willy.jpg", title: "Compra, usa, comparte y gana",     duration: "0:48" },
    comunidad:   { src: "assets/video/comunidad.mp4?v=3",    audio: "assets/audio/comunidad.mp3?v=2",    poster: "assets/img/poster-willy.jpg", title: "Tu comunidad de 5 capas",          duration: "0:52" },
    puntos:      { src: "", audio: "assets/audio/puntos.mp3?v=2",       title: "¿De dónde salen los puntos?",      duration: "0:57" },
    calculadora: { src: "", audio: "assets/audio/calculadora.mp3?v=2",  title: "Willy usa la calculadora contigo", duration: "0:48" },
    billetera:   { src: "assets/video/billetera.mp4?v=3",    audio: "assets/audio/billetera.mp3?v=2",    poster: "assets/img/poster-willy.jpg", title: "Tu billetera: 2% y regla 70/30",  duration: "0:43" },
    registro:    { src: "", audio: "assets/audio/registro.mp3?v=2",     title: "Regístrate paso a paso",           duration: "0:58" },
    proveedores: { src: "", audio: "assets/audio/proveedores.mp3?v=2",  title: "Vende, fideliza y crece",          duration: "0:50" }
  },

  /* ---------- Medición de campaña ----------
     Deja vacío lo que no uses. Los clics en botones, uso de la calculadora,
     reproducción de videos y avance por capítulos se envían a dataLayer
     (GTM / GA4) y a Meta Pixel automáticamente.                            */
  tracking: {
    gtmId: "",        // ej: "GTM-XXXXXXX"
    ga4Id: "",        // ej: "G-XXXXXXXXXX" (solo si NO usas GTM)
    metaPixelId: ""   // ej: "123456789012345"
  },

  /* ---------- Parámetros del plan (según material de inducción) ---------- */
  plan: {
    ancho: 4,                              // cada núcleo tiene 4 compradores directos
    capas: 5,
    basePorPunto: [50, 100, 150, 30, 30], // $ por punto en cada capa
    // Liquidación de puntos: puntos = redondear(compra × descuento × 40% ÷ 360)
    // Ej.: $100.000 con 20% → $20.000 × 40% = $8.000 ÷ 360 = 22,22 → 22 puntos
    porcentajeUtilidad: 0.40,              // siempre 40% del descuento
    divisorPuntos: 360,                    // suma de las bases de las 5 capas (50+100+150+30+30)
    cashbackPersonal: 0.02,                // 2% en compras personales
    retiroBanco: 0.70,                     // 70% transferible a banco
    recompra: 0.30                         // 30% para compras en el marketplace
  }
};
