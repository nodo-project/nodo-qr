// Nodo · redireccionador de QR dinámicos (Cloudflare Worker) · go.nodonfc.online
//
// Cómo funciona:
//   QR impreso:  HTTPS://GO.NODONFC.ONLINE/K3F9X        → lleva al destino de K3F9X
//   Chip NFC:    https://go.nodonfc.online/K3F9X?n=1    → mismo destino (el ?n=1 es solo para estadísticas futuras)
//
// Los destinos se guardan en un espacio KV conectado al Worker con el nombre CODES:
//   clave  = el código en mayúsculas, por ejemplo K3F9X
//   valor  = {"url":"https://instagram.com/tulocal","estado":"activo"}
//   estado = "activo" (redirige) o "pausado" (muestra "Volvemos pronto")
//
// Para cambiar a dónde lleva un cartel: editar el valor de su código en el KV. Se aplica en menos de un minuto.

export default {
  async fetch(request, env) {
    const path = decodeURIComponent(new URL(request.url).pathname.slice(1));

    // Para el monitoreo: go.nodonfc.online/health tiene que responder "ok"
    if (path === "health") return new Response("ok", { headers: { "Cache-Control": "no-store" } });

    if (!/^[A-Za-z0-9]{5}$/.test(path)) return pagina("Este código no existe", "Revisá el cartel o escribinos.", 404);

    const rec = await env.CODES.get(path.toUpperCase(), { type: "json" });
    if (!rec) return pagina("Este código no existe", "Revisá el cartel o escribinos.", 404);
    if (rec.estado === "pausado") return pagina("Volvemos pronto", "Este cartel está en pausa por unos días.", 200);
    if (!rec.url) return pagina("Este cartel todavía no tiene destino", "Muy pronto va a estar funcionando.", 200);

    // 302 (nunca 301) y sin caché: así cada cambio de destino le llega a todos al instante
    return new Response(null, { status: 302, headers: { Location: rec.url, "Cache-Control": "no-store, private" } });
  }
};

function pagina(titulo, texto, status) {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0F172A;color:#F1F5F9;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px">
<div><h1 style="font-size:26px;margin:0 0 10px">${titulo}</h1><p style="color:#CBD5E1;margin:0">${texto}</p>
<p style="margin-top:28px;font-size:12px;letter-spacing:.3em;color:#38BDF8">NODO PROJECT</p></div></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
