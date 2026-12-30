import { translate, productCount, categoryLabel } from "./i18n.js";
import { normalizeJsonProduct, normalizeDatabaseProduct, availableQuantity, isNew, money, orderMessage } from "./catalog.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const previewCopy = new URLSearchParams(location.search).get("adminCopyPreview") === "1";
const oldLanguage = (() => { try { return localStorage.getItem("smushi-language"); } catch { return null; } })();
let locale = previewCopy ? "en" : (() => { try { return localStorage.getItem("smushi_lang") || oldLanguage || "en"; } catch { return "en"; } })();
if (!["en", "sw"].includes(locale)) locale = "en";
let theme = (() => { try { return localStorage.getItem("smushi-theme"); } catch { return null; } })();
if (!["light", "dark"].includes(theme)) theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
const t = (key, values) => translate(locale, key, values);
const state = { products: [], category:"", material:"", price:"", sort:"featured", query:"", room:"", arrivals:false,
  selected:null, cart:read("smushi_cart_v2", read("hh-cart", [])), policies:{}, copy:{}, loaded:false };
if (!Array.isArray(state.cart)) state.cart = [];
let toastTimer;

function applyLocale() {
  document.documentElement.lang = locale;
  $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-attr]").forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":");
      if (attr && key) el.setAttribute(attr, t(key));
    }
  });
  $$("[data-language]").forEach(el => { el.value = locale; });
  applyTheme();
  renderFilters();
  renderGrid();
  renderRelated();
  renderCart();
  if (state.selected && $("#productDialog").open) renderDetails(state.selected);
  if (!previewCopy && locale === "en") applyPublishedCopy();
}
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  $$("[data-theme-toggle]").forEach(el => {
    el.textContent = theme === "dark" ? "☀" : "☾";
    el.setAttribute("aria-label", t(theme === "dark" ? "light" : "dark"));
    el.setAttribute("title", t(theme === "dark" ? "light" : "dark"));
    el.setAttribute("aria-pressed", String(theme === "dark"));
  });
  $('meta[name="theme-color"]').content = theme === "dark" ? "#171b16" : "#f6f4ee";
}
function notify(key) {
  const el = $("#toast");
  el.textContent = t(key); el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}
