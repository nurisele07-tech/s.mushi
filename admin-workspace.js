const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'TZS '+new Intl.NumberFormat('en-TZ',{maximumFractionDigits:0}).format(Number(v)||0);
const date=v=>v?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Dar_es_Salaam'}).format(new Date(v)):'—';
const label=v=>String(v||'').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const empty=(n,msg)=>'<tr><td colspan="'+n+'" class="empty">'+esc(msg)+'</td></tr>';
const pill=v=>'<span class="pill">'+esc(label(v))+'</span>';
let orders=[],variants=[],products=[],ledger=[],audit=[],team=[],copyContent={},copyItems=[],copyOverrides={},copyLoaded=false,loadVersion=0,toastTimer;
const sb=()=>window.hhSupabase;
window.hhToast=(msg,bad=false)=>{const el=$('#toast');el.textContent=msg;el.classList.toggle('error',bad);el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,4500);};
const fail=e=>window.hhToast(e?.message||String(e),true);
async function all(make){let rows=[];for(let from=0;;from+=500){const {data,error}=await make().range(from,from+499);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)return rows;}}
const nav=$$('[data-view]');
function openView(id,hash=true){const section=document.getElementById(id);if(!section||!section.classList.contains('adminsection'))return;
 $$('.adminsection').forEach(x=>x.classList.toggle('active',x===section));nav.forEach(b=>{if(b.dataset.view===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('#crumb').textContent=nav.find(b=>b.dataset.view===id)?.textContent.trim()||label(id);$('#workspace').classList.remove('nav-open');$('#menuToggle').setAttribute('aria-expanded','false');if(hash)history.replaceState(null,'','#'+id);
 if(id==='content'&&!copyLoaded)loadCopy().catch(fail);window.scrollTo({top:0});}
nav.forEach(b=>b.onclick=()=>openView(b.dataset.view));$$('[data-quick]').forEach(b=>b.onclick=()=>openView(b.dataset.quick));
$('#menuToggle').onclick=()=>{const open=$('#workspace').classList.toggle('nav-open');$('#menuToggle').setAttribute('aria-expanded',String(open));};
$('#profileButton').onclick=()=>{const m=$('#profileMenu');m.hidden=!m.hidden;$('#profileButton').setAttribute('aria-expanded',String(!m.hidden));};
document.addEventListener('click',e=>{if(!e.target.closest('.top-actions')&&!e.target.closest('.profile-menu')){$('#profileMenu').hidden=true;$('#profileButton').setAttribute('aria-expanded','false');}});
$$('[data-close]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.close).close());
function pages(){const q=$('#pageSearch').value.toLowerCase();$('#pageResults').replaceChildren(...nav.filter(b=>b.textContent.toLowerCase().includes(q)).map(b=>{const x=document.createElement('button');x.textContent=b.textContent.trim();x.onclick=()=>{$('#searchDialog').close();openView(b.dataset.view);};return x;}));}
function search(){if(!window.hhIsStoreAdmin?.())return;$('#pageSearch').value='';pages();$('#searchDialog').showModal();$('#pageSearch').focus();}
$('#searchTrigger').onclick=search;$('#pageSearch').oninput=pages;document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();}});
function metric(name,value,detail){return '<article class="metric-card"><span>'+esc(name)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></article>';}
function renderOverview(){
 const low=variants.filter(v=>v.is_active&&v.stock_on_hand-v.stock_reserved<=2),open=orders.filter(o=>['awaiting_payment','processing','ready','shipped'].includes(o.status));
 const paid=orders.filter(o=>['delivered','collected'].includes(o.status)&&o.payment_status==='paid');
 $('#overviewMetrics').innerHTML=[metric('Products',products.filter(p=>!p.archived_at).length,'Catalogue records'),metric('Open orders',open.length,'Awaiting fulfillment'),metric('Low stock',low.length,'Variants with 2 or fewer available'),metric('Paid fulfilled value',money(paid.reduce((a,o)=>a+Number(o.total_minor),0)),'All recorded time')].join('');
 $('#attentionList').innerHTML=low.length?low.slice(0,5).map(v=>'<div class="attention-row"><span>'+esc(v.product_name)+' · '+esc(v.color)+'</span><span class="pill warn">'+(v.stock_on_hand-v.stock_reserved)+' available</span></div>').join(''):'<p class="empty">No low stock variants.</p>';
 $('#recentOrders').innerHTML=orders.slice(0,6).map(o=>'<tr><td>'+esc(o.order_number)+'</td><td>'+esc(o.customer_name)+'</td><td>'+esc(date(o.created_at))+'</td><td>'+money(o.total_minor)+'</td><td>'+pill(o.status)+'</td></tr>').join('')||empty(5,'No orders have been recorded.');
}
function renderOrders(){$('#posRows').innerHTML=orders.filter(o=>o.channel==='pos').slice(0,100).map(o=>'<tr><td><button data-pos-order="'+esc(o.id)+'">'+esc(o.order_number)+'</button></td><td>'+esc(o.customer_name)+'</td><td>'+money(o.total_minor)+'</td><td>'+pill(o.status)+'</td></tr>').join('')||empty(4,'No in store sales recorded.');$$('[data-pos-order]').forEach(b=>b.onclick=()=>orderDetail(b.dataset.posOrder));const q=$('#orderSearch').value.toLowerCase(),st=$('#orderFilter').value;
 $('#orderRows').innerHTML=orders.filter(o=>(!st||o.status===st)&&[o.order_number,o.customer_name,o.customer_phone].join(' ').toLowerCase().includes(q)).map(o=>'<tr><td><strong>'+esc(o.order_number)+'</strong><br><small>'+esc(date(o.created_at))+'</small></td><td>'+esc(o.customer_name)+'</td><td>'+esc(o.channel==='pos'?'In store':'Online / WhatsApp')+'</td><td>'+money(o.total_minor)+'</td><td>'+pill(o.payment_status)+'</td><td>'+pill(o.status)+'</td><td><button data-order="'+esc(o.id)+'">View</button></td></tr>').join('')||empty(7,'No matching orders.');
 $$('[data-order]').forEach(b=>b.onclick=()=>orderDetail(b.dataset.order));}
function renderStock(){const q=$('#stockSearch').value.toLowerCase(),low=$('#lowStockOnly').checked;
 $('#stockRows').innerHTML=variants.filter(v=>[v.product_name,v.sku,v.color].join(' ').toLowerCase().includes(q)&&(!low||v.stock_on_hand-v.stock_reserved<=2)).map(v=>'<tr><td>'+esc(v.product_name)+'</td><td>'+esc(v.sku)+'</td><td>'+esc(v.color)+'</td><td>'+v.stock_on_hand+'</td><td>'+v.stock_reserved+'</td><td>'+ (v.stock_on_hand-v.stock_reserved)+'</td><td><button data-stock="'+esc(v.id)+'">Adjust</button></td></tr>').join('')||empty(7,'No matching variants.');
 $$('[data-stock]').forEach(b=>b.onclick=()=>stockDialog(b.dataset.stock));
 $('#movementRows').innerHTML=ledger.slice(0,200).map(m=>'<tr><td>'+esc(date(m.created_at))+'</td><td>'+esc(variants.find(v=>v.id===m.variant_id)?.sku||m.variant_id)+'</td><td>'+esc(m.quantity_delta)+'</td><td>'+esc(label(m.reason))+' · '+esc(m.reason_detail)+'</td></tr>').join('')||empty(4,'No stock movements recorded.');}
function renderReports(){const days=$('#reportPeriod').value,cut=days==='all'?0:Date.now()-Number(days)*86400000,period=orders.filter(o=>new Date(o.created_at).getTime()>=cut),fulfilled=period.filter(o=>['delivered','collected'].includes(o.status)),paid=fulfilled.filter(o=>o.payment_status==='paid');
 $('#reportMetrics').innerHTML=[metric('Recorded orders',period.length,'All statuses'),metric('Fulfilled orders',fulfilled.length,'Delivered or collected'),metric('Paid fulfilled value',money(paid.reduce((a,o)=>a+Number(o.total_minor),0)),'Includes recorded charges'),metric('Average fulfilled value',money(fulfilled.length?Math.round(fulfilled.reduce((a,o)=>a+Number(o.total_minor),0)/fulfilled.length):0),'Includes recorded charges')].join('');
 const map=new Map();fulfilled.forEach(o=>(o.order_items||[]).forEach(i=>{const key=i.product_name_snapshot,x=map.get(key)||{qty:0,value:0};x.qty+=i.quantity;x.value+=Number(i.line_total_minor);map.set(key,x);}));
 $('#topRows').innerHTML=[...map].sort((a,b)=>b[1].qty-a[1].qty).map(([n,x])=>'<tr><td>'+esc(n)+'</td><td>'+x.qty+'</td><td>'+money(x.value)+'</td></tr>').join('')||empty(3,'No fulfilled orders in this period.');}
function renderAudit(){$('#activityRows').innerHTML=audit.map(a=>'<tr><td>'+esc(date(a.created_at))+'</td><td>'+pill(a.action)+'</td><td>'+esc(a.entity_type)+'<br><small>'+esc(a.entity_id)+'</small></td><td>'+esc(a.actor_id||'System')+'</td></tr>').join('')||empty(4,'No changes have been recorded yet.');}
async function loadTeam(){const {data,error}=await sb().rpc('store_admin_team');if(error)throw error;team=data||[];
 const owner=team.some(t=>t.is_owner&&t.email.toLowerCase()===window.hhGetStoreSession().user.email.toLowerCase());$('#teamForm').hidden=!owner;
 $('#teamList').innerHTML=team.map(t=>'<div class="attention-row"><span>'+esc(t.email)+' '+(t.is_owner?pill('Owner'):pill('Admin'))+'</span>'+(owner&&!t.is_owner?'<button data-revoke="'+esc(t.email)+'">Remove access</button>':'')+'</div>').join('');
 $$('[data-revoke]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove full administrator access for '+b.dataset.revoke+'?'))return;const {error}=await sb().rpc('store_admin_set_member',{p_email:b.dataset.revoke,p_enabled:false});if(error)fail(error);else{window.hhToast('Access removed.');await loadTeam();}});
}
$('#teamForm').onsubmit=async e=>{e.preventDefault();const email=new FormData(e.currentTarget).get('email').trim();if(!confirm('Grant full store administrator access to '+email+'?'))return;const {error}=await sb().rpc('store_admin_set_member',{p_email:email,p_enabled:true});if(error)fail(error);else{e.target.reset();window.hhToast('Administrator access granted.');await loadTeam();}};
let refreshVersion=0;
async function refresh(){
 if(!window.hhIsStoreAdmin?.())return;const ver=++refreshVersion;
 const result=await Promise.allSettled([
  all(()=>sb().from('orders').select('*,order_items(*)').order('created_at',{ascending:false})),
  all(()=>sb().from('products').select('id,name,archived_at,product_variants(*)').order('name')),
  all(()=>sb().from('inventory_ledger').select('*').order('created_at',{ascending:false})),
  all(()=>sb().from('audit_events').select('id,actor_id,action,entity_type,entity_id,created_at').order('created_at',{ascending:false})),
  loadTeam()
 ]);if(ver!==refreshVersion)return;
 const [o,p,l,a]=result;if(o.status==='fulfilled')orders=o.value;if(p.status==='fulfilled'){products=p.value;variants=products.filter(x=>!x.archived_at).flatMap(p=>(p.product_variants||[]).map(v=>({...v,product_name:p.name})));}if(l.status==='fulfilled')ledger=l.value;if(a.status==='fulfilled')audit=a.value;
 result.filter(r=>r.status==='rejected').forEach(r=>fail(r.reason));renderOverview();renderOrders();renderStock();renderReports();renderAudit();
}
$('#refreshData').onclick=()=>Promise.all([refresh(),window.hhCatalogReload?.()]).then(()=>window.hhToast('Workspace refreshed.')).catch(fail);
$('#orderSearch').oninput=renderOrders;$('#orderFilter').onchange=renderOrders;$('#stockSearch').oninput=renderStock;$('#lowStockOnly').onchange=renderStock;$('#reportPeriod').onchange=renderReports;
function download(name,rows){const cell=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#exportOrders').onclick=()=>download('s-mushi-orders.csv',[['Order','Date','Customer','Channel','Total TZS','Payment','Status'],...orders.map(o=>[o.order_number,o.created_at,o.customer_name,o.channel,o.total_minor,o.payment_status,o.status])]);
$('#exportStock').onclick=()=>download('s-mushi-stock.csv',[['Product','SKU','Colour','On hand','Reserved','Available'],...variants.map(v=>[v.product_name,v.sku,v.color,v.stock_on_hand,v.stock_reserved,v.stock_on_hand-v.stock_reserved])]);
function dialog(title,html){$('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=html;const d=$('#opsDialog');if(!d.open)d.showModal();return $('#dialogBody');}
const options=(items)=>items.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('');
function stockDialog(id=''){
 const body=dialog('Adjust stock','<form id="stockForm"><label>Product and colour<select name="variant" required>'+options([['','Select a variant'],...variants.map(v=>[v.id,v.product_name+' · '+v.color+' · '+v.sku])])+'</select></label><label>Reason<select name="reason">'+options([['receiving','Receiving'],['damage','Damage'],['return','Return'],['adjustment','Adjustment'],['opening_balance','Opening balance']])+'</select></label><label>Quantity change<input name="delta" type="number" step="1" required placeholder="e.g. 5 or -2"></label><label>Reason details<textarea name="detail" required minlength="3"></textarea></label><button class="primary">Record adjustment</button><p id="dialogStatus" role="status"></p></form>');
 const f=body.querySelector('form');if(id)f.elements.variant.value=id;
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f),delta=Number(d.get('delta'));if(!Number.isSafeInteger(delta)||!delta)return;const b=f.querySelector('button');b.disabled=true;
 const {error}=await sb().rpc('store_admin_adjust_stock',{p_variant:d.get('variant'),p_delta:delta,p_reason:d.get('reason'),p_detail:d.get('detail')});b.disabled=false;if(error){$('#dialogStatus').textContent=error.message;return;}$('#opsDialog').close();window.hhToast('Stock adjustment recorded.');await Promise.all([refresh(),window.hhCatalogReload?.()]);};
}
$('#adjustInventory').onclick=()=>stockDialog();
function orderDetail(id){const o=orders.find(x=>x.id===id);if(!o)return;
 const transitions={awaiting_payment:['processing','cancelled'],processing:['ready','shipped','delivered','collected','cancelled'],ready:['shipped','delivered','collected','cancelled'],shipped:['delivered'],delivered:['returned'],collected:['returned']};
 const next=transitions[o.status]||[],payments=o.payment_status==='paid'?['refunded']:['unpaid','pending','failed'].includes(o.payment_status)?['pending','paid','failed'].filter(x=>x!==o.payment_status):[];
 const body=dialog(o.order_number,'<p>'+esc(o.customer_name)+' · '+esc(o.customer_phone)+'<br>'+esc(o.customer_email)+'<br>'+esc(o.delivery_address?.address||'Collection')+'</p><div class="tablewrap"><table><thead><tr><th>Item</th><th>Qty</th><th>Total</th></tr></thead><tbody>'+(o.order_items||[]).map(i=>'<tr><td>'+esc(i.product_name_snapshot)+' · '+esc(i.color_snapshot)+'</td><td>'+i.quantity+'</td><td>'+money(i.line_total_minor)+'</td></tr>').join('')+'</tbody></table></div><p>Total <strong>'+money(o.total_minor)+'</strong></p><p>'+esc(o.notes||'')+'</p><form id="orderAction"><label>Fulfillment status<select name="status">'+options([[o.status,label(o.status)],...next.map(x=>[x,label(x)])])+'</select></label><label>Payment record<select name="payment">'+options([[o.payment_status,label(o.payment_status)],...payments.map(x=>[x,label(x)])])+'</select></label><small>Payment changes record a manual confirmation. Refunds must be handled with your payment provider.</small><button class="primary">Save changes</button><p id="dialogStatus" role="status"></p></form>');
 const f=body.querySelector('form');f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f),b=f.querySelector('button');b.disabled=true;
 for(const [kind,value,old] of [['payment',d.get('payment'),o.payment_status],['status',d.get('status'),o.status]]){if(value===old)continue;const {error}=await sb().rpc('store_admin_order_action',{p_order:id,p_kind:kind,p_value:value});if(error){$('#dialogStatus').textContent=error.message;b.disabled=false;await refresh();return;}}
 $('#opsDialog').close();window.hhToast('Order updated.');await Promise.all([refresh(),window.hhCatalogReload?.()]);};
}
function orderDialog(channel='online'){
 const body=dialog('Record order','<form id="newOrderForm"><label>Channel<select name="channel"><option value="online">WhatsApp / online</option><option value="pos">In store</option></select></label><label>Customer name<input name="name" required></label><label>Phone<input name="phone" type="tel"></label><label>Email<input name="email" type="email"></label><label>Fulfillment<select name="fulfillment"><option value="collection">Collection</option><option value="delivery">Delivery</option></select></label><label>Delivery address<input name="address"></label><div id="orderLines"></div><button class="secondary" type="button" id="addLine">＋ Add item</button><label>Discount (TZS)<input name="discount" type="number" min="0" step="1" value="0" required></label><label>Tax amount (TZS)<input name="tax" type="number" min="0" step="1" value="0" required></label><label>Delivery fee (TZS)<input name="delivery" type="number" min="0" step="1" value="0" required></label><label>Notes<textarea name="notes"></textarea></label><p id="orderEstimate"></p><button class="primary">Record and reserve stock</button><p id="dialogStatus" role="status"></p></form>');
 const f=body.querySelector('form'),request=crypto.randomUUID(),lines=$('#orderLines');f.elements.channel.value=channel;if(channel==='pos')f.elements.name.value='Walk-in';
 function estimate(){let n=0;lines.querySelectorAll('.order-line').forEach(r=>{const v=variants.find(x=>x.id===r.querySelector('select').value);n+=(v?.price_minor||0)*Number(r.querySelector('input').value||0);});const d=new FormData(f);$('#orderEstimate').textContent='Estimated total '+money(n-Number(d.get('discount'))+Number(d.get('tax'))+Number(d.get('delivery')))+'. Final prices are verified when saved.';}
 function add(){const row=document.createElement('div');row.className='toolrow order-line';row.innerHTML='<label>Product<select required>'+options([['','Choose variant'],...variants.filter(v=>v.is_active&&v.stock_on_hand>v.stock_reserved).map(v=>[v.id,v.product_name+' · '+v.color+' · '+money(v.price_minor)])])+'</select></label><label>Qty<input type="number" min="1" step="1" value="1" required></label><button type="button" class="secondary">Remove</button>';lines.append(row);row.querySelector('button').onclick=()=>{row.remove();estimate();};}
 $('#addLine').onclick=add;add();f.oninput=estimate;estimate();
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f),items=[...lines.querySelectorAll('.order-line')].map(r=>({variant_id:r.querySelector('select').value,quantity:Number(r.querySelector('input').value)}));
 if(!items.length||new Set(items.map(x=>x.variant_id)).size!==items.length){$('#dialogStatus').textContent='Choose at least one item and combine duplicate variants.';return;}
 const b=f.querySelector('[type=submit],button.primary');b.disabled=true;
 const {error}=await sb().rpc('store_admin_create_order',{p_request_id:request,p_customer:{name:d.get('name'),phone:d.get('phone'),email:d.get('email'),address:d.get('address')},p_lines:items,p_channel:d.get('channel'),p_fulfillment:d.get('fulfillment'),p_notes:d.get('notes'),p_discount:Number(d.get('discount')),p_tax:Number(d.get('tax')),p_delivery:Number(d.get('delivery'))});
 b.disabled=false;if(error){$('#dialogStatus').textContent=error.message;return;}$('#opsDialog').close();window.hhToast('Order recorded and stock reserved.');await Promise.all([refresh(),window.hhCatalogReload?.()]);};
}
$('#newOrder').onclick=()=>orderDialog();$('#newPos').onclick=()=>orderDialog('pos');

