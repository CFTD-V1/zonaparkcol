# ZonaParkCol

**Gestión de parqueaderos para Neiva y el Huila.** Entradas, salidas, cupos, mensualidades y turnos de caja en un solo lugar, con operación pensada para seguir funcionando cuando se cae el internet.

> **Estado:** Sprint 0 (fundaciones) completado. La landing pública, la autenticación por roles, el aislamiento multi-parqueadero con RLS y la base de pruebas/CI están listos. La operación de caja (vehículos, tarifas, tickets y turnos) se construye en el Sprint 1.

![Landing pública de ZonaParkCol](docs/screenshots/landing-desktop.png)

## ¿Qué es?

ZonaParkCol es un SaaS multi-parqueadero:

- Cada **cliente** (`tenant`) es un dueño de parqueadero y paga **por sede**.
- Cada **sede** es un parqueadero físico con su propia operación.
- **Precio de lanzamiento:** **$79.999 COP/mes por sede**, con **30 días de prueba gratis** y sin tarjeta.
- Durante el piloto el cobro es **manual** (transferencia, Nequi o Daviplata) y se registra en el panel de plataforma. La pasarela de pagos llega después de validar clientes reales.

El producto está pensado para dueños, administradores y cajeros de parqueaderos pequeños y medianos, y para el equipo que opera la plataforma. Toda la interfaz está en español (`es-CO`), el dinero se maneja en **enteros COP** y las fechas se muestran en **hora de Colombia** aunque se almacenen en UTC.

### Regla de oro

**La suspensión por mora nunca bloquea la salida de vehículos.** Un parqueadero suspendido pierde funciones de administración, pero la caja puede seguir cobrando y liberando los vehículos que ya están adentro. Esta regla se aplica en base de datos, no solo en la interfaz (ver [ADR 0004](docs/adr/0004-invariantes-de-dominio.md)).

## Estado por sprint

| Sprint | Alcance                                                                                    | Estado      |
| ------ | ------------------------------------------------------------------------------------------ | ----------- |
| 0      | Fundaciones: stack, CI, identidad, tenancy con RLS, landing pública, leads, pruebas y docs | Completado  |
| 1      | Operación de caja: tarifas, vehículos, entradas, salidas/cobro, turnos inmutables y cupos  | Siguiente   |
| 2      | Mensualidades, reportes, arqueo de caja y panel del parqueadero completo                   | Planificado |
| 3      | Panel super-admin: MRR, trials, cobros manuales, auditoría, 2FA e impersonación auditada   | Planificado |
| 4      | PWA offline: IndexedDB, cola idempotente y sincronización con resolución de conflictos     | Planificado |
| 5      | Piloto con parqueaderos de Neiva, endurecimiento de seguridad, backups y lanzamiento       | Planificado |

### Lo que ya funciona

- **Landing pública** con propuesta de valor, cómo funciona, funciones, precio, cotizador interactivo (1–20 sedes), preguntas frecuentes, datos estructurados JSON-LD y formulario de solicitud de demo.
- **Captación de leads** en `public.demo_requests`: visitantes anónimos solo pueden insertar columnas públicas; nadie con rol `anon` o `authenticated` puede leer, editar ni cambiar el estado.
- **Autenticación** con correo y contraseña vía Supabase Auth y cookies `@supabase/ssr`.
- **Roles y aislamiento:** super-admin de plataforma, dueño, administrador de sede y cajero. RLS y privilegios explícitos en todas las tablas; el cajero solo ve su sede y cada tenant solo ve lo suyo.
- **Paneles protegidos:** `/app` (parqueadero) y `/admin` (plataforma) con verificación en servidor y estado vacío/placeholder honesto.
- **Página 404 de marca** y metadatos SEO.
- **Calidad:** formato, lint, TypeScript estricto, pruebas unitarias/de componentes, pgTAP, E2E y CI.

### Lo que aún no existe

