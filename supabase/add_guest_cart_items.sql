-- Add support for guest carts without modifying existing cart_items data.
-- Run this in Supabase SQL editor or as a migration against the current database.

create table if not exists public.guest_cart_items (
  id           uuid primary key default gen_random_uuid(),
  guest_token  text not null,
  product_id   uuid not null references public.products(id) on delete cascade,
  quantity     int not null default 1 check (quantity > 0),
  created_at   timestamptz not null default now(),
  unique (guest_token, product_id)
);

create index if not exists idx_guest_cart_items_guest_token on public.guest_cart_items (guest_token);

create or replace function public.merge_guest_cart_items(
  p_guest_token text,
  p_customer_id uuid
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer;
begin
  if p_guest_token is null then
    raise exception 'guest token is required';
  end if;
  if p_customer_id is null then
    raise exception 'customer id is required';
  end if;

  insert into public.cart_items (customer_id, product_id, quantity)
  select p_customer_id, product_id, quantity
  from public.guest_cart_items
  where guest_token = p_guest_token
  on conflict (customer_id, product_id) do update
    set quantity = public.cart_items.quantity + excluded.quantity;

  delete from public.guest_cart_items where guest_token = p_guest_token;

  get diagnostics v_rows = row_count;
  return coalesce(v_rows, 0);
end;
$$;

-- Note: this function is intended to be invoked from a trusted server-side path
-- (for example, a Supabase Edge Function using the service role key). Do not
-- expose it directly to unauthenticated browser clients without an additional
-- authorization layer.
