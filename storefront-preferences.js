(() => {
  const pairs = [
    ['Explore the collection','Chunguza bidhaa'],['You may also like','Unaweza pia kupenda'],
    ['About S.MUSHI','Kuhusu S.MUSHI'],['Furniture for your space','Samani kwa nafasi yako'],
    ['Discover furniture and home details for your living room, dining room, bedroom and office. Explore the collection or talk to us about what you need.','Gundua samani na mapambo ya sebule, chumba cha chakula, chumba cha kulala na ofisi. Chunguza bidhaa au zungumza nasi kuhusu unachohitaji.'],
    ['S.MUSHI service','Huduma za S.MUSHI'],['Why choose S.MUSHI?','Kwa nini uchague S.MUSHI?'],
    ['Delivery support','Msaada wa usafirishaji'],['Confirm delivery before ordering','Thibitisha usafirishaji kabla ya kuagiza'],
    ['Browse by room and category','Chunguza kwa chumba na kundi'],['WhatsApp ordering','Kuagiza kwa WhatsApp'],
    ['Send your request directly','Tuma ombi lako moja kwa moja'],['Customer support','Msaada kwa wateja'],
    ['Ask us about products and orders','Tuulize kuhusu bidhaa na oda'],['Customer help','Msaada kwa wateja'],
    ['Need help choosing?','Unahitaji msaada kuchagua?'],['Tell us about your space and we’ll help you find the right furniture.','Tuambie kuhusu nafasi yako nasi tutakusaidia kupata samani zinazofaa.'],
    ['Chat on WhatsApp ↗','Zungumza nasi kwa WhatsApp ↗'],['Quality furniture for homes and offices.','Samani bora kwa nyumba na ofisi.'],
    ['Shop','Nunua'],['About us','Kuhusu sisi'],['Contact us','Wasiliana nasi'],
    ['✨ Welcome to S.mushi Furniture.tz ✨ Where comfort meets timeless design.','✨ Karibu S.mushi Furniture.tz ✨ Ambapo starehe hukutana na muundo wa kudumu.'],
    ['Furniture that defines your space','Samani zinazoipa nafasi yako utambulisho'],
    ['Search furniture & homewares','Tafuta samani na vifaa vya nyumbani'],
    ['Search products','Tafuta bidhaa'],['Order help','Msaada wa oda'],['ORDER HELP','MSAADA WA ODA'],
    ['Open shopping bag','Fungua kikapu'],['BAG (','KIKAPU ('],['Main navigation','Menyu kuu'],
    ['Shop all','Nunua vyote'],['Furniture','Samani'],['Lighting','Mwangaza'],['Textiles','Vitambaa'],['Décor','Mapambo'],['New arrivals','Bidhaa mpya'],
    ['A slower kind of home','Nyumbani penye utulivu'],['Make room','Tenga nafasi'],['for living.','kwa maisha.'],
    ['Considered pieces, honest materials, and the little details that make a house feel like yours.','Samani zilizochaguliwa kwa makini, vifaa bora na maelezo madogo yanayofanya nyumba ihisi kuwa yako.'],
    ['Shop furniture','Nunua samani'],['Explore by room','Chunguza kwa chumba'],['Find your feeling','Pata unachopenda'],['Shop by room','Nunua kwa chumba'],
    ['Pieces for every corner of home','Samani kwa kila kona ya nyumba'],['Living','Sebule'],['Dining','Chumba cha chakula'],['Bedroom','Chumba cha kulala'],['Finishing touches','Mapambo ya mwisho'],
    ['Living room','Sebule'],['Dining room','Chumba cha chakula'],['Home details','Mapambo ya nyumbani'],
    ['Made for everyday','Kwa matumizi ya kila siku'],['Considered essentials','Bidhaa zilizochaguliwa'],['Well-made pieces to keep, and keep close.','Samani bora za kudumu na kupendwa.'],
    ['VIEW ALL','ANGALIA ZOTE'],['All categories','Makundi yote'],['All materials','Vifaa vyote'],['Any price','Bei yoyote'],
    ['Under TZS 250,000','Chini ya TZS 250,000'],['Under TZS 500,000','Chini ya TZS 500,000'],['Under TZS 1,000,000','Chini ya TZS 1,000,000'],
    ['Chini ya TZS 250,000','Chini ya TZS 250,000'],['Chini ya TZS 500,000','Chini ya TZS 500,000'],['Chini ya TZS 1,000,000','Chini ya TZS 1,000,000'],
    ['Featured','Zilizoangaziwa'],['Price: low to high','Bei: ndogo hadi kubwa'],['Price: high to low','Bei: kubwa hadi ndogo'],['Name','Jina'],
    ['Filter by category','Chuja kwa kundi'],['Filter by material','Chuja kwa kifaa'],['Filter by price','Chuja kwa bei'],['Sort products','Panga bidhaa'],
    ['Made with intention','Zimetengenezwa kwa makini'],['Good things take','Vitu bora huhitaji'],['good materials.','vifaa bora.'],
    ['We work with small workshops and responsible makers to find the grain, weave, and finish that only get better with time. Every piece has a story worth bringing home.','Tunafanya kazi na mafundi wadogo kutafuta mbao, vitambaa na umaliziaji unaozidi kuwa bora kadiri muda unavyopita. Kila samani ina hadithi yake.'],
    ['MATERIALS & CARE','VIFAA NA UTUNZAJI'],['Thoughtful delivery','Usafirishaji makini'],['Clear delivery options before you order','Chaguo wazi za usafirishaji kabla ya kuagiza'],
    ['Made to be lived with','Zimetengenezwa kwa matumizi'],['Honest materials, practical care guides','Vifaa bora na mwongozo wa utunzaji'],
    ['Here to help','Tupo kukusaidia'],['Real people, ready to answer your questions','Watu halisi walio tayari kujibu maswali yako'],
    ['Explore','Chunguza'],['Help','Msaada'],['Delivery & collection','Usafirishaji na kuchukua'],['Returns & exchanges','Kurudisha na kubadilisha'],
    ['Care guides','Mwongozo wa utunzaji'],['Materials & care','Vifaa na utunzaji'],['Contact us','Wasiliana nasi'],
    ['A little note from us','Habari kutoka kwetu'],['New pieces, useful ideas, and the occasional hello. No clutter.','Bidhaa mpya, mawazo muhimu na salamu mara kwa mara.'],
    ['Your email address','Barua pepe yako'],['Subscribe','Jisajili'],['View details','Angalia maelezo'],
    ['No products match those filters.','Hakuna bidhaa zinazolingana na vichujio hivyo.'],['Your bag','Kikapu chako'],['Shopping bag','Kikapu cha manunuzi'],
    ['Close bag','Funga kikapu'],['Product details','Maelezo ya bidhaa'],['Close product details','Funga maelezo ya bidhaa'],
    ['Continue shopping','Endelea kununua'],['Decrease quantity','Punguza idadi'],['Increase quantity','Ongeza idadi'],['REMOVE','ONDOA'],
    ['Selected colour:','Rangi iliyochaguliwa:'],['Add to bag','Ongeza kwenye kikapu'],['View bag','Angalia kikapu'],
    ['Dimensions & details','Vipimo na maelezo'],['Assembled dimensions:','Vipimo baada ya kuunganishwa:'],['Weight:','Uzito:'],
    ['Material:','Kifaa:'],['Assembly:','Kuunganisha:'],['Care:','Utunzaji:'],['Low stock ·','Zimebaki chache ·'],
    ['Available to order','Inapatikana kuagiza'],['Ask us for dimensions','Tuulize kuhusu vipimo'],['Not specified','Haijaainishwa'],['Follow care instructions','Fuata maelekezo ya utunzaji'],
    ['✓ Added to your bag','✓ Imeongezwa kwenye kikapu'],['item(s) in bag','bidhaa kwenye kikapu'],
    ['This piece is currently unavailable.','Bidhaa hii haipatikani kwa sasa.'],['You have all available stock in your bag.','Umeweka bidhaa zote zinazopatikana kwenye kikapu.'],
    ['Delivery & collection','Usafirishaji na kuchukua'],['Returns & exchanges','Kurudisha na kubadilisha'],['Contact us on WhatsApp','Wasiliana nasi kwa WhatsApp'],['Close','Funga'],
    ['Please contact us for the current policy.','Tafadhali wasiliana nasi kupata sera ya sasa.'],
    ['For product care instructions or material details, open the product and review its description. Contact us for further guidance.','Kwa maelekezo ya utunzaji au vifaa, fungua bidhaa na usome maelezo yake. Wasiliana nasi kwa msaada zaidi.'],
    ['Loading information…','Inapakia taarifa…'],
    ['Mfuko wako bado hauna bidhaa. / Your bag is empty.','Mfuko wako bado hauna bidhaa.'],
    ['Chagua samani unayoipenda. / Find furniture you love.','Chagua samani unayoipenda.'],
    ['Gharama ya usafirishaji itathibitishwa kulingana na eneo lako kabla ya malipo. / Delivery cost is confirmed for your location before payment.','Gharama ya usafirishaji itathibitishwa kulingana na eneo lako kabla ya malipo.'],
    ['Jumla / Subtotal','Jumla ndogo'],['Delivery','Usafirishaji'],['Thibitishwa WhatsApp / Confirm via WhatsApp','Thibitisha kupitia WhatsApp'],
    ['Estimated total','Jumla inayokadiriwa'],['Omba kupitia WhatsApp / Request on WhatsApp','Omba kupitia WhatsApp'],
    ['Hakuna malipo ya mtandaoni yanayopokelewa hapa. / No online payment is collected here.','Hakuna malipo ya mtandaoni yanayopokelewa hapa.'],
    ['Tuma ombi lako la oda kupitia WhatsApp. Tutathibitisha upatikanaji, bei na gharama ya usafirishaji kabla ya malipo. / Send an order request on WhatsApp. We will confirm availability, price and delivery cost before payment.','Tuma ombi lako la oda kupitia WhatsApp. Tutathibitisha upatikanaji, bei na gharama ya usafirishaji kabla ya malipo.'],
    ['Jina kamili / Full name','Jina kamili'],['Namba ya simu / Phone number','Namba ya simu'],['Eneo la delivery / Delivery location','Eneo la usafirishaji'],
    ['Endelea / Continue','Endelea'],['← Rudi kwenye kikapu / Back to bag','← Rudi kwenye kikapu'],['Rudi kwenye kikapu / Back to bag','Rudi kwenye kikapu'],
    ['Ombi lako limeandaliwa / Your request is ready.','Ombi lako limeandaliwa.'],['Hakuna malipo yaliyofanyika. Bonyeza hapa kutuma ombi lako kwa WhatsApp.','Hakuna malipo yaliyofanyika. Bonyeza hapa kutuma ombi lako kwa WhatsApp.'],
    ['Tuma ombi WhatsApp / Send on WhatsApp ↗','Tuma ombi WhatsApp ↗'],['Kikapu chako hakijafutwa. Your cart has not been cleared.','Kikapu chako hakijafutwa.'],
    ['Bidhaa zinaandaliwa. Wasiliana nasi kupitia WhatsApp kwa katalogi ya sasa. / Our catalogue is being updated. Contact us on WhatsApp for current products.','Bidhaa zinaandaliwa. Wasiliana nasi kupitia WhatsApp kwa katalogi ya sasa.'],
    ['Delivery options and final charges are confirmed at checkout. Returns and warranty terms should be configured for your launch market.','Chaguo na gharama za mwisho za usafirishaji zitathibitishwa kabla ya malipo. Wasiliana nasi kuhusu masharti ya kurejesha bidhaa na dhamana.']
  ];
  const enSw = new Map(), swEn = new Map();
  for (const [en,sw] of pairs) { enSw.set(en,sw); swEn.set(sw,en); }
  // Mixed labels have an English display form as well.
  const mixed = [
    ['Samani bora kwa nyumba na ofisi. / Quality furniture for homes and offices.','Quality furniture for homes and offices.'],
    ['Wasiliana nasi WhatsApp / Chat on WhatsApp ↗','Chat on WhatsApp ↗'],
    ['Wasiliana nasi / Contact us','Contact us'],
    ['Mfuko wako bado hauna bidhaa. / Your bag is empty.','Your bag is empty.'],
    ['Chagua samani unayoipenda. / Find furniture you love.','Find furniture you love.'],
    ['Gharama ya usafirishaji itathibitishwa kulingana na eneo lako kabla ya malipo. / Delivery cost is confirmed for your location before payment.','Delivery cost is confirmed for your location before payment.'],
    ['Jumla / Subtotal','Subtotal'],['Thibitishwa WhatsApp / Confirm via WhatsApp','Confirm via WhatsApp'],
    ['Omba kupitia WhatsApp / Request on WhatsApp','Request on WhatsApp'],
    ['Hakuna malipo ya mtandaoni yanayopokelewa hapa. / No online payment is collected here.','No online payment is collected here.'],
    ['Tuma ombi lako la oda kupitia WhatsApp. Tutathibitisha upatikanaji, bei na gharama ya usafirishaji kabla ya malipo. / Send an order request on WhatsApp. We will confirm availability, price and delivery cost before payment.','Send an order request on WhatsApp. We will confirm availability, price and delivery cost before payment.'],
    ['Jina kamili / Full name','Full name'],['Namba ya simu / Phone number','Phone number'],['Eneo la delivery / Delivery location','Delivery location'],
    ['Endelea / Continue','Continue'],['← Rudi kwenye kikapu / Back to bag','← Back to bag'],['Rudi kwenye kikapu / Back to bag','Back to bag'],
    ['Ombi lako limeandaliwa / Your request is ready.','Your request is ready.'],
    ['Tuma ombi WhatsApp / Send on WhatsApp ↗','Send on WhatsApp ↗'],['Kikapu chako hakijafutwa. Your cart has not been cleared.','Your cart has not been cleared.'],
    ['Bidhaa zinaandaliwa. Wasiliana nasi kupitia WhatsApp kwa katalogi ya sasa. / Our catalogue is being updated. Contact us on WhatsApp for current products.','Our catalogue is being updated. Contact us on WhatsApp for current products.']
  ];
  const mixedEn=new Map(mixed), mixedSw=new Map(mixed.map(([m,e])=>[e,m]));
  for(const [en,sw] of pairs){const canonical=mixedEn.get(en)||en;swEn.set(sw,canonical);enSw.set(canonical,sw);}
  function translate(value,lang) {
    const trimmed=value.trim(); if(!trimmed)return value;
    let out;
    if(lang==='en') out=mixedEn.get(trimmed)||swEn.get(trimmed);
    else out=enSw.get(trimmed)||enSw.get(mixedSw.get(trimmed));
    if(!out) {
      if(lang==='sw'&&trimmed==='Quality furniture for homes and offices.')out='Samani bora kwa nyumba na ofisi.';
      if(lang==='sw'&&trimmed==='Chat on WhatsApp ↗')out='Wasiliana nasi WhatsApp ↗';
      const prefixes=[['Add to bag','Ongeza kwenye kikapu'],['Assembled dimensions:','Vipimo baada ya kuunganishwa:'],['Weight:','Uzito:'],['Material:','Kifaa:'],['Assembly:','Kuunganisha:'],['Care:','Utunzaji:'],['Low stock ·','Zimebaki chache ·']];
      for(const [en,sw] of prefixes){const from=lang==='sw'?en:sw,to=lang==='sw'?sw:en;if(trimmed.startsWith(from)){out=to+trimmed.slice(from.length);break;}}
      if(lang==='en'&&trimmed==='Hakuna malipo yaliyofanyika. Bonyeza hapa kutuma ombi lako kwa WhatsApp.')out='No payment has been made. Select the link to send your request on WhatsApp.';
      if(lang==='en'&&trimmed==='Send the prepared email to request updates.')out=trimmed;
      if(lang==='sw'&&trimmed==='Send the prepared email to request updates.')out='Tuma barua pepe iliyoandaliwa kuomba taarifa.';
      if(lang==='sw'&&/^\d+ bidhaa$/.test(trimmed))out=trimmed;
      if(lang==='en'&&/^(\d+) bidhaa$/.test(trimmed))out=trimmed.replace('bidhaa','products');
      if(lang==='sw'&&/^(\d+) products$/.test(trimmed))out=trimmed.replace('products','bidhaa');
      if(lang==='sw'&&trimmed.endsWith(' added to your bag.'))out=trimmed.replace(' added to your bag.',' imeongezwa kwenye kikapu chako.');
      if(lang==='en'&&trimmed.endsWith(' imeongezwa kwenye kikapu chako.'))out=trimmed.replace(' imeongezwa kwenye kikapu chako.',' added to your bag.');
      if(lang==='en'&&trimmed.includes(' bidhaa kwenye kikapu'))out=trimmed.replace('✓ Imeongezwa kwenye kikapu','✓ Added to your bag').replace(' bidhaa kwenye kikapu',' item(s) in bag');
      if(lang==='sw'&&trimmed.includes(' items in bag'))out=trimmed.replace('✓ Added to your bag','✓ Imeongezwa kwenye kikapu').replace(' items in bag',' bidhaa kwenye kikapu');
    }
    return out?value.replace(trimmed,out):value;
  }
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  let language=read('smushi-language')||'en';
  if(!['en','sw'].includes(language))language='en';
  let theme=read('smushi-theme')||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  if(!['light','dark'].includes(theme))theme='light';
  const langSelect=document.getElementById('storeLanguage'), themeBtn=document.getElementById('themeToggle');
  function applyText() {
    const root=document.body;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{
      acceptNode(n) {return n.parentElement?.closest('script,style,textarea,#admin,[data-no-translate]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}
    });
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    for(const n of nodes) {const p=n.parentElement;if(p?.tagName==='OPTION'&&!p.hasAttribute('value'))p.value=p.textContent;
      const v=translate(n.nodeValue,language);if(v!==n.nodeValue)n.nodeValue=v;}
    for(const el of root.querySelectorAll('[placeholder],[aria-label],[title],img[alt]')) {
      if(el.closest('#admin,[data-no-translate]'))continue;
      for(const attr of ['placeholder','aria-label','title','alt'])if(el.hasAttribute(attr)){
        const v=el.getAttribute(attr), t=translate(v,language);if(t!==v)el.setAttribute(attr,t);
      }
    }
  }
  function applyTheme() {
    document.documentElement.dataset.theme=theme;
    themeBtn.textContent=theme==='dark'?(language==='sw'?'☀ Hali angavu':'☀ Light mode'):(language==='sw'?'☾ Hali ya giza':'☾ Dark mode');
    themeBtn.setAttribute('aria-label',themeBtn.textContent);
    themeBtn.setAttribute('aria-pressed',String(theme==='dark'));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#171b16':'#f6f4ee');
  }
  function applyLanguage(reload) {
    window.storeLanguage=language;document.documentElement.lang=language;langSelect.value=language;
    applyTheme();
    if(reload&&window.hhCatalogRows&&window.hhReplaceProducts)window.hhReplaceProducts(window.hhCatalogRows);
    applyText();
  }
  langSelect.addEventListener('change',()=>{language=langSelect.value;write('smushi-language',language);applyLanguage(true);});
  themeBtn.addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';write('smushi-theme',theme);applyTheme();});
  applyLanguage(true);
  let scheduled=false;
  new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;applyText();});})
    .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','title','alt']});
})();