- Registro de vehículos, tarifas, tickets, cobros, turnos, cupos y mensualidades (Sprint 1–2).
- Panel super-admin con métricas reales, cobros manuales, 2FA, auditoría e impersonación (Sprint 3).
- Service worker, caché offline y cola de sincronización (Sprint 4).
- Despliegue a producción, backups con restauración probada, rate limiting de producción y HSTS (Sprint 5). Ver [SECURITY.md](SECURITY.md).

## Stack

- **Aplicación:** [Next.js 16](https://nextjs.org) (App Router, React 19, Server Components y Server Actions) + TypeScript estricto.
- **Backend:** [Supabase](https://supabase.com) — PostgreSQL, Auth, Row Level Security y Realtime (cuando aplique). En local se corre con Docker y el CLI de Supabase.
- **UI:** Tailwind CSS v4, shadcn/ui (preset `radix-nova`), Lucide y utilidades `cn`.
- **Validación:** Zod 4.
- **Pruebas:** Vitest + Testing Library (unitarias y componentes), pgTAP (RLS y reglas de base de datos) y Playwright (E2E).
- **Calidad:** ESLint 10, Prettier 3, `npm audit` en CI, Dependabot y GitHub Actions.
- **Gestor de paquetes:** npm. **Node.js:** 26 (`.nvmrc`).

## Arquitectura

Monolito modular. La landing es pública; `/app` y `/admin` requieren sesión. `src/proxy.ts` (convención de Next.js 16) refresca la sesión y hace protección optimista de rutas; la autorización real vive en el servidor y en RLS.

```text
Navegador (futuro PWA)
  ├── /                    Landing pública ── Server Action ──▶ demo_requests (INSERT anon vía RLS)
  ├── /login               Supabase Auth con cookies @supabase/ssr
  ├── /app                 Panel del parqueadero (dueño/admin/cajero) ── JWT del usuario + RLS
  └── /admin               Panel de plataforma (super-admin)
```

- [Arquitectura detallada](docs/architecture.md)
- [Decisiones de arquitectura (ADR)](docs/adr/README.md)
- [Flujos de caja y UX](docs/ux/caja-flows.md)
- [Política de seguridad](SECURITY.md)

### Modelo de datos actual

- `tenants` — cliente/dueño y cuenta de facturación (`trial`, `active`, `suspended`, `cancelled`).
- `sedes` — parqueadero físico que pertenece a un tenant.
- `profiles` — perfil mínimo de cada usuario de Auth.
- `memberships` — usuario ↔ tenant con rol (`owner`, `admin`, `cashier`); el cajero siempre tiene una sede asignada.
- `platform_admins` — super-admins de ZonaParkCol, sin acceso por RLS a datos de clientes.
- `demo_requests` — solicitudes de demo de la landing.

Los tipos de TypeScript se generan desde PostgreSQL con `npm run db:types`.

## Inicio rápido

### Requisitos

- Node.js 26 y npm (revisa `.nvmrc`).
- Docker corriendo (para Supabase local).
- Git.
- Opcional para E2E: Chromium de Playwright (`npx playwright install chromium`; en Linux puede requerir `--with-deps`).

> El CLI de Supabase está declarado como `devDependency`, así que no necesitas instalarlo globalmente. Los scripts usan `npx supabase`.

### Puesta en marcha

```bash
git clone https://github.com/CFTD-V1/zonaparkcol.git
cd zonaparkcol
npm ci

# 1. Levanta Supabase local (la primera vez descarga imágenes de Docker)
npx supabase start

# 2. Crea .env.local con los valores que imprime `npx supabase status`
npm run db:status
cp .env.example .env.local
# Edita .env.local y pega API URL, anon key y service_role key locales:
#   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key local>
#   SUPABASE_SERVICE_ROLE_KEY=<service_role key local>

# 3. Aplica migraciones (y seed SQL) y crea los usuarios/datos demo
npm run db:reset
npm run db:seed

# 4. Inicia la aplicación
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). La landing está en `/`, el login en `/login`, el panel del parqueadero en `/app` y el de plataforma en `/admin`.

> `SUPABASE_SERVICE_ROLE_KEY` solo se usa en servidor y en scripts locales de seed/E2E. Nunca debe llevar el prefijo `NEXT_PUBLIC_` ni exponerse al navegador.

### Credenciales demo

El seed (`scripts/seed.mjs`) es idempotente y solo funciona contra Supabase local. Crea dos tenants, tres sedes y cinco usuarios:

| Correo                      | Contraseña     | Rol                       | Acceso                                             |
| --------------------------- | -------------- | ------------------------- | -------------------------------------------------- |
| `dueno@zonaparkcol.co`      | `ZonaPark2026` | Dueño                     | Parqueadero El Centro (sedes Centro y La Terminal) |
| `admin@zonaparkcol.co`      | `ZonaPark2026` | Administrador             | Parqueadero El Centro (todas las sedes)            |
| `cajero@zonaparkcol.co`     | `ZonaPark2026` | Cajero                    | Parqueadero El Centro, solo sede Centro            |
| `dueno2@zonaparkcol.co`     | `ZonaPark2026` | Dueño de otro tenant      | Parqueadero La Tatacoa (sede Principal)            |
| `plataforma@zonaparkcol.co` | `ZonaPark2026` | Super-admin de plataforma | `/admin`, sin membresía de parqueadero             |

Estas credenciales son públicas y exclusivamente para desarrollo local. Nunca uses contraseñas demo en producción.

## Scripts

| Comando                | Qué hace                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo en `http://localhost:3000`.                                        |
| `npm run build`        | Build de producción.                                                                      |
| `npm run start`        | Sirve el build de producción.                                                             |
| `npm run verify`       | `format:check`, `lint`, `typecheck`, `test` y `build` en secuencia.                       |
| `npm run format`       | Formatea con Prettier.                                                                    |
| `npm run format:check` | Verifica formato sin escribir.                                                            |
| `npm run lint`         | ESLint.                                                                                   |
| `npm run typecheck`    | Genera tipos de rutas de Next y ejecuta `tsc --noEmit`.                                   |
| `npm run test`         | Vitest: pruebas unitarias y de componentes.                                               |
| `npm run test:watch`   | Vitest en modo watch.                                                                     |
| `npm run test:e2e`     | Playwright: construye la app, levanta el servidor en el puerto 3100 y ejecuta los E2E.    |
| `npm run db:start`     | `supabase start`.                                                                         |
| `npm run db:stop`      | `supabase stop`.                                                                          |
| `npm run db:status`    | `supabase status` (URL y llaves locales).                                                 |
| `npm run db:reset`     | Reinicia la base local, aplica migraciones y `seed.sql`.                                  |
| `npm run db:test`      | Pruebas pgTAP.                                                                            |
| `npm run db:seed`      | Crea/actualiza usuarios Auth y datos demo (requiere `.env.local` o variables de entorno). |
| `npm run db:types`     | Regenera `src/types/database.types.ts` desde la base local.                               |
| `npm run pwa:icons`    | Regenera los íconos de la PWA desde la marca (`scripts/generate-icons.mjs`).              |

## Pruebas

```bash
# Unitarias y de componentes (no requieren Supabase)
npm run test

# Base de datos: RLS, restricciones y grants (requiere Supabase local)
npm run db:test

# E2E reales: landing, leads, login por roles, aislamiento, 404 y operación de caja
# Requiere Supabase local activo, migraciones aplicadas y `npm run db:seed`
npm run test:e2e

# Todo lo que corre en CI de calidad
npm run verify
```

- **Vitest** cubre dinero, fechas, sanitización de redirecciones, esquemas Zod, formularios y cotizador.
- **pgTAP** cubre aislamiento entre tenants, permisos por rol, cajero limitado a su sede, super-admin sin acceso RLS, protección de `demo_requests` y privilegios de `anon`/`authenticated`.
- **Playwright** corre contra un build de producción con Supabase local. El test de leads usa `service_role` en el proceso de pruebas para verificar y limpiar el registro creado.
- **E2E de caja** (`tests/e2e/caja.spec.ts`): turno completo (abrir, entrada, cobro con cambio, tiquete, cierre a ciegas), placa inválida y duplicada, cajero sin acceso a otra sede u otro tenant, y regla de oro con el tenant suspendido. Turnos, tickets y pagos son inmutables y no se pueden borrar, así que cada prueba crea su propio parqueadero aislado (`tests/e2e/caja-fixtures.ts`) con tenant, sedes, tarifa y usuarios únicos: no dependen del orden, corren en paralelo y no tocan los datos demo.

## Seguridad

- RLS activado en todas las tablas de negocio, con grants explícitos y pruebas pgTAP.
- Funciones auxiliares en el esquema `private` (no expuesto por la API), `security definer`, `set search_path = ''`.
- `service_role` aislado en `src/lib/env.server.ts` (`server-only`); el flujo del parqueadero nunca lo usa.
- Validación con Zod en servidor, mensajes de login genéricos, sanitización del parámetro `next` y honeypot en el formulario de demo.
- Headers HTTP básicos (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP) y `poweredByHeader: false`.
- `npm audit --audit-level=high` en CI y actualizaciones semanales con Dependabot.

Consulta [SECURITY.md](SECURITY.md) para el detalle de controles implementados, los pendientes obligatorios antes de producción y cómo reportar una vulnerabilidad de forma privada.

## Estructura del repositorio

```text
.
├── .github/                 Workflows de CI, Dependabot y plantillas
├── docs/                    Arquitectura, ADRs, UX y capturas
├── scripts/seed.mjs         Seed demo idempotente (solo local)
├── src/
│   ├── app/                 Rutas: landing, (auth)/login, app/ y admin/
│   ├── components/          UI shadcn, marca y componentes de marketing
│   ├── lib/                 Entorno, clientes Supabase, dinero y fechas
│   ├── modules/             Dominios: identity y leads
│   ├── types/               Tipos generados de la base de datos
│   └── proxy.ts             Refresco de sesión y protección optimista de rutas
├── supabase/
│   ├── migrations/          Esquema versionado, RLS, triggers y grants
│   ├── tests/               Pruebas pgTAP
│   └── seed.sql             Seed SQL base
└── tests/                   unit/, components/ y e2e/
```

## Roadmap

1. **Sprint 1 — Operación de caja:** tarifas por sede, vehículos/tickets, funciones SQL transaccionales de entrada y salida con tarifa congelada, turnos con cierre inmutable, cupos/ocupación, RLS + pgTAP y pantallas de caja.
2. **Sprint 2 — Administración del parqueadero:** mensualidades, reportes por método de pago, arqueo y shell completo de `/app` con TanStack Query.
3. **Sprint 3 — Plataforma:** MRR, trials, conversión, churn, cobros manuales, onboarding, alertas, auditoría inmutable, 2FA obligatorio e impersonación auditada.
4. **Sprint 4 — Offline:** PWA, IndexedDB, cola idempotente y sincronización.
5. **Sprint 5 — Lanzamiento:** piloto en Neiva, backups con restauración probada, rate limiting, observabilidad y endurecimiento de producción.

El detalle de los flujos de caja y sus criterios de aceptación está en [docs/ux/caja-flows.md](docs/ux/caja-flows.md).

## Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Se trabaja con ramas cortas, Pull Requests, Conventional Commits, CI obligatorio y pruebas para cada cambio de comportamiento.

## Licencia

Proyecto de portafolio **propietario**. Todos los derechos reservados © 2026 Cristian Tafur (CFTD-V1). El código se publica para evaluación técnica; no se concede licencia de uso, copia ni explotación comercial. Ver [LICENSE](LICENSE).
