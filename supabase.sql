-- Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 unit text not null default 'unit',
 price numeric(12,2) not null default 0,
 default_qty numeric(12,2) not null default 1,
 sort_order int not null default 0,
 active boolean not null default true
);
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(),
 customer_name text not null default 'Customer',
 customer_phone text default '',
 items jsonb not null,
 note text default '',
 status text not null default 'New',
 created_at timestamptz not null default now()
);
alter table public.products enable row level security;
alter table public.orders enable row level security;
-- Customers can see only public product fields through this view, never rates.
create or replace view public.public_products with (security_barrier=true) as
 select id,name,unit,default_qty,sort_order from public.products where active=true;
grant select on public.public_products to anon, authenticated;
grant insert on public.orders to anon, authenticated;
grant select,update on public.orders to authenticated;
grant select,update on public.products to authenticated;
create policy "admin reads products" on public.products for select to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin updates products" on public.products for update to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin')
 with check ((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "customers place orders" on public.orders for insert to anon,authenticated
 with check (true);
create policy "admin reads orders" on public.orders for select to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin updates orders" on public.orders for update to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin')
 with check ((auth.jwt()->'app_metadata'->>'role')='admin');
insert into public.products(name,unit,price,default_qty,sort_order) values
 ('Atta','kg',190,5,1),('Chawal','kg',240,2,2),('Cheeni','kg',150,2,3),
 ('Daal Chana','kg',550,1,4),('Daal Masoor','kg',300,1,5),('Cooking Oil','litre',500,2,6),
 ('Safaid Channay','kg',450,1,7),('Namak','packet',60,1,8),('Chai Patti','gm',2,150,9),
 ('Masalay','packet',100,2,10),('Besan','kg',260,2,11);
