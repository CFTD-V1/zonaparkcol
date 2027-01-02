# Política de seguridad — ZonaParkCol

ZonaParkCol maneja dinero de terceros y datos operativos de parqueaderos. La seguridad es un requisito de producto, no una capa cosmética.

## Reportar una vulnerabilidad

**No abras un issue público.** Usa el [reporte privado de vulnerabilidades de GitHub](https://github.com/CFTD-V1/zonaparkcol/security/advisories/new).

Incluye, si es posible:

- Descripción del problema y su impacto.
- Pasos para reproducirlo o prueba de concepto.
- Versión, rama o commit afectado y entorno (local, preview, producción).
- Mitigación sugerida.

Procuraremos confirmar la recepción y darte una actualización en un plazo de 3 días hábiles. No compartas datos reales de clientes, contraseñas ni llaves en el reporte. Este proyecto es un MVP en desarrollo; no hay programa de recompensas económicas.

## Versiones soportadas

El proyecto está en preproducción. Solo la rama `main` recibe correcciones de seguridad.

| Versión          | Soporte de seguridad                   |
| ---------------- | -------------------------------------- |
| `main` (MVP 0.x) | Sí, mientras dure el desarrollo activo |
| Ramas de feature | No                                     |

## Reglas de oro

1. **Aislamiento por tenant y sede.** RLS es obligatorio en toda tabla de negocio y se prueba con pgTAP. Un error de autorización en la aplicación no debe filtrar datos entre parqueaderos.
2. **`service_role` nunca en el navegador.** Solo se importa desde módulos de servidor (`server-only`), tras verificar el rol y con auditoría cuando accede a datos de clientes.
3. **La suspensión por mora no bloquea la salida de vehículos.** Ningún control comercial puede impedir que un vehículo salga y se cobre.
4. **Auditoría inmutable.** Las operaciones sensibles no se pueden reescribir ni borrar.
5. **Secretos fuera del código.** Solo `.env.example` se versiona. Las llaves de producción viven en el gestor de secretos del proveedor.

## Controles implementados (Sprint 0 y Sprint 1)

| Control                              | Implementación                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aislamiento multi-tenant             | RLS activado en todas las tablas de negocio (`tenants`, `sedes`, `memberships`, `profiles`, `platform_admins`, `demo_requests`), con grants explícitos y denegación por defecto.                                                                                                                                                                                                          |
| Roles separados                      | `owner`, `admin`, `cashier` y super-admin de plataforma. El cajero requiere sede (`memberships_cashier_requires_sede`).                                                                                                                                                                                                                                                                   |
| Super-admin sin puerta trasera RLS   | `platform_admins` no obtiene acceso a filas de clientes por RLS; cada admin solo puede verificar su propia condición.                                                                                                                                                                                                                                                                     |
| Funciones privilegiadas encapsuladas | Esquema `private` no expuesto por PostgREST, `security definer`, `set search_path = ''`, referencias calificadas y `(select auth.uid())`.                                                                                                                                                                                                                                                 |
| Captación de leads                   | `anon` y `authenticated` solo pueden insertar columnas públicas en `demo_requests`; no pueden leer, editar ni fijar `status`. Honeypot contra bots.                                                                                                                                                                                                                                       |
| Autenticación                        | Supabase Auth con cookies `@supabase/ssr`; `getUser()` valida contra Auth en cada request; errores de login genéricos para no enumerar cuentas.                                                                                                                                                                                                                                           |
| Autorización en servidor             | `requireSessionUser()` y `requirePlatformAdmin()` en el Data Access Layer; `/app` y `/admin` verifican sesión y rol, no confían en la UI.                                                                                                                                                                                                                                                 |
| Validación de entrada                | Esquemas Zod en servidor para login y solicitudes de demo; normalización de datos antes de persistir.                                                                                                                                                                                                                                                                                     |
| Redirecciones seguras                | `sanitizeNextPath()` solo acepta rutas internas; bloquea URLs absolutas, `//`, esquemas y caracteres de control.                                                                                                                                                                                                                                                                          |
| Secretos                             | `.env*` ignorado por Git (salvo `.env.example`); `SUPABASE_SERVICE_ROLE_KEY` aislado en `src/lib/env.server.ts` con `server-only`; el seed rechaza URLs que no sean locales.                                                                                                                                                                                                              |
| Headers HTTP                         | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` y `Cross-Origin-Opener-Policy`; `poweredByHeader: false`.                                                                                                                                                                                                                             |
| Dependencias                         | `npm audit --audit-level=high` en CI y actualizaciones semanales con Dependabot. Versiones fijadas en `package-lock.json`.                                                                                                                                                                                                                                                                |
| CI                                   | Formato, lint, tipos, unitarias, build, pgTAP, seed idempotente y E2E antes de fusionar a `main`.                                                                                                                                                                                                                                                                                         |
| PWA / service worker                 | `public/sw.js` no intercepta peticiones que no sean `GET`, otros orígenes (Supabase) ni payloads RSC, y nunca guarda HTML autenticado; solo assets públicos y páginas públicas. Probado en E2E.                                                                                                                                                                                           |
| Caja: escritura controlada           | `authenticated` no puede insertar turnos, tickets ni pagos; solo funciones `security definer` con `search_path = ''` que validan rol, sede y turno abierto. Probado en pgTAP.                                                                                                                                                                                                             |
| Caja: inmutabilidad                  | Triggers bloquean `UPDATE`/`DELETE` de turnos cerrados, tickets cerrados y pagos, incluso para `service_role`. El número de tiquete no se puede cambiar.                                                                                                                                                                                                                                  |
| Caja: idempotencia                   | `client_operation_id` único: un reintento devuelve el resultado original y reutilizarlo en otro ticket o sede se rechaza.                                                                                                                                                                                                                                                                 |
| Caja: cobro con valor distinto       | Solo `admin`/`owner` (`ZP020`), con motivo auditado en el ticket y `created_by` en el pago.                                                                                                                                                                                                                                                                                               |
| Caja: arqueo a ciegas                | Mientras el turno está abierto sin conteo, el servidor no envía ventas ni esperado a quien no es admin/owner. El conteo se fija una vez en `turno_conteos` (inmutable) y `cerrar_turno` no acepta otras cifras (`ZP023`), lo que impide deducir el esperado probando montos. RLS tampoco le deja leer `pagos` ni `tickets` cobrados del turno abierto sin conteo. Probado en pgTAP y E2E. |
| Pruebas de seguridad                 | pgTAP de acceso cruzado entre tenants, cajeros, usuarios sin membresía, `anon` y super-admin; E2E de login y aislamiento visual por rol.                                                                                                                                                                                                                                                  |

## Pendientes obligatorios antes de producción

Estos controles están planificados y **no deben considerarse implementados** hasta que exista código, configuración y pruebas que lo demuestren:

- [ ] **2FA obligatorio para super-admin** (TOTP o passkey) con step-up para acciones sensibles y recuperación segura.
- [ ] **Auditoría inmutable** de cobros, cierres, ajustes, cambios de tarifa, accesos de plataforma e impersonación; tabla append-only con triggers/permisos que impidan `UPDATE`/`DELETE`.
- [ ] **Impersonación auditada** con motivo obligatorio, expiración corta, banner visible y registro de cada acción.
- [ ] **Rate limiting** en login, formulario de demo y endpoints públicos (borde/WAF y límites por cuenta/IP), con monitoreo de abuso.
- [ ] **Backups automáticos con restauración probada** (PITR o respaldos diarios cifrados) y simulacro documentado.
- [ ] **HTTPS obligatorio y HSTS** en el dominio de producción; CSP estricta revisada contra los orígenes de Supabase.
- [ ] **Gestión de secretos** en el proveedor (Vercel/Supabase), rotación de llaves y mínimo privilegio.
- [ ] **Protección de datos personales** acorde a la Ley 1581 de 2012 (Colombia): aviso de privacidad, finalidad, retención y canal de habeas data.
- [ ] **Monitoreo y alertas** de errores, latencia, intentos de acceso fallidos y salud técnica.
- [ ] **Revisión de amenazas y pentest** antes de manejar datos reales de parqueaderos.
- [x] **Lectura directa de `pagos`/`tickets` por el cajero:** RLS ya no deja que un cajero lea los cobros de un turno abierto sin conteo (`private.puede_ver_montos_turno`, issue #15). Probado en pgTAP.
- [x] **Pruebas E2E de la regla de suspensión:** `tests/e2e/caja.spec.ts` cobra la salida y cierra el turno con el tenant `suspended` (además de pgTAP).

## Alcance y supuestos

- **No se almacenan datos de tarjetas ni información financiera sensible.** El cobro del SaaS durante el piloto es manual y se registra como referencia de pago (transferencia, Nequi, Daviplata).
- **Los pagos de parqueaderos** (efectivo, transferencia) se registran como movimientos de caja; no se integran pasarelas en el MVP.
- **Operación offline (Sprint 4):** los datos en IndexedDB del dispositivo estarán cifrados o protegidos por el sistema operativo y la cola de sincronización será idempotente; cualquier conflicto se resolverá sin duplicar cobros.
- **Dependencias de terceros:** Supabase, Vercel, GitHub y Docker local. Sus avisos de seguridad se monitorean vía Dependabot y auditoría en CI.
- **Llaves locales:** las llaves de `supabase start` son públicas y solo válidas en `127.0.0.1`. No deben reutilizarse en ningún entorno desplegado.
