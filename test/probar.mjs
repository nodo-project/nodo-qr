// Prueba del redireccionador: simula el KV con códigos de ejemplo (inventados, no existen en Cloudflare)
// y comprueba la respuesta de cada caso. Uso: npm test
import fs from "fs";
import worker from "../src/index.js";

const kv = Object.fromEntries(
  JSON.parse(fs.readFileSync(new URL("./datos-ejemplo.json", import.meta.url), "utf8")).map((e) => [e.key, e.value])
);
const env = { CODES: { get: async (k, o) => (k in kv ? (o && o.type === "json" ? JSON.parse(kv[k]) : kv[k]) : null) } };

const casos = [
  ["/EJ234", 302, "https://example.com/instagram"],      // activo
  ["/ej234?n=1", 302, "https://example.com/instagram"],  // minúsculas y marca de NFC
  ["/EJ567", 302, "https://example.com/web"],
  ["/EJPAU", 200, "Volvemos pronto"],                    // en pausa
  ["/EJSIN", 200, "todavía no tiene destino"],           // sin destino
  ["/ZZZZZ", 404, "no existe"],                          // código que no está en el KV
  ["/algo-raro", 404, "no existe"],                      // formato inválido
  ["/health", 200, "ok"],                                // monitoreo
];

let fallas = 0;
for (const [ruta, status, espera] of casos) {
  const r = await worker.fetch(new Request("https://go.nodonfc.online" + ruta), env);
  const cuerpo = r.status === 302 ? r.headers.get("location") : await r.text();
  const ok = r.status === status && cuerpo.includes(espera) && (r.status !== 302 || r.headers.get("cache-control").includes("no-store"));
  if (!ok) fallas++;
  console.log(ok ? "✔" : "✘", ruta.padEnd(12), r.status, r.status === 302 ? cuerpo : "");
}
console.log(fallas ? `\n${fallas} prueba(s) fallaron` : "\nTodo OK");
process.exit(fallas ? 1 : 0);
