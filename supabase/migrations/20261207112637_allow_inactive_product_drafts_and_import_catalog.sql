-- Recovered application DDL from deployed migration 20261207112637 (allow_inactive_product_drafts_and_import_catalog).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
alter table public.products
  drop constraint products_images_check,
  drop constraint products_colors_check,
  add constraint products_images_check check (not active or cardinality(images) >= 2),
  add constraint products_colors_check check (not active or cardinality(colors) > 0);