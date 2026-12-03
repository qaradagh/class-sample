"use strict";
const days = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const price = 20000;
const initialSales = [
  [0, "دامداری سپیدار", 300, 6000000],
  [1, "چشمه", 500, 8000000],
  [2, "مزرعه باران", 200, 0],
  [3, "دامداری سپیدار", 600, 12000000],
  [4, "چشمه", 400, 5000000],
  [5, "مزرعه باران", 250, 5000000],
  [6, "مزرعه باران", 150, 0]
].map(([day, name, kg, paid], id) => ({id: String(id), day, name, kg, paid}));
const key = "qaradagh.class-sample.weekly-sales.v1";
const number = new Intl.NumberFormat("fa-IR", {maximumFractionDigits: 3});
const fmt = value => number.format(value);
const el = id => document.getElementById(id);
const amount = sale => Math.round(price * sale.kg);
const state = sale => sale.paid === amount(sale) ? "تسویه‌شده" : sale.paid === 0 ? "پرداخت‌نشده" : "پرداخت جزئی";
const colors = {"تسویه‌شده":"settled", "پرداخت‌نشده":"unpaid", "پرداخت جزئی":"partial"};
function node(tag, content, className) {
  const result = document.createElement(tag);
  if (content !== undefined) result.textContent = content;
  if (className) result.className = className;
  return result;
}
function valid(s) {
  return s && typeof s.id === "string" && Number.isInteger(s.day) && s.day >= 0 && s.day < 7 &&
    typeof s.name === "string" && s.name.trim() && Number.isFinite(s.kg) && s.kg > 0 &&
    Number.isSafeInteger(amount(s)) && amount(s) > 0 && Number.isSafeInteger(s.paid) && s.paid >= 0 && s.paid <= amount(s);
}
function readSales() {
  const saved = localStorage.getItem(key);
  if (saved === null) return initialSales;
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every(valid) || new Set(parsed.map(s => s.id)).size !== parsed.length) {
    throw new Error("Invalid saved data");
  }
  return parsed;
}
let sales = initialSales;
let editing = null;
try { sales = readSales(); }
catch { el("notice").textContent = "خواندن اطلاعات ذخیره‌شده ممکن نشد. داده‌های اولیه نمایش داده می‌شوند."; }
function renderChart(totals) {
  const chart = el("chart");
  chart.replaceChildren();
  const max = Math.max(1, ...totals.map(t => t.gross));
  totals.forEach(({gross, paid}, i) => {
    const col = node("div", undefined, "day-col");
    const summary = days[i] + "، فروش " + fmt(gross) + " و دریافتی " + fmt(paid) + " تومان";
    col.setAttribute("role", "listitem");
    col.setAttribute("aria-label", summary);
    col.title = summary;
    const track = node("div", undefined, "track");
    const stack = node("div", undefined, "stack");
    stack.style.height = (gross / max * 75) + "%";
    for (const [part, cls] of [[gross - paid, "bar-due"], [paid, "bar-paid"]]) {
      const bar = node("span", undefined, cls);
      bar.style.height = (gross ? 100 * part / gross : 0) + "%";
      stack.append(bar);
    }
    track.append(node("strong", fmt(gross / 1000000)), stack);
    col.append(track, node("small", days[i]));
    chart.append(col);
  });
}
function renderSummary() {
  const daily = days.map(() => ({gross:0, paid:0}));
  const customers = new Map();
  let gross = 0, paid = 0, kg = 0;
  for (const sale of sales) {
    const total = amount(sale);
    gross += total;
    paid += sale.paid;
    kg += sale.kg;
    daily[sale.day].gross += total;
    daily[sale.day].paid += sale.paid;
    customers.set(sale.name, (customers.get(sale.name) || 0) + total - sale.paid);
  }
  for (const [id, value] of Object.entries({gross, paid, due:gross - paid, weight:kg})) el(id).textContent = fmt(value);
  renderChart(daily);
  const list = el("balances");
  list.replaceChildren();
  const sorted = [...customers.entries()].sort((a,b) => b[1] - a[1]);
  for (const [name, balance] of sorted) {
    const client = node("div", undefined, "client");
    const line = node("p");
    line.append(node("span", name), node("strong", fmt(balance)));
    const meter = node("meter");
    meter.max = Math.max(1, sorted[0][1]); meter.value = balance;
    meter.setAttribute("aria-hidden", "true");
    client.append(line, meter);
    list.append(client);
  }
  const filter = el("customer-filter");
  const selected = filter.value;
  filter.replaceChildren(new Option("همهٔ مشتریان", ""));
  for (const name of customers.keys()) filter.add(new Option(name, name));
  if (customers.has(selected)) filter.value = selected;
}
function renderLedger() {
  const customer = el("customer-filter").value;
  const status = el("status-filter").value;
  const visible = sales.filter(s => (!customer || s.name === customer) && (!status || state(s) === status)).sort((a,b) => a.day - b.day);
  el("rows").replaceChildren();
  for (const sale of visible) {
    const row = node("tr");
    const values = [days[sale.day], sale.name, fmt(sale.kg), fmt(amount(sale)), fmt(sale.paid), fmt(amount(sale) - sale.paid)];
    for (const value of values) row.append(node("td", value));
    const badge = node("td");
    badge.append(node("span", state(sale), "tag " + colors[state(sale)]));
    const action = node("td");
    const edit = node("button", "ویرایش", "edit");
    edit.setAttribute("aria-label", "ویرایش فروش " + days[sale.day] + " به " + sale.name);
    edit.addEventListener("click", () => openEditor(sale));
    action.append(edit); row.append(badge, action); el("rows").append(row);
  }
  el("count").textContent = fmt(visible.length) + " معامله از " + fmt(sales.length) + " معاملهٔ هفته";
  el("empty").hidden = visible.length > 0;
}
function openEditor(sale) {
  editing = sale?.id ?? null;
  el("edit-title").textContent = sale ? "ویرایش فروش" : "ثبت فروش";
  el("day").value = String(sale?.day ?? 0);
  el("name").value = sale?.name ?? "";
  el("kg").value = sale?.kg ?? "";
  el("received").value = sale?.paid ?? 0;
  el("form-error").textContent = "";
  el("editor").showModal();
  el("name").focus();
}
function inputNumber(id) {
  const normalized = el(id).value.trim().replace(/[۰-۹]/g, c => String(c.charCodeAt(0)-1776))
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0)-1632)).replace(/٫/g,".");
  if (!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)(?:\.\d{1,3})?$/.test(normalized)) return NaN;
  return Number(normalized.replace(/[,٬]/g,""));
}
el("form").addEventListener("submit", event => {
  event.preventDefault();
  const sale = {id:editing ?? crypto.randomUUID(), day:Number(el("day").value), name:el("name").value.trim(), kg:inputNumber("kg"), paid:inputNumber("received")};
  if (!valid(sale)) {
    el("form-error").textContent = "نام مشتری و وزن مثبت را وارد کنید. دریافتی باید به تومان کامل و بین صفر و مبلغ فروش باشد.";
    return;
  }
  try {
    const latest = readSales();
    const updated = editing === null ? [...latest, sale] : latest.map(s => s.id === editing ? sale : s);
    localStorage.setItem(key, JSON.stringify(updated));
    sales = updated;
  } catch {
    el("form-error").textContent = "ذخیره در مرورگر ممکن نشد. دسترسی به حافظهٔ محلی را بررسی کنید.";
    return;
  }
  el("customer-filter").value = ""; el("status-filter").value = "";
  renderSummary(); renderLedger();
  el("editor").close();
  el("notice").textContent = "فروش ذخیره شد.";
  setTimeout(() => { el("notice").textContent = ""; }, 3000);
});
days.forEach((day, i) => el("day").add(new Option(day, String(i))));
el("new").addEventListener("click", () => openEditor());
el("close").addEventListener("click", () => el("editor").close());
el("customer-filter").addEventListener("change", renderLedger);
el("status-filter").addEventListener("change", renderLedger);
window.addEventListener("storage", event => {
  if (event.key !== key && event.key !== null) return;
  try { sales = readSales(); renderSummary(); renderLedger(); }
  catch { el("notice").textContent = "خواندن تغییرات ذخیره‌شده ممکن نشد."; }
});
renderSummary();
renderLedger();
