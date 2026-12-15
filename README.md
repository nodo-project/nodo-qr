# nodo-qr · Redireccionador de QR dinámicos

Recibe cada escaneo de QR y cada toque de NFC de los carteles de Nodo y lleva a la persona al destino actual del cartel.

- **Dominio:** `go.nodonfc.online` (Cloudflare Worker `nodo-go`)
- **QR impreso:** `HTTPS://GO.NODONFC.ONLINE/K3F9X`
- **Chip NFC:** `https://go.nodonfc.online/K3F9X?n=1`

> ⚠️ **Este repositorio maneja todos los carteles impresos.** Un error acá los deja sin funcionar a todos juntos. Por eso la rama `main` está protegida: ningún cambio entra sin un pull request aprobado por el otro socio y sin que pase la prueba automática.

## Qué hay

| Archivo | Para qué |
|---|---|
| `src/index.js` | El redireccionador |
| `src/pagina.js` | La página de links de cada local (`go.nodonfc.online/nombre-del-local`) |
| `wrangler.jsonc` | La configuración del Worker para Cloudflare |
| `test/probar.mjs` | Prueba con códigos de ejemplo (`npm test`) |
| `test/datos-ejemplo.json` | Códigos **inventados** para la prueba; no existen en Cloudflare |
| `.github/workflows/pruebas.yml` | Corre la prueba sola en GitHub en cada pull request |

El repositorio es **público**: no tiene destinos de clientes ni claves. Los destinos viven en Cloudflare. El kit con los códigos reales de prueba está en el repositorio privado `nodo-marca`.

## Cómo funciona

Usa tres cosas de Cloudflare: el KV `CODES` (destino de cada código), el KV `PAGINAS` (páginas de links) y la base D1 `nodo-panel` (solo para sumar aperturas). Si la base falla, los carteles siguen andando: solo se pierde esa cuenta.

En `CODES`:

- **clave:** el código en mayúsculas, por ejemplo `K3F9X`
- **valor:** `{"url":"https://instagram.com/tulocal","estado":"activo"}`
- **horario** (opcional): `{"dias":[1,2,3],"desde":"08:00","hasta":"12:00","url":"…"}`, otro destino en esos días y horas de Argentina
- **estado:** `activo` (redirige) o `pausado` (muestra "Volvemos pronto")

| Caso | Respuesta |
|---|---|
| Código activo con destino | 302 al destino, sin caché |
| Código activo dentro de su horario | 302 al destino de ese horario |
| `/nombre-del-local` | Su página de links |
| `/nombre-del-local/boton` | Cuenta el clic y redirige al link de ese botón |
| Código en pausa | Página "Volvemos pronto" |
| Código sin destino | Página "Este cartel todavía no tiene destino" |
| Código que no existe | Página amable, 404 |
| `/health` | `ok` (para el monitoreo) |

Para **cambiar a dónde lleva un cartel**, se usa el panel (`panel.nodonfc.online`). No editar el KV a mano: el próximo cambio desde el panel lo pisa. Se aplica en menos de un minuto. Eso **no** pasa por este repositorio.

## Cómo hacer un cambio en el código

1. En GitHub Desktop, crear una **rama nueva** (Current branch → New branch).
2. Hacer el cambio, correr `npm test` y confirmar que diga "Todo OK".
3. **Push** de la rama y **Create Pull Request**.
4. El otro socio lo revisa y lo aprueba. GitHub corre la prueba sola: si falla, no se puede unir.
5. **Merge** a `main`. Cloudflare publica la versión nueva.

## Publicar en Cloudflare

1. En Cloudflare, crear el KV `CODES` y copiar su **ID** en `wrangler.jsonc` (reemplazar `COMPLETAR_ID_DEL_KV`, con un pull request como cualquier cambio).
2. En el Worker `nodo-go`: **Settings → Build → Connect** a este repositorio, rama `main`. Desde ahí, cada cambio aprobado en `main` se publica solo.
3. Verificar que `https://go.nodonfc.online/health` responda `ok`.

## Reglas

- **302, nunca 301.** Con 301 los navegadores guardan el destino y los cambios no le llegan al cliente.
- **Nada de claves, tokens ni destinos de clientes en el repositorio:** es público.
- La especificación completa del sistema está en el repositorio `nodo-panel`, en `docs/especificacion-qr-dinamicos.md`.
