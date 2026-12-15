-- TEST ONLY, loaded solely into the isolated ledger-fixture database.
-- Production migration keeps the V2 publish CHECK. This local database removes ONLY that CHECK
-- to create synthetic published configurations; the real public checkout version guard remains.
alter table public.coupons drop constraint coupon_v2_activation_pending;
create schema test_support;
revoke all on schema test_support from public,anon,authenticated,service_role;
create table test_support.pricing_fixtures(key text primary key,discount bigint not null check(discount>=0));
insert into test_support.pricing_fixtures values('ten',10000),('twenty',20000),('sixty',60000);
create function test_support.create_order(p_code text,p_request uuid,p_fixture text default 'ten',p_failure text default '')
 returns uuid language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); oid uuid; discount bigint; price integer; subtotal bigint; new_id uuid;
begin
 select f.discount into strict discount from test_support.pricing_fixtures f where key=p_fixture;
 perform store_private.ledger_lock_customer(u);
 perform pg_advisory_xact_lock(hashtextextended(u::text||p_request::text,0));
 perform store_private.ledger_lock_coupon(p_code);
 perform pv.id from public.product_variants pv join public.products p on p.id=pv.product_id where p.id=9001
 order by p.id,pv.id for update of p,pv;
 select id into oid from public.orders where user_id=u and request_id=p_request;
 if found then perform store_private.ledger_reserve(oid,p_code,discount,100000); return oid; end if;
 select store_private.variant_effective_price(p,v) into strict price from public.products p join public.product_variants v on v.product_id=p.id where v.id=9001;
 subtotal:=price::bigint;
 insert into public.orders(user_id,request_id,recipient,phone,address,note,subtotal,discount,shipping_fee,total,coupon_code)
 values(u,p_request,'Synthetic Recipient','0900000000','Synthetic local address','',subtotal,discount,0,subtotal-discount,p_code)
 returning id into oid;
 insert into public.order_items(order_id,variant_id,product_name,size,color,quantity,unit_price)
 values(oid,9001,'Synthetic fixture','M','#000000',1,price);
 new_id:=store_private.ledger_reserve(oid,p_code,discount,subtotal);
 if p_failure='stock' then update public.product_variants set stock=-1 where id=9001;
 elsif p_failure='order_item' then
  insert into public.order_items(order_id,variant_id,product_name,size,color,quantity,unit_price) values(oid,999999,'Synthetic invalid','M','#000000',1,price);
 end if;
 update public.product_variants set stock=stock-1 where id=9001;
 return oid;
end $$;
revoke all on function test_support.create_order(text,uuid,text,text) from public,anon,authenticated,service_role;
revoke all on test_support.pricing_fixtures from public,anon,authenticated,service_role;
