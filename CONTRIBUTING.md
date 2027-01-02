# Cómo contribuir a ZonaParkCol

Gracias por el interés. Este es un proyecto de portafolio con estándares de equipo senior: cambios pequeños, revisables y verificados. Antes de escribir código, revisa [docs/architecture.md](docs/architecture.md) y los [ADRs](docs/adr/README.md).

## Flujo de trabajo

1. **Abre o toma un issue** que describa el problema o la funcionalidad. Un issue = un cambio desplegable.
2. **Crea una rama corta** desde `main` actualizado:

   ```bash
   git switch main && git pull --ff-only
   git switch -c feat/caja-registrar-entrada
   ```

   Prefijos sugeridos: `feat/`, `fix/`, `docs/`, `test/`, `refactor/`, `chore/`.

3. **Haz commits pequeños** con [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/):

   ```text
   feat(caja): registrar entrada con tarifa congelada
   fix(auth): conservar el correo cuando falla el login
   docs(adr): documentar cobro manual
   ```

   Tipos permitidos: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, `revert`. El alcance es opcional y en minúsculas (`auth`, `db`, `caja`, `landing`, `ci`). Un breaking change lleva `!` antes de los dos puntos y una explicación en el cuerpo.

4. **Abre un Pull Request** usando la plantilla. `main` está protegida: todo entra por PR con los checks `quality`, `database` y `e2e` en verde, conversaciones resueltas, historial lineal y squash merge. La rama se elimina al fusionar.
   - **Revisión:** el proyecto lo mantiene una sola persona, así que la regla de la rama no exige aprobaciones (GitHub no deja que el autor apruebe su propio PR). En su lugar, antes de fusionar haz una **revisión propia**: lee el diff completo en GitHub, completa el checklist de la plantilla y confirma que la descripción explica qué se probó. Si se suma otra persona al proyecto, se sube la regla a una aprobación obligatoria.
5. **Mantén el PR al día** con `main` usando merge o rebase local; no hagas force push sobre ramas compartidas.

## Antes de pedir revisión

Ejecuta lo que aplique a tu cambio:

```bash
npm run format        # o npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
npm run db:test       # si tocaste supabase/
npm run test:e2e      # si tocaste UI o flujos de extremo a extremo
```

`npm run verify` agrupa formato, lint, tipos, unitarias y build. El CI repetirá estos pasos y además correrá pgTAP y E2E contra Supabase local.

## Reglas de código

- **TypeScript estricto.** Sin `any` implícito ni `@ts-ignore` sin justificación. Prefiere tipos derivados de Zod (`z.infer`) y de la base (`src/types/database.types.ts`).
- **Lógica de dominio pura y probada.** El cálculo de tarifas, fechas, permisos y validaciones vive en funciones puras dentro de `src/modules/<dominio>/` o `src/lib/`, no enterrado en componentes.
- **Server Components por defecto.** Usa `"use client"` solo cuando haga falta estado, efectos o APIs del navegador. Las mutaciones van por Server Actions o Route Handlers validados con Zod.
- **Sin jerga en la UI.** Todos los textos visibles en español (`es-CO`), claros para un cajero o dueño. Los errores dicen qué pasó y cómo corregirlo.
- **Accesibilidad.** Etiquetas asociadas, foco visible, navegación por teclado, `aria-live` en estados y contraste AA. Los botones táctiles de caja miden al menos 44×44 px.
- **Estilos.** Tailwind v4 y componentes shadcn/ui. Reutiliza tokens y componentes existentes antes de crear otros. No introduzcas colores o tipografías genéricas por fuera del sistema.
- **Comentarios.** Explican el porqué o una restricción no obvia, no lo que el código ya dice.

## Reglas de dominio que no se negocian

Están desarrolladas en [ADR 0004](docs/adr/0004-invariantes-de-dominio.md):

1. **Dinero en enteros COP.** Nunca `float`, nunca centavos. Usa `src/lib/money.ts`.
2. **Fechas en UTC, pantalla en `America/Bogota`.** Persiste `timestamptz`; muestra con `formatDateTimeBogota`. Los cortes de turno y del día se definen en hora de Colombia.
3. **Tarifa congelada al entrar.** Cambiar tarifas no altera tickets abiertos.
4. **Turno cerrado = inmutable.** No se edita ni se borra; las correcciones son ajustes auditados.
5. **La suspensión por mora nunca bloquea la salida de vehículos.** Se aplica en base de datos y se prueba.
6. **Operaciones offline idempotentes.** Cada operación lleva `client_operation_id`; el servidor no duplica cobros ni movimientos.
7. **Trazabilidad.** Cobros, cierres, ajustes y accesos de plataforma quedan auditados.

Si tu cambio necesita romper una de estas reglas, detente y propón un ADR nuevo. No lo hagas por tu cuenta.

## Cambios en base de datos

Cada cambio de esquema requiere:

- Una **migración nueva** en `supabase/migrations/` con timestamp. Nunca edites una migración ya aplicada en `main`.
- **RLS activado** en tablas nuevas y **grants explícitos**. `anon` y `authenticated` no reciben privilegios por defecto.
- Funciones auxiliares en el esquema `private`, con `security definer`, `set search_path = ''` y referencias calificadas.
- **Pruebas pgTAP** en `supabase/tests/` cubriendo el caso permitido y el prohibido (acceso cruzado entre tenants, cajeros de otra sede, usuarios sin membresía, `anon`).
- Regenera los tipos con `npm run db:types` si cambia el esquema.
- Nunca uses `service_role` en rutas de negocio. Si una función de servidor lo necesita (por ejemplo auditoría de plataforma), verifica primero el rol, limita los datos devueltos y registra el acceso.

Para probar localmente:

```bash
npm run db:reset
npm run db:test
npm run db:seed
```

## Pruebas

- **Unitarias:** lógica pura (dinero, fechas, permisos, cálculos de tarifa).
- **Componentes:** interacción real con Testing Library; mockea Server Actions con `vi.mock`/`vi.hoisted`. Cubre error, carga, éxito y accesibilidad.
- **pgTAP:** seguridad y reglas de base de datos. Cada política RLS nueva necesita pruebas positivas y negativas.
- **E2E (Playwright):** flujos críticos completos. Deben ser deterministas y no depender del orden de ejecución. Turnos, tiquetes y pagos son inmutables y no se pueden borrar, así que cada prueba de caja crea su propio parqueadero aislado (`tests/e2e/caja-fixtures.ts`) en lugar de limpiar datos; nunca modifiques los datos demo del seed.

Un bug corregido debe venir con una prueba que falle antes del arreglo y pase después.

## Documentación y decisiones

- Cambios de arquitectura, stack o modelo de negocio → nuevo ADR en `docs/adr/` y actualización del índice.
- Cambios de flujo de caja o UX → actualizar `docs/ux/caja-flows.md` antes o junto con la implementación.
- Cambios de seguridad o controles pendientes → actualizar `SECURITY.md`.

## Secretos y datos

- Nunca subas `.env.local`, llaves reales, tokens ni datos personales de clientes reales.
- Los tests y seeds usan solo el entorno local de Supabase.
- En casos de demo usa datos ficticios. No inventes testimonios, clientes ni métricas.

## Comportamiento

Sé respetuoso y directo. Crítica el código, no a la persona. Prioriza la claridad, la seguridad de los datos de los parqueaderos y la experiencia de quienes están en caseta a las 7 a. m. un domingo.
