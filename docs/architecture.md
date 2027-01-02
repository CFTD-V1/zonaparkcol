# Arquitectura — ZonaParkCol

## Vista general

ZonaParkCol es un **monolito modular** en Next.js 16 (App Router) con Supabase como backend
gestionado. La landing es pública; el panel del parqueadero (`/app`) y el panel de plataforma
(`/admin`) requieren sesión. Las decisiones clave están en `docs/adr/`.

```
Navegador (PWA instalable, service worker en public/sw.js)
  ├── Landing pública (ISR/estática)  ── Server Action ──▶ demo_requests (INSERT anon vía RLS)
  ├── /login                          ── Server Action ──▶ Supabase Auth (cookies @supabase/ssr)
  ├── /app  (tenant: dueño/admin/cajero) ── RSC + Server Actions ──▶ funciones SQL de caja / PostgREST con JWT + RLS
  └── /admin (super-admin)            ── RSC + service_role solo en servidor (verificado + auditado*)
```

\* La auditoría de accesos de plataforma se implementa en el Sprint 3; hoy `/admin` solo muestra
un placeholder protegido.

## Mapa de carpetas

| Ruta                             | Responsabilidad                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `src/app/(auth)/`                | Login y layout de autenticación                                                 |
| `src/app/app/`                   | Panel del parqueadero (protegido por sesión + RLS)                              |
| `src/app/app/sedes/[sedeId]/`    | Caja de una sede: `turno`, `caja` (entrada), `salida` y `cierre`                |
| `src/app/offline/`               | Página estática de respaldo sin conexión (service worker)                       |
| `src/app/manifest.ts`            | Manifest de la PWA                                                              |
| `src/components/caja/`           | Pantallas de caja, tiquete, comprobante de cierre y shell de sede               |
| `src/components/pwa/`            | Registro del service worker                                                     |
| `src/modules/caja/`              | Server Actions, consultas, esquemas Zod, errores ZP0xx e IDs idempotentes       |
| `public/sw.js`                   | Service worker (ver "PWA y caché")                                              |
| `src/app/admin/`                 | Panel de plataforma (requiere `platform_admins`)                                |
| `src/app/page.tsx`               | Landing pública: propuesta de valor, cómo funciona, precio, FAQ, demo y JSON-LD |
| `src/components/marketing/`      | Header, ticket digital, cotizador y formulario de demo                          |
| `src/components/ui/`             | Componentes shadcn/ui (preset `radix-nova`)                                     |
| `src/lib/`                       | Utilidades transversales: entorno, Supabase, dinero, fechas                     |
| `src/modules/identity/`          | Autenticación, autorización, acciones y consultas de identidad                  |
| `src/modules/leads/`             | Validación y Server Action de solicitudes de demo                               |
| `src/proxy.ts`                   | Refresh de sesión Supabase y protección optimista de rutas (Next.js 16)         |
| `src/types/database.types.ts`    | Tipos generados desde PostgreSQL (`npm run db:types`)                           |
| `supabase/migrations/`           | Esquema, RLS, triggers y grants versionados                                     |
| `supabase/tests/`                | Pruebas pgTAP de RLS y restricciones                                            |
| `scripts/seed.mjs`               | Seed demo idempotente para desarrollo local                                     |
| `scripts/generate-icons.mjs`     | Genera los íconos de la PWA desde la marca                                      |
| `tests/unit`, `tests/components` | Vitest + Testing Library                                                        |
| `tests/e2e/`                     | Playwright contra build de producción y Supabase local                          |

## Flujo de autenticación y autorización

1. `src/proxy.ts` refresca la sesión en cada request y redirige optimistamente:
   - sin usuario en `/app/*` o `/admin/*` → `/login?next=...`;
   - con usuario en `/login` → `/app`.
2. `loginAction` valida con Zod, autentica con Supabase Auth y decide el destino:
   super-admin sin membresía → `/admin`; resto → `/app` (respetando un `next` interno seguro).
3. Las páginas y layouts llaman a `requireSessionUser()` / `requirePlatformAdmin()` (Data Access
   Layer en `src/modules/identity/queries.ts`, envuelto en `cache()` de React).
