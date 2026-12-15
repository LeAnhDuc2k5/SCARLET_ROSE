-- Phase 1A. File created manually with explicit owner approval because Windows Application Control blocks CLI.
-- Local tested; production execution requires the reviewed rollout in PHASE-01A-REPORT.md.
begin;
create or replace function community_private.subscribe(p_email text, p_consent boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  normalized text := lower(btrim(p_email));
  account_email text;
  member public.community_subscribers%rowtype;
  welcome_code text;
begin
  -- Resolve ownership from the verified Auth row, never from client/JWT email.
  select lower(btrim(u.email)) into account_email
    from auth.users u where u.id=(select auth.uid()) and u.email_confirmed_at is not null;
  if account_email is null or normalized is distinct from account_email then
    return jsonb_build_object('status','verification_required');
  end if;
  if length(account_email) not between 3 and 254
    or account_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    return jsonb_build_object('status','verification_required');
  end if;
  -- Same existing issuance lock/cap; anonymous attempts never reach it.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('scarlet-rose-community-issuance-v1',0));
  select * into member from public.community_subscribers where email=account_email for update;
  if found then
    -- Retrieval alone is not marketing consent. A fresh explicit opt-in may re-subscribe.
    if p_consent is true and not member.subscribed then
      update public.community_subscribers set subscribed=true,consented_at=now(),consent_version='community-v1' where id=member.id;
    end if;
    return jsonb_build_object('code',member.coupon_code,'discount_percent',5,'used',member.redeemed_order_id is not null);
  end if;
  if p_consent is distinct from true then
    return jsonb_build_object('status','consent_required');
  end if;
  if (select count(*) from public.community_subscribers where created_at>now()-interval '1 minute')>=30 then
    raise exception 'Đang có nhiều đăng ký. Vui lòng thử lại sau ít phút.';
  end if;
  welcome_code := 'SR5-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,20));
  insert into public.coupons(code,kind,amount,min_subtotal,max_discount,active)
    values(welcome_code,'percent',5,0,null,true);
  insert into public.community_subscribers(email,coupon_code) values(account_email,welcome_code);
  return jsonb_build_object('code',welcome_code,'discount_percent',5,'used',false);
end;
$$;
revoke all on function community_private.subscribe(text,boolean) from public,anon,authenticated;
grant execute on function community_private.subscribe(text,boolean) to authenticated;
revoke usage on schema community_private from anon;
create or replace function public.subscribe_community(p_email text, p_consent boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  -- PUBLIC/anonymous callers get a constant result without accessing a member row.
  if (select auth.uid()) is null then
    return jsonb_build_object('status','verification_required');
  end if;
  return community_private.subscribe(p_email,p_consent);
end;
$$;
revoke all on function public.subscribe_community(text,boolean) from public,anon,authenticated;
grant execute on function public.subscribe_community(text,boolean) to anon,authenticated;
-- Defense in depth for other private helpers. Checkout trigger/verified owner rules unchanged.
revoke all on function community_private.validate_coupon(text) from public,anon;
revoke all on function community_private.redeem_coupon() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
