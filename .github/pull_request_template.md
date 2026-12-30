## Resumen

<!-- Qué cambia y por qué. Enlaza el issue: Closes #123 -->

## Tipo de cambio

- [ ] `feat`: nueva funcionalidad
- [ ] `fix`: corrección de un error
- [ ] `refactor`: cambio interno sin cambiar comportamiento
- [ ] `docs`: solo documentación
- [ ] `test`: pruebas
- [ ] `ci` / `chore`: infraestructura o mantenimiento
- [ ] **Breaking change** (descríbelo abajo)

## Cómo se probó

<!-- Marca lo aplicable y agrega evidencia (capturas, salida de comandos, URLs locales). -->

- [ ] `npm run verify` (formato, lint, tipos, unitarias y build)
- [ ] `npm run db:test` (si hubo cambios de base de datos)
- [ ] `npm run test:e2e` (si hubo cambios de UI o flujos)
- [ ] Probado manualmente en escritorio y móvil (si aplica)

## Checklist de revisión

- [ ] UI y textos están en español (es-CO).
- [ ] El dinero usa enteros COP y las fechas se muestran en hora de Colombia.
- [ ] Si agregué o cambié tablas: hay migración nueva, RLS activado, grants explícitos y pruebas pgTAP.
- [ ] No incluí secretos, llaves ni datos personales reales.
- [ ] Actualicé documentación/ADR si cambié una decisión de arquitectura o de negocio.
- [ ] No rompí la salida de vehículos ante suspensión por mora (regla de oro).

## Riesgos y notas de despliegue

<!-- Migraciones, variables de entorno nuevas, pasos manuales o "Ninguno". -->
