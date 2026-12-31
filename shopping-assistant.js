import {rankProducts, budgetOf} from "./assistant-match.js";
import {availableQuantity, money} from "./catalog.js";

const copy = {
  en: {
    launcher:"Ask S.mushi", title:"Shopping assistant", close:"Close assistant",
    welcome:"Welcome to S.mushi Furniture.tz! Tell me what furniture you need, your room or your budget.",
    placeholder:"Ask about furniture…", send:"Send", find:"Find a sofa", budget:"Shop by budget",
    delivery:"Delivery", contact:"WhatsApp", showroom:"Showroom",
    budgetPrompt:"What is your budget in TZS? For example, under 300,000.",
    deliveryAnswer:"Delivery costs and timing depend on your location and order. Please ask us on WhatsApp for a quote.",
    showroomAnswer:"Visit our Dar es Salaam showroom · Agrey St & Sikukuu St, Kariakoo.",
    contactAnswer:"You can speak directly with our team on WhatsApp.",
    noMatch:"I couldn't find a close match in the current catalogue. Try a product type, colour or budget, or contact us on WhatsApp.",
    results:"Here are some matching products from our catalogue.", popular:"Here are some available pieces to explore.",
    made:"Made to order", view:"View product", whatsapp:"Open WhatsApp",
    ai:"Enable on-device AI matching",
    notice:"Optional AI matching downloads a large model (potentially over 100 MB). Use Wi-Fi if possible. Your searches stay on this device.",
    enable:"Download and enable", cancel:"Cancel", loading:"Preparing AI matching…",
    ready:"AI matching selected. Your first product search downloads the model.", failed:"AI matching is unavailable on this device. Standard search still works."
  },
  sw: {
    launcher:"Uliza S.mushi", title:"Msaidizi wa manunuzi", close:"Funga msaidizi",
    welcome:"Karibu S.mushi Furniture.tz! Niambie unahitaji samani gani, chumba au bajeti yako.",
    placeholder:"Uliza kuhusu samani…", send:"Tuma", find:"Tafuta sofa", budget:"Nunua kwa bajeti",
    delivery:"Usafirishaji", contact:"WhatsApp", showroom:"Onyesho",
    budgetPrompt:"Bajeti yako ni kiasi gani kwa TZS? Mfano, chini ya 300,000.",
    deliveryAnswer:"Gharama na muda wa usafirishaji hutegemea eneo na oda yako. Tuulize kupitia WhatsApp kupata makadirio.",
    showroomAnswer:"Tembelea showroom yetu Dar es Salaam · Agrey St & Sikukuu St, Kariakoo.",
    contactAnswer:"Unaweza kuzungumza na timu yetu kupitia WhatsApp.",
    noMatch:"Sijapata bidhaa inayolingana kwenye orodha ya sasa. Jaribu aina ya bidhaa, rangi au bajeti, au tuwasiliane WhatsApp.",
    results:"Hizi ni baadhi ya bidhaa zinazolingana na ombi lako.", popular:"Hizi ni baadhi ya bidhaa zinazopatikana.",
    made:"Hutengenezwa kwa oda", view:"Tazama bidhaa", whatsapp:"Fungua WhatsApp",
    ai:"Washa utafutaji wa AI kwenye kifaa",
    notice:"AI ya hiari hupakua modeli kubwa (inaweza kuzidi MB 100). Tumia Wi-Fi ikiwezekana. Utafutaji unabaki kwenye kifaa chako.",
    enable:"Pakua na uwashe", cancel:"Ghairi", loading:"Inaandaa AI…",
    ready:"AI imechaguliwa. Utafutaji wa kwanza utapakua modeli.", failed:"AI haipatikani kwenye kifaa hiki. Utafutaji wa kawaida unaendelea."
  }
};
const lang = () => document.documentElement.lang === "sw" ? "sw" : "en";
const c = () => copy[lang()];
function element(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
const root = element("div","sm-assistant");
const launcher = element("button","sm-launch");
launcher.type = "button";
launcher.setAttribute("aria-expanded","false");
launcher.setAttribute("aria-controls","sm-assistant-panel");
const panel = element("section","sm-panel");
panel.id = "sm-assistant-panel";
panel.hidden = true;
panel.setAttribute("aria-label",c().title);
const head = element("div","sm-head");
const heading = element("strong");
const close = element("button","sm-close","×");
close.type = "button";
head.append(heading,close);
const log = element("div","sm-log");
log.setAttribute("role","log");
log.setAttribute("aria-live","polite");
const quick = element("div","sm-quick");
const form = element("form","sm-form");
const input = element("input");
input.type = "text";
input.maxLength = 300;
input.autocomplete = "off";
const send = element("button","sm-send");
send.type = "submit";
form.append(input,send);
const aiArea = element("div","sm-ai");
panel.append(head,log,quick,form,aiArea);
root.append(panel,launcher);
document.body.append(root);
let opened = false, greeted = false, awaitingBudget = false, worker = null, aiEnabled = false, pending = null, sequence = 0;
let lastQuery = "";
function bubble(text, user=false) {
  const n = element("div",user ? "sm-bubble sm-user" : "sm-bubble",text);
  log.append(n); log.scrollTop = log.scrollHeight;
  return n;
}
function button(label, action) {
  const b = element("button","sm-chip",label);
  b.type = "button"; b.addEventListener("click",action); return b;
}
function whatsapp() {
  const a = element("a","sm-chip",c().whatsapp);
  a.href = "https://wa.me/255794214118";
  a.target = "_blank"; a.rel = "noopener";
  return a;
}
function renderControls() {
  launcher.textContent = "✨ " + c().launcher;
  heading.textContent = c().title;
  close.setAttribute("aria-label",c().close);
  panel.setAttribute("aria-label",c().title);
  input.placeholder = c().placeholder;
  input.setAttribute("aria-label",c().placeholder);
  send.textContent = c().send;
  quick.replaceChildren(
    button(c().find,()=>ask(lang()==="sw" ? "sofa" : "sofa")),
    button(c().budget,()=>{ awaitingBudget=true; bubble(c().budgetPrompt); input.focus(); }),
    button(c().delivery,()=>bubble(c().deliveryAnswer)),
    button(c().showroom,()=>bubble(c().showroomAnswer)),
    whatsapp()
  );
  aiArea.replaceChildren();
  if (aiEnabled) aiArea.append(element("small","",c().ready));
  else aiArea.append(button(c().ai,()=>{
    aiArea.replaceChildren(element("small","",c().notice),
      button(c().enable,enableAI),button(c().cancel,renderControls));
  }));
}
function open() {
  opened=true; panel.hidden=false; launcher.setAttribute("aria-expanded","true");
  if (!greeted) { bubble(c().welcome); greeted=true; }
  input.focus();
}
function shut() { opened=false; panel.hidden=true; launcher.setAttribute("aria-expanded","false"); launcher.focus(); }
launcher.addEventListener("click",()=>opened ? shut() : open());
close.addEventListener("click",shut);
root.addEventListener("keydown",e=>{if(e.key==="Escape" && opened) shut();});
function products() {
  return (Array.isArray(window.hhProducts) ? window.hhProducts : []).filter(p=>availableQuantity(p)>0);
}
function showProducts(items, generic=false) {
  if (!items.length) { bubble(c().noMatch).append(document.createElement("br"),whatsapp()); return; }
  bubble(generic ? c().popular : c().results);
  const box = element("div","sm-products");
  for (const p of items.slice(0,5)) {
    const b = element("button","sm-product"); b.type="button";
    if (p.imageUrl) {const img=element("img"); img.src=p.imageUrl; img.alt=""; img.loading="lazy"; b.append(img);}
    const desc=element("span");
    desc.append(element("b","",lang()==="sw" && p.titleSw ? p.titleSw : p.title),
      element("small","",money(p.priceTzs) + (p.availability==="made_to_order" ? " · " + c().made : "")),
      element("small","",c().view));
    b.append(desc);
    b.addEventListener("click",()=>{shut(); window.hhProductDetail?.(p.id);});
    box.append(b);
  }
  log.append(box); log.scrollTop=log.scrollHeight;
}
function enableAI() {
  if (!("Worker" in window)) { renderControls(); bubble(c().failed); return; }
  try {
    worker = new Worker(new URL("./assistant-ai-worker.js",import.meta.url),{type:"module"});
    worker.onmessage=({data})=>{
      if (!pending || data.id!==pending.id) return;
      clearTimeout(pending.timer); const done=pending; pending=null;
      if (data.error) {disableAI(); done.reject();} else {aiEnabled=true; renderControls(); done.resolve(data.scores);}
    };
    worker.onerror=()=>{const done=pending; if(done) clearTimeout(done.timer); pending=null; disableAI(); done?.reject();};
    aiEnabled=true; renderControls(); bubble(c().ready);
  } catch {disableAI(); bubble(c().failed);}
}
function disableAI() { worker?.terminate(); worker=null; aiEnabled=false; renderControls(); }
function semantic(query,items) {
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    const timer=setTimeout(()=>{pending=null; disableAI(); reject();},180000);
    pending={id,timer,resolve,reject};
    worker.postMessage({id,query,items:items.map(p=>({id:p.id,text:[p.title,p.titleSw,p.category,p.material,p.colour,...(p.rooms||[])].filter(Boolean).join(". ")}))});
  });
}
let busy=false;
async function ask(raw) {
  const query=String(raw||"").trim().slice(0,300);
  if (!query || busy) return;
  bubble(query,true);
  const q=query.toLowerCase();
  if (/delivery|deliver|shipping|usafirish/.test(q)) {bubble(c().deliveryAnswer);return;}
  if (/showroom|address|location|anwani|mnakopatikana/.test(q)) {bubble(c().showroomAnswer);return;}
  if (/whatsapp|contact|phone|simu|wasiliana/.test(q)) {bubble(c().contactAnswer).append(document.createElement("br"),whatsapp());return;}
  if (/^(hello|hi|hey|habari|hujambo|karibu)[! .]*$/.test(q)) {bubble(c().welcome);return;}
  if (awaitingBudget && /^[\d,.\s]+$/.test(q)) {awaitingBudget=false; lastQuery=""; showProducts(products().filter(p=>p.priceTzs<=Number(q.replace(/,/g,""))).sort((a,b)=>a.priceTzs-b.priceTzs),true);return;}
  awaitingBudget=false;
  const limit=budgetOf(query);
  const search=limit!==null && lastQuery && !rankProducts(query,products()).length ? lastQuery+" "+query : query;
  const available=products();
  const matches=rankProducts(search,available);
  if (limit===null) lastQuery=query;
  if (aiEnabled && worker && available.length) {
    busy=true; send.disabled=true;
    const status=bubble(c().loading);
    try {
      const candidates=limit===null ? available : available.filter(p=>p.priceTzs<=limit);
      const scores=await semantic(search,candidates);
      const byId=new Map(candidates.map(p=>[p.id,p]));
      const semanticMatches=scores.filter(x=>x.score>=0.43).map(x=>byId.get(x.id)).filter(Boolean);
      status.remove(); showProducts(matches.length ? matches : semanticMatches);
    } catch {status.remove(); bubble(c().failed); showProducts(matches);}
    finally {busy=false;send.disabled=false;}
  } else showProducts(matches);
}
form.addEventListener("submit",e=>{e.preventDefault();const q=input.value;input.value="";void ask(q);});
new MutationObserver(renderControls).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
renderControls();
