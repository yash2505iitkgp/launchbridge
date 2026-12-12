"use strict";
const engine = window.LaunchBridge;
const imported = engine.session();
const $ = id => document.getElementById(id);
const text = (name, value) => { $(name).textContent = value; };
let current;

function clear() {
  current = null;
  $("error").hidden = true;
  $("result").hidden = true;
  text("status", "Run a validation to see results.");
}
function showError(err) {
  clear();
  $("error").hidden = false;
  text("error", err.message);
}
function values() {
  return Object.fromEntries(engine.fields.map(key => [key, $("field-" + key)?.value || ""]));
}
function controls(selected) {
  const {headers} = engine.parseCSV($("source").value);
  $("map").replaceChildren(...engine.fields.map(key => {
    const label = document.createElement("label");
    const select = document.createElement("select");
    const empty = new Option("Choose a source column", "");
    select.append(empty, ...headers.map(h => new Option(h,h)));
    select.id = "field-" + key;
    label.htmlFor = select.id;
    label.textContent = key;
    select.value = headers.includes(selected[key]) ? selected[key] : "";
    select.addEventListener("change", clear);
    const container = document.createElement("div");
    container.append(label, select);
    return container;
  }));
}
function example() {
  const key = $("example").value;
  const preset = window.LAUNCH_EXAMPLES[key];
  $("tenant").value = key;
  $("source").value = preset.csv;
  clear();
  controls(preset.mapping);
}
function render(result) {
  current = result;
  text("status", result.tenant + " · Preview #" + result.run +
    (result.reused ? " · Reused unchanged result" : " · New result"));
  text("total", result.total);
  text("accepted", result.accepted.length);
  text("rejected", result.rejected.length);
  const table = result.rejected.slice(0, 100).map(row => {
    const tr = document.createElement("tr");
    for (const item of [row.record, row.order_id || "—", row.reasons.join(", ")]) {
      const td = document.createElement("td");
      td.textContent = item;
      tr.append(td);
    }
    return tr;
  });
  if (!table.length) {
    const tr = document.createElement("tr"), td = document.createElement("td");
    td.colSpan = 3; td.textContent = "No rejected rows."; tr.append(td); table.push(tr);
  }
  $("rows").replaceChildren(...table);
  $("result").hidden = false;
}
function download(kind) {
  if (!current) return;
  const data = kind === "clean" ? engine.exportAccepted(current) : engine.exportRejected(current);
  const link = document.createElement("a");
  link.download = current.tenant + "-preview-" + current.run + "-" + kind + ".csv";
  link.href = URL.createObjectURL(new Blob([data], {type: "text/csv;charset=utf-8"}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
$("headers").addEventListener("click", () => {
  try { clear(); controls(values()); } catch (err) { showError(err); }
});
$("run").addEventListener("click", () => {
  try { clear(); render(imported.run($("tenant").value, $("source").value, values())); }
  catch (err) { showError(err); }
});
$("source").addEventListener("input", clear);
$("tenant").addEventListener("input", clear);
$("example").addEventListener("change", example);
$("good").addEventListener("click", () => download("clean"));
$("bad").addEventListener("click", () => download("rejected"));
example();
