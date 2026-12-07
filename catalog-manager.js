(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const status = (m, bad=false) => { const el=$('#catalogStatus'); if(el){el.textContent=m;el.style.color=bad?'#a33':'';} };
  const form = $('#catalogForm'), table = $('#catalogTable');
  let records=[], editing=null, supabase=null, files=new Map();
  const currency = () => $('#catalogCurrency')?.value || 'TZS';
  const money = n => new Intl.NumberFormat('en-TZ',{style:'currency',currency:currency(),maximumFractionDigits:0}).format(Number(n)||0);
  function csvCell(v){return '"'+String(v ?? '').replaceAll('"','""')+'"';}
  function csvParse(text){
    const out=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell.replace(/\r$/,''));if(row.some(x=>x.trim()))out.push(row);row=[];cell='';}else cell+=c;}
    row.push(cell.replace(/\r$/,''));if(row.some(x=>x.trim()))out.push(row);
    if(quoted) throw new Error('CSV has an unclosed quote.');
    const headers=(out.shift()||[]).map(x=>x.replace(/^\uFEFF/,'').trim().toLowerCase());
    if(!headers.length)throw new Error('The CSV file is empty.');
    return out.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||'').trim()])));
  }
  function boolField(v){if(!v)return null;if(['true','yes','1','published'].includes(v.toLowerCase()))return true;if(['false','no','0','draft','unpublished'].includes(v.toLowerCase()))return false;throw new Error('is_published must be true, false, or blank.');}
  function headers(){return ['slug','product_sku','product_name','description','category','material','dimensions','weight','care_instructions','assembly_instructions','warranty','image_url','image_filename','variant_sku','variant_name','colour','price_tzs','compare_at_tzs','stock_on_hand','lead_time','is_published'];}
  function download(name, rows){
    const csv=rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }
  function template(){
    const row=['sofa-example','SM-001','Example sofa','Replace this sample description','Furniture','Solid wood','220 x 90 x 80 cm','45 kg','Wipe clean','Assembly required','1 year','https://example.com/sofa.jpg','','SM-001-NAT','Standard','Natural','1250000','','5','Available to order','false'];
    download('s-mushi-products-template.csv',[headers(),row]);
  }
  function productCSV(){
    const rows=records.map(x=>{const p=x.product,v=x.variant;return [p.slug,p.sku,p.name,p.description,p.category,p.material,p.dimensions,p.weight,p.care_instructions,p.assembly_instructions,p.warranty,v.image_url||p.image_urls?.[0]||'', '',v.sku,v.name,v.color,v.price_minor,v.compare_at_minor??'',v.stock_on_hand,v.lead_time||'',p.is_published?'true':'false'];});
    download('s-mushi-products.csv',[headers(),...rows]);
  }
  async function imageURL(file, slug, sku){
    if(!file)return '';
    if(file.size>5*1024*1024)throw new Error(file.name+' is over the 5 MB image limit.');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error(file.name+' must be JPG, PNG, or WebP.');
    const ext=file.type==='image/jpeg'?'jpg':file.type.split('/')[1],path=slugify(slug)+'/'+slugify(sku)+'-'+Date.now()+'.'+ext;
    const {error}=await supabase.storage.from('product-images').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
    if(error)throw error;
    return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }
  function validate(r,index){
    const line=index+2;
    if(!r.slug)throw new Error('Line '+line+': slug is required.');
    if(!r.product_sku)throw new Error('Line '+line+': product_sku is required.');
    if(!r.product_name)throw new Error('Line '+line+': product_name is required.');
    if(!r.category)throw new Error('Line '+line+': category is required.');
    if(!r.variant_sku)throw new Error('Line '+line+': variant_sku is required.');
    if(!r.colour)throw new Error('Line '+line+': colour is required.');
    const price=Number(r.price_tzs),stock=Number(r.stock_on_hand||0),compare=r.compare_at_tzs===''?null:Number(r.compare_at_tzs);
    if(!Number.isSafeInteger(price)||price<0)throw new Error('Line '+line+': price_tzs must be a whole number.');
    if(compare!==null&&(!Number.isSafeInteger(compare)||compare<price))throw new Error('Line '+line+': compare_at_tzs must be blank or at least the regular price.');
    if(!Number.isSafeInteger(stock)||stock<0)throw new Error('Line '+line+': stock_on_hand must be a non-negative whole number.');
    if(r.image_url&&!/^https:\/\//i.test(r.image_url))throw new Error('Line '+line+': image_url must begin with https://.');
    return {...r,price,stock,compare,published:boolField(r.is_published)};
  }
  function render(){
    const q=($('#catalogSearch')?.value||'').toLowerCase();
    const list=records.filter(x=>[x.product.name,x.product.sku,x.product.slug,x.variant.sku,x.variant.color].join(' ').toLowerCase().includes(q));
    if(!list.length){table.innerHTML='<tr><td colspan="6">No products found. Use Add product or import a CSV.</td></tr>';return;}
    table.innerHTML=list.map(x=>'<tr><td>'+esc(x.product.name)+'<br><small>'+esc(x.product.sku)+'</small></td><td>'+esc(x.variant.color)+'</td><td>'+money(x.variant.price_minor)+'</td><td>'+x.variant.stock_on_hand+'</td><td><span class="pill">'+(x.product.is_published?'Published':'Draft')+'</span></td><td><button type="button" class="textlink" data-edit="'+x.variant.id+'">Edit</button> <button type="button" class="textlink" data-toggle="'+x.product.id+'">'+(x.product.is_published?'Unpublish':'Publish')+'</button></td></tr>').join('');
    table.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEdit(b.dataset.edit));
    table.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>togglePublish(b.dataset.toggle));
  }
  async function load(){
    status('Loading catalog…');
    const {data,error}=await supabase.from('products').select('id,slug,sku,name,description,category,material,dimensions,weight,care_instructions,assembly_instructions,warranty,image_urls,is_published,product_variants(id,sku,name,color,price_minor,compare_at_minor,currency_code,stock_on_hand,stock_reserved,lead_time,image_url,is_active)').order('name');
    if(error){status('Could not load products: '+error.message,true);return;}
    records=(data||[]).flatMap(p=>(p.product_variants||[]).map(v=>({product:p,variant:v})));
    render();status(records.length+' colour variants loaded. Changes save directly to the live catalog.');
    const live=(data||[]).some(p=>p.is_published);
    if(live)window.hhReplaceProducts?.(records.filter(x=>x.product.is_published&&x.variant.is_active).map(x=>({product:x.product,variant:x.variant})));
  }
  function resetForm(){editing=null;form.reset();$('#catalogProductId').value='';$('#catalogVariantId').value='';$('#catalogPublished').checked=false;$('#catalogFormTitle').textContent='Add a product';}
  function openEdit(id){
    const x=records.find(y=>y.variant.id===id);if(!x)return;editing=x;
    const p=x.product,v=x.variant;
    $('#catalogProductId').value=p.id;$('#catalogVariantId').value=v.id;
    for(const [k,val] of Object.entries({slug:p.slug,product_sku:p.sku,product_name:p.name,description:p.description,category:p.category,material:p.material,dimensions:p.dimensions,weight:p.weight,care_instructions:p.care_instructions,assembly_instructions:p.assembly_instructions,warranty:p.warranty,variant_sku:v.sku,variant_name:v.name,colour:v.color,price_tzs:v.price_minor,compare_at_tzs:v.compare_at_minor??'',stock_on_hand:v.stock_on_hand,lead_time:v.lead_time||'',image_url:v.image_url||p.image_urls?.[0]||''})){form.elements.namedItem(k).value=val??'';}
    $('#catalogPublished').checked=p.is_published;$('#catalogFormTitle').textContent='Edit product and colour';$('#catalogForm').scrollIntoView({behavior:'smooth',block:'start'});
  }
  async function saveOne(raw, rowNo=1){
    const r=validate(raw,rowNo-1);
    const known=raw._product_id
      ? records.find(x=>x.product.id===raw._product_id)?.product
      : records.find(x=>x.product.slug===r.slug)?.product;
    const skuOwner=records.find(x=>x.variant.sku.toLowerCase()===r.variant_sku.toLowerCase());
    if(skuOwner&&skuOwner.variant.id!==raw._variant_id&&skuOwner.product.id!==(known?.id||''))throw new Error('Variant SKU '+r.variant_sku+' already belongs to '+skuOwner.product.name+'. Use a new variant SKU.');
    if(skuOwner&&raw._variant_id&&skuOwner.variant.id!==raw._variant_id)throw new Error('Variant SKU '+r.variant_sku+' is already used by another colour.');
    const old=raw._variant_id
      ? records.find(x=>x.variant.id===raw._variant_id)?.variant
      : skuOwner?.variant;
    const reserved=old?.stock_reserved||0;
    if(r.stock<reserved)throw new Error('Stock for '+r.variant_sku+' cannot be less than its '+reserved+' reserved units.');
    const file=files.get(r.image_filename);
    if(r.image_filename&&!file&&!r.image_url)throw new Error('Photo file not selected: '+r.image_filename+'. Select the matching photo file or add an image_url.');
    if(file&&file.size>5*1024*1024)throw new Error(file.name+' is over the 5 MB image limit.');
    if(file&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error(file.name+' must be JPG, PNG, or WebP.');
    let pData;
    const common={slug:r.slug,sku:r.product_sku,name:r.product_name,description:r.description||'',category:r.category,material:r.material||null,dimensions:r.dimensions||null,weight:r.weight||null,care_instructions:r.care_instructions||null,assembly_instructions:r.assembly_instructions||null,warranty:r.warranty||null,updated_by:window.hhGetStoreSession?.()?.user?.id};
    const published=r.published??(known?.is_published??!!raw._published);
    if(raw._product_id){
      const {data,error}=await supabase.from('products').update({...common,is_published:published}).eq('id',raw._product_id).select('id').single();
      if(error)throw error;pData={id:data.id};
    }else{
      const {data,error}=await supabase.from('products').upsert({...common,is_published:published},{onConflict:'slug'}).select('id').single();
      if(error)throw error;pData={id:data.id};
    }
    let image=r.image_url||'';
    if(file)image=await imageURL(file,r.slug,r.variant_sku);
    const payload={product_id:pData.id,sku:r.variant_sku,name:r.variant_name||r.product_name,color:r.colour,price_minor:r.price,compare_at_minor:r.compare,currency_code:currency(),stock_on_hand:r.stock,stock_reserved:reserved,lead_time:r.lead_time||null,image_url:image||old?.image_url||null,is_active:true};
    const {error}=raw._variant_id
      ? await supabase.from('product_variants').update(payload).eq('id',raw._variant_id)
      : await supabase.from('product_variants').upsert(payload,{onConflict:'sku'});
    if(error)throw error;
    return {productId:pData.id,image:image||old?.image_url||''};
  }
  async function saveForm(e){
    e.preventDefault();const raw=Object.fromEntries(new FormData(form).entries());
    raw._product_id=$('#catalogProductId').value;raw._variant_id=$('#catalogVariantId').value;raw._published=$('#catalogPublished').checked;raw.is_published=$('#catalogPublished').checked?'true':'false';
    const file=$('#catalogImageFile').files[0];if(file){files.set(file.name,file);raw.image_filename=file.name;}
    status('Saving product…');
    try{await saveOne(raw);await load();resetForm();status('Saved. Published items are now on the website.');}
    catch(err){status('Save failed: '+err.message,true);}
  }
  async function importFile(file){
    const text=await file.text();let rows=csvParse(text).map((r,i)=>validate(r,i));
    if(!rows.length)throw new Error('The CSV has no product rows.');
    const seen=new Set(),products=new Map();for(const r of rows){if(seen.has(r.variant_sku.toLowerCase()))throw new Error('Duplicate variant_sku in CSV: '+r.variant_sku);seen.add(r.variant_sku.toLowerCase());const prior=products.get(r.slug);if(prior&&(prior.product_sku!==r.product_sku||prior.product_name!==r.product_name||prior.category!==r.category||prior.published!==r.published))throw new Error('Rows for slug '+r.slug+' must use the same product SKU, name, category, and publish setting.');products.set(r.slug,r);}
    const selected=[...($('#catalogImages')?.files||[])];files=new Map(selected.map(f=>[f.name,f]));
    status('Importing '+rows.length+' colour variants…');
    const imageSets=new Map();
    for(let i=0;i<rows.length;i++){
      const r=rows[i];status('Importing '+(i+1)+' of '+rows.length+': '+r.product_name);
      const result=await saveOne(r,i+1);
      if(!imageSets.has(result.productId))imageSets.set(result.productId,new Set());
      if(result.image)imageSets.get(result.productId).add(result.image);
    }
    for(const [id,set] of imageSets){const old=records.find(x=>x.product.id===id)?.product.image_urls||[];const images=[...new Set([...old,...set])];const {error}=await supabase.from('products').update({image_urls:images}).eq('id',id);if(error)throw error;}
    files.clear();await load();status('Imported '+rows.length+' colour variants. They are saved in Supabase.');
  }
  async function togglePublish(id){
    const p=records.find(x=>x.product.id===id)?.product;if(!p)return;
    const next=!p.is_published;const label=next?'publish':'unpublish';
    if(next&&!records.some(x=>x.product.id===id))return;
    status((next?'Publishing':'Unpublishing')+' '+p.name+'…');
    const {error}=await supabase.from('products').update({is_published:next,updated_by:window.hhGetStoreSession?.()?.user?.id}).eq('id',id);
    if(error){status('Could not '+label+': '+error.message,true);return;}await load();status(p.name+' '+(next?'published':'unpublished')+'.');
  }
  function attach(){
    if(!window.hhSupabase||!window.hhIsStoreAdmin){setTimeout(attach,100);return;}
    supabase=window.hhSupabase;
    const guard=()=>{const ok=window.hhIsStoreAdmin();$('#catalogGate').hidden=ok;$('#catalogTools').hidden=!ok;if(ok)load();};
    guard();load();supabase.auth.onAuthStateChange(guard);
    $('#catalogTemplate').onclick=template;$('#catalogExport').onclick=productCSV;$('#catalogChooseImages')?.addEventListener('click',()=>$('#catalogImages').click());
    $('#catalogImport').onclick=()=>$('#catalogCsv').click();
    $('#catalogCsv').onchange=async e=>{if(!e.target.files[0])return;try{await importFile(e.target.files[0]);}catch(err){status('Import stopped: '+err.message,true);}e.target.value='';};
    $('#catalogSearch').oninput=render;$('#catalogAdd').onclick=()=>{resetForm();$('#catalogForm').scrollIntoView({behavior:'smooth'});};
    $('#catalogCancel').onclick=resetForm;form.onsubmit=saveForm;
  }
  document.addEventListener('DOMContentLoaded',attach);if(document.readyState!=='loading')attach();
})();