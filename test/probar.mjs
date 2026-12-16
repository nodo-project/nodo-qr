// Prueba del redireccionador: simula el KV con códigos de ejemplo (inventados, no existen en Cloudflare)
// y comprueba la respuesta de cada caso. Uso: npm test
import fs from "fs";
import worker, { enHorario } from "../src/index.js";

const kv = Object.fromEntries(
  JSON.parse(fs.readFileSync(new URL("./datos-ejemplo.json", import.meta.url), "utf8")).map((e) => [e.key, e.value])
);
const paginas = { "cafe-ejemplo": JSON.stringify({ titulo: "Café <b>Ejemplo</b>", bio: "Palermo", tema: "crema", logo: "", botones: [{ id: "b1", kind: "wa", texto: "Escribinos", url: "https://wa.me/5491100000000" }] }) };
const leer = (o) => ({ get: async (k, op) => (k in o ? (op && op.type === "json" ? JSON.parse(o[k]) : o[k]) : null) });
let anotado = [], pendientes = [];
const DB = { prepare: (sql) => ({ bind: (...d) => ({ run: async () => { anotado.push([/INTO (\w+)/.exec(sql)[1], ...d]); } }) }) };
const ctx = { waitUntil: (p) => pendientes.push(p) };
const env = { CODES: leer(kv), PAGINAS: leer(paginas), DB };
const CELU = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";

let fallas = 0;
const ver = (ok, texto, extra = "") => { if (!ok) fallas++; console.log(ok ? "✔" : "✘", texto, extra); };
async function pedir(ruta, e = env, op = {}) {
  anotado = []; pendientes = [];
  const r = await worker.fetch(new Request("https://go.nodonfc.online" + ruta, { headers: { "User-Agent": CELU }, ...op }), e, ctx);
  await Promise.all(pendientes);
  return r;
}

const casos = [
  ["/EJ234", 302, "https://example.com/instagram"],      // activo
  ["/ej234?n=1", 302, "https://example.com/instagram"],  // minúsculas y marca de NFC
  ["/EJ567", 302, "https://example.com/web"],
  ["/EJPAU", 200, "Volvemos pronto"],                    // en pausa
  ["/EJSIN", 200, "todavía no tiene destino"],           // sin destino
  ["/ZZZZZ", 404, "no existe"],                          // código que no está en el KV
  ["/algo-raro", 404, "no existe"],                      // página que no existe
  ["/%E0%A4%A", 404, "no existe"],                       // dirección mal formada
  ["/health", 200, "ok"],                                // monitoreo
  ["/cafe-ejemplo", 200, "Escribinos"],                  // página de links
  ["/CAFE-EJEMPLO/", 200, "Escribinos"],
  ["/cafe-ejemplo/b1", 302, "https://wa.me/5491100000000"], // botón de la página
  ["/cafe-ejemplo/zz", 302, "/cafe-ejemplo"],            // botón que se borró
];
for (const [ruta, status, espera] of casos) {
  const r = await pedir(ruta), cuerpo = r.status === 302 ? r.headers.get("location") : await r.text();
  ver(r.status === status && cuerpo.includes(espera) && r.headers.get("cache-control").includes("no-store"), ruta.padEnd(18), r.status + (r.status === 302 ? " " + cuerpo : ""));
}
{ // un cartel sin link ofrece cargarlo desde el panel; un código que no existe, no
  const sin = await (await pedir("/ejsin")).text(), no = await (await pedir("/ZZZZZ")).text();
  ver(sin.includes("https://panel.nodonfc.online/#codigo=EJSIN") && !no.includes("panel.nodonfc.online"), "sin destino: botón para cargar el link");
}
{ // las páginas de error también salen protegidas: no se pueden meter en un marco ni correr scripts
  const r = await pedir("/ZZZZZ"), csp = r.headers.get("content-security-policy") || "";
  ver(csp.includes("frame-ancestors 'none'") && csp.includes("default-src 'none'") && r.headers.get("x-content-type-options") === "nosniff", "cabeceras en la página de error");
}
ver((await (await pedir("/cafe-ejemplo")).text()).includes("<b>Ejemplo") === false, "la página no deja pasar HTML de los textos");

// Estadísticas
await pedir("/EJ234?n=1"); ver(anotado.length === 1 && anotado[0][0] === "usos" && anotado[0][1] === "EJ234" && anotado[0][4] === "nfc", "cuenta el NFC");
await pedir("/EJ234"); ver(anotado[0]?.[4] === "qr", "cuenta el QR");
await pedir("/cafe-ejemplo/b1"); ver(anotado[0]?.[0] === "clics" && anotado[0][2] === "b1", "cuenta el clic del botón");
await pedir("/EJPAU"); ver(!anotado.length, "en pausa no cuenta");
await pedir("/EJ234", env, { method: "HEAD", headers: { "User-Agent": CELU } }); ver(!anotado.length, "HEAD no cuenta");
await pedir("/EJ234", env, { headers: { "User-Agent": "WhatsApp/2.23" } }); ver(!anotado.length, "la vista previa de WhatsApp no cuenta");
const rota = { ...env, DB: { prepare() { throw new Error("base caída"); } } };
const error = console.error; console.error = () => {};
ver((await pedir("/EJ234", rota)).status === 302, "con la base caída redirige igual");
console.error = error;
ver((await pedir("/EJ234", { CODES: env.CODES })).status === 302, "sin base ni páginas conectadas redirige igual");

// Horarios (ds: 1 lunes … 7 domingo)
const medio = { dias: [1, 2, 3, 4, 5], desde: "12:00", hasta: "16:00", url: "x" }, noche = { dias: [5, 7], desde: "20:00", hasta: "02:00", url: "x" };
for (const [h, ds, reloj, espera] of [
  [medio, 1, "12:00", true], [medio, 1, "15:59", true], [medio, 1, "16:00", false], [medio, 1, "11:59", false], [medio, 6, "13:00", false],
  [noche, 5, "23:00", true], [noche, 6, "01:59", true], [noche, 6, "02:00", false], [noche, 6, "21:00", false], [noche, 5, "01:00", false], [noche, 1, "00:30", true],
]) ver(enHorario(h, { ds, reloj }) === espera, `horario ${h.desde}-${h.hasta}, día ${ds} a las ${reloj}`, espera ? "→ programado" : "→ normal");

console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo OK");
process.exit(fallas ? 1 : 0);
