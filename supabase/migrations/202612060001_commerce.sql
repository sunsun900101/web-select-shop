-- Apply to a staging Supabase project first. Existing unrelated tables are not altered.
begin;
create table public.products (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  name text not null check (char_length(name) between 1 and 120),
  price integer not null check (price between 0 and 100000000), -- JPY has no fractional unit
  currency text not null default 'JPY' check (currency = 'JPY'),
  image text not null check (image ~ '^images/[a-zA-Z0-9/_\.-]+$' and image not like '%..%'),
  active boolean not null default false
);
create table public.inventory (
  product_id text primary key references public.products(id),
  available integer not null default 0 check (available >= 0),
  updated_at timestamptz not null default now()
);
create table public.cart_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id),
  quantity integer not null check (quantity between 1 and 99),
  primary key (user_id, product_id)
);
create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id),
  primary key (user_id, product_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  idempotency_key uuid not null,
  status text not null default 'pending' check (status in ('pending','paid','cancelled','refunded')),
  currency text not null default 'JPY' check (currency = 'JPY'),
  subtotal bigint not null check (subtotal >= 0),
  shipping bigint not null default 0 check (shipping >= 0),
  total bigint generated always as (subtotal + shipping) stored,
  provider_reference text unique,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create table public.order_items (
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total bigint generated always as (unit_price::bigint * quantity) stored,
  primary key (order_id, product_id)
);
-- No delivery data is collected by this portfolio. Add only after retention rules are agreed.
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.cart_items enable row level security;
alter table public.favorites enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.products, public.inventory, public.cart_items, public.favorites, public.orders, public.order_items from anon, authenticated, public;
grant select on public.products to anon, authenticated;
grant select on public.cart_items, public.orders, public.order_items to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
grant all on public.products, public.inventory, public.cart_items, public.favorites, public.orders, public.order_items to service_role;
create policy products_visible on public.products for select to anon, authenticated using (active);
create policy cart_owner on public.cart_items for select to authenticated using (user_id = (select auth.uid()));
create policy favorites_owner on public.favorites for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.products p where p.id = product_id and p.active));
create policy orders_owner on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy items_owner on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
);
-- Atomic increment prevents lost updates across tabs. Expected identity prevents account-switch races.
create function public.change_cart(product text, operation text, expected_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid();
begin
  if owner is null or expected_user is distinct from owner then raise exception 'Unauthorized' using errcode='42501'; end if;
  if operation = 'remove' then
    delete from public.cart_items where user_id = owner and product_id = product;
  elsif operation = 'decrease' then
    update public.cart_items set quantity = greatest(1,quantity-1) where user_id = owner and product_id = product;
  elsif operation = 'increase' then
    if not exists(select 1 from public.products where id=product and active) then raise exception 'Unavailable product'; end if;
    insert into public.cart_items(user_id,product_id,quantity) values(owner,product,1)
      on conflict(user_id,product_id) do update set quantity=least(99,public.cart_items.quantity+1);
  else raise exception 'Invalid operation'; end if;
end;
$$;
revoke all on function public.change_cart(text,text,uuid) from public, anon;
grant execute on function public.change_cart(text,text,uuid) to authenticated;
-- Read-only authoritative quote. NOT an order, payment, or stock reservation.
create function public.quote_cart(expected_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare owner uuid := auth.uid(); result jsonb;
begin
  if owner is null or expected_user is distinct from owner then raise exception 'Unauthorized' using errcode='42501'; end if;
  if not exists(select 1 from public.cart_items where user_id=owner) then raise exception 'Empty cart'; end if;
  if exists (
    select 1 from public.cart_items c join public.products p on p.id=c.product_id
    left join public.inventory i on i.product_id=p.id
    where c.user_id=owner and (not p.active or coalesce(i.available,0)<c.quantity)
  ) then raise exception 'Product unavailable or insufficient stock'; end if;
  select jsonb_build_object('currency','JPY','subtotal',sum(p.price::bigint*c.quantity),
    'shipping',0,'total',sum(p.price::bigint*c.quantity),'payment_enabled',false,
    'items',jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'unit_price',p.price,'quantity',c.quantity) order by p.id))
  into result from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=owner;
  return result;
end;
$$;
revoke all on function public.quote_cart(uuid) from public, anon;
grant execute on function public.quote_cart(uuid) to authenticated;
commit;
