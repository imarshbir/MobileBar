-- Safe production migration: adds the "Data Cables" category without
-- modifying or deleting any existing categories or products.
insert into public.categories (name, slug, description, filter_config, display_order)
values (
  'Data Cables',
  'data-cables',
  'Fast-charging and durable data cables for everyday devices.',
  '["cable_type","brand","color","price"]',
  8
)
on conflict (slug) do nothing;
