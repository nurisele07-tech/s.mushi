import { createServer } from "node:http";
import { readFile, mkdtemp, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const root=fileURLToPath(new URL("../",import.meta.url));
const candidates=[process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/chromium","/usr/bin/google-chrome","/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
let browserPath;
for (const path of candidates) { try { await access(path); browserPath=path; break; } catch {} }
if (!browserPath) throw new Error("Set BROWSER_PATH to an Edge or Chrome executable.");

const fixture=[
  {id:"p1",name:"stool chuma",name_sw:"Kiti Chuma",category:"Furniture",material:"Wood",rooms:["Living"],
   created_at:new Date().toISOString(),is_featured:true,description:"A stool",
   product_variants:[{id:"v1",sku:"S1",color:"Blue",price_minor:25000,compare_at_minor:30000,currency_code:"TZS",stock_on_hand:5,stock_reserved:0,is_active:true}],
   product_media:[{position:0,alt_text:"Stool",media_assets:{source_url:"/assets/test-image.svg",media_type:"image"}}]},
  {id:"p2",name:"table lamp",category:"Lighting",material:"Ceramic",rooms:["Bedroom"],
   created_at:new Date().toISOString(),product_variants:[{id:"v2",sku:"L1",color:"White",price_minor:50000,currency_code:"TZS",stock_on_hand:3,stock_reserved:0,is_active:true}],
   product_media:[]}
];
const mock = "<script>const fixture=" + JSON.stringify(fixture) + ";const originalFetch=window.fetch.bind(window);window.fetch=(url,opts)=>String(url).includes('bnjjueupuvhaspvbzhzi.supabase.co')?Promise.resolve(new Response(JSON.stringify(String(url).includes('/products?')?fixture:[]),{status:200,headers:{'Content-Type':'application/json'}})):originalFetch(url,opts);</script>";
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#c8a366"/></svg>';
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json"};
const server=createServer(async (req,res)=>{
  try {
    const path=new URL(req.url,"http://localhost").pathname;
    if(path==="/favicon.ico"){res.writeHead(204).end();return;}
    if(path.startsWith("/assets/")){res.writeHead(200,{"Content-Type":"image/svg+xml"}).end(svg);return;}
    const file=resolve(root,"."+(path==="/"?"/index.html":path));
    if(!file.startsWith(resolve(root))) throw new Error("Invalid path");
    let content=await readFile(file);
    if(path==="/"){
      content=content.toString().replace(/<link[^>]+(?:fonts\.googleapis|fonts\.gstatic)[^>]*>/g,"")
        .replace(/https:\/\/images\.unsplash\.com\/[^"]+/g,"/assets/test-image.svg")
        .replace("<head>","<head>"+(process.env.REAL_CATALOG ? "" : mock));
    }
    res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream"}).end(content);
  } catch { res.writeHead(404).end("Not found"); }
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const profile=await mkdtemp(join(tmpdir(),"smushi-browser-"));
const browser=spawn(browserPath,["--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check",
  "--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],
  {stdio:["ignore","ignore","pipe"]});
let ws, counter=0, pending=new Map(), errors=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
try {
  const endpoint=await new Promise((resolve,reject)=>{
    let stderr=""; const timer=setTimeout(()=>reject(new Error("Browser startup timed out: "+stderr.slice(-500))),20000);
    browser.stderr.on("data",chunk=>{stderr+=chunk.toString();const m=stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if(m){clearTimeout(timer);resolve(m[1]);}});
    browser.on("error",e=>{clearTimeout(timer);reject(e);});
    browser.on("exit",code=>{if(!stderr.includes("DevTools listening")){clearTimeout(timer);reject(new Error("Browser exited "+code));}});
  });
  ws=new WebSocket(endpoint);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  ws.onmessage=event=>{
    const msg=JSON.parse(event.data);
    if(msg.id && pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(new Error(msg.error.message)):p.resolve(msg.result);}
    if(msg.method==="Runtime.exceptionThrown")errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
    if(msg.method==="Runtime.consoleAPICalled" && msg.params.type==="error")errors.push("console.error");
    if(msg.method==="Log.entryAdded" && msg.params.entry.level==="error")errors.push(msg.params.entry.text+" "+(msg.params.entry.url||""));
  };
  function send(method,params={},sessionId) {
    const id=++counter;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error("Browser command timed out: "+method));},15000);
      pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});
      ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
    });
  }
  const target=await send("Target.createTarget",{url:"about:blank"});
  const attached=await send("Target.attachToTarget",{targetId:target.targetId,flatten:true});
  const session=attached.sessionId;
  const cmd=(method,params)=>send(method,params,session);
  await cmd("Runtime.enable"); await cmd("Page.enable"); await cmd("Log.enable");
  async function evaluate(expression) {
    const r=await cmd("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  }
  async function waitFor(expression) {
    for(let i=0;i<100;i++){if(await evaluate(expression))return;await delay(100);}
    throw new Error("Timed out waiting for "+expression);
  }
  await cmd("Page.navigate",{url:process.env.PREVIEW_URL || "http://127.0.0.1:"+server.address().port+"/"});
  if (process.env.REAL_CATALOG || process.env.PREVIEW_URL) {
    await waitFor("document.querySelector('#catalogStatus') && document.querySelector('#catalogStatus').textContent !== 'Loading products…' && document.querySelector('#productCount').textContent.length > 0");
    await delay(2500);
    assert.ok(!(await evaluate("document.querySelector('#catalogStatus').textContent")).includes("couldn’t load"),"Live catalogue could not be loaded");
    await evaluate("document.querySelector('[data-language]').value='sw';document.querySelector('[data-language]').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.documentElement.lang"),"sw");
    await evaluate("document.querySelector('[data-theme-toggle]').click()");
    await delay(300);
    assert.deepEqual(errors,[],"Browser console or runtime errors with live catalogue");
    console.log("Browser smoke passed with live read-only catalogue and no console errors.");
  } else {
  await waitFor("document.querySelectorAll('#products [data-product]').length === 2");
  assert.equal(await evaluate("document.querySelector('#productCount').textContent"),"2 products");
  await evaluate("document.querySelector('[data-filter=Furniture]').click()");
  assert.equal(await evaluate("document.querySelectorAll('#products [data-product]').length"),1);
  await evaluate("document.querySelector('[data-product=v1]').click()");
  assert.equal(await evaluate("document.querySelector('#productDialog').open"),true);
  await evaluate("document.querySelector('[data-add]').click()");
  assert.equal(await evaluate("document.querySelector('#bagFeedback').hidden"),false);
  await evaluate("document.querySelector('[data-view-bag]').click()");
  assert.equal(await evaluate("document.querySelector('#cartDialog').open"),true);
  await evaluate("document.querySelector('[data-qty][data-delta=\"1\"]').click()");
  assert.equal(await evaluate("document.querySelector('#cartCount').textContent"),"2");
  await evaluate("document.querySelector('[data-checkout]').click()");
  assert.equal(await evaluate("!!document.querySelector('#orderForm')"),true);
  await evaluate("document.querySelector('[data-back-cart]').click();document.querySelector('#cartDialog [data-close]').click()");
  await evaluate("const lang=document.querySelector('[data-language]');lang.value='sw';lang.dispatchEvent(new Event('change'))");
  assert.equal(await evaluate("document.documentElement.lang"),"sw");
  assert.equal(await evaluate("localStorage.getItem('smushi_lang')"),"sw");
  assert.equal(await evaluate("document.querySelector('#productCount').textContent"),"Bidhaa 1");
  await evaluate("document.querySelector('[data-theme-toggle]').click()");
  assert.equal(await evaluate("document.documentElement.dataset.theme"),"dark");
  await cmd("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.mobile-menu')).display"),"block");
  await evaluate("document.querySelector('.mobile-menu summary').click()");
  assert.equal(await evaluate("document.querySelector('.mobile-menu').open"),true);
  await delay(300);
  assert.deepEqual(errors,[],"Browser console or runtime errors");
  console.log("Browser smoke passed: catalogue, filters, details, bag, checkout, EN/SW, theme, mobile menu; no console errors.");
  }
} finally {
  if(ws)ws.close();
  browser.kill();
  await new Promise(r=>server.close(r));
  await delay(500);
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300}).catch(()=>{});
}