function titleOf(p) { return locale === "sw" && p.titleSw ? p.titleSw : p.title; }
function descriptionOf(p) { return locale === "sw" && p.descriptionSw ? p.descriptionSw : p.description; }
function label(value) { return categoryLabel(locale, value); }
function productById(id) { return state.products.find(p => p.id === id); }
function imageMarkup(p, className = "") {
  return p.imageUrl ? '<img class="' + className + '" src="' + escape(p.imageUrl) + '" alt="' + escape(p.alt || titleOf(p)) + '" loading="lazy">'
    : '<span class="image-placeholder ' + className + '">' + escape(t("noImage")) + '</span>';
}
function priceMarkup(p) {
  return (p.compareAtPriceTzs > p.priceTzs ? "<del>" + money(p.compareAtPriceTzs) + "</del>" : "") + money(p.priceTzs);
}
function availabilityLabel(p) {
  if (!availableQuantity(p)) return t("unavailable");
  if (p.availability === "made_to_order") return t("madeToOrder");
  return availableQuantity(p) <= 2 ? t("lowStock") : t("inStock");
}
function selectOptions(el, options, value) {
  el.replaceChildren(...options.map(([v, text]) => new Option(text, v)));
  el.value = value;
}
function renderFilters() {
  const categories = [...new Set(state.products.map(p => p.category).filter(Boolean))].sort();
  const materials = [...new Set(state.products.map(p => p.material).filter(Boolean))].sort();
  if (state.category && !categories.includes(state.category)) state.category = "";
  if (state.material && !materials.includes(state.material)) state.material = "";
  selectOptions($("#categoryFilter"), [["",t("allCategories")], ...categories.map(v => [v,label(v)])], state.category);
  selectOptions($("#materialFilter"), [["",t("allMaterials")], ...materials.map(v => [v,label(v)])], state.material);
  selectOptions($("#priceFilter"), [["",t("anyPrice")], ...[250000,500000,1000000].map(n => [String(n),t("underPrice",{price:money(n)})])], state.price);
  selectOptions($("#sortFilter"), [["featured",t("featured")],["low",t("priceLow")],["high",t("priceHigh")],["name",t("nameSort")]], state.sort);
  $$(".nav [data-filter]").forEach(btn => {
    const value = btn.dataset.filter;
    btn.disabled = value === "new" ? !state.products.some(p => isNew(p) && availableQuantity(p) > 0)
      : value !== "all" && !categories.includes(value);
    btn.setAttribute("aria-pressed", String(value === "new" ? state.arrivals : value === "all" ? !state.category && !state.arrivals : state.category === value));
  });
}
function filteredProducts() {
  const q = state.query.trim().toLocaleLowerCase();
  const list = state.products.filter(p =>
    (!q || [p.title,p.titleSw,p.category,label(p.category),p.material,label(p.material),p.colour].join(" ").toLocaleLowerCase().includes(q)) &&
    (!state.category || p.category === state.category) && (!state.material || p.material === state.material) &&
    (!state.price || p.priceTzs <= Number(state.price)) && (!state.room || p.rooms.includes(state.room)) &&
    (!state.arrivals || isNew(p)));
  if (state.sort === "low") list.sort((a,b) => a.priceTzs-b.priceTzs);
  else if (state.sort === "high") list.sort((a,b) => b.priceTzs-a.priceTzs);
  else if (state.sort === "name") list.sort((a,b) => titleOf(a).localeCompare(titleOf(b),locale));
  else list.sort((a,b) => Number(b.featured)-Number(a.featured));
  return list;
}
function card(p) {
  return '<button type="button" class="product-card" data-product="' + escape(p.id) + '">' +
    '<span class="product-image">' + imageMarkup(p) + '</span><span class="card-meta">' + escape(label(p.category)) +
    '</span><h3>' + escape(titleOf(p)) + '</h3><span class="price">' + priceMarkup(p) +
    '</span><span class="card-stock">' + escape(availabilityLabel(p)) + '</span></button>';
}
function renderGrid() {
  const list = filteredProducts();
  $("#productCount").textContent = productCount(locale, list.length);
  $("#products").innerHTML = list.length ? list.map(card).join("") :
    '<p class="empty">' + escape(t(state.products.length ? "noMatch" : "noProducts")) + '</p>';
}
function renderRelated() {
  const seen = new Set();
  const list = state.products.filter(p => { if (seen.has(p.productId)) return false; seen.add(p.productId); return true; }).slice(0,4);
  $("#discover").hidden = list.length < 2;
  $("#relatedProducts").innerHTML = list.map(card).join("");
}
function renderDetails(id) {
  const p = productById(id);
  if (!p) return;
  state.selected = id;
  const gallery = p.gallery?.length ? p.gallery : p.imageUrl ? [{url:p.imageUrl,type:"image",alt:p.alt}] : [];
  const media = m => m?.type === "video" ? '<video class="detail-image" controls playsinline preload="metadata" src="' + escape(m.url) + '"></video>'
    : m ? '<img class="detail-image" src="' + escape(m.url) + '" alt="' + escape(m.alt || p.alt || titleOf(p)) + '">'
    : '<span class="image-placeholder">' + escape(t("noImage")) + '</span>';
  $("#productBody").innerHTML = '<div id="detailMedia">' + media(gallery[0]) + '</div>' +
    (gallery.length > 1 ? '<div class="detail-thumbs">' + gallery.map((m,i) =>
      '<button type="button" data-media="' + i + '" aria-label="' + escape(t("gallery",{number:i+1})) + '">' +
      (m.type === "video" ? escape(t("video")) : '<img src="' + escape(m.url) + '" alt="">') + '</button>').join("") + '</div>' : "") +
    '<p class="eyebrow">' + escape(label(p.category)) + '</p><h3>' + escape(titleOf(p)) + '</h3>' +
    '<p class="price">' + priceMarkup(p) + '</p><p>' + escape(availabilityLabel(p)) + '</p>' +
    (p.colour ? '<p>' + escape(t("selectedColour")) + ': ' + escape(label(p.colour)) + '</p>' : "") +
    '<button type="button" class="button full" data-add="' + escape(p.id) + '"' + (!availableQuantity(p) ? " disabled" : "") + '>' + escape(t("add")) + '</button>' +
    '<div id="bagFeedback" class="feedback" role="status" hidden><strong>' + escape(t("added")) +
    '</strong><button type="button" class="text-button" data-view-bag>' + escape(t("viewBag")) + '</button></div>' +
    (descriptionOf(p) ? '<p class="description">' + escape(descriptionOf(p)) + '</p>' : "") +
    '<h3>' + escape(t("productDetails")) + '</h3>' +
    [[ "dimensions",p.dimensions ],["weight",p.weight],["material",p.material],["assembly",p.assembly],["care",p.care]]
      .filter(([,v]) => v).map(([key,v]) => '<p><b>' + escape(t(key)) + ':</b> ' + escape(key === "material" ? label(v) : v) + '</p>').join("") +
    '<p class="notice">' + escape(t("confirmDelivery")) + '</p>';
  $$("[data-media]").forEach(btn => { btn.onclick = () => { $("#detailMedia").innerHTML = media(gallery[Number(btn.dataset.media)]); }; });
  $("#productBody [data-add]").onclick = () => {
    if (!addToCart(id)) return;
    $("#bagFeedback").hidden = false;
    $("#bagFeedback [data-view-bag]").onclick = openCart;
  };
}
function openDetails(id) {
  if (!productById(id)) return;
  renderDetails(id);
  if (!$("#productDialog").open) $("#productDialog").showModal();
}
function saveCart() { write("smushi_cart_v2", state.cart); }
function addToCart(id) {
  const p = productById(id);
  if (!p || !availableQuantity(p)) { notify("unavailable"); return false; }
  const item = state.cart.find(x => x.id === id);
  if (item && item.qty >= availableQuantity(p)) { notify("stockLimit"); return false; }
  if (item) item.qty++; else state.cart.push({id,qty:1});
  saveCart(); renderCart(); return true;
}
function cartItems() {
  return state.cart.map(item => ({product:productById(item.id),quantity:Number(item.qty)}))
    .filter(x => x.product && Number.isSafeInteger(x.quantity) && x.quantity > 0);
}
function updateQuantity(id, delta) {
  const item = state.cart.find(x => x.id === id), p = productById(id);
  if (!item || !p) return;
  const next = item.qty + delta;
  if (next <= 0) state.cart = state.cart.filter(x => x.id !== id);
  else if (next <= availableQuantity(p)) item.qty = next;
  else { notify("stockLimit"); return; }
  saveCart(); renderCart();
}
function renderCart() {
  const items = cartItems();
  $("#cartCount").textContent = items.reduce((n,x) => n+x.quantity,0);
  const body = $("#cartBody");
  if (!items.length) {
    body.innerHTML = '<p class="empty">' + escape(t("bagEmpty")) + '</p><button class="button" data-close>' + escape(t("continueShopping")) + '</button>';
    return;
  }
  const total = items.reduce((n,x) => n+x.product.priceTzs*x.quantity,0);
  body.innerHTML = items.map(({product:p,quantity:q}) =>
    '<div class="cart-line">' + imageMarkup(p) + '<div><h3>' + escape(titleOf(p)) + '</h3><p>' + money(p.priceTzs) +
    '</p><div class="quantity"><button data-qty="' + escape(p.id) + '" data-delta="-1" aria-label="' + escape(t("decrease")) + '">−</button>' +
    q + '<button data-qty="' + escape(p.id) + '" data-delta="1" aria-label="' + escape(t("increase")) + '">+</button>' +
    '<button data-remove="' + escape(p.id) + '">' + escape(t("remove")) + '</button></div></div></div>').join("") +
    '<div class="cart-total"><span>' + escape(t("subtotal")) + '</span><b>' + money(total) + '</b></div>' +
    '<div class="cart-total"><span>' + escape(t("delivery")) + '</span><span>' + escape(t("confirmWhatsApp")) + '</span></div>' +
    '<button class="button full" data-checkout>' + escape(t("request")) + '</button><p class="notice">' + escape(t("noPayment")) + '</p>';
}
function openCart() {
  if ($("#productDialog").open) $("#productDialog").close();
  renderCart();
  if (!$("#cartDialog").open) $("#cartDialog").showModal();
}
function checkout() {
  $("#cartBody").innerHTML = '<p class="notice">' + escape(t("requestIntro")) + '</p><form class="checkout" id="orderForm">' +
    [["name","fullName","name"],["phone","phone","tel"],["location","location","street-address"]].map(([name,key,auto]) =>
      '<label>' + escape(t(key)) + '<input required name="' + name + '" autocomplete="' + auto + '"' + (name === "phone" ? ' type="tel"' : "") + '></label>').join("") +
    '<button class="button">' + escape(t("continue")) + '</button></form><button class="text-button" data-back-cart>' + escape(t("backBag")) + '</button>';
  $("#orderForm").onsubmit = e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const message = orderMessage(cartItems(), {name:data.get("name"),phone:data.get("phone"),location:data.get("location")}, location.origin, locale);
    const url = "https://wa.me/255794214118?text=" + encodeURIComponent(message);
    $("#cartBody").innerHTML = '<p class="notice">' + escape(t("noCharge")) + '</p><h3>' + escape(t("requestReady")) +
      '</h3><a class="button full" target="_blank" rel="noopener" href="' + escape(url) + '">' + escape(t("sendWhatsApp")) +
      '</a><p>' + escape(t("bagKept")) + '</p><button class="text-button" data-back-cart>' + escape(t("backBag")) + '</button>';
  };
}
function resetFilters() {
  Object.assign(state,{category:"",material:"",price:"",query:"",room:"",arrivals:false});
  $("#search").value = "";
}
function showCollection() { $("#collection").scrollIntoView({behavior:"smooth"}); }
function showPolicy(kind) {
  const titles = {privacy:"policyPrivacy",terms:"policyTerms",delivery:"policyDelivery",care:"policyCare"};
  $("#policyTitle").textContent = t(titles[kind]);
  const policy = state.policies[kind];
  const value = typeof policy === "string" ? policy : policy?.[locale] || policy?.en;
  $("#policyBody").textContent = value || (kind === "care" ? t("careInfo") : t("policyContact"));
  $("#policyDialog").showModal();
}
function applyPublishedCopy() {
  for (const [key,value] of Object.entries(state.copy)) {
    if (typeof value !== "string" || value.includes("\${")) continue;
    const split = key.lastIndexOf("::");
    if (split < 0) continue;
    const selector = key.slice(0,split).trim(), prop = key.slice(split+2);
    let elements;
    try { elements = $$(selector); } catch { continue; }
    for (const el of elements) {
      if (!el.matches("[data-i18n]") || el.dataset.i18n === "brand" || el.children.length) continue;
      if (prop === "text") el.textContent = value;
    }
  }
}
const endpoint = "https://bnjjueupuvhaspvbzhzi.supabase.co";
const publishable = "sb_publishable_I_jEuoKus9_bsbfGAwhORQ_tyWutMpN";
async function getPublic(table, params) {
  const url = new URL("/rest/v1/" + table, endpoint);
  for (const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
  const response = await fetch(url,{headers:{apikey:publishable}});
  if (!response.ok) throw new Error("Catalogue request failed");
  return response.json();
}
function assetUrl(asset) {
  if (asset?.source_url) return asset.source_url;
  if (!asset?.bucket_id || !asset.object_path) return "";
  return endpoint + "/storage/v1/object/public/" + encodeURIComponent(asset.bucket_id) + "/" +
    asset.object_path.split("/").map(encodeURIComponent).join("/");
}
async function loadDatabase() {
  const select = "id,name,name_sw,description,description_sw,category,rooms,created_at,material,dimensions,weight,care_instructions,assembly_instructions,image_urls,is_featured,product_variants(id,sku,color,price_minor,compare_at_minor,currency_code,stock_on_hand,stock_reserved,lead_time,image_url,is_active),product_media(position,alt_text,media_assets(source_url,bucket_id,object_path,media_type))";
  const rows = await getPublic("products",{select,is_published:"eq.true",archived_at:"is.null",order:"name.asc"});
  return rows.flatMap(p => {
    const media = (p.product_media || []).sort((a,b) => a.position-b.position).map(link => ({
      url:assetUrl(link.media_assets),type:link.media_assets?.media_type || "image",alt:link.alt_text || p.name
    }));
    return (p.product_variants || []).filter(v => v.is_active).map(v => normalizeDatabaseProduct(p,v,media)).filter(Boolean);
  });
}
async function loadJson() {
  const response = await fetch("/data/products.json");
  if (!response.ok) throw new Error("Local catalogue unavailable");
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Local catalogue must be an array");
  const ids = new Set();
  return rows.map(normalizeJsonProduct).filter(p => { if (ids.has(p.id)) return false; ids.add(p.id); return true; });
}
async function loadCopyAndPolicies() {
  const tasks = await Promise.allSettled([
    fetch("/data/policies.json").then(r => r.ok ? r.json() : {}),
    getPublic("storefront_content",{select:"content",id:"eq.main"})
  ]);
  if (tasks[0].status === "fulfilled") state.policies = tasks[0].value || {};
  if (tasks[1].status === "fulfilled" && !previewCopy) state.copy = tasks[1].value[0]?.content?.overrides || {};
  if (locale === "en" && !previewCopy) applyPublishedCopy();
}
async function loadCatalogue() {
  $("#catalogStatus").textContent = t("loading");
  const result = await Promise.allSettled([loadDatabase(),loadJson()]);
  state.products = result.flatMap(r => r.status === "fulfilled" ? r.value : []);
  state.loaded = true;
  // Keep saved entries until the catalogue has loaded successfully.
  if (result.every(r => r.status === "rejected")) {
    $("#catalogStatus").innerHTML = '<span>' + escape(t("loadError")) + '</span> <button class="text-button" data-retry>' + escape(t("retry")) + '</button>';
  } else {
    $("#catalogStatus").textContent = result[0].status === "rejected" ? t("loadError") : "";
  }
  window.hhProducts = state.products.map(p => ({...p,name:titleOf(p)}));
  window.hhProductDetail = openDetails;
  applyLocale();
}
document.addEventListener("click", e => {
  const el = e.target.closest("button,a");
  if (!el) return;
  if (el.matches("[data-theme-toggle]")) {
    theme = theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("smushi-theme",theme); } catch {}
    applyTheme();
  } else if (el.matches("[data-filter]")) {
    resetFilters();
    if (el.dataset.filter === "new") state.arrivals = true;
    else if (el.dataset.filter !== "all") state.category = el.dataset.filter;
    renderFilters(); renderGrid(); showCollection();
  } else if (el.matches("[data-room]")) {
    resetFilters(); state.room = el.dataset.room; renderFilters(); renderGrid(); showCollection();
  } else if (el.matches("[data-scroll]")) {
    document.getElementById(el.dataset.scroll)?.scrollIntoView({behavior:"smooth"});
  } else if (el.matches("#viewAll,[data-footer-new]")) {
    resetFilters(); if (el.matches("[data-footer-new]")) { state.arrivals = true; showCollection(); }
    renderFilters(); renderGrid();
  } else if (el.matches("[data-product]")) openDetails(el.dataset.product);
  else if (el.matches("#cartBtn,[data-view-bag]")) openCart();
  else if (el.matches("[data-close]")) el.closest("dialog")?.close();
  else if (el.matches("[data-qty]")) updateQuantity(el.dataset.qty,Number(el.dataset.delta));
  else if (el.matches("[data-remove]")) { state.cart = state.cart.filter(x => x.id !== el.dataset.remove); saveCart(); renderCart(); }
  else if (el.matches("[data-checkout]")) checkout();
  else if (el.matches("[data-back-cart]")) renderCart();
  else if (el.matches("[data-policy]")) showPolicy(el.dataset.policy);
  else if (el.matches("[data-retry]")) loadCatalogue();
});
$$("[data-language]").forEach(el => el.addEventListener("change", () => {
  locale = el.value;
  if (!previewCopy) { try { localStorage.setItem("smushi_lang",locale); } catch {} }
  window.hhProducts = state.products.map(p => ({...p,name:titleOf(p)}));
  applyLocale();
}));
$("#search").addEventListener("input",e => { state.query = e.target.value; renderGrid(); });
for (const [id,key] of [["categoryFilter","category"],["materialFilter","material"],["priceFilter","price"],["sortFilter","sort"]]) {
  $("#" + id).addEventListener("change",e => { state[key] = e.target.value; renderFilters(); renderGrid(); });
}
$$("dialog").forEach(dialog => dialog.addEventListener("click",e => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
}));
applyLocale();
loadCatalogue();
loadCopyAndPolicies();
