-- S.MUSHI admin panel: soft deletion, featured catalog, categories and reusable media.
alter table public.products
  add column if not exists is_featured boolean not null default false,
  add column if not exists archived_at timestamptz;

alter table public.store_settings
  add column if not exists business_phone text,
  add column if not exists business_email text,
  add column if not exists business_address text,
  add column if not exists delivery_policy text;

create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  position integer not null default 0,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.product_categories enable row level security;
grant select, insert, update, delete on public.product_categories to anon, authenticated;
drop policy if exists "Active categories are public" on public.product_categories;
create policy "Active categories are public" on public.product_categories
  for select to anon, authenticated using (is_active);
insert into public.product_categories(name, slug, description, position)
values ('Furniture','furniture','Tables, chairs and furniture for your home.',0),
       ('Lighting','lighting','Lamps and lighting.',10),
       ('Textiles','textiles','Soft furnishings and textiles.',20),
       ('Décor','decor','Decorative pieces and finishing touches.',30)
on conflict (slug) do nothing;

drop policy if exists "Store admins manage categories" on public.product_categories;
create policy "Store admins manage categories" on public.product_categories
  for all to authenticated using (private.is_store_admin())
  with check (private.is_store_admin());

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  source_url text unique,
  bucket_id text,
  object_path text,
  variant_paths jsonb not null default '{}'::jsonb,
  media_type text not null check (media_type in ('image','video')),
  mime_type text not null,
  file_name text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint media_assets_source_check check (
    (source_url is not null and bucket_id is null and object_path is null)
    or (source_url is null and bucket_id is not null and object_path is not null)
  )
);
create index if not exists media_assets_created_at_idx on public.media_assets(created_at desc);

create table if not exists public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  media_id uuid not null references public.media_assets(id) on delete restrict,
  position integer not null default 0,
  alt_text text not null default '',
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique(product_id, media_id)
);
create index if not exists product_media_product_order_idx on public.product_media(product_id, position, created_at);

alter table public.media_assets enable row level security;
alter table public.product_media enable row level security;
grant select, insert, update, delete on public.media_assets to anon, authenticated;
grant select, insert, update, delete on public.product_media to anon, authenticated;

drop policy if exists "Store admins manage media assets" on public.media_assets;
create policy "Store admins manage media assets" on public.media_assets
  for all to authenticated using (private.is_store_admin())
  with check (private.is_store_admin());
drop policy if exists "Published product media is public" on public.media_assets;
create policy "Published product media is public" on public.media_assets
  for select to anon, authenticated using (
    exists (
      select 1 from public.product_media pm
      join public.products p on p.id = pm.product_id
      where pm.media_id = media_assets.id and p.is_published and p.archived_at is null
    )
  );

drop policy if exists "Store admins manage product media links" on public.product_media;
create policy "Store admins manage product media links" on public.product_media
  for all to authenticated using (private.is_store_admin())
  with check (private.is_store_admin());
drop policy if exists "Published product media links are public" on public.product_media;
create policy "Published product media links are public" on public.product_media
  for select to anon, authenticated using (
    exists (
      select 1 from public.products p
      where p.id = product_media.product_id and p.is_published and p.archived_at is null
    )
  );

-- Preserve legacy image URLs as library items and ordered gallery links.
insert into public.media_assets(source_url, media_type, mime_type, file_name)
select distinct urls.url, 'image',
       case when urls.url ~* '\.webp([?#].*)?$' then 'image/webp'
            when urls.url ~* '\.png([?#].*)?$' then 'image/png'
            else 'image/jpeg' end,
       left(urls.url, 255)
from (
  select unnest(p.image_urls) as url
  from public.products p
  union
  select v.image_url as url
  from public.product_variants v
  where v.image_url is not null and v.image_url <> ''
) urls
where urls.url is not null and urls.url <> ''
on conflict (source_url) do nothing;

with legacy as (
  select p.id as product_id, u.url, (u.ordinality::integer - 1) as position
  from public.products p
  cross join lateral unnest(p.image_urls) with ordinality as u(url, ordinality)
  union all
  select v.product_id, v.image_url, 1000
  from public.product_variants v
  where v.image_url is not null and v.image_url <> ''
)
insert into public.product_media(product_id, media_id, position, alt_text, is_primary)
select l.product_id, a.id, l.position, '', l.position = 0
from legacy l
join public.media_assets a on a.source_url = l.url
on conflict (product_id, media_id) do nothing;

-- Public catalog queries now exclude archived products and variants.
drop policy if exists "Published products are public" on public.products;
create policy "Published products are public" on public.products
  for select to anon, authenticated using (is_published and archived_at is null);
drop policy if exists "Active variants of published products are public" on public.product_variants;
create policy "Active variants of published products are public" on public.product_variants
  for select to anon, authenticated using (
    is_active and exists (
      select 1 from public.products p
      where p.id = product_variants.product_id and p.is_published and p.archived_at is null
    )
  );

-- Video storage is isolated from the existing 5 MB image bucket and remains within the Free-plan 50 MB per-file ceiling.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('product-videos', 'product-videos', true, 52428800, array['video/mp4','video/webm'])
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Store admins can read product video objects" on storage.objects;
create policy "Store admins can read product video objects" on storage.objects
  for select to authenticated using (bucket_id = 'product-videos' and private.is_store_admin());
drop policy if exists "Store admins can upload product video objects" on storage.objects;
create policy "Store admins can upload product video objects" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-videos' and private.is_store_admin());
drop policy if exists "Store admins can update product video objects" on storage.objects;
create policy "Store admins can update product video objects" on storage.objects
  for update to authenticated using (bucket_id = 'product-videos' and private.is_store_admin())
  with check (bucket_id = 'product-videos' and private.is_store_admin());
drop policy if exists "Store admins can delete product video objects" on storage.objects;
create policy "Store admins can delete product video objects" on storage.objects
  for delete to authenticated using (bucket_id = 'product-videos' and private.is_store_admin());

drop policy if exists "Store admins can delete product image objects" on storage.objects;
create policy "Store admins can delete product image objects" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and private.is_store_admin());
