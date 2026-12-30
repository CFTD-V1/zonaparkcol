# Flujos de caja — ZonaParkCol

Documento de diseño UX para la operación del parqueadero (Sprint 1 y Sprint 2). Define actores,
pantallas, estados y criterios de aceptación antes de implementar. Cualquier cambio de flujo
debe reflejarse aquí y en los issues correspondientes.

## Actores y permisos

| Rol                          | Alcance                                         | Puede operar caja | Administra sedes/usuarios/tarifas  |
| ---------------------------- | ----------------------------------------------- | ----------------- | ---------------------------------- |
| `cashier` (cajero/encargado) | Una sede asignada                               | Sí                | No                                 |
| `admin` (administrador)      | Todas las sedes del tenant                      | Sí                | Sí (tarifas, cupos, mensualidades) |
| `owner` (dueño)              | Todas las sedes del tenant                      | Sí                | Sí, incluido el tenant             |
| Super-admin de plataforma    | Panel de plataforma; sin acceso directo por RLS | No                | Gestión de suscripciones/cobros    |

Principios de interfaz:

- Optimizada para horas pico: pocos clics, foco automático en la placa, teclado y lector de
  código de barras compatibles, botones grandes (mínimo 44×44 px táctil).
- Todo texto en español (es-CO). Montos siempre en COP enteros (`$10.500`). Fechas en hora de
  Colombia; en caja se muestra hora local y duración legible (`2 h 28 min`).
- Sin jerga técnica ni siglas internas. Los errores explican qué pasó y cómo corregirlo.
- Accesibilidad: foco visible, etiquetas asociadas, mensajes con `aria-live`, contraste AA,
  estados de carga y deshabilitado explícitos.

## Flujo 0 — Ingreso y selección de sede

1. El usuario entra a `/login`, se autentica y llega a `/app`.
2. Si tiene una sola membresía o sede, entra directo al tablero de esa sede.
3. Si tiene varias sedes, ve un selector claro (nombre de la sede, ciudad, estado) y elige una.
   La sede activa se recuerda en la URL (`/app/sedes/[sedeId]/...`) para poder compartir enlaces
   internos.
4. Si el tenant está `suspended`, se muestra un aviso persistente: "Suscripción suspendida por
   mora. La salida de vehículos sigue disponible."; las acciones de administración aparecen
   deshabilitadas con explicación.

**Errores:** sesión vencida → `/login?next=...`; usuario sin membresía → estado vacío con
instrucciones de contacto; sede inactiva → mensaje y selector de otra sede.

## Flujo 1 — Abrir turno

**Objetivo:** que todo cobro quede asociado a un turno y a un cajero.

1. Al entrar a la caja de una sede sin turno abierto, se muestra "Abrir turno" con la base de
   efectivo inicial en COP (entero ≥ 0).
2. El cajero confirma la base y abre el turno. Se registra: sede, usuario, hora UTC, base de
   efectivo y estado `open`.
3. Solo puede existir **un turno abierto por sede** (índice único parcial en base de datos).
4. Si otro cajero ya abrió turno en la sede, se informa quién y desde cuándo; un `admin`/`owner`
   puede cerrarlo con motivo, pero no abrir otro en paralelo.

**Estados:** sin turno (CTA abrir), turno abierto (encabezado con cajero, hora de apertura y
base), carga (deshabilitado), error de red (reintentar; si está offline, guardar en cola).

## Flujo 2 — Registrar entrada

**Objetivo:** capturar placa, tipo de vehículo y tarifa congelada en menos de 5 segundos.

1. Pantalla "Entrada" con campo de placa enfocado. La placa se normaliza a mayúsculas sin
   espacios ni puntos; se valida contra el formato colombiano (carro: 3 letras + 3 dígitos;
   moto: 3 letras + 2 letras + 1 dígito + 1 letra, además de placas históricas) y se permiten
   excepciones justificadas por el administrador.
2. Selección de tipo de vehículo (carro, moto, camioneta u otros configurados por la sede).
   Atajos visibles; la última selección se recuerda en la sesión.
3. Al confirmar, el servidor (o la cola offline con validación diferida) crea el ticket con:
   placa, tipo, sede, turno, hora de entrada (UTC), tarifa congelada (copia), estado `open` y
   `client_operation_id` idempotente.