4. Las consultas a Supabase usan el JWT del usuario, por lo que **RLS decide las filas
   visibles**. El `service_role` no se usa en `/app`.

## Modelo de datos (Sprint 0)

- `tenants` (cliente/cuenta) 1—N `sedes`.
- `auth.users` 1—1 `profiles`.
- `auth.users` N—M `tenants` mediante `memberships` (rol `owner`/`admin`/`cashier`, `sede_id`
  opcional pero obligatorio para `cashier`).
- `platform_admins` (1 fila por super-admin; sin acceso RLS a datos de clientes).
- `demo_requests` (leads de la landing; `status` interno no manipulable por `anon`).

Los estados comerciales del tenant son `trial`, `active`, `suspended`, `cancelled`. Las
suscripciones, pagos manuales y auditoría llegan en el Sprint 3.

## Modelo de caja (Sprint 1)

- `sedes` 1—N `tipos_vehiculo` (con cupo) 1—N `tarifas` (con vigencia).
- `sedes` 1—N `mensualidades` (placa y rango de fechas en hora Colombia).
- `sedes` 1—N `turnos`: índice único parcial que permite **un solo turno abierto por sede**.
- `turnos` 1—N `tickets`: número consecutivo **por sede** (contador en
  `private.sede_ticket_contadores`, asignado por trigger) y copia de la tarifa en `tarifa_congelada`.
- `turnos` 1—N `pagos` (efectivo, transferencia o mensualidad); un cobro apunta a su ticket.
  `registrar_salida` cierra el ticket en la misma transacción, así que no se puede cobrar dos
  veces (`ZP007`), y un índice único parcial impide dos tickets abiertos con la misma placa en
  una sede.
- `turnos` 1—0..1 `turno_conteos`: conteo físico del arqueo a ciegas, registrado una sola vez
  antes de revelar el esperado e inmutable por trigger.

Reglas en base de datos:

- Escritura solo mediante funciones `security definer` (`abrir_turno`, `registrar_entrada`,
  `cotizar_salida`, `registrar_salida`, `registrar_conteo_turno`, `cerrar_turno`,
  `obtener_estado_caja`, `obtener_cupos_sede`). `authenticated` no tiene `INSERT` sobre turnos,
  tickets, pagos ni conteos.
- Cada función valida rol y sede, y devuelve errores propios `ZP001`–`ZP023` que
  `src/modules/caja/errors.ts` traduce a mensajes en español.
- El cobro se calcula en PostgreSQL (`private.calcular_cobro_ticket`) con enteros y la tarifa
  congelada; el cliente solo muestra la cotización.
- `client_operation_id` hace idempotentes las operaciones: reintentar devuelve el resultado
  original sin duplicar.
- Triggers impiden `UPDATE`/`DELETE` de turnos cerrados, tickets cerrados y pagos, incluso para
  `service_role`.
- Cobrar un valor distinto al calculado exige rol `admin`/`owner` (`ZP020`) y motivo.
- Arqueo a ciegas: `private.turno_recibo_json` omite ventas y esperado (`montos_ocultos`) para
  quien no es admin/owner mientras el turno está abierto sin conteo. Un cajero debe fijar el
  conteo con `registrar_conteo_turno` antes de cerrar, y el cierre no acepta otras cifras
  (`ZP023`). RLS tampoco le deja leer `pagos` ni `tickets` cobrados de un turno abierto sin
  conteo (`private.puede_ver_montos_turno`).
- Con el tenant `suspended` se bloquea la configuración, pero no las entradas, salidas ni cierres
  (regla de oro).

## Seguridad en capas

1. **Borde:** HTTPS (producción), headers de Next (`poweredByHeader: false`), rate limiting en
   producción (pendiente de configurar en el despliegue).
2. **Sesión:** cookies de Supabase con `@supabase/ssr`; `getUser()` valida contra Auth.
3. **Aplicación:** Zod, acciones de servidor, `server-only` en módulos privilegiados,
   sanitización de `next`, honeypot en leads.
4. **Base de datos:** RLS + grants explícitos + funciones `private` con `search_path = ''`.
5. **Pruebas:** pgTAP para aislamiento y reglas de caja; E2E para flujos de acceso, caja y PWA;
   Vitest para esquemas, cálculo y componentes.