function copyKey(el,property){
 const scoped=el.closest('[data-cms-scope]');let root,selector;
 if(scoped){root='[data-cms-scope="'+CSS.escape(scoped.dataset.cmsScope)+'"]';selector=root;}
 else{const identified=el.closest('[id]:not(#admin)');if(identified){root='#'+CSS.escape(identified.id);selector=root;}else{root='body';selector='body';}}
 const parts=[];for(let node=el;node&&node!==(root==='body'?el.ownerDocument.body:scoped||el.ownerDocument.getElementById(root.slice(1)));node=node.parentElement){
 let part=node.tagName.toLowerCase();if(node.id){parts.unshift('#'+CSS.escape(node.id));break;}
 const parent=node.parentElement;if(parent){const same=[...parent.children].filter(c=>c.tagName===node.tagName);if(same.length>1)part+=':nth-of-type('+same.indexOf(node)+')';}parts.unshift(part);}
 const relative=parts.join(' > ');selector=root!=='body'&&(scoped||el.closest('[id]:not(#admin)'))?root+' '+relative:root+' > '+relative;return selector+'::'+property;
}
function renderCopy(){const q=$('#copySearch').value.toLowerCase();const host=$('#copyFields');host.replaceChildren();
 for(const item of copyItems.filter(x=>(x.original+' '+x.key).toLowerCase().includes(q))){
 const wrap=document.createElement('label');wrap.className='copy-field';const caption=document.createElement('span');caption.textContent=item.original.slice(0,95)+' · '+item.property;
 const input=document.createElement('textarea');input.rows=item.original.length>100?3:1;input.value=copyOverrides[item.key]??item.original;
 input.oninput=()=>{if(input.value===item.original)delete copyOverrides[item.key];else copyOverrides[item.key]=input.value;$('#copyStatus').textContent='Changes are ready to publish.';};
 const reset=document.createElement('button');reset.type='button';reset.className='textlink';reset.textContent='Restore default';reset.onclick=()=>{delete copyOverrides[item.key];input.value=item.original;$('#copyStatus').textContent='Changes are ready to publish.';};
 wrap.append(caption,input,reset);host.append(wrap);}
 if(!host.children.length)host.innerHTML='<p class="empty">No matching wording.</p>';
}
async function loadCopy(){
 $('#copyStatus').textContent='Loading storefront wording…';
 const {data,error}=await sb().from('storefront_content').select('content').eq('id','main').single();if(error)throw error;
 const frame=document.createElement('iframe');frame.hidden=true;frame.title='Storefront text source';
 const loaded=new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=()=>reject(new Error('Could not load storefront'));});
 frame.src='/?adminCopyPreview=1';document.body.append(frame);await loaded;
 try{const doc=frame.contentDocument;if(!doc)throw new Error('Could not read storefront wording');const items=new Map();
 for(const el of doc.querySelectorAll('body *')){
 if(el.closest('#admin,script,style,svg,template,.overlay,#products'))continue;
 const specs=[];if(el.children.length===0&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))specs.push(['text',el.textContent.trim()]);
 else [...el.childNodes].forEach((n,i)=>{if(n.nodeType===3&&n.textContent.trim())specs.push(['textNode:'+i,n.textContent.trim()]);});
 for(const prop of ['placeholder','alt','aria-label'])if(el.hasAttribute(prop))specs.push([prop,el.getAttribute(prop)]);
 for(const [property,original] of specs){if(!original)continue;const key=copyKey(el,property);if(!items.has(key))items.set(key,{key,property,original});}
 }
 copyContent=data.content||{};copyOverrides={...(copyContent.overrides||{})};copyItems=[...items.values()];copyLoaded=true;renderCopy();$('#copyStatus').textContent=copyItems.length+' fields available.';
 }finally{frame.remove();}
}
$('#copySearch').oninput=()=>{if(copyLoaded)renderCopy();};
$('#reloadCopy').onclick=()=>{if(!confirm('Reload published wording and discard unpublished edits?'))return;copyLoaded=false;loadCopy().catch(fail);};
$('#saveCopy').onclick=async()=>{if(!copyLoaded)return;const b=$('#saveCopy');b.disabled=true;
 const {error}=await sb().from('storefront_content').update({content:{...copyContent,overrides:copyOverrides},updated_by:window.hhGetStoreSession().user.id,updated_at:new Date().toISOString()}).eq('id','main').select('id').single();
 b.disabled=false;if(error){fail(error);return;}copyContent={...copyContent,overrides:{...copyOverrides}};$('#copyStatus').textContent='Published to the storefront.';window.hhToast('Storefront wording published.');};
