-- Recovered application DDL from deployed migration 20261201152403 (women_only_storefront).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
 alter policy catalog_categories_read on public.categories using (name='Nữ');
 alter policy catalog_products_read on public.products using (active and category='Nữ');
 alter policy catalog_variants_read on public.product_variants using (exists(select 1 from public.products p where p.id=product_id and p.active and p.category='Nữ'));