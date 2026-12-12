"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const engine = require("../engine");
const csv = key => readFileSync(`${__dirname}/../examples/${key}.csv`, "utf8");
const north = {order_id:"Purchase",email:"Customer",amount:"Total",currency:"Currency"};
const river = {order_id:"invoice_no",email:"contact",amount:"gross",currency:"iso"};

test("Northstar normalizes three orders and reports three exact problems", () => {
  const r = engine.validate("northstar", csv("northstar"), north);
  assert.deepEqual(r.accepted.map(x=>[x.order_id,x.amount,x.currency]),[
    ["N-100","19.95","USD"],["N-101","900.00","INR"],["N-102","4.10","EUR"]]);
  assert.deepEqual(r.rejected.map(x=>x.reasons),[["INVALID_EMAIL"],["INVALID_AMOUNT"],["UNSUPPORTED_CURRENCY"]]);
  assert.equal(r.total,r.accepted.length+r.rejected.length);
});
test("Rivermill maps reordered headers and rejects both duplicate occurrences", () => {
  const r = engine.validate("rivermill",csv("rivermill"),river);
  assert.equal(r.accepted.length,3);
  assert.deepEqual(r.rejected.map(x=>x.reasons),[["DUPLICATE_ORDER_ID"],["DUPLICATE_ORDER_ID"],["MISSING_ORDER_ID"]]);
});
test("UTF-8 BOM, quoted comma, multiline value, escaped quote and CRLF", () => {
  assert.deepEqual(engine.parseCSV('\uFEFFfirst,second\r\n"a,b","c""d\nlast"\r\n'), {
    headers:["first","second"],rows:[["a,b",'c"d\nlast']]});
});
test("malformed CSV fails clearly", () => {
  for(const s of ['x,y\n"a,b','x,y\n"a"z,b','x,x\n1,2',',x\n1,2']) assert.throws(()=>engine.parseCSV(s));
});
test("wrong row width is rejected without derailing the next record", () => {
  const r=engine.validate("northstar",csv("northstar").split("\n")[0]+"\nA\nB,b@example.test,4,EUR",north);
  assert.ok(r.rejected[0].reasons.includes("ROW_WIDTH"));
  assert.equal(r.accepted[0].order_id,"B");
});
test("bad or duplicated mapping and invalid tenant are rejected", () => {
  assert.throws(()=>engine.validate("northstar",csv("northstar"),{...north,email:"absent"}),/Map all/);
  assert.throws(()=>engine.validate("northstar",csv("northstar"),{...north,email:north.amount}),/different/);
  assert.throws(()=>engine.validate("../northstar",csv("northstar"),north),/Tenant/);
});
test("identical input and equivalent mapping order reuse the same result", () => {
  const s=engine.session(), a=s.run("northstar",csv("northstar"),north);
  const reversed=Object.fromEntries(Object.entries(north).reverse());
  const b=s.run("northstar",csv("northstar"),reversed);
  assert.deepEqual({...a,reused:true},b);
  assert.equal(s.count("northstar"),1);
});
test("changed file creates a new preview while correcting the row", () => {
  const s=engine.session(), raw=csv("northstar");
  s.run("northstar",raw,north);
  const r=s.run("northstar",raw.replace("not-an-email","correct@example.test"),north);
  assert.deepEqual([r.run,r.reused,r.accepted.length,r.rejected.length],[2,false,4,2]);
});
test("identical import and overlapping order IDs remain independent by tenant", () => {
  const s=engine.session(), raw=csv("northstar");
  assert.equal(s.run("northstar",raw,north).reused,false);
  const imported=s.run("rivermill",raw,north);
  assert.deepEqual([imported.reused,imported.run,imported.accepted[0].order_id],[false,1,"N-100"]);
  const other=s.run("rivermill",csv("rivermill"),river);
  assert.deepEqual([other.run,other.accepted[0].order_id,s.count("northstar"),s.count("rivermill")],[2,"N-100",1,2]);
});
test("download keeps CSV structure and neutralizes spreadsheet formulas", () => {
  const r=engine.validate("northstar",csv("northstar").split("\n")[0]+'\n"=1+1",a@example.test,1,USD\n@X,b,2,USD',north);
  assert.equal(engine.parseCSV(engine.exportAccepted(r)).rows[0][0],"'=1+1");
  assert.equal(engine.parseCSV(engine.exportRejected(r)).rows[0][1],"'@X");
});
test("header-only and oversized input fail visibly", () => {
  assert.throws(()=>engine.validate("northstar",csv("northstar").split("\n")[0],north),/No records/);
  assert.throws(()=>engine.parseCSV("X".repeat(500001)),/exceeds/);
});
