-- ZonaParkCol · Funciones transaccionales de caja
-- Sprint 1 · issues #4 (entrada/salida), #5 (cierre inmutable), #6 (cupos) y #7 (estado de caja)
--
-- Convención de errores de dominio (SQLSTATE personalizados):
--   ZP001 sin turno abierto            ZP002 placa duplicada
--   ZP003 sin cupo                      ZP004 sin tarifa vigente
--   ZP005 placa inválida                ZP006 turno ya abierto
--   ZP007 ticket ya cerrado             ZP008 conflicto de idempotencia
--   ZP009 diferencia sin observación    ZP010 tickets abiertos al cerrar
--   ZP011 captura fuera de rango        ZP012 salida anterior a entrada
--   ZP013 efectivo recibido inválido    ZP014 acceso denegado
--   ZP016 tipo de vehículo inválido     ZP017 datos inválidos
--   ZP018 falta observación/motivo      ZP019 cierre de turno ajeno sin admin
--   ZP020 cobro excepcional sin admin   ZP023 conteo de arqueo ausente o ya fijado
--   ZP021 inmutabilidad de turno        ZP022 inmutabilidad de ticket/pago

-- ---------------------------------------------------------------------------
-- Helpers internos (schema private, sin exposición por la API)
-- ---------------------------------------------------------------------------

create or replace function private.validar_placa(
  p_placa text,
  p_permitir_especial boolean default false
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_placa text;
begin
  if p_placa is null or btrim(p_placa) = '' then
    raise exception using
      errcode = 'ZP005',
      message = 'Escribe la placa del vehículo.';
  end if;

  v_placa := upper(regexp_replace(p_placa, '[^A-Za-z0-9]', '', 'g'));

  if v_placa ~ '^[A-Z]{3}[0-9]{2}[A-Z0-9]?$' then
    return v_placa;
  end if;

  if coalesce(p_permitir_especial, false) and v_placa ~ '^[A-Z0-9]{4,10}$' then
    return v_placa;
  end if;

  raise exception using
    errcode = 'ZP005',
    message = 'La placa no tiene un formato colombiano válido (ej. ABC123 o ABC12D).';
end;
$$;

create or replace function private.calcular_cobro_ticket(
  p_entrada timestamptz,
  p_salida timestamptz,
  p_tarifa jsonb,
  out duracion_minutos integer,
  out minutos_cobrados integer,
  out total_cop integer
)
returns record
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_diff_ms numeric;
  v_precio_primer bigint;
  v_minutos_primer integer;
  v_precio_siguiente bigint;
  v_minutos_siguiente integer;
  v_gracia integer;
  v_extra integer;
  v_tramos bigint;
  v_total bigint;
begin
  if p_entrada is null or p_salida is null or p_tarifa is null then
    raise exception using errcode = 'ZP017', message = 'Faltan datos para calcular el cobro.';
  end if;

  if p_salida < p_entrada then
    raise exception using
      errcode = 'ZP012',
      message = 'La salida no puede ser anterior a la entrada.';
  end if;

  v_precio_primer := (p_tarifa ->> 'precio_primer_tramo_cop')::bigint;
  v_minutos_primer := (p_tarifa ->> 'minutos_primer_tramo')::integer;
  v_precio_siguiente := (p_tarifa ->> 'precio_tramo_siguiente_cop')::bigint;
  v_minutos_siguiente := (p_tarifa ->> 'minutos_tramo_siguiente')::integer;
  v_gracia := coalesce((p_tarifa ->> 'minutos_gracia')::integer, 0);

  if v_precio_primer is null
    or v_minutos_primer is null
    or v_precio_siguiente is null
    or v_minutos_siguiente is null
    or v_minutos_primer < 1
    or v_minutos_siguiente < 1
    or v_gracia < 0 then
    raise exception using
      errcode = 'ZP017',
      message = 'La tarifa congelada del ticket no es válida.';
  end if;

  -- Minutos calendario iniciados, con aritmética entera sobre milisegundos.
  v_diff_ms := (extract(epoch from (p_salida - p_entrada)) * 1000)::numeric;
  duracion_minutos := ceil(v_diff_ms / 60000)::integer;

  if duracion_minutos = 0 or duracion_minutos <= v_gracia then
    minutos_cobrados := 0;
    total_cop := 0;
    return;
  end if;

  if duracion_minutos <= v_minutos_primer then
    v_total := v_precio_primer;
  else
    v_extra := duracion_minutos - v_minutos_primer;
    v_tramos := ceil(v_extra::numeric / v_minutos_siguiente)::bigint;
    v_total := v_precio_primer + v_tramos * v_precio_siguiente;
  end if;

  if v_total < 0 or v_total > 2147483647 then
    raise exception using
      errcode = 'ZP017',
      message = 'El total del cobro excede el rango permitido para caja.';
  end if;

  minutos_cobrados := duracion_minutos;
  total_cop := v_total::integer;
end;
$$;

create or replace function private.es_mensualidad_vigente(
  p_sede_id uuid,
  p_placa text,
  p_fecha timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.mensualidades m
    where m.sede_id = p_sede_id
      and m.placa = p_placa
      and m.activa
      and (p_fecha at time zone 'America/Bogota')::date
        between m.vigente_desde and m.vigente_hasta
  );
$$;

create or replace function private.cupos_sede_json(p_sede_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sede record;
  v_ocupados integer;
  v_por_tipo jsonb;
begin
  select s.id, s.capacidad_total, s.permite_sobrecupo
  into v_sede
  from public.sedes s
  where s.id = p_sede_id;

  if not found then
    return null;
  end if;

  select count(*)::integer
  into v_ocupados
  from public.tickets t
  where t.sede_id = p_sede_id
    and t.estado = 'abierto';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'tipo_vehiculo_id', tv.id,
        'codigo', tv.codigo,
        'nombre', tv.nombre,
        'capacidad', tv.capacidad,
        'ocupados', coalesce(conteo.cantidad, 0),
        'disponibles',
          case
            when tv.capacidad is null then null
            else greatest(tv.capacidad - coalesce(conteo.cantidad, 0), 0)
          end,
        'sobrecupo',
          tv.capacidad is not null and coalesce(conteo.cantidad, 0) > tv.capacidad
      )
      order by tv.orden, tv.nombre
    ),
    '[]'::jsonb
  )
  into v_por_tipo
  from public.tipos_vehiculo tv
  left join (
    select t.tipo_vehiculo_id, count(*)::integer as cantidad
    from public.tickets t
    where t.sede_id = p_sede_id and t.estado = 'abierto'
    group by t.tipo_vehiculo_id
  ) conteo on conteo.tipo_vehiculo_id = tv.id
  where tv.sede_id = p_sede_id
    and tv.activo;

  return jsonb_build_object(
    'sede_id', p_sede_id,
    'capacidad_total', v_sede.capacidad_total,
    'permite_sobrecupo', v_sede.permite_sobrecupo,
    'ocupados', v_ocupados,
    'disponibles',
      case
        when v_sede.capacidad_total is null then null
        else greatest(v_sede.capacidad_total - v_ocupados, 0)
      end,
    'sobrecupo', v_sede.capacidad_total is not null and v_ocupados > v_sede.capacidad_total,
    'por_tipo', v_por_tipo
  );
end;
$$;

