-- ZonaParkCol · Sprint 2 · issue #15
-- Arqueo a ciegas: un cajero no puede leer por la API los montos del turno abierto.
--
-- Las funciones de caja ya omiten ventas y esperado mientras el turno está abierto sin conteo
-- (private.turno_recibo_json). Pero las políticas SELECT de pagos y tickets dejaban que un
-- cajero consultara esas tablas directamente y sumara los cobros para deducir el esperado.
-- La app nunca lee estas tablas directo (todo pasa por funciones security definer), así que
-- restringir la lectura no cambia la operación de caja ni la regla de oro.

-- Un turno deja ver sus montos cuando ya está cerrado, cuando su conteo quedó registrado o
-- cuando quien consulta es admin/owner del tenant.
create or replace function private.puede_ver_montos_turno(p_turno_id uuid, p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.is_tenant_admin(p_tenant_id)
    or exists (
      select 1 from public.turnos t where t.id = p_turno_id and t.estado = 'cerrado'
    )
    or exists (
      select 1 from public.turno_conteos c where c.turno_id = p_turno_id
    );
$$;

comment on function private.puede_ver_montos_turno(uuid, uuid) is
  'Arqueo a ciegas: true si el turno está cerrado, tiene conteo registrado o quien consulta es admin/owner.';

revoke all on function private.puede_ver_montos_turno(uuid, uuid) from public, anon;
grant execute on function private.puede_ver_montos_turno(uuid, uuid) to authenticated, service_role;

drop policy "pagos_select_members" on public.pagos;
create policy "pagos_select_members"
  on public.pagos for select
  to authenticated
  using (
    private.is_sede_member(sede_id)
    and private.puede_ver_montos_turno(turno_id, tenant_id)
  );

-- Un ticket abierto no tiene montos; uno cerrado revela su total y se oculta mientras el
-- turno en que se cobró siga abierto sin conteo.
drop policy "tickets_select_members" on public.tickets;
create policy "tickets_select_members"
  on public.tickets for select
  to authenticated
  using (
    private.is_sede_member(sede_id)
    and (
      turno_salida_id is null
      or private.puede_ver_montos_turno(turno_salida_id, tenant_id)
    )
  );
