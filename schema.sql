-- MASTERJIRO PICKS | Supabase PostgreSQL setup
-- Run this entire file in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique,
  description text,
  category text not null,
  image_url text,
  price bigint check (price is null or price >= 0),
  marketplace text not null default 'Lainnya',
  product_url text not null,
  video_url text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  click_count bigint not null default 0 check (click_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_clicks (
  id bigint generated always as identity primary key,
  product_id uuid references public.products(id) on delete set null,
  clicked_at timestamptz not null default now()
);

create index if not exists products_active_created_idx on public.products (is_active, created_at desc);
create index if not exists products_category_idx on public.products (category);
create index if not exists product_clicks_product_idx on public.product_clicks (product_id, clicked_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

-- SECURITY DEFINER avoids recursive RLS checks on admin_users.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.product_clicks enable row level security;

-- A signed-in user can only see their own admin registration.
drop policy if exists "Admins can read own registration" on public.admin_users;
create policy "Admins can read own registration" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Public visitors can read active catalog items only.
drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products
for select to anon, authenticated using (is_active = true or public.is_admin());

-- Only registered admins can create, update, or delete products.
drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products" on public.products
for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products" on public.products
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products" on public.products
for delete to authenticated using (public.is_admin());

-- Click records are private to admins. Public tracking happens only through the RPC below.
drop policy if exists "Admins can read click records" on public.product_clicks;
create policy "Admins can read click records" on public.product_clicks
for select to authenticated using (public.is_admin());

create or replace function public.track_product_click(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
     set click_count = click_count + 1
   where id = p_product_id and is_active = true;
  if found then
    insert into public.product_clicks(product_id) values (p_product_id);
  end if;
end;
$$;

revoke all on function public.track_product_click(uuid) from public;
grant execute on function public.track_product_click(uuid) to anon, authenticated;

-- Explicit grants for the browser roles. RLS remains the access-control layer.
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.product_clicks to authenticated;

-- IMPORTANT: after creating your admin account through Supabase Authentication,
-- copy that user's UUID and run this separately:
-- insert into public.admin_users (user_id) values ('PASTE-AUTH-USER-UUID-HERE');
