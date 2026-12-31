import test from "node:test";
import assert from "node:assert/strict";
import {rankProducts,budgetOf} from "../assistant-match.js";
const products=[
  {title:"Sofa Chuma",titleSw:"Sofa Chuma",priceTzs:250000,category:"Furniture"},
  {title:"Bed",titleSw:"Kitanda",priceTzs:400000,category:"Furniture"},
  {title:"Lamp",titleSw:"Taa",priceTzs:50000,category:"Lighting"}
];
test("budgets understand shorthand and Kiswahili",()=>{
  assert.equal(budgetOf("under 300k"),300000);
  assert.equal(budgetOf("chini ya 1 milioni"),1000000);
});
test("matching respects budget and bilingual product names",()=>{
  assert.equal(rankProducts("natafuta kitanda",products)[0].title,"Bed");
  assert.equal(rankProducts("sofa under 300000",products)[0].title,"Sofa Chuma");
  assert.deepEqual(rankProducts("sofa under 100000",products),[]);
});
