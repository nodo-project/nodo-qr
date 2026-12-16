// Página de links de un local. Sin JavaScript ni archivos externos: abre rápido aunque haya poca señal.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

const TEMAS = { // fondo, texto, texto suave, botón, borde, acento
  noche: ["#0F172A", "#F1F5F9", "#94A3B8", "#1E293B", "rgba(148,163,184,.22)", "#38BDF8"],
  crema: ["#FBF6EE", "#2B1D12", "#7A6553", "#FFFFFF", "rgba(43,29,18,.12)", "#C2782F"],
  blanco: ["#FFFFFF", "#0F172A", "#64748B", "#F1F5F9", "rgba(15,23,42,.08)", "#0284C7"],
  bosque: ["#0E2A22", "#ECFDF5", "#A7C4B8", "#16392F", "rgba(236,253,245,.14)", "#34D399"],
  vino: ["#2A0F1A", "#FDF2F6", "#D3AAB9", "#3D1726", "rgba(253,242,246,.14)", "#F472B6"],
};
const ICONOS = {
  wa: '<path d="M4 18.5V6.8A2.8 2.8 0 0 1 6.8 4h10.4A2.8 2.8 0 0 1 20 6.8v6.4a2.8 2.8 0 0 1-2.8 2.8H8.5L4 19.5z"/><path d="M8.5 10h7M8.5 12.8h4.2"/>',
  ig: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
  tt: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.3 2.6 2.2 4.5 5 4.8"/>',
  fb: '<path d="M14.5 8H17V4.5h-2.5A3.5 3.5 0 0 0 11 8v2.5H8.5V14H11v6.5h3.5V14H17l.5-3.5h-3V8z"/>',
  yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.5 9.5v5l4.3-2.5z" fill="currentColor"/>',
  map: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  menu: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.8 5.8 3.8 9s-1.2 6.2-3.8 9c-2.6-2.8-3.8-5.8-3.8-9S9.4 5.8 12 3z"/>',
  url: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
};
const COLOR = { wa: "#25D366", ig: "linear-gradient(45deg,#F9CE34,#EE2A7B 55%,#6228D7)", tt: "#000", fb: "#1877F2", yt: "#E62117", gg: "#fff", map: "#34A853", menu: "#334155", web: "#475569", url: "#334155" };

// Para todas las páginas HTML del Worker (links, errores, pausa): sin scripts, sin marcos, sin referer
export const CABECERAS = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };

export function paginaDeLinks(slug, p) {
  const t = TEMAS[p.tema] || TEMAS.noche, titulo = esc(p.titulo);
  const logo = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.logo || "") ? `<img src="${p.logo}" alt="">` : esc((String(p.titulo).match(/[\p{L}\d]+/gu) || ["N"]).slice(0, 2).map((x) => x[0].toUpperCase()).join(""));
  const icono = (k) => `<span class="k" style="background:${COLOR[k] || COLOR.url}">${k === "gg" ? '<b class="g">G</b>' : `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[k] || ICONOS.url}</svg>`}</span>`;
  const botones = p.botones.map((b) => `<a href="/${slug}/${esc(b.id)}" rel="nofollow">${icono(b.kind)}<span>${esc(b.texto)}</span></a>`).join("\n") || "<p>Muy pronto vas a encontrar acá todos nuestros links.</p>";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${titulo}</title><meta name="description" content="${esc(p.bio || "Todos nuestros links en un solo lugar")}"><meta property="og:title" content="${titulo}"><meta property="og:description" content="${esc(p.bio || "")}"><meta name="theme-color" content="${t[0]}">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;padding:56px 20px calc(28px + env(safe-area-inset-bottom));background:${t[0]};color:${t[1]};font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;-webkit-font-smoothing:antialiased}
.logo{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;overflow:hidden;font-size:34px;font-weight:700;color:#0F172A;background:linear-gradient(135deg,#FDE68A,#F59E0B);box-shadow:0 0 0 4px ${t[0]},0 0 0 7px ${t[5]}}.logo img{width:100%;height:100%;object-fit:cover}
h1{margin:22px 0 0;font-size:27px;line-height:1.15;letter-spacing:-.02em;overflow-wrap:anywhere}p{margin:8px 0 0;color:${t[2]}}
nav{width:100%;max-width:440px;display:flex;flex-direction:column;gap:12px;margin:30px 0}
nav a{display:flex;align-items:center;gap:14px;min-height:60px;padding:10px 14px;border-radius:17px;background:${t[3]};border:1px solid ${t[4]};color:${t[1]};font-weight:600;font-size:17px;text-align:left;text-decoration:none;overflow-wrap:anywhere}nav a:active{transform:scale(.985)}nav a:focus-visible{outline:3px solid ${t[5]};outline-offset:2px}
.k{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;flex:none;color:#fff}.k svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.g{color:#4285F4;font-size:21px}
footer{margin-top:auto;font-size:11px;letter-spacing:.18em;text-transform:uppercase}footer a{color:${t[2]};text-decoration:none}</style></head>
<body><div class="logo">${logo}</div><h1>${titulo}</h1>${p.bio ? `<p>${esc(p.bio)}</p>` : ""}<nav aria-label="Links">${botones}</nav><footer><a href="https://wa.me/5491125793449?text=${encodeURIComponent("¡Hola! Vi un cartel de Nodo y quiero uno para mi local.")}" rel="noopener">Hecho con Nodo</a></footer></body></html>`;
  return new Response(html, { headers: CABECERAS });
}
