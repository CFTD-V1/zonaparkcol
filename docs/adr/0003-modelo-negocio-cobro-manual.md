# ADR 0003 — Modelo SaaS por sede, precio de lanzamiento y cobro manual

- **Fecha:** 2026-12-29
- **Estado:** Aceptado
- **Contexto:** Sprint 0 (Semana 1)

## Contexto

El producto se venderá inicialmente a parqueaderos pequeños y medianos de Neiva y el Huila.
La confianza y el acompañamiento pesan más que la automatización total del cobro en la primera
etapa, y no queremos gastar el sprint inicial integrando pasarelas de pago antes de validar
clientes reales.

## Decisión

- **Modelo:** SaaS multi-parqueadero. El cliente (`tenant`) contrata una o varias sedes y paga
  **por sede**.
- **Precio de lanzamiento:** **$79.999 COP/mes por sede** (`LAUNCH_PRICE_COP = 79_999`), con
  **30 días de prueba gratis sin tarjeta**.
- **Cobro durante el piloto: manual.** Se acepta transferencia, Nequi o Daviplata; el equipo de
  plataforma registra el pago en el panel de super-admin (módulo del Sprint 3) y activa la
  suscripción. La pasarela de pagos queda para después del piloto.
- **Estados comerciales del tenant:** `trial`, `active`, `suspended`, `cancelled`. El estado
  vive en `tenants.status`; el detalle de suscripciones, fechas de cobro y pagos manuales se
  modelará en el Sprint 3. No se almacenan datos de tarjetas.
- **Suspensión por mora:** limita funciones de administración y nuevas activaciones, pero
  **nunca bloquea la salida de vehículos** ni borra información (ver ADR 0004).
- **Precio en código y UI:** cualquier texto comercial debe tomar el precio de
  `src/lib/money.ts`; si cambia, se actualiza en un solo lugar (landing, cotizador, JSON-LD y
  pruebas).

## Alternativas consideradas

1. **Cobro por vehículo o transacción:** alinea el precio con el uso, pero es difícil de
   presupuestar para el dueño y de auditar en un negocio de márgenes ajustados.
2. **Pasarela en línea desde el día uno:** más cómoda, pero suma integración, comisiones,
   facturación electrónica y soporte antes de tener tracción.
3. **Pago anual con descuento:** podría ofrecerse más adelante; no se incluye en el lanzamiento.

## Consecuencias

- El panel de plataforma debe mostrar MRR, pruebas activas, conversión, churn y cobros manuales
  pendientes (Sprint 3).
- La landing incluye un cotizador por número de sedes (1–20) y un formulario de demo que crea
  leads en `demo_requests`.
- El precio es una decisión de negocio reversible: cambiarlo no requiere migración de datos,
  solo actualizar constante, textos y pruebas.
