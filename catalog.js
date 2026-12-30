// One storefront model for Supabase variants and optional local JSON entries.
export function titleCase(value) {
  return String(value || "").trim().replace(/\S+/g, word =>
    word === word.toUpperCase() && word.length > 1 ? word :
      word.charAt(0).toLocaleUpperCase() + word.slice(1));
}
export function validImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  return /^https:\/\//i.test(url) || /^\/assets\/(?!\/)/.test(url) ? url : "";
}
function wholePrice(value) {
  return Number.isSafeInteger(value) && value >= 0;
}
export function normalizeJsonProduct(input) {
  if (!input || typeof input !== "object") throw new Error("Product must be an object.");
  const id = String(input.id ?? "").trim();
  const title = titleCase(input.title);
  const category = String(input.category || "").trim();
  if (!id || !title || !category || !wholePrice(input.priceTzs)) {
    throw new Error("Product requires id, title, category and a whole, nonnegative priceTzs.");
  }
  if (!["in_stock", "made_to_order"].includes(input.availability)) {
    throw new Error("Availability must be in_stock or made_to_order.");
  }
  if (input.stockQuantity != null && (!Number.isSafeInteger(input.stockQuantity) || input.stockQuantity < 0)) {
    throw new Error("stockQuantity must be a nonnegative whole number.");
  }
  const compare = wholePrice(input.compareAtPriceTzs) && input.compareAtPriceTzs > input.priceTzs
    ? input.compareAtPriceTzs : null;
  return {
    id: "json:" + id, productId: "json:" + id, title, titleSw: titleCase(input.titleSw),
    category, material: String(input.material || ""), priceTzs: input.priceTzs,
    compareAtPriceTzs: compare, availability: input.availability,
    stockQuantity: input.stockQuantity ?? 1, reserved: 0,
    imageUrl: validImage(input.imageUrl), alt: String(input.alt || title),
    description: String(input.description || ""), descriptionSw: String(input.descriptionSw || ""),
    colour: String(input.colour || ""), rooms: Array.isArray(input.rooms) ? input.rooms.filter(x => typeof x === "string") : [],
    createdAt: input.createdAt || "", featured: !!input.featured, gallery: []
  };
}
export function normalizeDatabaseProduct(product, variant, media = []) {
  const price = Number(variant.price_minor);
  if (!variant.id || !product.name || variant.currency_code !== "TZS" || !wholePrice(price)) return null;
  const compare = Number(variant.compare_at_minor);
  const stock = Math.max(0, Number(variant.stock_on_hand) || 0);
  const reserved = Math.max(0, Number(variant.stock_reserved) || 0);
  const made = /made[\s-]+to[\s-]+order/i.test(variant.lead_time || "");
  const gallery = media.filter(m => validImage(m.url));
  const image = validImage(variant.image_url) || gallery.find(m => m.type !== "video")?.url || validImage(product.image_urls?.[0]);
  return {
    id: variant.id, productId: product.id, title: titleCase(product.name), titleSw: titleCase(product.name_sw),
    category: product.category || "", material: product.material || "", priceTzs: price,
    compareAtPriceTzs: wholePrice(compare) && compare > price ? compare : null,
    availability: made ? "made_to_order" : "in_stock", stockQuantity: stock, reserved,
    imageUrl: image || "", alt: product.name || "", description: product.description || "",
    descriptionSw: product.description_sw || "", colour: variant.color || "",
    rooms: Array.isArray(product.rooms) ? product.rooms : [], createdAt: product.created_at || "",
    featured: !!product.is_featured, gallery, dimensions: product.dimensions || "",
    weight: product.weight || "", assembly: product.assembly_instructions || "", care: product.care_instructions || ""
  };
}
export function availableQuantity(product) {
  if (product.availability === "made_to_order") return 99;
  return Math.max(0, (product.stockQuantity || 0) - (product.reserved || 0));
}
export function isNew(product, now = Date.now()) {
  const age = now - Date.parse(product.createdAt);
  return Number.isFinite(age) && age >= 0 && age < 30 * 86400000;
}
export function money(value) {
  return "TZS " + new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 0 }).format(value);
}
export function orderMessage(items, customer, origin, locale = "en") {
  const sw = locale === "sw";
  const lines = items.map(({ product: p, quantity }) => {
    const title = sw && p.titleSw ? p.titleSw : p.title;
    const photo = p.imageUrl ? new URL(p.imageUrl, origin).href : "";
    return "• " + title + (p.colour ? " | " + (sw ? "Rangi" : "Colour") + ": " + p.colour : "") +
      " | " + quantity + " × " + money(p.priceTzs) + (photo ? "\n" + (sw ? "Picha" : "Photo") + ": " + photo : "");
  }).join("\n");
  const total = items.reduce((sum, x) => sum + x.product.priceTzs * x.quantity, 0);
  return (sw ? "Habari S.mushi Furniture.tz, naomba kuagiza:\n\n" : "Hello S.mushi Furniture.tz, I would like to order:\n\n") +
    lines + "\n\n" + (sw ? "Jumla ndogo" : "Subtotal") + ": " + money(total) + "\n" +
    (sw ? "Jina" : "Name") + ": " + customer.name + "\n" +
    (sw ? "Simu" : "Phone") + ": " + customer.phone + "\n" +
    (sw ? "Eneo" : "Location") + ": " + customer.location + "\n\n" +
    (sw ? "Tafadhali thibitisha upatikanaji na gharama za usafirishaji." : "Please confirm availability and delivery costs.");
}
