"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uniq = a => [...new Set(a)];
let LAST = null;

function norm(v) {
  v = String(v || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[\/?#:\s]/)[0].replace(/^www\./, "").replace(/\.$/, "");
  return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/.test(v) ? v : null;
}
async function get(url, ms, asJson) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 15000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return asJson ? await r.json() : await r.text();
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "таймаут" : e.message);
  } finally { clearTimeout(t); }
}
async function dns(d, type) {
  const j = await get(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=${type}`, 10000, true);
  return (j.Answer || []).map(a => String(a.data).replace(/^"|"$/g, "").replace(/"\s*"/g, ""));
}
const ts = t => t ? `${t.slice(0,4)}-${t.slice(4,6)}-${t.slice(6,8)}` : "—";

async function getDNS(d) {
  const o = { a: [], ns: [], mx: [], spf: "", dmarc: "", mailProvider: "—" };
  const r = await Promise.allSettled([dns(d,"A"), dns(d,"NS"), dns(d,"MX"), dns(d,"TXT"), dns("_dmarc."+d,"TXT")]);
  if (r[0].status === "fulfilled") o.a = r[0].value;
  if (r[1].status === "fulfilled") o.ns = r[1].value;
  if (r[2].status === "fulfilled") o.mx = r[2].value;
  if (r[3].status === "fulfilled") o.spf = r[3].value.find(x => /^v=spf1/i.test(x)) || "";
  if (r[4].status === "fulfilled") o.dmarc = r[4].value.find(x => /^v=DMARC1/i.test(x)) || "";
  if (r.every(x => x.status === "rejected")) throw new Error("DNS недоступен");
  const m = o.mx.join(" ").toLowerCase();
  o.mailProvider = !m ? "нет MX" : /google|gmail/.test(m) ? "Google Workspace" : /yandex/.test(m) ? "Яндекс" : /mail\.ru|vk\.com/.test(m) ? "VK/Mail.ru" : /outlook|microsoft/.test(m) ? "Microsoft 365" : /zoho/.test(m) ? "Zoho" : "Свой/другой";
  return o;
}
async function getWayback(d) {
  const j = await get(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(d)}&output=json&fl=timestamp,statuscode&collapse=timestamp:6&limit=3000`, 25000, true);
  const rows = (j || []).slice(1);
  const o = { months: rows.length, first: "", last: "", lastOk: "", byYear: {} };
  if (!rows.length) return o;
  o.first = rows[0][0]; o.last = rows[rows.length-1][0];
  const ok = rows.filter(r => r[1] === "200"); if (ok.length) o.lastOk = ok[ok.length-1][0];
  rows.forEach(r => { const y = r[0].slice(0,4); o.byYear[y] = (o.byYear[y] || 0) + 1; });
  return o;
}
async function getPage(d, stamp) {
  const url = stamp ? `https://web.archive.org/web/${stamp}id_/https://${d}/` : `https://web.archive.org/web/2id_/https://${d}/`;
  const html = await get(url, 25000, false);
  const doc = new DOMParser().parseFromString(html, "text/html");
  const text = doc.body ? doc.body.textContent : "";
  const meta = n => (doc.querySelector(`meta[name="${n}"]`) || {}).content || "";
  const links = [...doc.querySelectorAll("a[href]")].map(a => a.getAttribute("href") || "");
  const emails = uniq([...(html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []), ...links.filter(h => /^mailto:/i.test(h)).map(h => h.slice(7).split("?")[0])]
    .map(e => e.toLowerCase()).filter(e => !/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(e) && !/sentry|example\.|wixpress/.test(e))).slice(0, 15);
  const tel = links.filter(h => /^tel:/i.test(h)).map(h => decodeURIComponent(h.slice(4)).trim());
  const txtPh = (text.match(/\+?\d[\d\s().-]{8,16}\d/g) || []).map(x => x.trim()).filter(x => { const n = x.replace(/\D/g,"").length; return n >= 10 && n <= 13 && /^\+|^[78]|[()\s-]/.test(x); });
  const phones = uniq([...tel, ...txtPh]).slice(0, 10);
  const soc = /(facebook|instagram|linkedin|twitter|x|t|telegram|vk|youtube|tiktok|github|wa)\.(com|me|link)\//i;
  const socials = uniq(links.map(h => h.replace(/^.*?\/web\/\d+(?:id_)?_?\//, "")).filter(h => /^https?:/i.test(h) && soc.test(h))).slice(0, 15);
  const hay = html.toLowerCase();
  const rules = { WordPress:/wp-content|wp-includes/, Shopify:/cdn\.shopify|shopify/, Tilda:/tilda/, "1C-Bitrix":/bitrix/, Wix:/wixstatic|wix\.com/, Webflow:/webflow/, React:/react|_next\//, Vue:/vue(\.|-)/, Bootstrap:/bootstrap/, jQuery:/jquery/, "Google Analytics":/gtag\(|google-analytics|googletagmanager/, "Яндекс.Метрика":/mc\.yandex\.ru/, "Meta Pixel":/fbq\(|connect\.facebook\.net/, Cloudflare:/cloudflare/ };
  const tech = Object.keys(rules).filter(k => rules[k].test(hay));
  return { title: (doc.title || "").trim().slice(0, 200), desc: meta("description").slice(0, 300), generator: meta("generator"), emails, phones, socials, tech, snapshot: stamp || "" };
}
async function getSubs(d) {
  const j = await get(`https://crt.sh/?q=%25.${encodeURIComponent(d)}&output=json`, 25000, true);
  return uniq(j.flatMap(x => String(x.name_value).split("\n")).map(s => s.trim().toLowerCase().replace(/^\*\./, "")).filter(s => s.endsWith(d))).sort().slice(0, 200);
}
async function getRDAP(d) {
  const j = await get(`https://rdap.org/domain/${encodeURIComponent(d)}`, 15000, true);
  const ev = n => ((j.events || []).find(e => e.eventAction === n) || {}).eventDate || "";
  const reg = ((j.entities || []).find(e => (e.roles || []).includes("registrar")) || {}).vcardArray;
  const name = reg && reg[1] ? (reg[1].find(x => x[0] === "fn") || [])[3] : "";
  return { created: ev("registration").slice(0,10), expires: ev("expiration").slice(0,10), updated: ev("last changed").slice(0,10), registrar: name || "", status: (j.status || []).join(", ") };
}

async function analyze(d, full, log) {
  const res = { domain: d, errors: [] };
  const step = async (name, fn, key) => {
    log(`${d}: ${name}…`);
    try { res[key] = await fn(); } catch (e) { res.errors.push(`${name}: ${e.message}`); log(`${d}: ${name} — ошибка (${e.message})`, true); }
  };
  await step("DNS", () => getDNS(d), "dns");
  await step("Wayback Machine", () => getWayback(d), "wb");
  const stamp = res.wb && (res.wb.lastOk || res.wb.last);
  await step("Контакты и технологии (архив главной)", () => getPage(d, stamp), "page");
  if (full) {
    await step("RDAP (регистрация)", () => getRDAP(d), "rdap");
    await step("Поддомены (crt.sh)", () => getSubs(d), "subs");
  }
  return res;
}

function leakLinks(d) {
  const q = encodeURIComponent;
  return [
    ["Have I Been Pwned: проверка домена", "https://haveibeenpwned.com/DomainSearch"],
    ["Google: упоминания на pastebin", `https://www.google.com/search?q=${q('site:pastebin.com "' + d + '"')}`],
    ["Google: открытые файлы (pdf, xls, doc)", `https://www.google.com/search?q=${q('site:' + d + ' filetype:pdf OR filetype:xls OR filetype:xlsx OR filetype:doc')}`],
    ["Google: security.txt", `https://www.google.com/search?q=${q('site:' + d + ' inurl:security.txt')}`],
    ["GitHub: публичные упоминания домена", `https://github.com/search?q=${q('"' + d + '"')}&type=code`],
    ["urlscan.io", `https://urlscan.io/search/#${q('domain:' + d)}`],
    ["Shodan", `https://www.shodan.io/search?query=${q('hostname:' + d)}`],
    ["Censys", `https://search.censys.io/search?resource=hosts&q=${q(d)}`],
    ["Wayback Machine (календарь)", `https://web.archive.org/web/*/${d}`],
    ["robots.txt в архиве", `https://web.archive.org/web/2/https://${d}/robots.txt`],
    ["SecurityTrails", `https://securitytrails.com/domain/${d}/dns`],
    ["VirusTotal", `https://www.virustotal.com/gui/domain/${d}`]
  ];
}
const tags = a => a && a.length ? a.map(x => `<span class="tag">${esc(x)}</span>`).join("") : '<span class="mut">не найдено</span>';
const kv = rows => `<div class="scroll"><table>${rows.map(r => `<tr><th>${esc(r[0])}</th><td>${r[1]}</td></tr>`).join("")}</table></div>`;

function yearsChart(by) {
  const ys = Object.keys(by || {}).sort(); if (!ys.length) return '<p class="mut">Нет данных</p>';
  const mx = Math.max(...ys.map(y => by[y]));
  return `<div class="bars"><div class="bar">${ys.map(y => `<div style="height:${Math.max(6, by[y]/mx*100)}%" title="${y}: ${by[y]} мес."><span>${y.slice(2)}</span></div>`).join("")}</div></div><p class="mut">Число месяцев в году, когда есть снимки (всего ${ys.reduce((s,y)=>s+by[y],0)}).</p>`;
}
function targetHTML(r) {
  let h = `<div class="card"><h2>1. Профиль: ${esc(r.domain)}</h2>`;
  if (r.rdap) h += kv([["Регистрация", esc(r.rdap.created || "—")], ["Истекает", esc(r.rdap.expires || "—")], ["Регистратор", esc(r.rdap.registrar || "—")], ["Статус", esc(r.rdap.status || "—")]]);
  if (r.page) h += kv([["Заголовок", esc(r.page.title || "—")], ["Описание", esc(r.page.desc || "—")], ["Источник", r.page.snapshot ? `архивная копия от ${ts(r.page.snapshot)}` : "последняя копия"]]);
  h += "</div>";
  h += `<div class="card"><h2>2. Опубликованные контакты</h2>` + (r.page ? `<h3>Email</h3>${tags(r.page.emails)}<h3>Телефоны</h3>${tags(r.page.phones)}<h3>Соцсети и мессенджеры</h3>${r.page.socials.length ? r.page.socials.map(s => `<div><a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a></div>`).join("") : '<span class="mut">не найдено</span>'}` : '<p class="warn">Страница недоступна в архиве.</p>') + "</div>";
  h += `<div class="card"><h2>3. История сайта (Wayback Machine)</h2>` + (r.wb && r.wb.months ? kv([["Первый снимок", ts(r.wb.first)], ["Последний снимок", ts(r.wb.last)], ["Месяцев с снимками", r.wb.months]]) + yearsChart(r.wb.byYear) : '<p class="warn">Снимков не найдено или сервис недоступен.</p>') + `<p><a href="https://web.archive.org/web/*/${esc(r.domain)}" target="_blank" rel="noopener noreferrer">Открыть календарь снимков</a></p></div>`;
  h += `<div class="card"><h2>4. Инфраструктура</h2>` + (r.dns ? kv([["A", tags(r.dns.a)], ["NS", tags(r.dns.ns)], ["MX", tags(r.dns.mx)], ["Почта", esc(r.dns.mailProvider)], ["SPF", r.dns.spf ? '<span class="ok">есть</span> ' + esc(r.dns.spf) : '<span class="warn">нет</span>'], ["DMARC", r.dns.dmarc ? '<span class="ok">есть</span> ' + esc(r.dns.dmarc) : '<span class="warn">нет</span>'], ["Технологии (по архивной копии)", tags(r.page && r.page.tech)]]) : '<p class="warn">DNS недоступен.</p>');
  h += `<h3>Поддомены из Certificate Transparency (${r.subs ? r.subs.length : 0})</h3>${tags(r.subs)}</div>`;
  h += `<div class="card"><h2>5. Проверка на утечки (публичные источники)</h2><p class="mut">Сервисы открываются в новой вкладке. Не используйте найденные чужие данные для доступа к системам.</p><ul>${leakLinks(r.domain).map(l => `<li><a href="${esc(l[1])}" target="_blank" rel="noopener noreferrer">${esc(l[0])}</a></li>`).join("")}</ul></div>`;
  return h;
}
function compareRows(all) {
  const f = [
    ["Первый снимок", r => r.wb ? ts(r.wb.first) : "—"],
    ["Месяцев в архиве", r => r.wb ? r.wb.months : "—"],
    ["Почта", r => r.dns ? r.dns.mailProvider : "—"],
    ["SPF", r => r.dns ? (r.dns.spf ? "да" : "нет") : "—"],
    ["DMARC", r => r.dns ? (r.dns.dmarc ? "да" : "нет") : "—"],
    ["Email на сайте", r => r.page ? r.page.emails.length : "—"],
    ["Телефоны", r => r.page ? r.page.phones.length : "—"],
    ["Соцсети", r => r.page ? r.page.socials.length : "—"],
    ["Технологии", r => r.page && r.page.tech.length ? r.page.tech.join(", ") : "—"]
  ];
  return { head: all.map(r => r.domain), rows: f.map(x => [x[0], all.map(x[1])]) };
}
function render(all) {
  const t = all[0]; let h = `<div class="card"><div class="row"><button id="bj">Скачать JSON</button><button id="bm" class="sec">Скачать Markdown</button><button id="bp" class="sec">Печать / PDF</button></div><p class="mut">Отчёт от ${new Date().toLocaleString("ru-RU")}</p></div>`;
  h += targetHTML(t);
  if (all.length > 1) {
    const c = compareRows(all);
    h += `<div class="card"><h2>6. Сравнение с конкурентами</h2><div class="scroll"><table><tr><th></th>${c.head.map((d, i) => `<th>${esc(d)}${i ? "" : " (вы)"}</th>`).join("")}</tr>${c.rows.map(r => `<tr><th>${esc(r[0])}</th>${r[1].map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</table></div></div>`;
  }
  const errs = all.flatMap(r => r.errors.map(e => `${r.domain} — ${e}`));
  if (errs.length) h += `<div class="card"><h2>Замечания</h2><p class="mut">Часть источников не ответила (CORS, лимиты, нет данных). Остальной отчёт валиден.</p><ul>${errs.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div>`;
  const el = $("#report"); el.innerHTML = h; el.hidden = false;
  $("#bj").onclick = () => save("report.json", JSON.stringify(all, null, 2), "application/json");
  $("#bm").onclick = () => save("report.md", toMD(all), "text/markdown");
  $("#bp").onclick = () => window.print();
}
function toMD(all) {
  const t = all[0], L = [];
  L.push(`# OSINT-отчёт: ${t.domain}`, `Дата: ${new Date().toISOString()}`, "");
  if (t.rdap) L.push("## Регистрация", `- Создан: ${t.rdap.created}`, `- Истекает: ${t.rdap.expires}`, `- Регистратор: ${t.rdap.registrar}`, "");
  if (t.page) L.push("## Контакты", `- Email: ${t.page.emails.join(", ") || "—"}`, `- Телефоны: ${t.page.phones.join(", ") || "—"}`, `- Соцсети: ${t.page.socials.join(", ") || "—"}`, `- Технологии: ${t.page.tech.join(", ") || "—"}`, "");
  if (t.wb) L.push("## История", `- Первый снимок: ${ts(t.wb.first)}`, `- Последний: ${ts(t.wb.last)}`, `- Месяцев: ${t.wb.months}`, "");
  if (t.dns) L.push("## DNS", `- NS: ${t.dns.ns.join(", ")}`, `- MX: ${t.dns.mx.join(", ")}`, `- SPF: ${t.dns.spf || "нет"}`, `- DMARC: ${t.dns.dmarc || "нет"}`, "");
  if (t.subs && t.subs.length) L.push("## Поддомены", ...t.subs.map(s => `- ${s}`), "");
  if (all.length > 1) { const c = compareRows(all); L.push("## Сравнение", "| |" + c.head.join("|") + "|", "|" + "---|".repeat(c.head.length + 1)); c.rows.forEach(r => L.push(`|${r[0]}|${r[1].join("|")}|`)); }
  return L.join("\n");
}
function save(name, data, type) {
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([data], { type }));
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

$("#run").onclick = async () => {
  const d = norm($("#target").value), st = $("#status"), btn = $("#run");
  if (!d) { st.textContent = "Введите корректный домен, например example.com"; return; }
  const comps = uniq($("#comps").value.split(/[\s,;]+/).map(norm).filter(x => x && x !== d)).slice(0, 5);
  btn.disabled = true; st.textContent = "Идёт анализ…";
  const logEl = $("#log"); logEl.innerHTML = ""; $("#logbox").hidden = false; $("#report").hidden = true;
  const log = (m, bad) => { const li = document.createElement("li"); li.textContent = m; if (bad) li.className = "warn"; logEl.appendChild(li); logEl.scrollTop = logEl.scrollHeight; };
  try {
    const all = [await analyze(d, true, log)];
    for (const c of comps) all.push(await analyze(c, false, log));
    LAST = all; render(all); st.textContent = "Готово"; log("Отчёт собран");
  } catch (e) { st.textContent = "Ошибка: " + e.message; }
  btn.disabled = false;
};
$("#target").addEventListener("keydown", e => { if (e.key === "Enter") $("#run").click(); });
