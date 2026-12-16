// Nodo · redireccionador de QR dinámicos (Cloudflare Worker) · go.nodonfc.online
//
// Cómo funciona:
//   QR impreso:       HTTPS://GO.NODONFC.ONLINE/K3F9X        → lleva al destino de K3F9X
//   Chip NFC:         https://go.nodonfc.online/K3F9X?n=1    → mismo destino (el ?n=1 distingue NFC de QR en las estadísticas)
//   Página de links:  https://go.nodonfc.online/cafe-brio    → los botones del local
//   Un botón:         https://go.nodonfc.online/cafe-brio/b1 → suma un clic y lleva al link del botón
//
// Los datos los escribe el panel (repo nodo-panel) en dos espacios KV:
//   CODES    clave = el código en mayúsculas.  valor = {"url":"https://…","estado":"activo"|"pausado",
//            "horario":{"dias":[1-7],"desde":"12:00","hasta":"16:00","url":"https://…"}}   (horario es opcional)
//   PAGINAS  clave = el nombre del local.      valor = {"titulo","bio","tema","logo","botones":[{"id","kind","texto","url"}]}
// Las estadísticas se suman en la base D1 del panel (DB). Son solo conteos: no se guarda nada de las personas.
// Si la base falla o no está, el cartel redirige igual.

import { paginaDeLinks, CABECERAS } from "./pagina.js";

const PANEL = "panel.nodonfc.online";
const TEXTO_404 = ["Este código no existe", "Revisá el cartel o escribinos.", 404];

export default {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    let path;
    try { path = decodeURIComponent(u.pathname.slice(1)).replace(/\/$/, ""); } catch { return pagina(...TEXTO_404); }

    // Para el monitoreo: go.nodonfc.online/health tiene que responder "ok"
    if (path === "health") return new Response("ok", { headers: { "Cache-Control": "no-store" } });

    if (/^[A-Za-z0-9]{5}$/.test(path)) {
      const code = path.toUpperCase(), rec = await env.CODES.get(code, { type: "json" });
      if (!rec) return pagina(...TEXTO_404);
      if (rec.estado === "pausado") return pagina("Volvemos pronto", "Este cartel está en pausa por unos días.", 200);
      const url = enHorario(rec.horario) ? rec.horario.url : rec.url;
      // Sin link todavía: el dueño lo puede cargar desde acá mismo (el panel le pide entrar si hace falta)
      if (!url) return pagina("Este cartel todavía no tiene destino", "Muy pronto va a estar funcionando.", 200, `<a href="https://${PANEL}/#codigo=${code}" style="display:inline-block;margin-top:22px;padding:12px 18px;border-radius:10px;background:#38BDF8;color:#0F172A;font-weight:600;text-decoration:none">¿Es tu cartel? Cargale el link</a>`);
      const { dia, hora } = ahoraAR();
      sumar(request, env, ctx, "INSERT INTO usos (code, dia, hora, medio, n) VALUES (?,?,?,?,1) ON CONFLICT DO UPDATE SET n = n + 1", [code, dia, hora, u.searchParams.get("n") === "1" ? "nfc" : "qr"]);
      return redirigir(url);
    }

    const m = /^([a-z0-9][a-z0-9-]{1,39})(?:\/([a-z0-9]{1,12}))?$/i.exec(path);
    const slug = m && m[1].toLowerCase(), p = slug && env.PAGINAS && await env.PAGINAS.get(slug, { type: "json" });
    if (!p) return pagina(...TEXTO_404);
    if (!m[2]) return paginaDeLinks(slug, p);
    const b = p.botones.find((x) => x.id === m[2]);
    if (!b) return redirigir("/" + slug); // el botón ya no está: se muestra la página
    sumar(request, env, ctx, "INSERT INTO clics (slug, boton, dia, n) VALUES (?,?,?,1) ON CONFLICT DO UPDATE SET n = n + 1", [slug, b.id, ahoraAR().dia]);
    return redirigir(b.url);
  }
};

// 302 (nunca 301) y sin caché: así cada cambio de destino les llega a todos
function redirigir(url) {
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store, private" } });
}

// Argentina está en UTC−3 todo el año
function ahoraAR() {
  const d = new Date(Date.now() - 3 * 36e5), iso = d.toISOString();
  return { dia: iso.slice(0, 10), hora: d.getUTCHours(), reloj: iso.slice(11, 16), ds: d.getUTCDay() || 7 };
}
// dias: 1 lunes … 7 domingo. Un horario que cruza la medianoche (20:00 a 02:00) cuenta para el día en que empezó.
export function enHorario(h, t = ahoraAR()) {
  if (!h || !h.url) return false;
  const hoy = h.dias.includes(t.ds), ayer = h.dias.includes(t.ds === 1 ? 7 : t.ds - 1);
  return h.desde < h.hasta ? hoy && t.reloj >= h.desde && t.reloj < h.hasta : (hoy && t.reloj >= h.desde) || (ayer && t.reloj < h.hasta);
}

// Suma después de responder: nunca demora ni rompe la redirección. No cuenta robots ni vistas previas de links.
const ROBOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|telegram|slack|curl|wget|python|headless|monitor|lighthouse/i;
function sumar(request, env, ctx, sql, datos) {
  const h = request.headers, ua = h.get("User-Agent") || "";
  if (!env.DB || request.method !== "GET" || !ua || ROBOT.test(ua) || /prefetch|preview/i.test((h.get("Sec-Purpose") || "") + (h.get("Purpose") || ""))) return;
  ctx.waitUntil((async () => { try { await env.DB.prepare(sql).bind(...datos).run(); } catch (e) { console.error("estadísticas:", e && e.message); } })());
}

function pagina(titulo, texto, status, extra = "") {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0F172A;color:#F1F5F9;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px">
<div><h1 style="font-size:26px;margin:0 0 10px">${titulo}</h1><p style="color:#CBD5E1;margin:0">${texto}</p>${extra}
<p style="margin-top:28px;font-size:12px;letter-spacing:.3em;color:#38BDF8">NODO PROJECT</p></div></body></html>`;
  return new Response(html, { status, headers: CABECERAS });
}
