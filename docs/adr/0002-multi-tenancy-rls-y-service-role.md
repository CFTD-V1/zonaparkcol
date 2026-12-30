# ADR 0002 — Multi-tenancy, RLS y uso restringido de `service_role`

- **Fecha:** 2026-12-29
- **Estado:** Aceptado
- **Contexto:** Sprint 0 (Semana 1)

## Contexto

Un cliente puede tener varias sedes y cada sede debe operar aislada de las demás cuentas.
Los roles son: super-admin de plataforma, dueño (`owner`), administrador (`admin`) y cajero
(`cashier`). El panel de plataforma necesitará consultar métricas de todos los clientes sin
convertirse en una puerta trasera permanente.

## Decisión

### Modelo

- `tenants`: cliente/dueño y cuenta de facturación.
- `sedes`: parqueadero físico que pertenece a un tenant.
- `memberships`: relación usuario ↔ tenant con rol. `sede_id = NULL` da acceso a todas las sedes
  del tenant (`owner`/`admin`); un `cashier` siempre tiene una sede específica (restricción
  `memberships_cashier_requires_sede`).
- `profiles`: perfil mínimo del usuario autenticado.
- `platform_admins`: super-admins de ZonaParkCol. **No** obtienen acceso a datos de clientes por
  RLS.

### Aislamiento

- Todas las tablas de negocio tienen **RLS activado** y **grants explícitos**. Los roles `anon` y
  `authenticated` no reciben privilegios por defecto.
- Las funciones auxiliares viven en el esquema `private` (no expuesto por la API), usan
  `security definer`, `set search_path = ''` y `(select auth.uid())` para evaluar al usuario.
- Políticas principales:
  - `tenants`: los miembros lo leen; solo el owner lo edita.
  - `sedes`: los miembros ven las sedes que les corresponden; `owner`/`admin` administran.
  - `memberships`: el usuario ve la suya; `owner`/`admin` ven las de su tenant; solo el owner
    crea/edita/elimina.
  - `platform_admins`: cada admin solo verifica su propia fila.
  - `demo_requests`: `anon` y `authenticated` solo pueden **insertar** columnas públicas; no
    pueden leer, editar ni fijar `status`.
- RLS se prueba con pgTAP (`supabase/tests/rls.test.sql` y `demo_requests.test.sql`), incluyendo
  accesos cruzados entre tenants, cajeros, usuarios sin membresía y `anon`.

### `service_role`

- La clave `service_role` solo se lee en servidor (`src/lib/env.server.ts` importa
  `server-only`) y se usa con el cliente `src/lib/supabase/admin.ts`.
- El panel de plataforma solo podrá usarla después de verificar el rol con la sesión del usuario
  (`requirePlatformAdmin`), y cada consulta a datos de clientes deberá quedar registrada en una
  tabla de auditoría inmutable (implementación en el Sprint 3).
- Las acciones de soporte o impersonación requerirán motivo, expiración y auditoría.

## Consecuencias

- **Positivas:** defensa en profundidad (aplicación + grants + RLS); un bug de autorización en
  una consulta no debería filtrar datos de otro tenant; los tests de base de datos son
  ejecutables en CI.
- **Costos:** cada tabla nueva exige migración, políticas, grants y pruebas pgTAP; las funciones
  `security definer` deben revisarse con cuidado.
- **Pendiente:** auditoría inmutable, impersonación auditada y 2FA obligatorio para super-admin
  antes de producción (ver `SECURITY.md`).
