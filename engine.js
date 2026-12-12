/* LaunchBridge: deterministic tenant CSV validation, no runtime dependencies. */
(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.LaunchBridge = engine;
})(globalThis, function () {
  "use strict";
  const fields = ["order_id", "email", "amount", "currency"];
  const currencies = new Set(["USD", "INR", "EUR", "GBP"]);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const maxChars = 500000;
  const maxRows = 5000;

  function parseCSV(raw) {
    if (typeof raw !== "string" || !raw.trim()) throw Error("Enter a CSV with headers.");
    if (raw.length > maxChars) throw Error("CSV exceeds 500,000 characters.");
    const input = raw.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [], value = "", state = "plain";
    function cell() { row.push(value); value = ""; state = "plain"; }
    function record() {
      cell();
      if (row.some(x => x !== "")) rows.push(row);
      row = [];
      if (rows.length > maxRows + 1) throw Error("CSV exceeds 5,000 records.");
    }
    for (let i = 0; i < input.length; i++) {
      const c = input[i];
      if (state === "quoted") {
        if (c !== '"') value += c;
        else if (input[i + 1] === '"') { value += '"'; i++; }
        else state = "closed";
      } else if (c === ",") {
        cell();
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && input[i + 1] === "\n") i++;
        record();
      } else if (state === "closed") {
        throw Error("Unexpected character after a closing quote.");
      } else if (c === '"') {
        if (value) throw Error("Unexpected quote in an unquoted field.");
        state = "quoted";
      } else {
        value += c;
      }
    }
    if (state === "quoted") throw Error("CSV has an unclosed quoted field.");
    if (row.length || value || state === "closed") record();
    if (!rows.length) throw Error("No CSV header found.");
    const headers = rows.shift().map(s => s.trim());
    if (headers.some(h => !h)) throw Error("Header names must not be blank.");
    if (new Set(headers).size !== headers.length) throw Error("Header names must be unique.");
    return {headers, rows};
  }

  function normalizedAmount(value) {
    const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value);
    if (!match) return null;
    return BigInt(match[1]).toString() + "." + (match[2] || "").padEnd(2, "0");
  }

  function validate(tenant, raw, mapping) {
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(tenant)) {
      throw Error("Tenant must be 1–40 lowercase letters, digits or hyphens.");
    }
    const {headers, rows} = parseCSV(raw);
    const columns = fields.map(f => mapping && mapping[f]);
    if (columns.some(c => typeof c !== "string" || !headers.includes(c))) {
      throw Error("Map all four target fields to existing columns.");
    }
    if (new Set(columns).size !== fields.length) throw Error("Map each target to a different source column.");
    if (!rows.length) throw Error("No records found after the header.");
    const indexes = columns.map(c => headers.indexOf(c));
    const records = rows.map((cells, i) => {
      const [id, address, amountText, currencyText] = indexes.map(j => (cells[j] || "").trim());
      const amount = normalizedAmount(amountText);
      const currency = currencyText.toUpperCase();
      const reasons = [];
      if (cells.length !== headers.length) reasons.push("ROW_WIDTH");
      if (!id) reasons.push("MISSING_ORDER_ID");
      if (!email.test(address)) reasons.push("INVALID_EMAIL");
      if (amount === null) reasons.push("INVALID_AMOUNT");
      if (!currencies.has(currency)) reasons.push("UNSUPPORTED_CURRENCY");
      return {record: i + 1, id, normalized: {order_id: id, email: address, amount, currency}, reasons};
    });
    const idCounts = new Map();
    for (const item of records) {
      if (item.id) idCounts.set(item.id, (idCounts.get(item.id) || 0) + 1);
    }
    const accepted = [], rejected = [];
    for (const item of records) {
      if (idCounts.get(item.id) > 1) item.reasons.push("DUPLICATE_ORDER_ID");
      if (item.reasons.length) {
        rejected.push({record: item.record, order_id: item.id, reasons: item.reasons});
      } else accepted.push(item.normalized);
    }
    return {tenant, total: rows.length, accepted, rejected};
  }

  // Replays depend on exact CSV text, canonicalized mapping order and tenant.
  // A session is an import-preview registry, never a database or auth boundary.
  function session() {
    const tenants = new Map();
    return {
      run(tenant, raw, mapping) {
        const result = validate(tenant, raw, mapping);
        const key = JSON.stringify([raw, ...fields.map(f => mapping[f])]);
        if (!tenants.has(tenant)) tenants.set(tenant, new Map());
        const imports = tenants.get(tenant);
        if (imports.has(key)) {
          const {run, result: prior} = imports.get(key);
          return {run, reused: true, ...JSON.parse(prior)};
        }
        const run = imports.size + 1;
        imports.set(key, {run, result: JSON.stringify(result)});
        return {run, reused: false, ...result};
      },
      count(tenant) { return tenants.get(tenant)?.size || 0; },
    };
  }

  function csvCell(value) {
    let text = String(value ?? "");
    // Neutralize spreadsheet formula prefixes, including leading whitespace.
    if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function exportAccepted(result) {
    return [fields, ...result.accepted.map(r => fields.map(f => r[f]))]
      .map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }
  function exportRejected(result) {
    return [["record", "order_id", "reasons"],
      ...result.rejected.map(r => [r.record, r.order_id, r.reasons.join(";")])]
      .map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  return {fields, parseCSV, validate, session, exportAccepted, exportRejected};
});
