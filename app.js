"use strict";

const ICONS = {Food:"🍔",Transport:"🚌",Shopping:"🛒",Bills:"💡",Entertainment:"🎬",Education:"📚",Salary:"💼",Health:"🏥",General:"📌"};
let transactions = [], budget = 0;

// ── Dark mode ────────────────────────────────────────────────────────────────
const darkBtn = document.getElementById("darkBtn");
if (localStorage.getItem("ss_dark") === "true") { document.body.classList.add("dark"); darkBtn.textContent = "☀️"; }

darkBtn.onclick = () => {
  document.body.classList.toggle("dark");
  const d = document.body.classList.contains("dark");
  darkBtn.textContent = d ? "☀️" : "🌙";
  localStorage.setItem("ss_dark", d);
};

// ── API helpers ──────────────────────────────────────────────────────────────
const api = {
  get:    ()    => fetch("/api/data").then(r => r.json()),
  add:    (tx)  => fetch("/api/transactions", { method:"POST",  headers:{"Content-Type":"application/json"}, body:JSON.stringify(tx) }).then(r => r.json()),
  del:    (id)  => fetch(`/api/transactions/${id}`, { method:"DELETE" }),
  budget: (val) => fetch("/api/budget", { method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ budget: val }) }),
};

// ── Load all data ────────────────────────────────────────────────────────────
async function loadData() {
  const data = await api.get();
  transactions = data.transactions;
  budget = data.budget;
  if (budget > 0) document.getElementById("budgetInput").value = budget;
  render(); updateSummary();
}

// ── Add transaction ──────────────────────────────────────────────────────────
async function addTx() {
  const title  = document.getElementById("txTitle").value.trim();
  const amount = parseFloat(document.getElementById("txAmount").value);
  let ok = true;
  document.getElementById("titleErr").textContent = "";
  document.getElementById("amountErr").textContent = "";
  document.getElementById("txTitle").classList.remove("err");
  document.getElementById("txAmount").classList.remove("err");
  if (!title)                   { document.getElementById("titleErr").textContent  = "Title cannot be empty."; document.getElementById("txTitle").classList.add("err"); ok = false; }
  if (isNaN(amount)||amount<=0) { document.getElementById("amountErr").textContent = "Amount must be > 0.";   document.getElementById("txAmount").classList.add("err"); ok = false; }
  if (!ok) return;

  const tx = await api.add({ title, amount, type: document.getElementById("txType").value, category: document.getElementById("txCat").value });
  transactions.push(tx);
  document.getElementById("txTitle").value  = "";
  document.getElementById("txAmount").value = "";
  render(); updateSummary();
}

// ── Delete ───────────────────────────────────────────────────────────────────
async function delTx(id) {
  await api.del(id);
  transactions = transactions.filter(t => t.id !== id);
  render(); updateSummary();
}

// ── Set budget ───────────────────────────────────────────────────────────────
async function setBudget() {
  const val = parseFloat(document.getElementById("budgetInput").value);
  if (isNaN(val)||val<=0) return document.getElementById("budgetInput").classList.add("err");
  document.getElementById("budgetInput").classList.remove("err");
  budget = val;
  await api.budget(budget);
  updateSummary();
}

// ── Render list ──────────────────────────────────────────────────────────────
function render() {
  const search = document.getElementById("search").value.toLowerCase();
  const cat    = document.getElementById("filterCat").value;
  const sort   = document.getElementById("sortSel").value;

  let list = transactions.filter(t =>
    (cat === "All" || t.category === cat) &&
    (t.title.toLowerCase().includes(search) || t.category.toLowerCase().includes(search))
  );
  if (sort==="newest")  list.sort((a,b)=>b.id-a.id);
  if (sort==="oldest")  list.sort((a,b)=>a.id-b.id);
  if (sort==="highest") list.sort((a,b)=>b.amount-a.amount);
  if (sort==="lowest")  list.sort((a,b)=>a.amount-b.amount);

  const ul = document.getElementById("txList");
  while (ul.firstChild) ul.removeChild(ul.firstChild);
  document.getElementById("emptyMsg").classList.toggle("hidden", list.length > 0);

  list.forEach(tx => {
    const li  = document.createElement("li"); li.className = "tx-item";
    const ico = document.createElement("span"); ico.className="tx-ico"; ico.textContent = ICONS[tx.category]||"📌";
    const det = document.createElement("div"); det.className="tx-det";
    const ttl = document.createElement("p"); ttl.className="tx-ttl"; ttl.textContent = tx.title;
    const meta= document.createElement("p"); meta.className="tx-meta"; meta.textContent = `${tx.category} • ${tx.date}`;
    det.append(ttl, meta);
    const amt = document.createElement("span"); amt.className=`tx-amt ${tx.type==="income"?"inc-c":"exp-c"}`;
    amt.textContent = (tx.type==="income"?"+":"-") + " Nu. " + tx.amount.toFixed(2);
    const del = document.createElement("button"); del.className="tx-del"; del.textContent="✕";
    del.onclick = () => delTx(tx.id);
    li.append(ico, det, amt, del);
    ul.appendChild(li);
  });
}

// ── Update summary + progress ─────────────────────────────────────────────────
function updateSummary() {
  const income   = transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expenses = transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  const bal = income - expenses;
  document.getElementById("totalIncome").textContent   = "Nu. " + income.toFixed(2);
  document.getElementById("totalExpenses").textContent = "Nu. " + expenses.toFixed(2);
  document.getElementById("balance").textContent       = "Nu. " + bal.toFixed(2);
  document.getElementById("balCard").classList.toggle("neg", bal < 0);

  const bar  = document.getElementById("progBar");
  const lbl  = document.getElementById("progLbl");
  const warn = document.getElementById("budgetWarn");
  if (budget <= 0) { bar.style.width="0%"; lbl.textContent="Set a budget limit above"; warn.classList.add("hidden"); return; }
  const pct = Math.min((expenses/budget)*100, 100);
  bar.style.width = pct.toFixed(1)+"%";
  lbl.textContent = pct.toFixed(0)+"% of budget used";
  bar.classList.toggle("danger", pct >= 80);
  warn.classList.toggle("hidden", expenses <= budget);
}

// ── Export CSV ───────────────────────────────────────────────────────────────
function exportCSV() {
  if (!transactions.length) return alert("No transactions to export.");
  const csv = "ID,Title,Amount,Type,Category,Date\n" +
    transactions.map(t=>`${t.id},${t.title},${t.amount.toFixed(2)},${t.type},${t.category},${t.date}`).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download = "smartspend.csv"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

// ── Events ───────────────────────────────────────────────────────────────────
document.getElementById("addBtn").onclick = addTx;
document.getElementById("setBudgetBtn").onclick = setBudget;
document.getElementById("exportBtn").onclick = exportCSV;
["txTitle","txAmount"].forEach(id => document.getElementById(id).addEventListener("keydown", e => e.key==="Enter" && addTx()));
document.getElementById("budgetInput").addEventListener("keydown", e => e.key==="Enter" && setBudget());
["search","filterCat","sortSel"].forEach(id => document.getElementById(id).addEventListener("input", render));

// ── Init ─────────────────────────────────────────────────────────────────────
loadData();
