"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const vm = require("node:vm");

class Element {
  constructor() { this.children=[]; this.events={}; this.value=""; this.hidden=false; this.textContent=""; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children=children; }
  addEventListener(name, fn) {this.events[name]=fn;}
  fire(name) {this.events[name]?.();}
}
function setup() {
  const elements=new Map();
  const walk=(elt,id)=>elt.id===id ? elt : elt.children.map(child=>walk(child,id)).find(Boolean);
  const names=["example","tenant","source","map","error","result","status","total","accepted","rejected","rows","headers","run","good","bad"];
  for(const id of names) elements.set(id,new Element());
  elements.get("example").value="northstar";
  const downloads=[];
  const context=vm.createContext({
    window:{LaunchBridge:require("../engine")},
    document:{
      getElementById:(id)=>elements.get(id)||walk(elements.get("map"),id),
      createElement:(tag)=>{
        const e=new Element();
        if(tag==="a") e.click=()=>downloads.push(e.download);
        return e;
      }
    },
    Option:class extends Element {constructor(text,value){super();this.textContent=text;this.value=value;}},
    Blob, URL, setTimeout:(fn)=>fn()
  });
  for (const file of ["examples.js","ui.js"]) {
    vm.runInContext(readFileSync(`${__dirname}/../${file}`,"utf8"),context);
  }
  return {get:id=>context.document.getElementById(id), downloads};
}

test("operator controls load defaults, validate, rerun, repair and switch tenant",()=>{
  const {get,downloads}=setup();
  assert.equal(get("field-order_id").value,"Purchase");
  get("run").fire("click");
  assert.equal(get("result").hidden,false);
  assert.equal(get("accepted").textContent,3);
  assert.match(get("status").textContent,/northstar · Preview #1 · New/);
  get("run").fire("click");
  assert.match(get("status").textContent,/northstar · Preview #1 · Reused/);
  get("good").fire("click");get("bad").fire("click");
  assert.deepEqual(downloads,["northstar-preview-1-clean.csv","northstar-preview-1-rejected.csv"]);
  get("source").value=get("source").value.replace("not-an-email","fixed@example.test");
  get("source").fire("input");
  assert.equal(get("result").hidden,true);
  get("run").fire("click");
  assert.equal(get("accepted").textContent,4);
  assert.match(get("status").textContent,/northstar · Preview #2 · New/);
  get("example").value="rivermill";get("example").fire("change");
  get("run").fire("click");
  assert.match(get("status").textContent,/rivermill · Preview #1 · New/);
  assert.equal(get("rows").children.length,3);
  get("field-email").value="iso";get("field-email").fire("change");
  get("run").fire("click");
  assert.equal(get("error").hidden,false);
  assert.match(get("error").textContent,/different source column/);
});
