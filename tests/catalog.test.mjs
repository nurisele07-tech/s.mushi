import test from "node:test";
import assert from "node:assert/strict";
import { normalizeJsonProduct, normalizeDatabaseProduct, availableQuantity, isNew, titleCase, orderMessage } from "../catalog.js";
import { translate, productCount, messages } from "../i18n.js";

const sample = {id:"chair-1",title:"stool chuma",category:"Furniture",material:"Wood",priceTzs:25000,
  compareAtPriceTzs:30000,availability:"in_stock",stockQuantity:3,imageUrl:"/assets/products/chair.jpg"};
test("localized strings and plurals", () => {
  for (const [key,pair] of Object.entries(messages)) {
    assert.equal(pair.length,2,key); assert.ok(pair[0] && pair[1],key);
  }
  assert.equal(productCount("en",1),"1 product");
  assert.equal(productCount("en",4),"4 products");
  assert.equal(productCount("sw",1),"Bidhaa 1");
  assert.equal(productCount("sw",4),"Bidhaa 4");
  assert.equal(translate("sw","brand"),"S.mushi Furniture.tz");
});
test("normalizes prices, titles and stock", () => {
  const p=normalizeJsonProduct(sample);
  assert.equal(p.title,"Stool Chuma"); assert.equal(p.compareAtPriceTzs,30000);
  assert.equal(availableQuantity(p),3);
  assert.equal(normalizeJsonProduct({...sample,compareAtPriceTzs:25000}).compareAtPriceTzs,null);
  assert.throws(()=>normalizeJsonProduct({...sample,priceTzs:-1}));
  assert.throws(()=>normalizeJsonProduct({...sample,availability:"unknown"}));
  assert.equal(availableQuantity(normalizeJsonProduct({...sample,availability:"made_to_order"})),99);
  assert.equal(titleCase("LED lamp"),"LED Lamp");
});
test("database variant respects real stock and prices", () => {
  const p=normalizeDatabaseProduct({id:"p",name:"chair",rooms:["Living"]},
    {id:"v",currency_code:"TZS",price_minor:25000,compare_at_minor:20000,stock_on_hand:5,stock_reserved:2});
  assert.equal(p.id,"v"); assert.equal(p.compareAtPriceTzs,null); assert.equal(availableQuantity(p),3);
  assert.equal(normalizeDatabaseProduct({name:"Chair"},{id:"v",currency_code:"USD",price_minor:1}),null);
});
test("new arrivals and WhatsApp request", () => {
  const p=normalizeJsonProduct({...sample,createdAt:"2026-12-01T00:00:00Z"});
  assert.ok(isNew(p,Date.parse("2026-12-15T00:00:00Z")));
  assert.equal(isNew(p,Date.parse("2027-02-01T00:00:00Z")),false);
  const msg=orderMessage([{product:p,quantity:2}],{name:"A",phone:"12345",location:"Dar"},"https://example.com","en");
  assert.match(msg,/Stool Chuma/); assert.match(msg,/https:\/\/example.com\/assets\/products\/chair.jpg/);
  assert.match(msg,/Subtotal: TZS 50,000/);
});
