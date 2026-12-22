-- Atomic category changes and guarded stock reconciliation.
create or replace function public.store_admin_save_category(p_id uuid,p_name text,p_slug text,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare old_name text; result_id uuid;
begin
 if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if coalesce(length(trim(p_name)),0) not between 1 and 100 or coalesce(p_slug,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Invalid category name or slug'; end if;
 if p_id is null then
   insert into public.product_categories(name,slug,description,created_by) values(trim(p_name),p_slug,coalesce(p_description,''),auth.uid()) returning id into result_id;
 else
   select name into old_name from public.product_categories where id=p_id for update;
   if not found then raise exception 'Category not found'; end if;
   update public.product_categories set name=trim(p_name),slug=p_slug,description=coalesce(p_description,''),updated_at=now() where id=p_id;
   if old_name<>trim(p_name) then update public.products set category=trim(p_name),updated_at=now() where category=old_name; end if;
   result_id:=p_id;
 end if;
 return result_id;
end $$;
create or replace function public.store_admin_delete_category(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare category_name text;
begin
 if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 select name into category_name from public.product_categories where id=p_id for update;
 if not found then raise exception 'Category not found'; end if;
 if exists(select 1 from public.products where category=category_name) then raise exception 'Category is in use; hide it or move its products first'; end if;
 delete from public.product_categories where id=p_id;
end $$;
create or replace function public.store_admin_reconcile_stock(p_variant uuid,p_expected integer,p_target integer,p_detail text)
returns void language plpgsql security definer set search_path='' as $$
declare current_stock integer;
begin
 if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 select stock_on_hand into current_stock from public.product_variants where id=p_variant for update;
 if not found then raise exception 'Variant not found'; end if;
 if current_stock is distinct from p_expected then raise exception 'Stock changed since it was read; refresh and retry'; end if;
 if p_target is null or p_target<0 then raise exception 'Invalid stock quantity'; end if;
 if p_target<>current_stock then perform public.store_admin_adjust_stock(p_variant,p_target-current_stock,'adjustment',p_detail); end if;
end $$;
revoke all on function public.store_admin_save_category(uuid,text,text,text),public.store_admin_delete_category(uuid),public.store_admin_reconcile_stock(uuid,integer,integer,text) from public,anon;
grant execute on function public.store_admin_save_category(uuid,text,text,text),public.store_admin_delete_category(uuid),public.store_admin_reconcile_stock(uuid,integer,integer,text) to authenticated;
