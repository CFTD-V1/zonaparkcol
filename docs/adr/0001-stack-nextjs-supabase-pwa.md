# ADR 0001 — Stack: Next.js + TypeScript + Supabase + PWA

- **Fecha:** 2026-12-29
- **Estado:** Aceptado
- **Contexto:** Sprint 0 (Semana 1)

## Contexto

ZonaParkCol necesita un MVP vendible en 12 semanas, operable desde un computador o celular de
caseta, con aislamiento multi-tenant fuerte, operación sin internet y un panel de plataforma.
El equipo es pequeño y el producto debe ser económico de operar y fácil de mantener.

## Decisión

Usar un **monolito modular** con:

- **Next.js 16 (App Router) + React 19 + TypeScript estricto** para la landing, el panel del
  parqueadero y el panel de plataforma. El servidor de Next se usa para Server Components,
  Server Actions y Route Handlers.
- **Supabase** (PostgreSQL 17, Auth, RLS y Realtime) como backend gestionado. En desarrollo se
  corre localmente con Docker y el CLI de Supabase (devDependency, vía `npx supabase`).
- **Row Level Security (RLS)** como última barrera de aislamiento de datos.
- **PWA** con caché de aplicación y IndexedDB + cola de operaciones idempotentes para la caja
  (implementación completa en sprints posteriores; Sprint 0 solo deja la base).
- **Tailwind CSS v4 + shadcn/ui (preset `radix-nova`) + Lucide** para la interfaz.
- **Zod** para validación en servidor y formularios; **TanStack Query** se incorpora en el
  Sprint 1 para estado del cliente y caché offline.
- **Vitest + Testing Library** para pruebas unitarias y de componentes, **Playwright** para E2E
  y **pgTAP** para RLS y reglas de base de datos.
- **npm** como gestor de paquetes y Node.js 26 (`.nvmrc`).

## Alternativas consideradas

1. **Go + SQLite + agente local**: excelente para offline, pero obliga a mantener un agente en
   cada parqueadero, complica el multi-tenant y retrasa la validación comercial. Se descarta para
   el MVP; podría volver como agente local opcional si el negocio lo exige.
2. **Backend propio (NestJS/Express) + Postgres autogestionado**: más control, pero más
   superficie de operación, backups y seguridad para un equipo pequeño.
3. **Firebase**: buen tiempo real, pero RLS/relacional y consultas de negocio complejas son más
   costosas de modelar y auditar.

## Consecuencias

- **Positivas:** una sola base de código TypeScript, auth y RLS integrados, despliegue simple
  (Vercel + Supabase), pruebas de seguridad cerca de los datos.
- **Negativas / riesgos:** dependencia de Supabase y Next.js; la operación offline requiere
  diseño cuidadoso de sincronización e idempotencia; `service_role` debe permanecer aislado en
  servidor.
- **Reglas derivadas:** `cacheComponents` queda desactivado inicialmente para simplificar auth;
  el middleware de sesión vive en `src/proxy.ts` (convención de Next.js 16).
