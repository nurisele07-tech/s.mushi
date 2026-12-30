import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const files=["i18n.js","catalog.js","storefront.js"];
for (const file of files) {
  const result=spawnSync(process.execPath,["--check",file],{encoding:"utf8"});
  if(result.status!==0) { process.stderr.write(result.stderr); process.exit(1); }
}
for (const file of ["data/products.json","data/policies.json"]) JSON.parse(await readFile(file,"utf8"));
const tests=spawnSync(process.execPath,["--test","tests/catalog.test.mjs"],{stdio:"inherit"});
process.exit(tests.status ?? 1);
