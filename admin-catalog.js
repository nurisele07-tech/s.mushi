(() => {
  const $ = (s,r=document) => r.querySelector(s), $$ = (s,r=document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slugify = v => String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const money = n => new Intl.NumberFormat('en-TZ',{style:'currency',currency:'TZS',maximumFractionDigits:0}).format(Number(n)||0);
  const $status = (id,msg,bad=false) => {const n=$('#'+id);if(n){n.textContent=msg;n.style.color=bad?'#a33':'';}window.hhToast?.(msg,bad);};
  let supabase, products=[], categories=[], assets=[], links=[], pendingFiles=[], editorProduct=null, pendingOpening=null;
  const form=$('#productForm');

  function publicAsset(a,link={}) {
    if(!a)return null;
    const url=a.source_url||(a.bucket_id&&a.object_path?supabase.storage.from(a.bucket_id).getPublicUrl(a.object_path).data.publicUrl:'');
    const srcset=Object.entries(a.variant_paths||{}).map(([w,path])=>supabase.storage.from(a.bucket_id).getPublicUrl(path).data.publicUrl+' '+w+'w').join(', ');
    return url?{id:a.id,type:a.media_type||'image',url,srcset,mime_type:a.mime_type,alt_text:link.alt_text||a.file_name||'',position:link.position||0,is_primary:!!link.is_primary}:null;
  }
  function mapProduct(p){
    let media=(p.product_media||[]).slice().sort((a,b)=>a.position-b.position).map(l=>publicAsset(l.media_assets,l)).filter(Boolean);
    if(!media.length)media=(p.image_urls||[]).map((url,i)=>({id:'legacy-'+p.id+'-'+i,type:'image',url:url,srcset:'',mime_type:'image/jpeg',alt_text:p.name,position:i,is_primary:i===0}));
    return {...p,media};
  }
  async function pages(make){const rows=[];for(let start=0;;start+=500){const {data,error}=await make().range(start,start+499);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)return rows;}}
  async function loadProducts(){
    const data=await pages(()=>supabase.from('products')
      .select('id,slug,sku,name,name_sw,description,description_sw,category,rooms,material,dimensions,weight,care_instructions,assembly_instructions,warranty,image_urls,is_published,is_featured,archived_at,product_variants(id,sku,name,color,price_minor,compare_at_minor,currency_code,stock_on_hand,stock_reserved,lead_time,image_url,is_active),product_media(id,media_id,position,alt_text,is_primary,media_assets(id,source_url,bucket_id,object_path,variant_paths,media_type,mime_type,file_name,size_bytes))')
      .order('name').order('id'));
    products=(data||[]).map(mapProduct);window.dispatchEvent(new CustomEvent('hh:products',{detail:products}));
    renderProducts();
    $('#adminProductsCount').textContent=products.filter(p=>!p.archived_at).length;$('#adminPublishedCount').textContent=products.filter(p=>p.is_published&&!p.archived_at).length;$('#adminDraftCount').textContent=products.filter(p=>!p.is_published&&!p.archived_at).length;
    updateProductOptions();
    const visible=products.flatMap(p=>(p.product_variants||[]).filter(v=>v.is_active).map(v=>({product:p,variant:v})))
      .filter(x=>x.product.is_published&&!x.product.archived_at&&x.variant.currency_code==='TZS');
    window.hhReplaceProducts?.(visible);
  }
  async function loadCategories(){
    const data=await pages(()=>supabase.from('product_categories').select('*').order('position').order('name').order('id'));
    categories=data||[];renderCategories();fillCategorySelect();
  }
  async function loadMedia(){
    const data=await pages(()=>supabase.from('media_assets').select('id,source_url,bucket_id,object_path,variant_paths,media_type,mime_type,file_name,size_bytes,created_at,product_media(id,product_id,position,alt_text,products(id,name,slug))').order('created_at',{ascending:false}).order('id'));
    assets=data||[];$('#adminMediaCount').textContent=assets.length;renderMediaLibrary();
  }
  async function loadSettings(){
    const {data,error}=await supabase.from('store_settings').select('*').eq('id',1).maybeSingle();
    if(error)throw error;if(!data)return;
    for(const [k,v] of Object.entries(data)){const el=formSetting(k);if(el)el.value=v??'';}
  }
  function formSetting(name){return $('#storeSettingsForm')?.elements.namedItem(name);}
  function fillCategorySelect(value=''){
    const select=$('#productCategory'),active=categories.filter(c=>c.is_active);
    select.replaceChildren(...active.map(c=>new Option(c.name,c.name)));
    if(!active.some(c=>c.name===value)){const opt=new Option(value||'Select a category',value||'');opt.disabled=!value;select.add(opt,0);}
    select.value=value||select.value;
  }
  function updateProductOptions(){
    const sel=$('#mediaAttachProduct'),prior=sel.value;
    sel.replaceChildren(new Option('Choose product to attach media',''),...products.filter(p=>!p.archived_at).map(p=>new Option(p.name,p.id)));
    if(products.some(p=>p.id===prior))sel.value=prior;
  }
  function mainVariant(p){return p.product_variants?.find(v=>v.id===$('#productVariantId').value)||p.product_variants?.[0]||null;}
  function renderProducts(){
    const q=($('#productSearch').value||'').trim().toLowerCase(),state=$('#productFilter').value;
    const rows=products.filter(p=>(!q||(p.name+' '+p.sku+' '+p.slug).toLowerCase().includes(q))&&(state==='all'||(state==='archived'?!!p.archived_at:!p.archived_at&&(state==='published'?p.is_published:!p.is_published))));
    const body=$('#productRows');
    if(!rows.length){body.innerHTML='<tr><td colspan="6">'+(products.length?'No products match this filter.':'No products yet. Add one here or import your catalogue CSV.')+'</td></tr>';return;}
    body.innerHTML=rows.map(p=>{
      const vs=p.product_variants||[],v=vs[0],amount=v?money(v.price_minor):'—',stock=vs.reduce((n,x)=>n+x.stock_on_hand,0);
      const state=p.archived_at?'Archived':p.is_published?'Published':'Draft';
      const img=p.media?.find(m=>m.type==='image');
      const thumb=img?'<img class="admin-product-thumb" src="'+esc(img.url)+'" alt="">':'<span class="admin-product-thumb placeholder">SM</span>';
      const action=p.archived_at?'<button data-action="restore" data-id="'+p.id+'">Restore</button>':'<button data-action="edit" data-id="'+p.id+'">Edit</button><button data-action="duplicate" data-id="'+p.id+'">Duplicate</button><button data-action="toggle" data-id="'+p.id+'">'+(p.is_published?'Unpublish':'Publish')+'</button><button data-action="feature" data-id="'+p.id+'">'+(p.is_featured?'Unfeature':'Feature')+'</button><button data-action="archive" data-id="'+p.id+'">Delete</button>';
      return '<tr><td><div class="product-row-ident">'+thumb+'<span><strong>'+esc(p.name)+'</strong><small>'+esc(p.sku)+' · '+vs.length+' colour'+(vs.length===1?'':'s')+'</small></span></div></td><td>'+esc(p.category)+'</td><td>'+amount+'</td><td>'+stock+'</td><td><span class="pill">'+state+'</span>'+(p.is_featured?' <span class="pill">Featured</span>':'')+'</td><td><div class="admin-row-actions">'+action+'</div></td></tr>';
    }).join('');
    $$('[data-action]',body).forEach(b=>b.onclick=()=>handleProductAction(b.dataset.action,b.dataset.id));
  }
  function productFormReset(){
    form.reset();$('#productId').value='';$('#productVariantId').value='';$('#productFormHeading').textContent='Add a product';$('#productSave').textContent='Save product';
    $('#productGalleryEditor').replaceChildren();$('#pendingPreviews').replaceChildren();$('#productMediaFiles').value='';pendingFiles=[];editorProduct=null;pendingOpening=null;fillCategorySelect();$('#productForm').hidden=true;
  }
  function openEditor(product=null,variant=null,adding=false){
    productFormReset();editorProduct=product;
    $('#productFormHeading').textContent=product?'Edit product':'Add a product';$('#productSave').textContent=product?'Save changes':'Save product';$('#productId').value=product?.id||'';$('#productVariantId').value=variant?.id||'';
    if(product){
      const v=adding?null:(variant||product.product_variants?.[0]);
      const picker=$('#variantPicker');picker.replaceChildren(...(product.product_variants||[]).map(x=>new Option(x.color+' · '+x.sku,x.id)),new Option('New colour','new'));picker.value=adding?'new':v?.id||'new';$('#variantControls').hidden=false;picker.onchange=()=>openEditor(product,(product.product_variants||[]).find(x=>x.id===picker.value)||null,picker.value==='new');
      fillCategorySelect(product.category||'');
      for(const [name,value] of Object.entries({name:product.name,name_sw:product.name_sw,sku:product.sku,slug:product.slug,description:product.description,description_sw:product.description_sw,care_instructions:product.care_instructions,material:product.material,dimensions:product.dimensions,price:v?.price_minor??'',compare_at:v?.compare_at_minor??'',color:v?.color||'',variant_sku:v?.sku||(adding?'':product.sku),stock:v?.stock_on_hand??0,lead_time:v?.lead_time||''})){const el=form.elements.namedItem(name);if(el)el.value=value??'';}
      form.querySelectorAll('[name="rooms"]').forEach(el=>el.checked=(product.rooms||[]).includes(el.value));
      form.elements.namedItem('is_published').checked=!!product.is_published;form.elements.namedItem('is_featured').checked=!!product.is_featured;
      renderProductGallery(product);
    }else{
      fillCategorySelect();form.elements.namedItem('is_published').checked=false;form.elements.namedItem('is_featured').checked=false;
    }
    form.elements.namedItem('stock').readOnly=!!$('#productVariantId').value;$('#variantControls').hidden=!product;
    $('#productForm').hidden=false;$('#productForm').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function renderProductGallery(p){
    const host=$('#productGalleryEditor');host.innerHTML='';
    (p?.media||[]).forEach((m,i)=>{
      const preview=m.type==='video'?'<video controls preload="metadata" src="'+esc(m.url)+'"></video>':'<img src="'+esc(m.url)+'" alt="'+esc(m.alt_text)+'">';
      const card=document.createElement('div');card.className='media-card';card.innerHTML=preview+'<small>'+esc(m.alt_text||m.type)+'</small><div class="adminactions"><button type="button" data-gallery-up="'+i+'">↑</button><button type="button" data-gallery-down="'+i+'">↓</button><button type="button" data-gallery-replace="'+i+'">Replace</button><button type="button" data-gallery-remove="'+i+'">Remove</button><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden></div>';
      host.append(card);
    });
    $$('[data-gallery-up]',host).forEach(b=>b.onclick=()=>moveMedia(p,Number(b.dataset.galleryUp),-1));
    $$('[data-gallery-down]',host).forEach(b=>b.onclick=()=>moveMedia(p,Number(b.dataset.galleryDown),1));
    $$('[data-gallery-remove]',host).forEach(b=>b.onclick=()=>detachMedia(p,Number(b.dataset.galleryRemove)));
    $$('[data-gallery-replace]',host).forEach(b=>b.onclick=()=>{const input=b.parentElement.querySelector('input[type=file]');input.onchange=async()=>{if(input.files[0])await replaceMedia(p,Number(b.dataset.galleryReplace),input.files[0]);};input.click();});
  }
  function previewPending(){
    const host=$('#pendingPreviews');host.replaceChildren();
    pendingFiles.forEach(file=>{
      const url=URL.createObjectURL(file),card=document.createElement('div');card.className='media-card';
      const node=file.type.startsWith('video/')?document.createElement('video'):document.createElement('img');
      node.src=url;if(node.tagName==='VIDEO'){node.controls=true;node.muted=true;node.preload='metadata';}
      node.alt=file.name;const label=document.createElement('small');label.textContent=file.name+' · '+Math.ceil(file.size/1024)+' KB';
      card.append(node,label);host.append(card);
    });
  }
  function validateImage(file){
    if(file.size>25*1024*1024)throw new Error(file.name+' is over the 25 MB source-image limit.');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error(file.name+' must be JPEG, PNG or WebP.');
  }
  function blobFromCanvas(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('The browser could not optimize this image.')) ,type,quality));}
  async function optimizedRenditions(file){
    validateImage(file);
    const bitmap=await createImageBitmap(file),max=Math.max(bitmap.width,bitmap.height),base=Math.min(1600,max),widths=[480,960,1600].filter((w,i,a)=>w<=max||i===a.length-1);
    const paths={},uploaded=[];
    try{
      for(const target of [...new Set(widths)]){
        const scale=Math.min(1,target/max),w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,w,h);
        const blob=await blobFromCanvas(canvas,'image/webp',0.82);
        if(blob.size>5*1024*1024)throw new Error(file.name+' optimized image is over 5 MB.');
        const path='products/'+crypto.randomUUID()+'-'+w+'.webp';
        const {error}=await supabase.storage.from('product-images').upload(path,blob,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
        if(error)throw error;uploaded.push(path);paths[String(w)]=path;
      }
      const mainKey=Object.keys(paths).sort((a,b)=>Number(b)-Number(a))[0];
      return {bucket_id:'product-images',object_path:paths[mainKey],variant_paths:paths,uploaded,media_type:'image',mime_type:'image/webp',file_name:file.name,size_bytes:file.size};
    }catch(err){if(uploaded.length)await supabase.storage.from('product-images').remove(uploaded);throw err;}
    finally{bitmap.close?.();}
  }
  async function uploadVideo(file){
    if(!['video/mp4','video/webm'].includes(file.type))throw new Error(file.name+' must be MP4 or WebM.');
    if(file.size>50*1024*1024)throw new Error(file.name+' is over the 50 MB video limit.');
    const path='products/'+crypto.randomUUID()+'-'+file.name.replace(/[^A-Za-z0-9._-]/g,'-');
    const {error}=await supabase.storage.from('product-videos').upload(path,file,{contentType:file.type,cacheControl:'31536000',upsert:false});
    if(error)throw error;
    return {bucket_id:'product-videos',object_path:path,variant_paths:{},media_type:'video',mime_type:file.type,file_name:file.name,size_bytes:file.size};
  }
  async function createAsset(file){
    const asset=file.type.startsWith('video/')?await uploadVideo(file):await optimizedRenditions(file);
    const {uploaded,...row}=asset;const {data,error}=await supabase.from('media_assets').insert({...row,created_by:window.hhGetStoreSession?.()?.user?.id}).select('id,source_url,bucket_id,object_path,variant_paths,media_type,mime_type,file_name,size_bytes').single();
    if(error){await supabase.storage.from(asset.bucket_id).remove(uploaded||[asset.object_path]);throw error;}
    return data;
  }
  async function uploadFiles(filesToUpload,productId=null){
    for(let i=0;i<filesToUpload.length;i++){
      const file=filesToUpload[i];$status('productStatus','Uploading '+(i+1)+' of '+filesToUpload.length+': '+file.name);
      const asset=await createAsset(file);
      if(productId){
        const position=(editorProduct?.product_media||[]).length+i;
        const {error}=await supabase.from('product_media').insert({product_id:productId,media_id:asset.id,position,alt_text:file.name,is_primary:position===0});
        if(error)throw error;
      }
    }
  }
  async function saveProduct(event){
    event.preventDefault();if(!window.hhIsStoreAdmin?.())return;
    const raw=Object.fromEntries(new FormData(form).entries());let id=$('#productId').value,variantId=$('#productVariantId').value;
    const name=raw.name.trim(),slug=slugify(raw.slug||name),sku=raw.sku.trim(),variantSku=raw.variant_sku.trim();
    const price=Number(raw.price),stock=Number(raw.stock),compare=raw.compare_at===''?null:Number(raw.compare_at);
    if(!name||!slug||!sku||!variantSku||!raw.color.trim()){$status('productStatus','Name, colour and SKUs are required.',true);return;}
    if(!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(stock)||stock<0||compare!==null&&(!Number.isSafeInteger(compare)||compare<price)){$status('productStatus','Check price and stock values.',true);return;}
    const payload={slug,sku,name,name_sw:raw.name_sw||null,description:raw.description||'',description_sw:raw.description_sw||null,category:raw.category,rooms:new FormData(form).getAll('rooms'),material:raw.material||null,dimensions:raw.dimensions||null,care_instructions:raw.care_instructions||null,is_featured:form.elements.namedItem('is_featured').checked,updated_by:window.hhGetStoreSession().user.id};
    const publish=form.elements.namedItem('is_published').checked;
    $('#productSave').disabled=true;$status('productStatus','Saving product…');
    try{
      if(id){const {error}=await supabase.from('products').update(payload).eq('id',id);if(error)throw error;}
      else{const {data,error}=await supabase.from('products').insert({...payload,is_published:false}).select('id').single();if(error)throw error;id=data.id;$('#productId').value=id;}
      const variant={product_id:id,sku:variantSku,name,color:raw.color.trim(),price_minor:price,compare_at_minor:compare,currency_code:'TZS',lead_time:raw.lead_time||null,is_active:true};
      if(variantId){const {error}=await supabase.from('product_variants').update(variant).eq('id',variantId);if(error)throw error;}
      else{const {data,error}=await supabase.from('product_variants').insert({...variant,stock_on_hand:0,stock_reserved:0}).select('id').single();if(error)throw error;variantId=data.id;$('#productVariantId').value=variantId;
        pendingOpening=variantId;}
      if(pendingOpening===variantId){if(stock>0){const {error:stockError}=await supabase.rpc('store_admin_reconcile_stock',{p_variant:variantId,p_expected:0,p_target:stock,p_detail:'Opening stock from product editor'});if(stockError)throw stockError;}pendingOpening=null;}
      editorProduct=products.find(p=>p.id===id)||{id,product_media:[]};
      const files=[...$('#productMediaFiles').files];if(files.length)await uploadFiles(files,id);
      const {error:publishError}=await supabase.from('products').update({is_published:publish}).eq('id',id);if(publishError)throw publishError;
      await Promise.all([loadProducts(),loadCategories(),loadMedia()]);editorProduct=products.find(p=>p.id===id);renderProductGallery(editorProduct);
      $('#productVariantId').value=variantId;$('#productFormHeading').textContent='Edit product';$('#productSave').textContent='Save changes';$('#productMediaFiles').value='';pendingFiles=[];previewPending();
      $('#variantPicker').replaceChildren(...(editorProduct?.product_variants||[]).map(x=>new Option(x.color+' · '+x.sku,x.id)),new Option('New colour','new'));$('#variantPicker').value=variantId;$('#variantControls').hidden=false;form.elements.namedItem('stock').readOnly=true;
      $status('productStatus','Product saved.');
    }catch(err){$status('productStatus','Save stopped: '+err.message,true);}
    finally{$('#productSave').disabled=false;}
  }
  async function duplicateProduct(id){
    const p=products.find(x=>x.id===id);if(!p)return;const token=Math.random().toString(36).slice(2,7).toUpperCase(),slug=p.slug+'-copy-'+token.toLowerCase(),sku=p.sku+'-COPY-'+token;
    $status('productStatus','Creating draft copy…');
    const {data,error}=await supabase.from('products').insert({slug,sku,name:p.name+' (Copy)',name_sw:p.name_sw,description:p.description,description_sw:p.description_sw,category:p.category,material:p.material,dimensions:p.dimensions,care_instructions:p.care_instructions,image_urls:p.image_urls||[],rooms:p.rooms||[],is_published:false,is_featured:false,updated_by:window.hhGetStoreSession?.()?.user?.id}).select('id').single();
    if(error){$status('productStatus',error.message,true);return;}
    const variants=(p.product_variants||[]).map((v,i)=>({...v,id:undefined,product_id:data.id,sku:sku+'-'+String(i+1),stock_on_hand:0,stock_reserved:0,is_active:true}));
    const clean=variants.map(({created_at,updated_at,...v})=>v);
    if(clean.length){const result=await supabase.from('product_variants').insert(clean);if(result.error){await supabase.from('products').update({is_published:false,archived_at:new Date().toISOString()}).eq('id',data.id);$status('productStatus','Copy saved as archived because its variants could not be copied: '+result.error.message,true);await loadProducts();return;}}
    const media=(p.product_media||[]).map((link,i)=>({product_id:data.id,media_id:link.media_id,position:link.position??i,alt_text:link.alt_text||'',is_primary:!!link.is_primary}));
    if(media.length){const result=await supabase.from('product_media').insert(media);if(result.error)$status('productStatus','Draft copy created, but media links could not be copied: '+result.error.message,true);}
    await loadProducts();$status('productStatus','Draft copy created. Edit its SKU and details before publishing.');
  }
  async function archiveProduct(id){
    const p=products.find(x=>x.id===id);if(!p||!confirm('Delete '+p.name+' from the storefront? It will be archived and can be restored; order history and media will be preserved.'))return;
    const {error}=await supabase.from('products').update({is_published:false,archived_at:new Date().toISOString(),updated_by:window.hhGetStoreSession?.()?.user?.id}).eq('id',id);
    if(error){$status('productStatus',error.message,true);return;}
    await supabase.from('product_variants').update({is_active:false}).eq('product_id',id);await loadProducts();
  }
  async function restoreProduct(id){
    const {error}=await supabase.from('products').update({archived_at:null,is_published:false,updated_by:window.hhGetStoreSession?.()?.user?.id}).eq('id',id);
    if(error){$status('productStatus',error.message,true);return;}
    await supabase.from('product_variants').update({is_active:true}).eq('product_id',id);await loadProducts();
  }
  async function togglePublish(id){
    const p=products.find(x=>x.id===id);if(!p||p.archived_at)return;
    const next=!p.is_published;if(next&&!(p.product_variants||[]).some(v=>v.is_active)){alert('Add an active colour variant before publishing.');return;}
    const {error}=await supabase.from('products').update({is_published:next,updated_by:window.hhGetStoreSession?.()?.user?.id}).eq('id',id);
    if(error)$status('productStatus',error.message,true);else await loadProducts();
  }
  async function toggleFeatured(id){
    const p=products.find(x=>x.id===id);if(!p)return;const {error}=await supabase.from('products').update({is_featured:!p.is_featured,updated_by:window.hhGetStoreSession?.()?.user?.id}).eq('id',id);
    if(error)$status('productStatus',error.message,true);else await loadProducts();
  }
  async function handleProductAction(action,id){
    if(action==='edit'){const p=products.find(x=>x.id===id);openEditor(p,p?.product_variants?.[0]);}
    if(action==='duplicate')await duplicateProduct(id);
    if(action==='archive')await archiveProduct(id);
    if(action==='restore')await restoreProduct(id);
    if(action==='toggle')await togglePublish(id);
    if(action==='feature')await toggleFeatured(id);
  }
  async function moveMedia(p,index,direction){
    const rows=(p.product_media||[]).slice().sort((a,b)=>a.position-b.position),to=index+direction;if(to<0||to>=rows.length)return;
    [rows[index],rows[to]]=[rows[to],rows[index]];
    for(let i=0;i<rows.length;i++){const {error}=await supabase.from('product_media').update({position:i,is_primary:i===0}).eq('id',rows[i].id);if(error){$status('productStatus',error.message,true);return;}}
    await loadProducts();editorProduct=products.find(x=>x.id===p.id);renderProductGallery(editorProduct);
  }
  async function detachMedia(p,index){
    const row=(p.product_media||[]).slice().sort((a,b)=>a.position-b.position)[index];if(!row)return;
    const {error}=await supabase.from('product_media').delete().eq('id',row.id);if(error){$status('productStatus',error.message,true);return;}
    await loadProducts();editorProduct=products.find(x=>x.id===p.id);renderProductGallery(editorProduct);await loadMedia();
  }
  async function replaceMedia(p,index,file){
    try{const rows=(p.product_media||[]).slice().sort((a,b)=>a.position-b.position),link=rows[index];if(!link)throw new Error('Media item not found.');
      const asset=await createAsset(file);const {error}=await supabase.from('product_media').update({media_id:asset.id,alt_text:file.name}).eq('id',link.id);if(error)throw error;
      await loadProducts();editorProduct=products.find(x=>x.id===p.id);renderProductGallery(editorProduct);await loadMedia();$status('productStatus','Media replaced. Previous asset remains reusable in the library.');
    }catch(err){$status('productStatus','Replace failed: '+err.message,true);}
  }
  function csvCell(v){return '"'+String(v??'').replaceAll('"','""')+'"';}
  const csvHeaders=['slug','product_sku','product_name','description','category','material','dimensions','care_instructions','variant_sku','variant_name','colour','price_tzs','compare_at_tzs','stock_on_hand','lead_time','image_url','is_published'];
  function csvDownload(name,rows){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function template(){csvDownload('s-mushi-products-template.csv',[csvHeaders,['solid-oak-stool','SM-001','Stool (Chuma)','Stackable metal stool with a colourful round seat and space-saving design.','Furniture','Powder-coated metal','45 × 45 × 46 cm','','SM-001-BLK','Standard','Black','25000','','100','In stock','','false']]);}
  function exportCsv(){const rows=[];products.filter(p=>!p.archived_at).forEach(p=>(p.product_variants||[]).forEach(v=>rows.push([p.slug,p.sku,p.name,p.description,p.category,p.material,p.dimensions,p.care_instructions,v.sku,v.name,v.color,v.price_minor,v.compare_at_minor??'',v.stock_on_hand,v.lead_time||'',v.image_url||p.image_urls?.[0]||'',p.is_published?'true':'false'])));csvDownload('s-mushi-products.csv',[csvHeaders,...rows]);}
  function parseCsv(text){
    const out=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))out.push(row);row=[];cell='';}else cell+=c;}
    row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))out.push(row);
    if(quoted)throw new Error('CSV has an unclosed quote.');
    const headers=(out.shift()||[]).map(x=>x.replace(/^\uFEFF/,'').trim().toLowerCase());
    return out.map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]||'').trim()])));
  }
  async function importCsv(file){
    const rows=parseCsv(await file.text());if(!rows.length)throw new Error('CSV contains no product rows.');
    const seen=new Set(),grouped=new Map();
    for(const [i,r] of rows.entries()){
      if(!r.slug||!r.product_sku||!r.product_name||!r.category||!r.variant_sku||!r.colour)throw new Error('Line '+(i+2)+': slug, product_sku, product_name, category, variant_sku and colour are required.');
      if(seen.has(r.variant_sku.toLowerCase()))throw new Error('Duplicate variant SKU in the CSV: '+r.variant_sku);seen.add(r.variant_sku.toLowerCase());
      const price=Number(r.price_tzs),stock=Number(r.stock_on_hand||0),compare=r.compare_at_tzs===''?null:Number(r.compare_at_tzs);
      if(!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(stock)||stock<0||compare!==null&&(!Number.isSafeInteger(compare)||compare<price))throw new Error('Line '+(i+2)+': check whole TZS prices and stock values.');
      const oldGroup=grouped.get(r.slug);if(oldGroup&&(oldGroup.product_sku!==r.product_sku||oldGroup.product_name!==r.product_name||oldGroup.category!==r.category))throw new Error('Rows for '+r.slug+' need the same product SKU, name and category.');grouped.set(r.slug,r);
      if(r.image_url&&!/^https:\/\//i.test(r.image_url))throw new Error('Line '+(i+2)+': image_url must start with https://.');
      r._price=price;r._stock=stock;r._compare=compare;
    }
    for(const name of [...new Set(rows.map(r=>r.category))]){if(!categories.some(c=>c.name.toLowerCase()===name.toLowerCase())){const {error}=await supabase.rpc('store_admin_save_category',{p_id:null,p_name:name,p_slug:slugify(name),p_description:''});if(error&&error.code!=='23505')throw error;}}
    await loadCategories();
    const publishAfter=new Map(),importProducts=new Map(products.map(p=>[p.slug,p]));
    for(let i=0;i<rows.length;i++){
      const r=rows[i];$status('productStatus','Importing '+(i+1)+' of '+rows.length+' — '+r.product_name);
      const current=importProducts.get(r.slug),published=['true','yes','1'].includes((r.is_published||'').toLowerCase())?true:['false','no','0'].includes((r.is_published||'').toLowerCase())?false:!!current?.is_published;
      const existingVariant=await supabase.from('product_variants').select('id,product_id,stock_on_hand,stock_reserved').eq('sku',r.variant_sku).maybeSingle();
      if(existingVariant.error)throw existingVariant.error;
      if(existingVariant.data&&(!current||existingVariant.data.product_id!==current.id))throw new Error('Variant SKU belongs to another product: '+r.variant_sku);
      if(existingVariant.data&&r._stock<existingVariant.data.stock_reserved)throw new Error('Stock is below reserved quantity: '+r.variant_sku);
      const payload={slug:r.slug,sku:r.product_sku,name:r.product_name,description:r.description||'',category:r.category,material:r.material||null,dimensions:r.dimensions||null,care_instructions:r.care_instructions||null,updated_by:window.hhGetStoreSession?.()?.user?.id};
      const prod=current?await supabase.from('products').update(payload).eq('id',current.id).select('id').single():await supabase.from('products').insert({...payload,is_published:false}).select('id').single();
      if(prod.error)throw prod.error;
      const pid=prod.data.id;importProducts.set(r.slug,{id:pid,is_published:published});
      const variantData={sku:r.variant_sku,name:r.variant_name||r.product_name,color:r.colour,price_minor:r._price,compare_at_minor:r._compare,currency_code:'TZS',lead_time:r.lead_time||null,image_url:r.image_url||null,is_active:true};
      const v=existingVariant.data?await supabase.from('product_variants').update(variantData).eq('id',existingVariant.data.id).select('id').single():await supabase.from('product_variants').insert({...variantData,product_id:pid,stock_on_hand:0,stock_reserved:0}).select('id').single();
      if(v.error)throw v.error;
      const stockChange=await supabase.rpc('store_admin_reconcile_stock',{p_variant:v.data.id,p_expected:existingVariant.data?.stock_on_hand||0,p_target:r._stock,p_detail:'CSV stock reconciliation'});
      if(stockChange.error)throw stockChange.error;
      publishAfter.set(pid,published);
      if(r.image_url){const oldMedia=mapProduct(products.find(p=>p.id===pid)||{id:pid,product_media:[],image_urls:[]}).media;const {data:asset,error:assetError}=await supabase.from('media_assets').upsert({source_url:r.image_url,media_type:'image',mime_type:r.image_url.match(/\.webp([?#]|$)/i)?'image/webp':'image/jpeg',file_name:r.image_url.slice(-200),size_bytes:0},{onConflict:'source_url'}).select('id').single();if(assetError||!asset)throw assetError||new Error('Could not register the product image.');const max=oldMedia.length?Math.max(...oldMedia.map(x=>x.position))+1:0;const {error:linkError}=await supabase.from('product_media').upsert({product_id:pid,media_id:asset.id,position:max,alt_text:r.product_name,is_primary:max===0},{onConflict:'product_id,media_id'});if(linkError)throw linkError;}
    }
    for(const [pid,is_published] of publishAfter){const result=await supabase.from('products').update({is_published}).eq('id',pid);if(result.error)throw result.error;}
    await loadProducts();await loadMedia();$status('productStatus','Imported '+rows.length+' product colour rows. Check drafts before publishing.');
  }
  async function renderCategories(){
    const counts=new Map();products.forEach(p=>counts.set(p.category,(counts.get(p.category)||0)+1));
    $('#categoryRows').innerHTML=categories.map(c=>'<tr><td><strong>'+esc(c.name)+'</strong></td><td>'+esc(c.description)+'</td><td>'+(counts.get(c.name)||0)+'</td><td><span class="pill">'+(c.is_active?'Active':'Hidden')+'</span></td><td><button data-cat-edit="'+c.id+'">Edit</button><button data-cat-toggle="'+c.id+'">'+(c.is_active?'Hide':'Show')+'</button><button data-cat-delete="'+c.id+'">Delete</button></td></tr>').join('')||'<tr><td colspan="5">No categories yet.</td></tr>';
    $$('[data-cat-edit]').forEach(b=>b.onclick=()=>{const c=categories.find(x=>x.id===b.dataset.catEdit);const f=$('#categoryForm');f.elements.namedItem('id').value=c.id;f.elements.namedItem('name').value=c.name;f.elements.namedItem('description').value=c.description||'';});
    $$('[data-cat-toggle]').forEach(b=>b.onclick=async()=>{const c=categories.find(x=>x.id===b.dataset.catToggle),r=await supabase.from('product_categories').update({is_active:!c.is_active}).eq('id',c.id);if(r.error)$status('categoryStatus',r.error.message,true);else{await loadCategories();fillCategorySelect();}});
    $$('[data-cat-delete]').forEach(b=>b.onclick=async()=>{const c=categories.find(x=>x.id===b.dataset.catDelete);if(products.some(p=>p.category===c.name)){alert('This category is in use. Hide it instead, or move its products first.');return;}if(!confirm('Delete category '+c.name+'?'))return;const r=await supabase.rpc('store_admin_delete_category',{p_id:c.id});if(r.error)$status('categoryStatus',r.error.message,true);else await loadCategories();});
  }
  async function saveCategory(e){
    e.preventDefault();const f=e.currentTarget,id=f.elements.namedItem('id').value,name=f.elements.namedItem('name').value.trim(),description=f.elements.namedItem('description').value.trim(),slug=slugify(name);
    const old=categories.find(c=>c.id===id),collision=categories.some(c=>c.id!==id&&(c.name.toLowerCase()===name.toLowerCase()||c.slug===slug));
    if(collision){$status('categoryStatus','That category name already exists.',true);return;}
    const r=await supabase.rpc('store_admin_save_category',{p_id:id||null,p_name:name,p_slug:slug,p_description:description});
    if(r.error){$status('categoryStatus',r.error.message,true);return;}
    f.reset();await loadProducts();await loadCategories();fillCategorySelect();$status('categoryStatus','Category saved.');
  }
  function renderMediaLibrary(){
    const q=($('#mediaSearch').value||'').toLowerCase(),list=assets.filter(a=>(a.file_name||'').toLowerCase().includes(q));
    const host=$('#mediaLibrary');
    host.innerHTML=list.map(a=>{
      const linked=a.product_media||[],type=a.media_type||'image',m=publicAsset(a),preview=type==='video'?'<video controls preload="metadata" src="'+esc(m.url)+'"></video>':'<img loading="lazy" src="'+esc(m.url)+'" alt="'+esc(a.file_name)+'">';
      const linkNames=[...new Set(linked.map(l=>l.products?.name).filter(Boolean))].join(', ');
      const deleteButton=linked.length?'<button disabled title="Detach from products first">In use ('+linked.length+')</button>':'<button data-media-delete="'+a.id+'">Delete asset</button>';
      return '<article class="media-card">'+preview+'<small>'+esc(a.file_name)+' · '+Math.ceil((a.size_bytes||0)/1024)+' KB · '+type+(linkNames?'<br>Used by '+esc(linkNames):'')+'</small><div class="adminactions"><button data-media-attach="'+a.id+'">Reuse on selected product</button>'+deleteButton+'</div></article>';
    }).join('')||'<p class="sub">No media yet. Upload your first images or product videos.</p>';
    $$('[data-media-attach]',host).forEach(b=>b.onclick=()=>attachMedia(b.dataset.mediaAttach));
    $$('[data-media-delete]',host).forEach(b=>b.onclick=()=>deleteAsset(b.dataset.mediaDelete));
  }
  async function attachMedia(mediaId){
    const productId=$('#mediaAttachProduct').value;if(!productId){$status('mediaStatus','Choose a product to attach this media to.',true);return;}
    const p=products.find(x=>x.id===productId),position=p?.product_media?.length||0;
    const r=await supabase.from('product_media').upsert({product_id:productId,media_id:mediaId,position,alt_text:assets.find(a=>a.id===mediaId)?.file_name||'',is_primary:position===0},{onConflict:'product_id,media_id'});
    if(r.error)$status('mediaStatus',r.error.message,true);else{await loadProducts();await loadMedia();$status('mediaStatus','Media attached.');}
  }
  async function deleteAsset(id){
    const a=assets.find(x=>x.id===id);if(!a||a.product_media?.length)return;
    if(!confirm('Permanently remove '+a.file_name+' from the media library?'))return;
    if(a.bucket_id&&a.object_path){const paths=[a.object_path,...Object.values(a.variant_paths||{})];const r=await supabase.storage.from(a.bucket_id).remove([...new Set(paths)]);if(r.error){$status('mediaStatus',r.error.message,true);return;}}
    const r=await supabase.from('media_assets').delete().eq('id',id);if(r.error)$status('mediaStatus',r.error.message,true);else{await loadMedia();$status('mediaStatus','Unused media deleted.');}
  }
  async function uploadToLibrary(fileList){
    try{for(let i=0;i<fileList.length;i++){ $status('mediaStatus','Uploading '+(i+1)+' of '+fileList.length+'…');await createAsset(fileList[i]);}await loadMedia();$status('mediaStatus','Media uploaded and ready to reuse.');}
    catch(err){$status('mediaStatus','Upload stopped: '+err.message,true);}
  }
  async function saveSettings(e){
    e.preventDefault();const f=e.currentTarget,data=Object.fromEntries(new FormData(f).entries());
    if(!/^[A-Z]{2}$/.test(data.country_code)||!/^[A-Z]{3}$/.test(data.currency_code)){$status('storeSettingsStatus','Use a two-letter country and three-letter currency code.',true);return;}
    data.tax_mode=data.tax_mode||null;
    data.tax_rate_bps=data.tax_rate_bps===''?null:Number(data.tax_rate_bps);
    if(data.currency_code!=='TZS'){$status('storeSettingsStatus','The catalogue uses TZS. Currency changes require a catalogue migration.',true);return;}
    const r=await supabase.from('store_settings').update({...data,updated_by:window.hhGetStoreSession?.()?.user?.id,updated_at:new Date().toISOString()}).eq('id',1).select('id').single();
    if(r.error)$status('storeSettingsStatus',r.error.message,true);else $status('storeSettingsStatus','Store settings saved.');
  }
  function wire(){
    $('#addVariant').onclick=()=>{if(editorProduct)openEditor(editorProduct,null,true);};$('#productAdd').onclick=()=>openEditor();$('#productClose').onclick=productFormReset;$('#productCancel').onclick=productFormReset;form.onsubmit=saveProduct;
    $('#productSearch').oninput=renderProducts;$('#productFilter').onchange=renderProducts;
    $('#productMediaFiles').onchange=e=>{pendingFiles=[...e.target.files];previewPending();};
    $('#catalogTemplate').onclick=template;$('#catalogExport').onclick=exportCsv;$('#catalogImport').onclick=()=>$('#catalogCsv').click();
    $('#catalogCsv').onchange=async e=>{try{if(e.target.files[0])await importCsv(e.target.files[0]);}catch(err){$status('productStatus','Import stopped: '+err.message,true);}e.target.value='';};
    $('#mediaUploadButton').onclick=()=>$('#mediaUploadFiles').click();$('#mediaUploadFiles').onchange=async e=>{if(e.target.files.length)await uploadToLibrary([...e.target.files]);e.target.value='';};
    $('#mediaSearch').oninput=renderMediaLibrary;$('#categoryForm').onsubmit=saveCategory;$('#categoryCancel').onclick=()=>$('#categoryForm').reset();$('#storeSettingsForm').onsubmit=saveSettings;
  }
  async function reload(){
    if(!window.hhIsStoreAdmin?.())return;
    const results=await Promise.allSettled([loadProducts(),loadCategories(),loadMedia(),loadSettings()]);
    for(const result of results)if(result.status==='rejected')window.hhToast?.(result.reason.message,true);
  }
  function boot(){
    if(!window.hhSupabase||!window.hhIsStoreAdmin){setTimeout(boot,100);return;}
    supabase=window.hhSupabase;wire();window.hhCatalogReload=reload;
    window.addEventListener('hh:admin-ready',reload);if(window.hhIsStoreAdmin())reload();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
