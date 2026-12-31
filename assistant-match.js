// Local catalogue matching. No customer messages are sent to a server.
const groups = [
  ["sofa","sofas","couch","couches","settee","sofa","masofa"],
  ["chair","chairs","seat","seats","kiti","viti","mwenyekiti"],
  ["table","tables","desk","desks","meza"],
  ["bed","beds","bedframe","kitanda","vitanda"],
  ["lamp","lamps","light","lights","lighting","taa"],
  ["rug","rugs","carpet","carpets","zulia","mazulia"],
  ["curtain","curtains","pazia","mapazia"],
  ["stool","stools","kigoda","vigoda"],
  ["shelf","shelves","shelving","rafu"],
  ["wardrobe","wardrobes","kabati","makabati"],
  ["wood","wooden","mbao"], ["metal","chuma"], ["leather","ngozi"],
  ["white","nyeupe"], ["black","nyeusi"], ["brown","kahawia"], ["blue","bluu"],
  ["green","kijani"], ["red","nyekundu"], ["grey","gray","kijivu"],
  ["living","lounge","sebule"], ["dining","chakula"], ["bedroom","chumba"], ["office","ofisi"]
];
const stop = new Set("a an the i am is are do you have me for to in with and please show find want need looking under below budget price best some furniture bidhaa na ya za wa ni naomba nataka bei chini tafadhali".split(" "));
function words(s) {
  return String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .match(/[\p{L}]+/gu)?.filter(w => w.length > 1 && !stop.has(w)) || [];
}
function canonical(w) { return groups.findIndex(g => g.includes(w)); }
export function budgetOf(s) {
  const m = String(s).toLowerCase().match(/(?:under|below|less than|up to|budget|chini ya|hadi|bajeti)\s*(?:tzs|tsh|sh)?\s*([\d,]+(?:\.\d+)?)\s*(million|milioni|m\b|k\b|elfu|thousand)?/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g,""));
  const multiplier = /^(million|milioni|m)$/.test(m[2] || "") ? 1000000 : /^(k|elfu|thousand)$/.test(m[2] || "") ? 1000 : 1;
  return Number.isFinite(n) ? n * multiplier : null;
}
export function rankProducts(query, products) {
  const terms = [...new Set(words(query))];
  const budget = budgetOf(query);
  return products.map(p => {
    const title = words([p.title,p.titleSw,p.category,p.material,p.colour,...(p.rooms || [])].join(" "));
    const detail = words([p.description,p.descriptionSw].join(" "));
    let score = 0;
    for (const term of terms) {
      const group = canonical(term);
      const matches = w => w === term || (group >= 0 && canonical(w) === group);
      if (title.some(matches)) score += 3;
      else if (detail.some(matches)) score += 1;
    }
    return {p,score};
  }).filter(({p,score}) => (budget == null || p.priceTzs <= budget) && (score > 0 || budget != null))
    .sort((a,b) => b.score-a.score || a.p.priceTzs-b.p.priceTzs).slice(0,5).map(x => x.p);
}
