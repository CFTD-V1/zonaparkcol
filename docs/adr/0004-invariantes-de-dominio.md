# ADR 0004 — Invariantes de dominio

- **Fecha:** 2026-12-29
- **Estado:** Aceptado
- **Contexto:** Sprint 0 (Semana 1)

## Contexto

La operación de un parqueadero maneja dinero de terceros todos los días. Un error de redondeo,
de zona horaria o de edición de un cierre de caja destruye la confianza del dueño y del cajero.
Estas reglas no son negociables y deben vivir en el dominio y, cuando aplique, en la base de datos.

## Decisión

1. **Dinero en enteros COP.** Ningún monto se representa con decimales ni con `float`. Se usan
   enteros de pesos colombianos (`integer`/`bigint` en SQL, `number` entero seguro en TS).
   `formatCop` rechaza valores no enteros. Los cálculos de tiempo (tarifas por hora o fracción)
   se harán con aritmética entera y una regla de redondeo explícita y probada.
2. **Fechas en UTC, pantalla en hora de Colombia.** Se persisten como `timestamptz` (UTC). La
   interfaz y los reportes usan `America/Bogota` (UTC−5, sin horario de verano) mediante
   `formatDateTimeBogota`. Los cortes de turno y del día se definen en hora de Bogotá, no en UTC.
3. **Tarifa congelada al entrar.** Al registrar la entrada de un vehículo se guarda una copia de
   la tarifa aplicable (precio y regla). Cambios posteriores en la configuración de tarifas no
   alteran cobros en curso. La salida calcula con la tarifa congelada del ticket.
4. **Turno cerrado = inmutable.** Un turno de caja se abre con base de efectivo y se cierra con
   arqueo por método de pago. Una vez cerrado, sus totales y movimientos no se editan ni se
   eliminan; cualquier corrección posterior se hace con un movimiento de ajuste auditado, nunca
   reescribiendo el cierre.
5. **La suspensión por mora nunca bloquea la salida de vehículos.** Un tenant `suspended` pierde
   funciones de administración (crear sedes, usuarios, cambiar tarifas, exportar, etc.), pero la
   operación de salida y cobro de vehículos ya estacionados sigue disponible. La regla se aplica
   en Base de Datos (no solo en UI) y tendrá pruebas pgTAP/E2E dedicadas.
6. **Idempotencia en operación offline.** Cada movimiento encolado offline lleva un identificador
   único generado en el dispositivo (`client_operation_id`) y una clave de idempotencia; el
   servidor rechaza duplicados sin duplicar cobros ni movimientos de caja.
7. **Trazabilidad.** Las operaciones sensibles (cobros, cierres, ajustes, accesos de plataforma)
   registrarán usuario, sede, timestamp UTC y motivo cuando aplique. La auditoría será inmutable.

## Consecuencias

- Las funciones SQL transaccionales de entrada y salida (Sprint 1) deben aceptar la hora del
  dispositivo con controles de desfase y calcular el cobro en servidor.
- Los reportes y cierres deben agrupar por día calendario de `America/Bogota`.
- Las pruebas deben cubrir cambios de tarifa con tickets abiertos, cierre inmutable, arqueo y
  operación de salida con tenant suspendido.
- Cualquier atajo que rompa una invariante requiere un ADR nuevo y aprobación explícita.