const iconPaths={
 home:'<path d="M3 10l9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 orders:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
 box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5M12 12v9"/>',
 layers:'<path d="M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="M3 17l6-5 4 3 3-4 5 6"/>',
 tag:'<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/>',
 chart:'<path d="M3 20h18M6 16v-5M12 16V6M18 16V9"/>',
 text:'<path d="M4 5h16M4 10h16M4 15h10M4 20h13"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0112 0v2M16 5a3 3 0 010 6M18 14a5 5 0 013 5v1"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
 register:'<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M7 9V3h10v6M7 13h10M7 16h2M12 16h5"/>'
};
for(const b of nav){const key=b.dataset.iconName||({overview:'home',orders:'orders',catalog:'box',inventory:'layers',media:'image',categories:'tag',reports:'chart',content:'text','store-settings':'settings',staff:'users',activity:'clock',pos:'register'})[b.dataset.view];
 if(key&&iconPaths[key]){const i=document.createElement('span');i.className='ico';i.setAttribute('aria-hidden','true');i.innerHTML='<svg viewBox="0 0 24 24">'+iconPaths[key]+'</svg>';b.prepend(i);}}
window.addEventListener('hh:products',e=>{products=e.detail;variants=products.filter(p=>!p.archived_at).flatMap(p=>(p.product_variants||[]).map(v=>({...v,product_name:p.name})));renderOverview();renderStock();});
function start(){const id=location.hash.slice(1);openView(nav.some(b=>b.dataset.view===id)?id:'overview',false);refresh().catch(fail);}
window.addEventListener('hh:admin-ready',start);if(window.hhIsStoreAdmin?.())start();
window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(nav.some(b=>b.dataset.view===id))openView(id,false);});
