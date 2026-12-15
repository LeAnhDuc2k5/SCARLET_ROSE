-- Phase 1A. File created manually with explicit owner approval because Windows Application Control blocks CLI.
-- Local tested; production execution requires the reviewed rollout in PHASE-01A-REPORT.md.
-- Reference/configuration only: no customer, account, product, order or coupon records.
-- ON CONFLICT DO NOTHING deliberately preserves existing production configuration.
begin;
insert into public.categories(name,slug) values('Nữ','nu') on conflict do nothing;
insert into public.store_settings(id) values(1) on conflict do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('store-media','store-media',true,52428800,array['image/png','image/webp','image/jpeg','video/webm','video/mp4'])
on conflict(id) do nothing;
commit;