create or replace function private.ticket_recibo_json(
  p_ticket_id uuid,
  p_idempotente boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ticket_id', t.id,
    'numero', t.numero,
    'sede_id', t.sede_id,
    'sede_nombre', s.name,
    'tenant_id', t.tenant_id,
    'placa', t.placa,
    'tipo_vehiculo', jsonb_build_object(
      'id', tv.id,
      'codigo', tv.codigo,
      'nombre', tv.nombre
    ),
    'entrada_at', t.entrada_at,
    'salida_at', t.salida_at,
    'duracion_minutos', t.duracion_minutos,
    'tarifa', t.tarifa,
    'total_cop', t.total_cop,
    'total_calculado_cop', t.total_calculado_cop,
    'es_mensualidad', t.es_mensualidad,
    'estado', t.estado,
    'motivo_excepcion', t.motivo_excepcion,
    'turno_entrada_id', t.turno_entrada_id,
    'turno_salida_id', t.turno_salida_id,
    'client_operation_id', t.client_operation_id,
    'created_at', t.created_at,
    'pago', (
      select jsonb_build_object(
        'id', p.id,
        'metodo', p.metodo,
        'monto_cop', p.monto_cop,
        'recibido_cop', p.recibido_cop,
        'cambio_cop', p.cambio_cop,
        'referencia', p.referencia,
        'created_at', p.created_at,
        'client_operation_id', p.client_operation_id,
        'turno_id', p.turno_id
      )
      from public.pagos p
      where p.ticket_id = t.id
        and p.tipo_movimiento = 'cobro'
      order by p.created_at asc, p.id asc
      limit 1
    ),
    'idempotente', coalesce(p_idempotente, false)
  )
  from public.tickets t
  join public.sedes s on s.id = t.sede_id
  join public.tipos_vehiculo tv on tv.id = t.tipo_vehiculo_id
  where t.id = p_ticket_id;
$$;

create or replace function private.turno_calculos_json(p_turno_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base integer;
  v_ventas_ef bigint;
  v_ventas_tr bigint;
  v_ventas_otro bigint;
  v_dev_ef bigint;
  v_dev_tr bigint;
  v_dev_otro bigint;
  v_esp_ef bigint;
  v_esp_tr bigint;
  v_esp_otro bigint;
  v_esp_total bigint;
  v_total_vehiculos integer;
  v_total_mensualidades integer;
  v_total_ventas bigint;
  v_abiertos jsonb;
begin
  select t.base_efectivo_cop into v_base
  from public.turnos t
  where t.id = p_turno_id;

  if not found then
    return null;
  end if;

  select
    coalesce(sum(case when p.tipo_movimiento = 'cobro' and p.metodo = 'efectivo' then p.monto_cop else 0 end), 0)::bigint,
    coalesce(sum(case when p.tipo_movimiento = 'cobro' and p.metodo = 'transferencia' then p.monto_cop else 0 end), 0)::bigint,
    coalesce(sum(case when p.tipo_movimiento = 'cobro' and p.metodo = 'otro' then p.monto_cop else 0 end), 0)::bigint,
    coalesce(sum(case when p.tipo_movimiento in ('devolucion', 'ajuste') and p.metodo = 'efectivo' then p.monto_cop else 0 end), 0)::bigint,
    coalesce(sum(case when p.tipo_movimiento in ('devolucion', 'ajuste') and p.metodo = 'transferencia' then p.monto_cop else 0 end), 0)::bigint,
    coalesce(sum(case when p.tipo_movimiento in ('devolucion', 'ajuste') and p.metodo = 'otro' then p.monto_cop else 0 end), 0)::bigint,
    count(*) filter (where p.tipo_movimiento = 'cobro')::integer,
    count(*) filter (where p.tipo_movimiento = 'cobro' and p.metodo = 'mensualidad')::integer,
    coalesce(sum(p.monto_cop) filter (where p.tipo_movimiento = 'cobro'), 0)::bigint
  into
    v_ventas_ef,
    v_ventas_tr,
    v_ventas_otro,
    v_dev_ef,
    v_dev_tr,
    v_dev_otro,
    v_total_vehiculos,
    v_total_mensualidades,
    v_total_ventas
  from public.pagos p
  where p.turno_id = p_turno_id;

  v_esp_ef := v_base::bigint + v_ventas_ef - v_dev_ef;
  v_esp_tr := v_ventas_tr - v_dev_tr;
  v_esp_otro := v_ventas_otro - v_dev_otro;
  v_esp_total := v_esp_ef + v_esp_tr + v_esp_otro;

  if v_esp_ef not between -2147483648 and 2147483647
    or v_esp_tr not between -2147483648 and 2147483647
    or v_esp_otro not between -2147483648 and 2147483647
    or v_esp_total not between -2147483648 and 2147483647
    or v_total_ventas > 2147483647 then
    raise exception using
      errcode = 'ZP017',
      message = 'Los totales del turno exceden el rango permitido para caja.';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ticket_id', t.id,
        'numero', t.numero,
        'placa', t.placa,
        'tipo_vehiculo', jsonb_build_object(
          'id', tv.id,
          'codigo', tv.codigo,
          'nombre', tv.nombre
        ),
        'entrada_at', t.entrada_at
      )
      order by t.entrada_at, t.numero
    ),
    '[]'::jsonb
  )
  into v_abiertos
  from public.tickets t
  join public.tipos_vehiculo tv on tv.id = t.tipo_vehiculo_id
  where t.turno_entrada_id = p_turno_id
    and t.estado = 'abierto';

  return jsonb_build_object(
    'ventas', jsonb_build_object(
      'efectivo', v_ventas_ef,
      'transferencia', v_ventas_tr,
      'otro', v_ventas_otro,
      'total', v_ventas_ef + v_ventas_tr + v_ventas_otro
    ),
    'devoluciones_ajustes', jsonb_build_object(
      'efectivo', v_dev_ef,
      'transferencia', v_dev_tr,
      'otro', v_dev_otro,
      'total', v_dev_ef + v_dev_tr + v_dev_otro
    ),
    'esperado', jsonb_build_object(
      'efectivo', v_esp_ef,
      'transferencia', v_esp_tr,
      'otro', v_esp_otro,
      'total', v_esp_total
    ),
    'total_vehiculos', v_total_vehiculos,
    'total_mensualidades', v_total_mensualidades,
    'total_ventas_cop', v_total_ventas,
    'tickets_abiertos', v_abiertos
  );
end;
$$;