4. Se muestra confirmación grande con placa, hora local, tarifa congelada y número de ticket.
   El número es **consecutivo por sede** (#1, #2, …), sin huecos ni repetidos; nunca refleja la
   actividad de otras sedes ni de otros clientes.
   Si la sede maneja cupos por tipo, se descuenta el cupo disponible.
5. Si la placa ya tiene un ticket abierto en la sede, se bloquea la entrada y se muestra el
   ticket existente con opción "Ir a la salida".

**Errores:** sin turno abierto → dirigir a abrir turno; sin cupo → mensaje claro (si el dueño
configuró sobrecupo, se permite con advertencia); placa inválida → error inline; sin conexión →
guardar en cola local y mostrar estado "pendiente de sincronizar".

## Flujo 3 — Salida y cobro

**Objetivo:** cobrar bien, rápido y sin discusiones.

1. Pantalla "Salida": búsqueda por placa (o selección de la lista de vehículos abiertos).
2. Al elegir el vehículo se muestra: placa, tipo, hora de entrada, hora de salida, duración
   legible, tarifa congelada y **total calculado** en COP.
3. Reglas de cobro: primer tramo configurado por sede (por ejemplo, hora o fracción) y luego
   tramos/plena; el cálculo usa la tarifa congelada del ticket y aritmética entera. Si el
   vehículo es mensualidad vigente, el total es $0 y se registra como salida de mensual.
4. Método de pago: efectivo, transferencia (Nequi/Daviplata) u otro configurado. En efectivo se
   captura "recibido" y se calcula el cambio; no se permiten montos negativos.
5. Se confirma el cobro: se crea el pago, se marca el ticket como `closed`, se libera el cupo y
   se genera el tiquete digital (pantalla + impresión 58/80 mm + envío opcional). El tiquete
   incluye placa, entrada, salida, duración, tarifa congelada, total, método y sede.
6. Cobrar un valor distinto al calculado ("Cobrar un valor distinto") es una decisión comercial:
   solo la toma un `admin` u `owner` con su propio usuario, con motivo obligatorio (3–300
   caracteres). El ticket guarda el total cobrado, el total calculado original y el motivo, y
   `pagos.created_by` registra quién lo autorizó. A un cajero la UI no le ofrece la opción y le
   indica que lo pida a un administrador; la base de datos lo rechaza igualmente (`ZP020`). La
   regla se basa en el rol y no en el estado comercial, así que no bloquea salidas con el tenant
   `suspended`.

**Regla de suspensión:** si el tenant está `suspended`, este flujo y el cobro siguen disponibles
para tickets abiertos. La UI no debe bloquear la salida ni impedir cerrar el turno.

**Errores:** ticket ya cerrado → mostrar quién y cuándo lo cerró; sin turno abierto → permitir
abrir turno sin perder la búsqueda; sin conexión → registrar salida en cola y mostrar "cobro
pendiente de sincronizar" (el cupo se libera localmente); conflicto de sincronización → mostrar
el estado real del servidor y evitar doble cobro.

## Flujo 4 — Cerrar turno y arqueo

**Objetivo:** que el cajero cuadre y que el cierre sea confiable e inmutable.

1. **Arqueo a ciegas.** "Cerrar turno" muestra quién abrió, la apertura, la base inicial y la
   cantidad de vehículos, pero **no** las ventas ni el efectivo esperado. Los campos de conteo
   arrancan vacíos. Durante el turno, el cajero tampoco ve ventas ni esperado en la pantalla de
   turno; `admin`/`owner` sí.
2. El cajero ingresa el conteo real de cada método (0 si no hubo) y pulsa "Registrar conteo y
   ver diferencias". El conteo queda fijo (solo lectura) y entonces la UI muestra el resumen del
   servidor (ventas por método, efectivo esperado) y la diferencia (`contado − esperado`) por
   método, con signo y color accesible (no solo color).
   - **Se aplica en el servidor.** Mientras el turno está abierto y no hay conteo, las funciones
     de caja no envían ventas ni esperado a quien no es `admin`/`owner`
     (`resumen.montos_ocultos = true`). "Registrar conteo" llama a `registrar_conteo_turno`, que
     guarda el conteo una sola vez en `turno_conteos` (inmutable) y solo entonces devuelve el
     esperado y las diferencias. Recargar la página muestra el conteo ya fijado.
   - Un cajero no puede cerrar sin conteo registrado ni con cifras distintas a las guardadas
     (`ZP023`). Así no puede probar montos hasta que desaparezca el aviso de diferencia.
   - Si se cobra una salida después de contar, el cierre compara el conteo fijo contra el
     esperado actualizado; la diferencia exige observación.
   - Riesgo residual: RLS todavía deja al cajero leer `pagos` y `tickets` de su sede por la API;
     sumarlos a mano revelaría el esperado. La app no los lee directo; restringirlos para el turno
     abierto queda para el Sprint 2.
3. Si hay diferencia distinta de cero, se exige una observación antes de confirmar.
4. Al confirmar, el turno pasa a `closed` con hora UTC, conteos, diferencias y observación. El
   cierre y sus totales quedan **inmutables** (trigger/constraint en base de datos). Cualquier
   corrección posterior es un ajuste auditado en un turno nuevo.
5. Se muestra confirmación y opción de imprimir el comprobante de cierre. El cajero puede abrir
   un turno nuevo.

**Errores:** si quedan tickets abiertos, se listan y se advierte (política por definir: el turno
no se cierra con tickets abiertos salvo autorización de admin con motivo); fallo de red al
registrar el conteo o al cerrar → no asumir éxito, mostrar el error y reintentar con el mismo
`client_operation_id` (probado en `tests/components/caja-cierre.test.tsx`).

## Flujo 5 — Operación offline (Sprint 3)

- La PWA cachea el shell de caja y los catálogos necesarios (tarifas vigentes, tipos de
  vehículo, mensualidades activas, turno abierto).
- Cada acción (entrada, salida, cobro) se guarda en IndexedDB con `client_operation_id` y se
  muestra como "pendiente de sincronizar".
- Al volver la conexión, la cola se envía en orden; el servidor responde idempotentemente. Los
  conflictos se muestran en una bandeja para resolución del cajero/admin, sin duplicar cobros.
- La hora de entrada capturada offline se conserva y se marca con `captured_at` y
  `synced_at`; el servidor valida desfases absurdos.

## Criterios de aceptación mínimos (Sprint 1)

Cada criterio marcado indica dónde está la prueba que lo demuestra.

- [x] Un cajero solo puede operar la sede asignada; RLS y UI lo reflejan.
      _pgTAP `caja_rls` (cashier A1 solo ve y opera su sede; no abre turno ni consulta caja de otra)
      y E2E `caja.spec.ts` (acceso denegado a otra sede y a otro tenant)._
- [x] Un turno abierto por sede como máximo; el cierre es inmutable y probado en pgTAP.
      _Índice `turnos_un_abierto_por_sede_key`; pgTAP `caja_operations` ("no se puede abrir un
      segundo turno", "un turno cerrado no se puede modificar/eliminar", cierre idempotente)._
- [x] La tarifa se congela al entrar; cambiar tarifas luego no altera tickets abiertos.
      _pgTAP: "el ticket guarda la tarifa congelada" y "la cotización usa la tarifa congelada
      aunque la tarifa vigente haya cambiado"._
- [x] El cálculo de cobro usa enteros COP y se prueba con casos límite (fracciones, cambio de
      hora, minutos exactos, mensualidad vigente).
      _pgTAP sobre `private.calcular_cobro_ticket`: gracia, 60 y 61 minutos, 148 minutos, cruce de
      medianoche y de año en hora Colombia, resultado `integer`, bordes de vigencia de la
      mensualidad. Colombia no tiene horario de verano; el cobro usa minutos entre instantes UTC._
- [x] La salida de un vehículo funciona con el tenant `suspended` (probado en pgTAP y E2E).
- [x] Las fechas se muestran en `America/Bogota` y las horas de cierre se definen en esa zona.
      _Toda la UI de caja formatea con `formatDateTimeBogota` (`src/lib/dates.ts`, probado en
      Vitest); la vigencia de mensualidades usa la medianoche de Colombia (pgTAP)._
- [x] Entradas y salidas muestran estados de carga, error, vacío y éxito accesibles.
      _Carga con `role="status"`, errores con `role="alert"` y `aria-describedby` en la placa,
      lista vacía con texto, confirmaciones con `aria-live`. Cubierto en E2E; aún sin auditoría
      automática con axe._
- [x] El tiquete digital incluye todos los datos exigidos y se puede imprimir.
      _`ticket-recibo.tsx`: placa, entrada, salida, duración, tarifa congelada, total, método y
      sede; ancho 58/80 mm e impresión verificados en E2E._
