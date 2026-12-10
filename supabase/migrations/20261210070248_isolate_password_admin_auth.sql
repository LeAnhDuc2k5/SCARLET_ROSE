-- Dedicated password-only Admin sessions. Customer Google sign-in and ownership rules remain intact.
begin;
create function store_private.is_password_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.user_roles r join auth.users u on u.id=r.user_id
    join auth.sessions s on s.user_id=u.id
    where r.user_id=(select auth.uid()) and r.role='admin'
      and u.raw_app_meta_data->>'admin_auth_mode'='password_only'
      and s.id::text=(select auth.jwt()->>'session_id') and (s.not_after is null or s.not_after>now())
  ) and exists(
    select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr')='array' then auth.jwt()->'amr' else '[]'::jsonb end) method
    where method->>'method'='password'
  )
$$;
revoke all on function store_private.is_password_admin() from public,anon;
grant usage on schema store_private to authenticated;
grant execute on function store_private.is_password_admin() to authenticated;
create function public.admin_access() returns boolean language sql stable security invoker set search_path = '' as $$
  select store_private.is_password_admin()
$$;
revoke all on function public.admin_access() from public,anon;
grant execute on function public.admin_access() to authenticated;

-- Preserve each existing policy's product/category/color restrictions; add the authentication-method gate.
do $policies$
declare p record; statement text;
begin
  for p in select * from pg_policies where schemaname in ('public','storage') and (policyname like 'admin_%' or policyname like 'community_admin_%' or policyname='scarlet_admin_media_insert') loop
    statement := format('alter policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
    if p.qual is not null then statement := statement || ' using ((' || p.qual || ') and (select store_private.is_password_admin()))'; end if;
    if p.with_check is not null then statement := statement || ' with check ((' || p.with_check || ') and (select store_private.is_password_admin()))'; end if;
    execute statement;
  end loop;
  if exists(select 1 from pg_policies where schemaname='public' and tablename='orders' and policyname='order_read') then
    alter policy order_read on public.orders using(user_id=(select auth.uid()) or (select store_private.is_password_admin()));
  else raise exception 'Missing order ownership policy'; end if;
end $policies$;

-- Existing RPC business bodies and ACLs stay intact. Definer RPCs need the same gate as RLS.
do $rpcs$
declare target regprocedure; f text;
begin
  foreach target in array array[
    'public.save_admin_product(jsonb,bigint,text[])'::regprocedure,
    'public.save_variant_details(bigint,jsonb)'::regprocedure,
    'public.save_store_policies(jsonb)'::regprocedure,
    'store_private.set_order_status(uuid,text)'::regprocedure,
    'store_private.update_cod_order(uuid,text,boolean)'::regprocedure
  ] loop
    f:=pg_get_functiondef(target);
    if position(E'\nbegin' in f)=0 then raise exception 'Unexpected Admin function body: %',target; end if;
    execute replace(f,E'\nbegin', E'\nbegin\n  if not store_private.is_password_admin() then raise exception ''Tài khoản quản trị cần đăng nhập bằng mật khẩu được cấp.'' using errcode = ''42501''; end if;');
  end loop;
  foreach target in array array['store_private.checkout_amounts(jsonb,text)'::regprocedure,'store_private.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint)'::regprocedure] loop
    f:=pg_get_functiondef(target);
    if position(E'\nbegin' in f)=0 then raise exception 'Unexpected checkout function body: %',target; end if;
    execute replace(f,E'\nbegin', E'\nbegin\n  if exists(select 1 from public.user_roles where user_id=auth.uid() and role=''admin'') then raise exception ''Tài khoản quản trị không dùng để mua hàng.'' using errcode = ''42501''; end if;');
  end loop;
end $rpcs$;
notify pgrst,'reload schema';
commit;