Ver `SECURITY.md` para el estado de controles y cómo reportar vulnerabilidades.

## Invariantes y convenciones

- Dinero: enteros COP (`src/lib/money.ts`); nunca floats.
- Fechas: `timestamptz` UTC; visualización con `formatDateTimeBogota` (`America/Bogota`).
- Precio de lanzamiento centralizado en `LAUNCH_PRICE_COP`.
- Reglas de dominio completas en `docs/adr/0004-invariantes-de-dominio.md`.
- Textos de UI en español (es-CO); nombres de código y commits en inglés o español técnico
  consistente.

## PWA y caché (Sprint 1)

La app es instalable (manifest en `src/app/manifest.ts`, íconos en `public/icons/` generados con
`npm run pwa:icons`) y registra un service worker propio (`public/sw.js`) solo en producción.
El Sprint 1 deja la base; la operación de caja sin conexión llega en el Sprint 4.

| Petición                                                   | Estrategia                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------- |
| No `GET` (Server Actions, cobros, cierres)                 | No se intercepta: siempre va a la red.                         |
| Otro origen (Supabase API y Auth)                          | No se intercepta.                                              |
| Payload RSC (`RSC: 1` o `?_rsc=`)                          | No se intercepta: puede traer datos del usuario.               |
| `/_next/static/*` e íconos (públicos y versionados)        | Caché primero, red como respaldo.                              |
| Navegación a `/` y `/offline` (páginas públicas estáticas) | Red primero; sin conexión, copia en caché.                     |
| Navegación a `/app`, `/admin`, `/login` y demás            | Red primero; sin conexión, página `/offline`. Nunca se guarda. |

Decisiones:

- **No se guarda HTML autenticado.** Las páginas de `/app` incluyen datos de la caja; guardarlas
  dejaría información en el equipo de la caseta después de cerrar sesión. Sin conexión se
  muestra `/offline`, una página estática sin datos ni JavaScript que explica qué hacer.
- **Precache en la instalación:** `/`, `/offline`, el manifest, los íconos y los assets de
  `/_next/static` que referencian esas dos páginas.
- **Actualización segura:** sin `skipWaiting`. Una versión nueva del service worker espera a
  que se cierren las pestañas, para no cambiar assets en medio de un cobro. Al activarse borra
  las cachés `zonaparkcol-*` de versiones anteriores (constante `VERSION` en `public/sw.js`).
- `/sw.js` se sirve con `Cache-Control: no-store` y una CSP propia (`default-src 'self'`), y
  queda fuera del `proxy` (no consulta la sesión).
- `experimental.useOffline` de Next.js (reintento automático de Server Actions) no se activa:
  cambiaría el manejo de errores de red de la caja. Se evaluará en el Sprint 4.

**Pendiente para el Sprint 4:** shell de caja estático que cargue sin red, catálogos (tarifas,
tipos de vehículo, mensualidades) en IndexedDB, cola de operaciones con `client_operation_id`,
sincronización con resolución de conflictos y borrado de datos locales al cerrar sesión.

## Entornos y despliegue

- **Local:** Supabase CLI + Docker (`supabase start`), Next.js dev, seed demo.
- **CI:** GitHub Actions con dos jobs: `quality` (formato, lint, tipos, unitarias, auditoría de
  dependencias y build) y `database` (Supabase local, migraciones, pgTAP y seed idempotente).
- **Producción (planificado):** Vercel para Next.js y Supabase Cloud para base de datos/Auth;
  secretos gestionados en el proveedor; backups con restauración probada antes del lanzamiento.

## Próximos módulos

El Sprint 1 (operación de caja, shell `/app` y base PWA) está en `main`. Sigue:

1. **Sprint 2** (milestone en GitHub, issues #15–#23): tarifas versionadas, pantallas de
   configuración (tipos de vehículo, cupos, tarifas, mensualidades con cobro en caja), reportes,
   equipo de la sede y deuda técnica del Sprint 1.
2. **Sprint 3:** panel super-admin: MRR, trials, cobros manuales, onboarding, auditoría e
   impersonación.
3. **Sprint 4:** caja sin conexión con IndexedDB y cola idempotente.