create or replace function private.turno_recibo_json(
  p_turno_id uuid,
  p_idempotente boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t public.turnos%rowtype;
  v_sede public.sedes%rowtype;
  v_cajero text;
  v_cerrado_por text;
  v_calc jsonb;
  v_esperado jsonb;
  v_contado jsonb;
  v_diferencias jsonb;
  v_conteo public.turno_conteos%rowtype;
  v_ocultar boolean;
begin
  select * into v_t from public.turnos where id = p_turno_id;
  if not found then
    return null;
  end if;

  select * into v_sede from public.sedes where id = v_t.sede_id;
  v_calc := private.turno_calculos_json(v_t.id);

  select * into v_conteo from public.turno_conteos where turno_id = v_t.id;

  -- Arqueo a ciegas: mientras el turno está abierto y no hay conteo registrado, quien no es
  -- admin/owner no recibe ventas ni esperado (ni siquiera en la respuesta JSON).
  v_ocultar := v_t.estado = 'abierto'
    and v_conteo.turno_id is null
    and not private.is_tenant_admin(v_t.tenant_id);

  select coalesce(nullif(btrim(pr.full_name), ''), u.email, 'Cajero')
  into v_cajero
  from auth.users u
  left join public.profiles pr on pr.id = u.id
  where u.id = v_t.cajero_id;

  if v_t.cerrado_por is not null then
    select coalesce(nullif(btrim(pr.full_name), ''), u.email, 'Usuario')
    into v_cerrado_por
    from auth.users u
    left join public.profiles pr on pr.id = u.id
    where u.id = v_t.cerrado_por;
  end if;

  if v_t.estado = 'cerrado' then
    v_esperado := jsonb_build_object(
      'efectivo', v_t.esperado_efectivo_cop,
      'transferencia', v_t.esperado_transferencia_cop,
      'otro', v_t.esperado_otro_cop,
      'total',
        coalesce(v_t.esperado_efectivo_cop, 0)
        + coalesce(v_t.esperado_transferencia_cop, 0)
        + coalesce(v_t.esperado_otro_cop, 0)
    );
    v_contado := jsonb_build_object(
      'efectivo', v_t.contado_efectivo_cop,
      'transferencia', v_t.contado_transferencia_cop,
      'otro', v_t.contado_otro_cop,
      'total',
        coalesce(v_t.contado_efectivo_cop, 0)
        + coalesce(v_t.contado_transferencia_cop, 0)
        + coalesce(v_t.contado_otro_cop, 0)
    );
    v_diferencias := jsonb_build_object(
      'efectivo', v_t.diferencia_efectivo_cop,
      'transferencia', v_t.diferencia_transferencia_cop,
      'otro', v_t.diferencia_otro_cop,
      'total',
        coalesce(v_t.diferencia_efectivo_cop, 0)
        + coalesce(v_t.diferencia_transferencia_cop, 0)
        + coalesce(v_t.diferencia_otro_cop, 0)
    );
  elsif v_conteo.turno_id is not null then
    -- Turno abierto con conteo fijado: diferencias contra el esperado de este momento.
    v_esperado := v_calc -> 'esperado';
    v_contado := jsonb_build_object(
      'efectivo', v_conteo.contado_efectivo_cop,
      'transferencia', v_conteo.contado_transferencia_cop,
      'otro', v_conteo.contado_otro_cop,
      'total',
        v_conteo.contado_efectivo_cop::bigint
        + v_conteo.contado_transferencia_cop
        + v_conteo.contado_otro_cop
    );
    v_diferencias := jsonb_build_object(
      'efectivo', v_conteo.contado_efectivo_cop - (v_esperado ->> 'efectivo')::bigint,
      'transferencia',
        v_conteo.contado_transferencia_cop - (v_esperado ->> 'transferencia')::bigint,
      'otro', v_conteo.contado_otro_cop - (v_esperado ->> 'otro')::bigint,
      'total',
        (v_conteo.contado_efectivo_cop::bigint
          + v_conteo.contado_transferencia_cop
          + v_conteo.contado_otro_cop)
        - (v_esperado ->> 'total')::bigint
    );
  elsif v_ocultar then
    v_esperado := null;
    v_contado := null;
    v_diferencias := null;
  else
    v_esperado := v_calc -> 'esperado';
    v_contado := null;
    v_diferencias := null;
  end if;

  return jsonb_build_object(
    'turno', jsonb_build_object(
      'id', v_t.id,
      'tenant_id', v_t.tenant_id,
      'sede_id', v_t.sede_id,
      'cajero_id', v_t.cajero_id,
      'cajero_nombre', coalesce(v_cajero, 'Cajero'),
      'abierto_at', v_t.abierto_at,
      'base_efectivo_cop', v_t.base_efectivo_cop,
      'estado', v_t.estado,
      'client_operation_id', v_t.client_operation_id,
      'cerrado_at', v_t.cerrado_at,
      'cerrado_por', v_t.cerrado_por,
      'cerrado_por_nombre', v_cerrado_por,
      'cierre_client_operation_id', v_t.cierre_client_operation_id,
      'contado_efectivo_cop', v_t.contado_efectivo_cop,
      'contado_transferencia_cop', v_t.contado_transferencia_cop,
      'contado_otro_cop', v_t.contado_otro_cop,
      'esperado_efectivo_cop', v_t.esperado_efectivo_cop,
      'esperado_transferencia_cop', v_t.esperado_transferencia_cop,
      'esperado_otro_cop', v_t.esperado_otro_cop,
      'diferencia_efectivo_cop', v_t.diferencia_efectivo_cop,
      'diferencia_transferencia_cop', v_t.diferencia_transferencia_cop,
      'diferencia_otro_cop', v_t.diferencia_otro_cop,
      'total_vehiculos', coalesce(v_t.total_vehiculos, (v_calc ->> 'total_vehiculos')::integer),
      'total_mensualidades',
        coalesce(v_t.total_mensualidades, (v_calc ->> 'total_mensualidades')::integer),
      'total_ventas_cop', case
        when v_ocultar then null
        else coalesce(v_t.total_ventas_cop, (v_calc ->> 'total_ventas_cop')::integer)
      end,
      'observacion', v_t.observacion,
      'autorizo_tickets_abiertos', v_t.autorizo_tickets_abiertos,
      'motivo_autorizacion', v_t.motivo_autorizacion
    ),
    'sede', jsonb_build_object(
      'id', v_sede.id,
      'name', v_sede.name,
      'address', v_sede.address,
      'city', v_sede.city,
      'department', v_sede.department
    ),
    'resumen', jsonb_build_object(
      'montos_ocultos', v_ocultar,
      'conteo_registrado_at', v_conteo.registrado_at,
      'ventas', case when v_ocultar then null else v_calc -> 'ventas' end,
      'devoluciones_ajustes',
        case when v_ocultar then null else v_calc -> 'devoluciones_ajustes' end,
      'esperado', v_esperado,
      'contado', v_contado,
      'diferencias', v_diferencias,
      'total_vehiculos', coalesce(v_t.total_vehiculos, (v_calc ->> 'total_vehiculos')::integer),
      'total_mensualidades',
        coalesce(v_t.total_mensualidades, (v_calc ->> 'total_mensualidades')::integer),
      'total_ventas_cop', case
        when v_ocultar then null
        else coalesce(v_t.total_ventas_cop, (v_calc ->> 'total_ventas_cop')::integer)
      end,
      'tickets_abiertos', v_calc -> 'tickets_abiertos'
    ),
    'idempotente', coalesce(p_idempotente, false)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC públicos de caja (security definer con search_path vacío)
-- ---------------------------------------------------------------------------

create or replace function public.abrir_turno(
  p_sede_id uuid,
  p_base_efectivo_cop integer,
  p_client_operation_id uuid default gen_random_uuid()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sede public.sedes%rowtype;
  v_existente public.turnos%rowtype;
  v_abierto public.turnos%rowtype;
  v_nombre text;
  v_turno_id uuid;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_sede_id is null or p_base_efectivo_cop is null or p_client_operation_id is null then
    raise exception using errcode = 'ZP017', message = 'Faltan datos para abrir el turno.';
  end if;

  if p_base_efectivo_cop < 0 or p_base_efectivo_cop > 2000000000 then
    raise exception using
      errcode = 'ZP017',
      message = 'La base de efectivo debe ser un entero mayor o igual a cero.';
  end if;

  if not private.is_sede_member(p_sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  -- Serializa aperturas y entradas de la misma sede.
  select * into v_sede from public.sedes where id = p_sede_id for update;
  if not found then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  if not v_sede.active then
    raise exception using
      errcode = 'ZP017',
      message = 'La sede está inactiva; no se pueden abrir turnos.';
  end if;

  select * into v_existente
  from public.turnos t
  where t.client_operation_id = p_client_operation_id;

  if found then
    if v_existente.sede_id <> p_sede_id then
      raise exception using
        errcode = 'ZP008',
        message = 'La operación ya fue usada en otra sede.';
    end if;
    return private.turno_recibo_json(v_existente.id, true);
  end if;

  select * into v_abierto
  from public.turnos t
  where t.sede_id = p_sede_id and t.estado = 'abierto'
  limit 1;

  if found then
    select coalesce(nullif(btrim(pr.full_name), ''), 'otro cajero')
    into v_nombre
    from public.profiles pr
    where pr.id = v_abierto.cajero_id;

    raise exception using
      errcode = 'ZP006',
      message =
        'Ya hay un turno abierto en esta sede por '
        || coalesce(v_nombre, 'otro cajero')
        || ' desde '
        || to_char(
          v_abierto.abierto_at at time zone 'America/Bogota',
          'DD/MM/YYYY HH24:MI'
        )
        || '.';
  end if;

  begin
    insert into public.turnos (
      tenant_id,
      sede_id,
      cajero_id,
      base_efectivo_cop,
      client_operation_id
    )
    values (
      v_sede.tenant_id,
      p_sede_id,
      v_uid,
      p_base_efectivo_cop,
      p_client_operation_id
    )
    returning id into v_turno_id;
  exception when unique_violation then
    raise exception using
      errcode = 'ZP008',
      message = 'La operación ya fue registrada. Recarga e intenta de nuevo.';
  end;

  return private.turno_recibo_json(v_turno_id, false);
end;
$$;

create or replace function public.registrar_entrada(
  p_sede_id uuid,
  p_placa text,
  p_tipo_vehiculo_id uuid,
  p_client_operation_id uuid,
  p_captured_at timestamptz default null,
  p_permitir_placa_especial boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sede public.sedes%rowtype;
  v_existente public.tickets%rowtype;
  v_turno_id uuid;
  v_placa text;
  v_captured timestamptz;
  v_entrada timestamptz;
  v_tipo public.tipos_vehiculo%rowtype;
  v_tarifa public.tarifas%rowtype;
  v_tarifa_json jsonb;
  v_ticket_id uuid;
  v_dup_numero bigint;
  v_cupos jsonb;
  v_ocupados integer;
  v_tipo_cupo jsonb;
  v_constraint text;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_sede_id is null
    or p_placa is null
    or p_tipo_vehiculo_id is null
    or p_client_operation_id is null then
    raise exception using
      errcode = 'ZP017',
      message = 'Faltan datos para registrar la entrada.';
  end if;

  if not private.is_sede_member(p_sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  -- Bloqueo de la sede: serializa entradas (cupos, placa duplicada, idempotencia).
  select * into v_sede from public.sedes where id = p_sede_id for update;
  if not found then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  if not v_sede.active then
    raise exception using errcode = 'ZP017', message = 'La sede está inactiva.';
  end if;

  v_captured := coalesce(p_captured_at, now());
  if abs(extract(epoch from (now() - v_captured))) > 600 then
    raise exception using
      errcode = 'ZP011',
      message = 'La hora de captura está fuera del rango permitido (10 minutos).';
  end if;
  v_entrada := date_trunc('milliseconds', v_captured);

  select * into v_existente
  from public.tickets t
  where t.client_operation_id = p_client_operation_id;

  if found then
    if v_existente.sede_id <> p_sede_id then
      raise exception using
        errcode = 'ZP008',
        message = 'La operación ya fue usada en otra sede.';
    end if;
    return private.ticket_recibo_json(v_existente.id, true);
  end if;

  if coalesce(p_permitir_placa_especial, false)
    and not private.is_tenant_admin(v_sede.tenant_id) then
    raise exception using
      errcode = 'ZP014',
      message = 'Solo un administrador o dueño puede autorizar placas especiales.';
  end if;

  v_placa := private.validar_placa(p_placa, coalesce(p_permitir_placa_especial, false));

  select t.id into v_turno_id
  from public.turnos t
  where t.sede_id = p_sede_id and t.estado = 'abierto'
  limit 1
  for share;

  if v_turno_id is null then
    raise exception using
      errcode = 'ZP001',
      message = 'No hay un turno abierto en esta sede. Abre un turno antes de registrar entradas.';
  end if;

  select * into v_tipo
  from public.tipos_vehiculo tv
  where tv.id = p_tipo_vehiculo_id
    and tv.sede_id = p_sede_id
    and tv.tenant_id = v_sede.tenant_id
    and tv.activo;

  if not found then
    raise exception using
      errcode = 'ZP016',
      message = 'El tipo de vehículo no está disponible en esta sede.';
  end if;

  select t.numero into v_dup_numero
  from public.tickets t
  where t.sede_id = p_sede_id and t.placa = v_placa and t.estado = 'abierto'
  limit 1;

  if v_dup_numero is not null then
    raise exception using
      errcode = 'ZP002',
      message =
        'La placa ' || v_placa || ' ya tiene un ticket abierto (#' || v_dup_numero
        || ') en esta sede.';
  end if;

  v_cupos := private.cupos_sede_json(p_sede_id);
  v_ocupados := (v_cupos ->> 'ocupados')::integer;

  if v_sede.capacidad_total is not null
    and v_ocupados >= v_sede.capacidad_total
    and not v_sede.permite_sobrecupo then
    raise exception using
      errcode = 'ZP003',
      message =
        'No hay cupos disponibles en la sede (' || v_ocupados || ' de '
        || v_sede.capacidad_total || ' ocupados).';
  end if;

  if v_tipo.capacidad is not null then
    select elem into v_tipo_cupo
    from jsonb_array_elements(v_cupos -> 'por_tipo') elem
    where elem ->> 'tipo_vehiculo_id' = v_tipo.id::text;

    if v_tipo_cupo is not null
      and (v_tipo_cupo ->> 'ocupados')::integer >= v_tipo.capacidad
      and not v_sede.permite_sobrecupo then
      raise exception using
        errcode = 'ZP003',
        message =
          'No hay cupos disponibles para ' || v_tipo.nombre || ' ('
          || (v_tipo_cupo ->> 'ocupados') || ' de ' || v_tipo.capacidad
          || ' ocupados).';
    end if;
  end if;

  select * into v_tarifa
  from public.tarifas tf
  where tf.sede_id = p_sede_id
    and tf.tipo_vehiculo_id = v_tipo.id
    and tf.activa
    and tf.vigente_desde <= now()
    and (tf.vigente_hasta is null or tf.vigente_hasta > now())
  order by tf.vigente_desde desc
  limit 1;

  if not found then
    raise exception using
      errcode = 'ZP004',
      message = 'No hay una tarifa vigente para ' || v_tipo.nombre || ' en esta sede.';
  end if;

  v_tarifa_json := jsonb_build_object(
    'tarifa_id', v_tarifa.id,
    'nombre', v_tarifa.nombre,
    'precio_primer_tramo_cop', v_tarifa.precio_primer_tramo_cop,
    'minutos_primer_tramo', v_tarifa.minutos_primer_tramo,
    'precio_tramo_siguiente_cop', v_tarifa.precio_tramo_siguiente_cop,
    'minutos_tramo_siguiente', v_tarifa.minutos_tramo_siguiente,
    'minutos_gracia', v_tarifa.minutos_gracia
  );

  begin
    insert into public.tickets (
      tenant_id,
      sede_id,
      turno_entrada_id,
      tipo_vehiculo_id,
      tarifa_id,
      placa,
      tarifa,
      entrada_at,
      client_operation_id,
      created_by
    )
    values (
      v_sede.tenant_id,
      p_sede_id,
      v_turno_id,
      v_tipo.id,
      v_tarifa.id,
      v_placa,
      v_tarifa_json,
      v_entrada,
      p_client_operation_id,
      v_uid
    )
    returning id into v_ticket_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'tickets_placa_abierta_por_sede_key' then
      raise exception using
        errcode = 'ZP002',
        message = 'La placa ' || v_placa || ' ya tiene un ticket abierto en esta sede.';
    elsif v_constraint = 'tickets_client_operation_id_key' then
      raise exception using
        errcode = 'ZP008',
        message = 'La operación ya fue registrada. Recarga e intenta de nuevo.';
    else
      raise;
    end if;
  end;

  return private.ticket_recibo_json(v_ticket_id, false);
end;
$$;

create or replace function public.cotizar_salida(
  p_ticket_id uuid,
  p_captured_at timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ticket public.tickets%rowtype;
  v_sede public.sedes%rowtype;
  v_tipo public.tipos_vehiculo%rowtype;
  v_salida timestamptz;
  v_mensual boolean;
  v_cobro record;
  v_duracion integer;
  v_total integer;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_ticket_id is null then
    raise exception using errcode = 'ZP017', message = 'Falta el ticket a cotizar.';
  end if;

  select * into v_ticket from public.tickets where id = p_ticket_id;
  if not found or not private.is_sede_member(v_ticket.sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a este ticket.';
  end if;

  if v_ticket.estado = 'cerrado' then
    raise exception using
      errcode = 'ZP007',
      message = 'El ticket #' || v_ticket.numero || ' ya fue cerrado.';
  end if;

  if p_captured_at is not null
    and abs(extract(epoch from (now() - p_captured_at))) > 600 then
    raise exception using
      errcode = 'ZP011',
      message = 'La hora de captura está fuera del rango permitido (10 minutos).';
  end if;

  v_salida := date_trunc('milliseconds', coalesce(p_captured_at, now()));

  if v_salida < v_ticket.entrada_at then
    raise exception using
      errcode = 'ZP012',
      message = 'La salida no puede ser anterior a la entrada.';
  end if;

  v_mensual := private.es_mensualidad_vigente(v_ticket.sede_id, v_ticket.placa, v_salida);

  if v_mensual then
    v_duracion := ceil(
      (extract(epoch from (v_salida - v_ticket.entrada_at)) * 1000)::numeric / 60000
    )::integer;
    v_total := 0;
  else
    select * into v_cobro
    from private.calcular_cobro_ticket(v_ticket.entrada_at, v_salida, v_ticket.tarifa);
    v_duracion := v_cobro.duracion_minutos;
    v_total := v_cobro.total_cop;
  end if;

  select * into v_sede from public.sedes where id = v_ticket.sede_id;
  select * into v_tipo from public.tipos_vehiculo where id = v_ticket.tipo_vehiculo_id;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'numero', v_ticket.numero,
    'placa', v_ticket.placa,
    'tipo_vehiculo', jsonb_build_object(
      'id', v_tipo.id,
      'codigo', v_tipo.codigo,
      'nombre', v_tipo.nombre
    ),
    'sede_id', v_ticket.sede_id,
    'sede_nombre', v_sede.name,
    'entrada_at', v_ticket.entrada_at,
    'salida_at', v_salida,
    'duracion_minutos', v_duracion,
    'es_mensualidad', v_mensual,
    'tarifa', v_ticket.tarifa,
    'total_cop', v_total
  );
end;
$$;

create or replace function public.registrar_salida(
  p_ticket_id uuid,
  p_metodo public.metodo_pago,
  p_client_operation_id uuid,
  p_captured_at timestamptz default null,
  p_recibido_cop integer default null,
  p_referencia text default null,
  p_total_excepcion_cop integer default null,
  p_motivo_excepcion text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ticket public.tickets%rowtype;
  v_existente public.pagos%rowtype;
  v_sede public.sedes%rowtype;
  v_turno_id uuid;
  v_salida timestamptz;
  v_mensual boolean;
  v_cobro record;
  v_total_calc integer;
  v_total integer;
  v_duracion integer;
  v_metodo public.metodo_pago;
  v_recibido integer;
  v_cambio integer;
  v_ref text;
  v_motivo text;
  v_constraint text;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_ticket_id is null or p_client_operation_id is null then
    raise exception using errcode = 'ZP017', message = 'Faltan datos para registrar la salida.';
  end if;

  select * into v_ticket from public.tickets where id = p_ticket_id;
  if not found or not private.is_sede_member(v_ticket.sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a este ticket.';
  end if;

  -- Bloquea el ticket: un doble clic o dos cajas no pueden cobrarlo a la vez.
  select * into v_ticket from public.tickets where id = p_ticket_id for update;

  select * into v_existente
  from public.pagos p
  where p.client_operation_id = p_client_operation_id;

  if found then
    if v_existente.ticket_id is distinct from p_ticket_id then
      raise exception using
        errcode = 'ZP008',
        message = 'La operación ya fue usada para cobrar otro ticket.';
    end if;
    return private.ticket_recibo_json(p_ticket_id, true);
  end if;

  if v_ticket.estado = 'cerrado' then
    raise exception using
      errcode = 'ZP007',
      message =
        'El ticket #' || v_ticket.numero
        || ' ya fue cerrado y no se puede cobrar dos veces.';
  end if;

  v_salida := coalesce(p_captured_at, now());
  if p_captured_at is not null
    and abs(extract(epoch from (now() - p_captured_at))) > 600 then
    raise exception using
      errcode = 'ZP011',
      message = 'La hora de captura está fuera del rango permitido (10 minutos).';
  end if;
  v_salida := date_trunc('milliseconds', v_salida);

  if v_salida < v_ticket.entrada_at then
    raise exception using
      errcode = 'ZP012',
      message = 'La salida no puede ser anterior a la entrada.';
  end if;

  select t.id into v_turno_id
  from public.turnos t
  where t.sede_id = v_ticket.sede_id and t.estado = 'abierto'
  limit 1
  for share;

  if v_turno_id is null then
    raise exception using
      errcode = 'ZP001',
      message = 'No hay un turno abierto en esta sede. Abre un turno para cobrar la salida.';
  end if;

  v_mensual := private.es_mensualidad_vigente(v_ticket.sede_id, v_ticket.placa, v_salida);

  if v_mensual then
    v_total_calc := 0;
    v_duracion := ceil(
      (extract(epoch from (v_salida - v_ticket.entrada_at)) * 1000)::numeric / 60000
    )::integer;

    if p_total_excepcion_cop is not null and p_total_excepcion_cop <> 0 then
      raise exception using
        errcode = 'ZP017',
        message = 'Una mensualidad vigente no genera cobro.';
    end if;
  else
    select * into v_cobro
    from private.calcular_cobro_ticket(v_ticket.entrada_at, v_salida, v_ticket.tarifa);
    v_total_calc := v_cobro.total_cop;
    v_duracion := v_cobro.duracion_minutos;
  end if;

  v_total := v_total_calc;
  v_motivo := null;

  if not v_mensual
    and p_total_excepcion_cop is not null
    and p_total_excepcion_cop <> v_total_calc then
    -- Cobrar un valor distinto al calculado es una decisión comercial: solo la toma un
    -- administrador o el dueño con su propia sesión. pagos.created_by registra quién la tomó.
    -- Se usa is_tenant_admin (no is_active_tenant_admin) para no bloquear la salida de un
    -- vehículo con el tenant suspendido.
    if not private.is_tenant_admin(v_ticket.tenant_id) then
      raise exception using
        errcode = 'ZP020',
        message =
          'Solo un administrador o el dueño puede cobrar un valor distinto al calculado.';
    end if;

    if p_total_excepcion_cop < 0 then
      raise exception using
        errcode = 'ZP017',
        message = 'El total excepcional debe ser un entero mayor o igual a cero.';
    end if;

    v_motivo := nullif(btrim(coalesce(p_motivo_excepcion, '')), '');
    if v_motivo is null or char_length(v_motivo) < 3 then
      raise exception using
        errcode = 'ZP018',
        message = 'Debes explicar el motivo del cobro excepcional.';
    end if;
    if char_length(v_motivo) > 300 then
      raise exception using
        errcode = 'ZP017',
        message = 'El motivo del cobro excepcional no puede superar 300 caracteres.';
    end if;

    v_total := p_total_excepcion_cop;
  end if;

  if v_mensual then
    v_metodo := 'mensualidad';
    v_recibido := null;
    v_cambio := null;
  else
    if p_metodo is null then
      raise exception using
        errcode = 'ZP017',
        message = 'Selecciona el método de pago.';
    end if;
    if p_metodo = 'mensualidad' then
      raise exception using
        errcode = 'ZP017',
        message = 'El método mensualidad solo aplica a mensualidades vigentes.';
    end if;

    v_metodo := p_metodo;

    if v_metodo = 'efectivo' and v_total > 0 then
      if p_recibido_cop is null or p_recibido_cop < 0 then
        raise exception using
          errcode = 'ZP013',
          message = 'Debes indicar cuánto dinero recibiste en efectivo.';
      end if;
      if p_recibido_cop < v_total then
        raise exception using
          errcode = 'ZP013',
          message = 'El monto recibido es menor al total a pagar.';
      end if;
      v_recibido := p_recibido_cop;
      v_cambio := p_recibido_cop - v_total;
    else
      if p_recibido_cop is not null and p_recibido_cop < 0 then
        raise exception using
          errcode = 'ZP013',
          message = 'El monto recibido no puede ser negativo.';
      end if;
      v_recibido := null;
      v_cambio := null;
    end if;
  end if;

  v_ref := nullif(btrim(coalesce(p_referencia, '')), '');
  if v_ref is not null and char_length(v_ref) > 80 then
    raise exception using
      errcode = 'ZP017',
      message = 'La referencia de pago no puede superar 80 caracteres.';
  end if;

  begin
    insert into public.pagos (
      tenant_id,
      sede_id,
      turno_id,
      ticket_id,
      tipo_movimiento,
      metodo,
      monto_cop,
      recibido_cop,
      cambio_cop,
      referencia,
      client_operation_id,
      created_by
    )
    values (
      v_ticket.tenant_id,
      v_ticket.sede_id,
      v_turno_id,
      v_ticket.id,
      'cobro',
      v_metodo,
      v_total,
      v_recibido,
      v_cambio,
      v_ref,
      p_client_operation_id,
      v_uid
    );

    update public.tickets
    set
      estado = 'cerrado',
      salida_at = v_salida,
      duracion_minutos = v_duracion,
      total_cop = v_total,
      total_calculado_cop = v_total_calc,
      es_mensualidad = v_mensual,
      turno_salida_id = v_turno_id,
      motivo_excepcion = v_motivo
    where id = v_ticket.id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'pagos_client_operation_id_key' then
      raise exception using
        errcode = 'ZP008',
        message = 'La operación ya fue registrada para otro cobro.';
    else
      raise;
    end if;
  end;

  return private.ticket_recibo_json(v_ticket.id, false);
end;
$$;

-- Arqueo a ciegas: fija el conteo físico del turno antes de revelar el esperado. Solo se
-- registra una vez; cerrar_turno lo usa tal cual y no acepta otras cifras.
create or replace function public.registrar_conteo_turno(
  p_turno_id uuid,
  p_contado_efectivo_cop integer,
  p_contado_transferencia_cop integer default 0,
  p_contado_otro_cop integer default 0,
  p_client_operation_id uuid default gen_random_uuid()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_turno public.turnos%rowtype;
  v_existente public.turno_conteos%rowtype;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_turno_id is null or p_client_operation_id is null then
    raise exception using errcode = 'ZP017', message = 'Faltan datos para registrar el conteo.';
  end if;

  select * into v_turno from public.turnos where id = p_turno_id;
  if not found or not private.is_sede_member(v_turno.sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a este turno.';
  end if;

  select * into v_turno from public.turnos where id = p_turno_id for update;

  -- Reintento idempotente con el mismo client_operation_id.
  select * into v_existente
  from public.turno_conteos
  where client_operation_id = p_client_operation_id;
  if found then
    if v_existente.turno_id <> v_turno.id then
      raise exception using
        errcode = 'ZP008',
        message = 'Este identificador de operación ya se usó en otro turno.';
    end if;
    return private.turno_recibo_json(v_turno.id, true);
  end if;

  if v_turno.estado = 'cerrado' then
    raise exception using
      errcode = 'ZP021',
      message = 'El turno ya está cerrado; su arqueo no se puede modificar.';
  end if;

  if v_uid <> v_turno.cajero_id and not private.is_tenant_admin(v_turno.tenant_id) then
    raise exception using
      errcode = 'ZP019',
      message = 'Este turno fue abierto por otro cajero. Solo un administrador o el dueño puede contarlo.';
  end if;

  if p_contado_efectivo_cop is null
    or p_contado_efectivo_cop not between 0 and 2000000000
    or coalesce(p_contado_transferencia_cop, 0) not between 0 and 2000000000
    or coalesce(p_contado_otro_cop, 0) not between 0 and 2000000000 then
    raise exception using
      errcode = 'ZP017',
      message = 'Los conteos de arqueo deben ser enteros mayores o iguales a cero.';
  end if;

  if exists (select 1 from public.turno_conteos where turno_id = v_turno.id) then
    raise exception using
      errcode = 'ZP023',
      message = 'El conteo de este turno ya fue registrado y no se puede cambiar.';
  end if;

  insert into public.turno_conteos (
    turno_id,
    tenant_id,
    sede_id,
    contado_efectivo_cop,
    contado_transferencia_cop,
    contado_otro_cop,
    registrado_por,
    client_operation_id
  )
  values (
    v_turno.id,
    v_turno.tenant_id,
    v_turno.sede_id,
    p_contado_efectivo_cop,
    coalesce(p_contado_transferencia_cop, 0),
    coalesce(p_contado_otro_cop, 0),
    v_uid,
    p_client_operation_id
  );

  return private.turno_recibo_json(v_turno.id, false);
end;
$$;

create or replace function public.cerrar_turno(
  p_turno_id uuid,
  p_contado_efectivo_cop integer,
  p_contado_transferencia_cop integer default 0,
  p_contado_otro_cop integer default 0,
  p_observacion text default null,
  p_autorizar_tickets_abiertos boolean default false,
  p_motivo_autorizacion text default null,
  p_client_operation_id uuid default gen_random_uuid()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_turno public.turnos%rowtype;
  v_calc jsonb;
  v_es_admin boolean;
  v_abiertos_count integer;
  v_abiertos_placas text;
  v_autorizo boolean := false;
  v_motivo_auto text := null;
  v_contado_ef bigint;
  v_contado_tr bigint;
  v_contado_otro bigint;
  v_esp_ef bigint;
  v_esp_tr bigint;
  v_esp_otro bigint;
  v_dif_ef bigint;
  v_dif_tr bigint;
  v_dif_otro bigint;
  v_obs text;
  v_total_vehiculos integer;
  v_total_mensualidades integer;
  v_total_ventas bigint;
  v_conteo public.turno_conteos%rowtype;
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para operar la caja.';
  end if;

  if p_turno_id is null or p_client_operation_id is null then
    raise exception using errcode = 'ZP017', message = 'Faltan datos para cerrar el turno.';
  end if;

  select * into v_turno from public.turnos where id = p_turno_id;
  if not found or not private.is_sede_member(v_turno.sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a este turno.';
  end if;

  select * into v_turno from public.turnos where id = p_turno_id for update;

  -- Reintento idempotente: un turno cerrado se devuelve tal como quedó, sin mutar nada.
  if v_turno.estado = 'cerrado' then
    return private.turno_recibo_json(v_turno.id, true);
  end if;

  v_es_admin := private.is_tenant_admin(v_turno.tenant_id);

  if v_uid <> v_turno.cajero_id and not v_es_admin then
    raise exception using
      errcode = 'ZP019',
      message = 'Este turno fue abierto por otro cajero. Solo un administrador o el dueño puede cerrarlo.';
  end if;

  if p_contado_efectivo_cop is null
    or p_contado_efectivo_cop < 0
    or coalesce(p_contado_transferencia_cop, 0) < 0
    or coalesce(p_contado_otro_cop, 0) < 0
    or p_contado_efectivo_cop > 2000000000
    or coalesce(p_contado_transferencia_cop, 0) > 2000000000
    or coalesce(p_contado_otro_cop, 0) > 2000000000 then
    raise exception using
      errcode = 'ZP017',
      message = 'Los conteos de arqueo deben ser enteros mayores o iguales a cero.';
  end if;

  -- Arqueo a ciegas: un cajero cierra con el conteo que fijó antes de ver el esperado. Sin esa
  -- regla podría probar cifras hasta que el error ZP009 desaparezca y deducir el esperado.
  -- Un admin/owner ya puede ver el esperado, así que puede cerrar sin conteo previo.
  select * into v_conteo from public.turno_conteos where turno_id = v_turno.id;
  if v_conteo.turno_id is null and not v_es_admin then
    raise exception using
      errcode = 'ZP023',
      message = 'Registra el conteo de la caja antes de cerrar el turno.';
  end if;
  if v_conteo.turno_id is not null and (
    p_contado_efectivo_cop <> v_conteo.contado_efectivo_cop
    or coalesce(p_contado_transferencia_cop, 0) <> v_conteo.contado_transferencia_cop
    or coalesce(p_contado_otro_cop, 0) <> v_conteo.contado_otro_cop
  ) then
    raise exception using
      errcode = 'ZP023',
      message = 'El conteo ya quedó registrado y no se puede cambiar al cerrar el turno.';
  end if;

  select count(*)::integer, string_agg(t.placa, ', ' order by t.placa)
  into v_abiertos_count, v_abiertos_placas
  from public.tickets t
  where t.turno_entrada_id = v_turno.id
    and t.estado = 'abierto';

  if v_abiertos_count > 0 then
    if not coalesce(p_autorizar_tickets_abiertos, false) then
      raise exception using
        errcode = 'ZP010',
        message =
          'No se puede cerrar el turno: hay ' || v_abiertos_count
          || ' vehículo(s) con ticket abierto (' || coalesce(v_abiertos_placas, '') || ').';
    end if;

    if not v_es_admin then
      raise exception using
        errcode = 'ZP014',
        message = 'Solo un administrador o dueño puede autorizar el cierre con tickets abiertos.';
    end if;

    v_motivo_auto := nullif(btrim(coalesce(p_motivo_autorizacion, '')), '');
    if v_motivo_auto is null or char_length(v_motivo_auto) < 3 then
      raise exception using
        errcode = 'ZP018',
        message = 'Escribe el motivo para autorizar el cierre con tickets abiertos.';
    end if;
    if char_length(v_motivo_auto) > 300 then
      raise exception using
        errcode = 'ZP017',
        message = 'El motivo de autorización no puede superar 300 caracteres.';
    end if;

    v_autorizo := true;
  end if;

  v_calc := private.turno_calculos_json(v_turno.id);
  v_esp_ef := (v_calc -> 'esperado' ->> 'efectivo')::bigint;
  v_esp_tr := (v_calc -> 'esperado' ->> 'transferencia')::bigint;
  v_esp_otro := (v_calc -> 'esperado' ->> 'otro')::bigint;
  v_total_vehiculos := (v_calc ->> 'total_vehiculos')::integer;
  v_total_mensualidades := (v_calc ->> 'total_mensualidades')::integer;
  v_total_ventas := (v_calc ->> 'total_ventas_cop')::bigint;

  v_contado_ef := p_contado_efectivo_cop::bigint;
  v_contado_tr := coalesce(p_contado_transferencia_cop, 0)::bigint;
  v_contado_otro := coalesce(p_contado_otro_cop, 0)::bigint;

  v_dif_ef := v_contado_ef - v_esp_ef;
  v_dif_tr := v_contado_tr - v_esp_tr;
  v_dif_otro := v_contado_otro - v_esp_otro;

  if v_dif_ef not between -2147483648 and 2147483647
    or v_dif_tr not between -2147483648 and 2147483647
    or v_dif_otro not between -2147483648 and 2147483647 then
    raise exception using
      errcode = 'ZP017',
      message = 'Las diferencias de arqueo exceden el rango permitido para caja.';
  end if;

  v_obs := nullif(btrim(coalesce(p_observacion, '')), '');
  if (v_dif_ef <> 0 or v_dif_tr <> 0 or v_dif_otro <> 0) and v_obs is null then
    raise exception using
      errcode = 'ZP009',
      message = 'Debes registrar una observación cuando hay diferencia en el arqueo.';
  end if;
  if v_obs is not null and char_length(v_obs) > 600 then
    raise exception using
      errcode = 'ZP017',
      message = 'La observación del cierre no puede superar 600 caracteres.';
  end if;

  update public.turnos
  set
    estado = 'cerrado',
    -- Sin truncar: abierto_at usa now() con microsegundos y un cierre inmediato
    -- debe cumplir cerrado_at >= abierto_at.
    cerrado_at = now(),
    cerrado_por = v_uid,
    cierre_client_operation_id = p_client_operation_id,
    contado_efectivo_cop = v_contado_ef::integer,
    contado_transferencia_cop = v_contado_tr::integer,
    contado_otro_cop = v_contado_otro::integer,
    esperado_efectivo_cop = v_esp_ef::integer,
    esperado_transferencia_cop = v_esp_tr::integer,
    esperado_otro_cop = v_esp_otro::integer,
    diferencia_efectivo_cop = v_dif_ef::integer,
    diferencia_transferencia_cop = v_dif_tr::integer,
    diferencia_otro_cop = v_dif_otro::integer,
    total_vehiculos = v_total_vehiculos,
    total_mensualidades = v_total_mensualidades,
    total_ventas_cop = v_total_ventas::integer,
    observacion = v_obs,
    autorizo_tickets_abiertos = v_autorizo,
    motivo_autorizacion = v_motivo_auto
  where id = v_turno.id;

  return private.turno_recibo_json(v_turno.id, false);
end;
$$;

create or replace function public.obtener_cupos_sede(p_sede_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception using errcode = 'ZP014', message = 'Debes iniciar sesión para consultar los cupos.';
  end if;

  if p_sede_id is null or not private.is_sede_member(p_sede_id) then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  return private.cupos_sede_json(p_sede_id);
end;
$$;

create or replace function public.obtener_estado_caja(p_sede_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sede public.sedes%rowtype;
  v_tenant public.tenants%rowtype;
  v_rol public.member_role;
  v_cupos jsonb;
  v_turno_abierto jsonb;
  v_ultimo_cerrado jsonb;
  v_tipos jsonb;
  v_tickets jsonb;
  v_turno_id uuid;
begin
  if v_uid is null then
    raise exception using
      errcode = 'ZP014',
      message = 'Debes iniciar sesión para consultar la caja.';
  end if;

  if p_sede_id is null then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  select m.role
  into v_rol
  from public.sedes s
  join public.memberships m
    on m.tenant_id = s.tenant_id
   and m.user_id = v_uid
   and m.active
   and (m.sede_id is null or m.sede_id = s.id)
  where s.id = p_sede_id
  order by
    case m.role when 'owner' then 1 when 'admin' then 2 else 3 end
  limit 1;

  if v_rol is null then
    raise exception using errcode = 'ZP014', message = 'No tienes acceso a esta sede.';
  end if;

  select * into v_sede from public.sedes where id = p_sede_id;
  select * into v_tenant from public.tenants where id = v_sede.tenant_id;

  v_cupos := private.cupos_sede_json(p_sede_id);

  select t.id into v_turno_id
  from public.turnos t
  where t.sede_id = p_sede_id and t.estado = 'abierto'
  limit 1;

  if v_turno_id is not null then
    v_turno_abierto := private.turno_recibo_json(v_turno_id, false);
  end if;

  select t.id into v_turno_id
  from public.turnos t
  where t.sede_id = p_sede_id and t.estado = 'cerrado'
  order by t.cerrado_at desc
  limit 1;

  if v_turno_id is not null then
    v_ultimo_cerrado := private.turno_recibo_json(v_turno_id, false);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', tv.id,
        'codigo', tv.codigo,
        'nombre', tv.nombre,
        'capacidad', tv.capacidad,
        'orden', tv.orden,
        'tarifa_vigente',
          case
            when tf.id is null then null
            else jsonb_build_object(
              'tarifa_id', tf.id,
              'nombre', tf.nombre,
              'precio_primer_tramo_cop', tf.precio_primer_tramo_cop,
              'minutos_primer_tramo', tf.minutos_primer_tramo,
              'precio_tramo_siguiente_cop', tf.precio_tramo_siguiente_cop,
              'minutos_tramo_siguiente', tf.minutos_tramo_siguiente,
              'minutos_gracia', tf.minutos_gracia
            )
          end
      )
      order by tv.orden, tv.nombre
    ),
    '[]'::jsonb
  )
  into v_tipos
  from public.tipos_vehiculo tv
  left join lateral (
    select tf.*
    from public.tarifas tf
    where tf.sede_id = tv.sede_id
      and tf.tipo_vehiculo_id = tv.id
      and tf.activa
      and tf.vigente_desde <= now()
      and (tf.vigente_hasta is null or tf.vigente_hasta > now())
    order by tf.vigente_desde desc
    limit 1
  ) tf on true
  where tv.sede_id = p_sede_id
    and tv.activo;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'numero', t.numero,
        'placa', t.placa,
        'tipo_vehiculo', jsonb_build_object(
          'id', tv.id,
          'codigo', tv.codigo,
          'nombre', tv.nombre
        ),
        'entrada_at', t.entrada_at,
        'tarifa', t.tarifa,
        'tarifa_id', t.tarifa_id,
        'turno_entrada_id', t.turno_entrada_id,
        'client_operation_id', t.client_operation_id
      )
      order by t.entrada_at, t.numero
    ),
    '[]'::jsonb
  )
  into v_tickets
  from public.tickets t
  join public.tipos_vehiculo tv on tv.id = t.tipo_vehiculo_id
  where t.sede_id = p_sede_id
    and t.estado = 'abierto';

  return jsonb_build_object(
    'servidor_at', now(),
    'rol', v_rol,
    'es_admin', v_rol in ('owner', 'admin'),
    'es_admin_activo',
      v_rol in ('owner', 'admin') and v_tenant.status in ('trial', 'active'),
    'sede', jsonb_build_object(
      'id', v_sede.id,
      'tenant_id', v_sede.tenant_id,
      'tenant_nombre', v_tenant.name,
      'tenant_estado', v_tenant.status,
      'nombre', v_sede.name,
      'direccion', v_sede.address,
      'ciudad', v_sede.city,
      'departamento', v_sede.department,
      'activa', v_sede.active,
      'capacidad_total', v_sede.capacidad_total,
      'permite_sobrecupo', v_sede.permite_sobrecupo
    ),
    'cupos', v_cupos,
    'turno_abierto', v_turno_abierto,
    'ultimo_turno_cerrado', v_ultimo_cerrado,
    'tipos_vehiculo', v_tipos,
    'tickets_abiertos', v_tickets
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Privilegios de ejecución de funciones
-- ---------------------------------------------------------------------------

revoke all on function private.validar_placa(text, boolean) from public, anon, authenticated;
revoke all on function private.calcular_cobro_ticket(timestamptz, timestamptz, jsonb)
  from public, anon, authenticated;
revoke all on function private.es_mensualidad_vigente(uuid, text, timestamptz)
  from public, anon, authenticated;
revoke all on function private.cupos_sede_json(uuid) from public, anon, authenticated;
revoke all on function private.ticket_recibo_json(uuid, boolean) from public, anon, authenticated;
revoke all on function private.turno_calculos_json(uuid) from public, anon, authenticated;
revoke all on function private.turno_recibo_json(uuid, boolean) from public, anon, authenticated;

revoke all on function public.abrir_turno(uuid, integer, uuid) from public, anon;
revoke all on function public.registrar_entrada(uuid, text, uuid, uuid, timestamptz, boolean)
  from public, anon;
revoke all on function public.cotizar_salida(uuid, timestamptz) from public, anon;
revoke all on function public.registrar_salida(
  uuid, public.metodo_pago, uuid, timestamptz, integer, text, integer, text
) from public, anon;
revoke all on function public.cerrar_turno(
  uuid, integer, integer, integer, text, boolean, text, uuid
) from public, anon;
revoke all on function public.registrar_conteo_turno(uuid, integer, integer, integer, uuid)
  from public, anon;
revoke all on function public.obtener_cupos_sede(uuid) from public, anon;
revoke all on function public.obtener_estado_caja(uuid) from public, anon;

grant execute on function public.abrir_turno(uuid, integer, uuid) to authenticated, service_role;
grant execute on function public.registrar_entrada(uuid, text, uuid, uuid, timestamptz, boolean)
  to authenticated, service_role;
grant execute on function public.cotizar_salida(uuid, timestamptz) to authenticated, service_role;
grant execute on function public.registrar_salida(
  uuid, public.metodo_pago, uuid, timestamptz, integer, text, integer, text
) to authenticated, service_role;
grant execute on function public.cerrar_turno(
  uuid, integer, integer, integer, text, boolean, text, uuid
) to authenticated, service_role;
grant execute on function public.registrar_conteo_turno(uuid, integer, integer, integer, uuid)
  to authenticated, service_role;
grant execute on function public.obtener_cupos_sede(uuid) to authenticated, service_role;
grant execute on function public.obtener_estado_caja(uuid) to authenticated, service_role;
