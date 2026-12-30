import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

(() => {
  const SUPABASE_URL = 'https://bnjjueupuvhaspvbzhzi.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_I_jEuoKus9_bsbfGAwhORQ_tyWutMpN';
  const ADMIN_EMAIL = 'nurisele07@gmail.com';
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  // Load public product data without exposing the administrator session.
  function mapAsset(asset, link = {}) {
    if (!asset) return null;
    const url = asset.source_url || (asset.bucket_id && asset.object_path
      ? supabase.storage.from(asset.bucket_id).getPublicUrl(asset.object_path).data.publicUrl : '');
    const srcset = Object.entries(asset.variant_paths || {}).map(([width, path]) =>
      supabase.storage.from(asset.bucket_id).getPublicUrl(path).data.publicUrl + ' ' + width + 'w'
    ).join(', ');
    if (!url) return null;
    return { id: asset.id, type: asset.media_type || 'image', url, srcset, mime_type: asset.mime_type,
      alt_text: link.alt_text || asset.file_name || '', position: link.position || 0, is_primary: !!link.is_primary };
  }
  async function loadPublicCatalog() {
    const { data, error } = await supabase.from('products')
      .select('id,slug,sku,name,description,category,rooms,created_at,name_sw,description_sw,material,dimensions,weight,care_instructions,assembly_instructions,warranty,image_urls,is_published,is_featured,archived_at,product_variants(id,sku,name,color,price_minor,compare_at_minor,currency_code,stock_on_hand,stock_reserved,lead_time,image_url,is_active),product_media(id,position,alt_text,is_primary,media_assets(id,source_url,bucket_id,object_path,variant_paths,media_type,mime_type,file_name))')
      .eq('is_published', true).is('archived_at', null).order('name');
    if (error) {
      console.warn('Public catalogue could not be loaded:', error.message);
      window.hhReplaceProducts?.([]);
      return;
    }
    const { data: categoryRows } = await supabase.from('product_categories').select('name').eq('is_active',true).order('position').order('name');
    window.hhCategoryNames = (categoryRows || []).map(category => category.name);
    const rows = (data || []).flatMap(product => {
      let media = (product.product_media || []).slice().sort((a,b) => a.position - b.position)
        .map(link => mapAsset(link.media_assets, link)).filter(Boolean);
      if (!media.length) media = (product.image_urls || []).map((url,index) =>
        mapAsset({ id: 'legacy-' + product.id + '-' + index, source_url: url, media_type: 'image',
          mime_type: 'image/jpeg', file_name: product.name }, { position:index })
      ).filter(Boolean);
      return (product.product_variants || []).filter(variant => variant.is_active)
        .map(variant => ({ product: { ...product, media }, variant }));
    });
    window.hhReplaceProducts?.(rows);
  }
  loadPublicCatalog();
  const $ = (selector, root = document) => root.querySelector(selector);
  const fields = $('#cmsFields');
  const values = new Map();
  let originals = new Map();
  let session = null;
  const staffRoute = new URLSearchParams(location.search).get('staff') === '1';
  const isAdmin = () => session?.user?.email?.toLowerCase() === ADMIN_EMAIL;
  window.hhSupabase = supabase; window.hhIsStoreAdmin = isAdmin; window.hhGetStoreSession = () => session;
  let debounce;
  let extraFields = [];

  // Use explicit IDs when available, and scope repeated product/cart UI by product ID.
  function keyFor(el, property) {
    const scoped = el.closest('[data-cms-scope]');
    let root, selector;
    if (scoped) {
      root = `[data-cms-scope="${CSS.escape(scoped.dataset.cmsScope)}"]`;
      selector = root;
    } else {
      const identified = el.closest('[id]:not(#admin)');
      if (identified) { root = `#${CSS.escape(identified.id)}`; selector = root; }
      else { root = 'body'; selector = 'body'; }
    }
    const parts = [];
    for (let node = el; node && node !== (root === 'body' ? document.body : scoped || document.getElementById(root.slice(1))); node = node.parentElement) {
      let part = node.tagName.toLowerCase();
      if (node.id) { parts.unshift(`#${CSS.escape(node.id)}`); break; }
      const parent = node.parentElement;
      if (parent) {
        const same = [...parent.children].filter(child => child.tagName === node.tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
      }
      parts.unshift(part);
    }
    const relative = parts.join(' > ');
    if (root !== 'body' && (scoped || el.closest('[id]:not(#admin)'))) selector = `${root} ${relative}`;
    else selector = `${root} > ${relative}`;
    return `${selector}::${property}`;
  }

  function getProperty(el, property) {
    if (property === 'text') return el.textContent;
    if (property.startsWith('textNode:')) return el.childNodes[Number(property.split(':')[1])]?.textContent || '';
    return el.getAttribute(property) || '';
  }
  function setProperty(el, property, value) {
    if (getProperty(el, property) === value) return;
    if (property === 'text') el.textContent = value;
    else if (property.startsWith('textNode:')) {
      const node = el.childNodes[Number(property.split(':')[1])];
      if (node?.nodeType === Node.TEXT_NODE) node.textContent = value;
    }
    else el.setAttribute(property, value);
  }
  function candidates() {
    return [...document.querySelectorAll('body *')].filter(el => !el.closest('#admin,script,style,svg,template,button[data-qty],.qty,.price,.stock,.totalrow,.pill,.metric,.reportbar,.tablewrap'));
  }
  function applyOverrides() {
    if (new URLSearchParams(location.search).get('adminCopyPreview') === '1') return;
    for (const el of candidates()) {
      [...el.childNodes].forEach((node, index) => {
        if (node.nodeType !== Node.TEXT_NODE) return;
        const property = el.children.length === 0 ? 'text' : `textNode:${index}`;
        const key = keyFor(el, property);
        if (values.has(key)) setProperty(el, property, values.get(key));
      });
      for (const property of ['placeholder', 'alt', 'aria-label']) {
        if (el.hasAttribute(property)) {
          const key = keyFor(el, property);
          if (values.has(key)) setProperty(el, property, values.get(key));
        }
      }
    }
  }
  function collectFields() {
    const list = [];
    for (const el of candidates()) {
      const specs = [];
      if (el.children.length === 0 && [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) specs.push(['text', el.textContent.trim()]);
      else [...el.childNodes].forEach((node, index) => { if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) specs.push([`textNode:${index}`, node.textContent.trim()]); });
      for (const property of ['placeholder', 'alt', 'aria-label']) if (el.hasAttribute(property)) specs.push([property, el.getAttribute(property)]);
      for (const [property, original] of specs) {
        const key = keyFor(el, property);
        if (!original || list.some(item => item.key === key)) continue;
        if (!originals.has(key)) originals.set(key, original);
        list.push({ key, property, original, value: values.has(key) ? values.get(key) : original });
      }
    }
    return list;
  }
  function renderFields() {
    if (!fields) return;
    const query = ($('#cmsFilter')?.value || '').toLowerCase();
    const available = [...new Map([...collectFields(), ...extraFields].map(item => [item.key, item])).values()];
    const items = available.filter(item => `${item.original} ${item.key}`.toLowerCase().includes(query));
    fields.replaceChildren();
    if (!items.length) { fields.innerHTML = '<p class="sub">No matching wording found.</p>'; return; }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'admincard'; row.style.margin = '10px 0';
      const label = document.createElement('label'); label.style.cssText = 'display:block;font-size:11px;color:var(--muted);margin-bottom:7px';
      label.textContent = `${item.original.slice(0, 90)} · ${item.property}`;
      const input = item.value.length > 120 ? document.createElement('textarea') : document.createElement('input');
      input.value = item.value; input.style.cssText = 'width:100%;padding:10px;border:1px solid var(--line);background:white';
      input.addEventListener('input', () => {
        values.set(item.key, input.value);
        clearTimeout(debounce); debounce = setTimeout(applyOverrides, 120);
      });
      const reset = document.createElement('button'); reset.className = 'textlink'; reset.type = 'button'; reset.textContent = 'Reset';
      reset.onclick = () => { values.delete(item.key); applyOverrides(); renderFields(); };
      label.append(input); row.append(label, reset); fields.append(row);
    }
  }
  function showStatus(message, error = false) {
    const status = $('#cmsStatus'); if (!status) return;
    status.textContent = message; status.style.color = error ? '#a33' : '';
  }
  async function loadPublished() {
    const { data, error } = await supabase.from('storefront_content').select('content').eq('id', 'main').single();
    if (error) throw error;
    values.clear(); originals.clear();
    Object.entries(data?.content?.overrides || {}).forEach(([key, value]) => values.set(key, value));
    applyOverrides(); renderFields();
  }
  function openStaffSection() {
    $('#admin').classList.add('open');
    document.querySelectorAll('.sidebar button').forEach(button => button.classList.toggle('on', button.dataset.admin === 'content'));
    document.querySelectorAll('.adminsection').forEach(section => section.classList.toggle('on', section.id === 'content'));
  }
  if (staffRoute) openStaffSection();
  function updateAuthUI() {
    const allowed = isAdmin();
    $('#admin').classList.toggle('authorized', allowed);
    $('#cmsEditor').hidden = !allowed;
    $('#cmsLogout').hidden = !allowed;
    $('#cmsLogin').hidden = allowed;
    if (allowed) {
      showStatus(`Signed in as ${session.user.email}`);
      if (staffRoute) openStaffSection();
      renderFields();
    } else if (session) {
      $('#cmsAuthNote').textContent = 'This account is not approved for store administration.';
    }
  }
  $('#cmsLogin')?.addEventListener('submit', async event => {
    event.preventDefault();
    const email = $('#cmsEmail').value.trim().toLowerCase();
    const note = $('#cmsAuthNote');
    if (email !== ADMIN_EMAIL) { note.textContent = 'This email is not approved for store administration.'; return; }
    note.textContent = 'Sending a secure sign-in link…';
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: new URL('/?staff=1', location.origin).toString(), shouldCreateUser: true } });
    note.textContent = error ? error.message : 'Check your email for the sign-in link, then return to this page.';
  });
  $('#cmsSave')?.addEventListener('click', async () => {
    showStatus('Publishing…');
    const overrides = Object.fromEntries(values);
    const { error } = await supabase.from('storefront_content').update({ content: { overrides }, updated_by: session?.user?.id, updated_at: new Date().toISOString() }).eq('id', 'main').select('id').single();
    showStatus(error ? `Could not publish: ${error.message}` : 'Published. Visitors now see your changes.', !!error);
  });
  $('#cmsReload')?.addEventListener('click', async () => { try { await loadPublished(); showStatus('Published copy reloaded.'); } catch (error) { showStatus(error.message, true); } });
  $('#cmsFilter')?.addEventListener('input', renderFields);
  $('#cmsLoadDetails')?.addEventListener('click', () => {
    extraFields = [];
    for (const product of (window.hhProducts || [])) {
      window.hhProductDetail?.(product.id);
      extraFields.push(...collectFields().filter(item => item.key.includes('detail-')));
    }
    $('#productOverlay')?.classList.remove('open');
    renderFields(); showStatus('Product detail copy loaded. Search for a product name or label.');
  });
  $('#cmsLogout')?.addEventListener('click', async () => { await supabase.auth.signOut(); session = null; values.clear(); originals.clear(); updateAuthUI(); location.assign(location.origin); });
  document.querySelectorAll('[data-admin="content"]').forEach(button => button.addEventListener('click', () => { if (session) renderFields(); }));
  supabase.auth.onAuthStateChange((_event, currentSession) => {
    session = currentSession; updateAuthUI();
    if (isAdmin()) loadPublished().catch(error => showStatus(error.message, true));
  });
  supabase.auth.getSession().then(({ data }) => { session = data.session; updateAuthUI(); if (isAdmin()) loadPublished().catch(error => showStatus(error.message, true)); });
  // Published copy is loaded for visitors as well as administrators.
  loadPublished().catch(error => console.warn('Published copy could not be loaded:', error.message));
  // A storefront renderer can replace product/cart DOM after page load. Reapply saved copy.
  new MutationObserver(() => { clearTimeout(debounce); debounce = setTimeout(applyOverrides, 80); }).observe(document.body, { childList: true, subtree: true });
  applyOverrides();
})();

