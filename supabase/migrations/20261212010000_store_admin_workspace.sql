-- S.MUSHI admin workspace. Additive access and transactional operations.
create or replace function public.store_admin_access()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.is_store_admin() $$;

create or replace function public.store_admin_adjust_stock(p_variant uuid, p_delta integer, p_reason text, p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.product_variants%rowtype;
begin
  if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
  if p_delta is null or p_delta=0 or p_reason not in ('opening_balance','receiving','return','damage','adjustment') or coalesce(length(trim(p_detail)),0)<3 then
    raise exception 'Provide a nonzero quantity and a reason of at least 3 characters';
  end if;
  if (p_reason in ('opening_balance','receiving','return') and p_delta<0) or (p_reason='damage' and p_delta>0) then raise exception 'Quantity direction does not match the reason'; end if;
  select * into v from public.product_variants where id=p_variant for update;
  if not found then raise exception 'Variant not found'; end if;
  if v.stock_on_hand::bigint+p_delta < v.stock_reserved or v.stock_on_hand::bigint+p_delta > 2147483647 then raise exception 'Stock cannot fall below reserved quantity or exceed the limit'; end if;
  update public.product_variants set stock_on_hand=stock_on_hand+p_delta,updated_at=now() where id=p_variant;
  insert into public.inventory_ledger(variant_id,quantity_delta,reason,reason_detail,actor_id)
    values(p_variant,p_delta,p_reason,left(trim(p_detail),500),auth.uid());
end $$;

create or replace function public.store_admin_create_order(
  p_request_id uuid, p_customer jsonb, p_lines jsonb, p_channel text, p_fulfillment text,
  p_notes text, p_discount bigint, p_tax bigint, p_delivery bigint
) returns uuid language plpgsql security definer set search_path = '' as $$
declare line jsonb; v record; qty integer; subtotal bigint:=0; oid uuid; existing uuid; vid uuid;
begin
  if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  select id into existing from public.orders where idempotency_key=p_request_id;
  if found then return existing; end if;
  if p_channel not in ('online','pos') or p_fulfillment not in ('delivery','collection') or
     coalesce(length(trim(p_customer->>'name')),0)<1 or
     (p_channel='online' and coalesce(length(trim(p_customer->>'phone')),0)<5) or
     (p_fulfillment='delivery' and coalesce(length(trim(p_customer->>'address')),0)<3) then raise exception 'Check customer and fulfillment details'; end if;
  if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'Provide between 1 and 100 order lines'; end if;
  if p_discount is null or p_tax is null or p_delivery is null or p_discount<0 or p_tax<0 or p_delivery<0 then raise exception 'Charges must be nonnegative'; end if;
  if (select count(*) from jsonb_array_elements(p_lines)) <>
     (select count(distinct x->>'variant_id') from jsonb_array_elements(p_lines) x) then raise exception 'Duplicate variants are not allowed'; end if;
  for line in select value from jsonb_array_elements(p_lines) order by value->>'variant_id' loop
    if coalesce(line->>'quantity','') !~ '^[1-9][0-9]{0,5}$' then raise exception 'Invalid quantity'; end if;
    qty:=(line->>'quantity')::integer; vid:=(line->>'variant_id')::uuid;
    select pv.*,p.name as product_name,p.is_published,p.archived_at,p.image_urls into v
      from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=vid for update of pv;
    if not found or not v.is_active or v.archived_at is not null or not v.is_published or v.currency_code<>'TZS' then raise exception 'Product variant is unavailable'; end if;
    if v.stock_on_hand-v.stock_reserved<qty then raise exception 'Insufficient stock for %',v.sku; end if;
    subtotal:=subtotal+v.price_minor*qty;
  end loop;
  if p_discount>subtotal then raise exception 'Discount exceeds subtotal'; end if;
  insert into public.orders(order_number,idempotency_key,customer_name,customer_email,customer_phone,fulfillment_type,delivery_address,
    currency_code,subtotal_minor,discount_minor,tax_minor,delivery_minor,total_minor,status,payment_status,channel,notes)
  values('SM-'||upper(substr(replace(p_request_id::text,'-',''),1,12)),p_request_id,
    left(trim(p_customer->>'name'),160),left(coalesce(p_customer->>'email',''),254),left(coalesce(p_customer->>'phone',''),40),
    p_fulfillment,case when p_fulfillment='delivery' then jsonb_build_object('address',left(coalesce(p_customer->>'address',''),500)) else null end,
    'TZS',subtotal,p_discount,p_tax,p_delivery,subtotal-p_discount+p_tax+p_delivery,'awaiting_payment','unpaid',p_channel,left(coalesce(p_notes,''),2000))
  returning id into oid;
  for line in select value from jsonb_array_elements(p_lines) order by value->>'variant_id' loop
    qty:=(line->>'quantity')::integer; vid:=(line->>'variant_id')::uuid;
    select pv.*,p.name as product_name,p.image_urls into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=vid;
    insert into public.order_items(order_id,product_id,variant_id,sku_snapshot,product_name_snapshot,color_snapshot,image_url_snapshot,
      quantity,unit_price_minor,line_total_minor,currency_code)
    values(oid,v.product_id,vid,v.sku,v.product_name,v.color,coalesce(v.image_url,v.image_urls[1]),qty,v.price_minor,v.price_minor*qty,'TZS');
    update public.product_variants set stock_reserved=stock_reserved+qty,updated_at=now() where id=vid;
    insert into public.inventory_ledger(variant_id,quantity_delta,reason,reference_order_id,reason_detail,actor_id)
      values(vid,-qty,'reservation',oid,'Order reservation',auth.uid());
  end loop;
  return oid;
end $$;

create or replace function public.store_admin_order_action(p_order uuid,p_kind text,p_value text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders%rowtype; item record; allowed boolean:=false;
begin
  if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
  select * into o from public.orders where id=p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if p_kind='payment' then
    if p_value=o.payment_status then return; end if;
    if not ((o.payment_status in ('unpaid','pending','failed') and p_value in ('pending','paid','failed')) or
            (o.payment_status='paid' and p_value='refunded')) then raise exception 'Invalid payment status change'; end if;
    update public.orders set payment_status=p_value,updated_at=now() where id=p_order;
    return;
  end if;
  if p_kind<>'status' then raise exception 'Unknown action'; end if;
  if p_value=o.status then return; end if;
  allowed:=case o.status
    when 'awaiting_payment' then p_value in ('processing','cancelled')
    when 'processing' then p_value in ('ready','shipped','delivered','collected','cancelled')
    when 'ready' then p_value in ('shipped','delivered','collected','cancelled')
    when 'shipped' then p_value='delivered'
    when 'delivered' then p_value='returned'
    when 'collected' then p_value='returned'
    else false end;
  if not allowed then raise exception 'Invalid order status transition'; end if;
  if p_value in ('delivered','collected','cancelled','returned') then
    for item in select variant_id,quantity from public.order_items where order_id=p_order order by variant_id loop
      if item.variant_id is null then raise exception 'Order item has no inventory variant'; end if;
      if p_value in ('delivered','collected') then
        update public.product_variants set stock_on_hand=stock_on_hand-item.quantity,stock_reserved=stock_reserved-item.quantity,updated_at=now()
          where id=item.variant_id and stock_reserved>=item.quantity and stock_on_hand>=item.quantity;
        if not found then raise exception 'Reserved stock is insufficient'; end if;
        insert into public.inventory_ledger(variant_id,quantity_delta,reason,reference_order_id,reason_detail,actor_id)
          values(item.variant_id,-item.quantity,'sale',p_order,'Order fulfilled',auth.uid());
      elsif p_value='cancelled' then
        update public.product_variants set stock_reserved=stock_reserved-item.quantity,updated_at=now()
          where id=item.variant_id and stock_reserved>=item.quantity;
        if not found then raise exception 'Reserved stock is insufficient'; end if;
        insert into public.inventory_ledger(variant_id,quantity_delta,reason,reference_order_id,reason_detail,actor_id)
          values(item.variant_id,item.quantity,'release',p_order,'Order cancelled',auth.uid());
      elsif p_value='returned' then
        update public.product_variants set stock_on_hand=stock_on_hand+item.quantity,updated_at=now() where id=item.variant_id;
        if not found then raise exception 'Inventory variant not found'; end if;
        insert into public.inventory_ledger(variant_id,quantity_delta,reason,reference_order_id,reason_detail,actor_id)
          values(item.variant_id,item.quantity,'return',p_order,'Order returned to stock',auth.uid());
      end if;
    end loop;
  end if;
  update public.orders set status=p_value,updated_at=now() where id=p_order;
end $$;

create or replace function private.store_workspace_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare row_data jsonb; safe_data jsonb;
begin
  if not private.is_store_admin() then return null; end if;
  row_data:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into safe_data from jsonb_each(row_data)
    where key in ('status','payment_status','is_published','is_active','is_featured','stock_on_hand','stock_reserved','name','sku','reason');
  insert into public.audit_events(actor_id,action,entity_type,entity_id,after_data)
    values(auth.uid(),lower(tg_op),tg_table_name,coalesce(row_data->>'id','main'),safe_data);
  return null;
end $$;

create or replace function public.store_admin_team()
returns table(email text,created_at timestamptz,is_owner boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_store_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
  return query select a.email,a.created_at,a.email='nurisele07@gmail.com' from private.site_admin_allowlist a order by a.created_at;
end $$;
create or replace function public.store_admin_set_member(p_email text,p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare e text:=lower(trim(p_email));
begin
  if not private.is_store_admin() or lower(coalesce(auth.jwt()->>'email',''))<>'nurisele07@gmail.com' then
    raise exception 'Only the store owner can manage administrator access' using errcode='42501';
  end if;
  if e is null or length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or e='nurisele07@gmail.com' or p_enabled is null then raise exception 'Enter a valid staff email other than the owner'; end if;
  if p_enabled then insert into private.site_admin_allowlist(email) values(e) on conflict(email) do nothing;
  else delete from private.site_admin_allowlist where email=e; end if;
  insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),case when p_enabled then 'grant' else 'revoke' end,'admin_access',e);
end $$;

revoke all on function public.store_admin_access() from public,anon;
revoke all on function public.store_admin_adjust_stock(uuid,integer,text,text) from public,anon;
revoke all on function public.store_admin_create_order(uuid,jsonb,jsonb,text,text,text,bigint,bigint,bigint) from public,anon;
revoke all on function public.store_admin_order_action(uuid,text,text) from public,anon;
revoke all on function public.store_admin_team() from public,anon;
revoke all on function public.store_admin_set_member(text,boolean) from public,anon;
grant execute on function public.store_admin_access(),public.store_admin_adjust_stock(uuid,integer,text,text),
  public.store_admin_create_order(uuid,jsonb,jsonb,text,text,text,bigint,bigint,bigint),
  public.store_admin_order_action(uuid,text,text),public.store_admin_team(),public.store_admin_set_member(text,boolean) to authenticated;
revoke all on function private.store_workspace_audit() from public,anon,authenticated;
do $$ declare t text; begin
  foreach t in array array['products','product_variants','product_categories','media_assets','product_media','store_settings','storefront_content','orders','inventory_ledger'] loop
    execute format('drop trigger if exists store_workspace_audit on public.%I',t);
    execute format('create trigger store_workspace_audit after insert or update or delete on public.%I for each row execute function private.store_workspace_audit()',t);
  end loop;
end $$;
