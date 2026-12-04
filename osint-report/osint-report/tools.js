"use strict";
/* Каталог OSINT-инструментов. {d} подставляется из поля «Домен компании». Тип: free, freemium, paid, cli */
(function () {
  const T = [
    ["Домен и DNS","crt.sh (сертификаты)","https://crt.sh/?q=%25.{d}","Поддомены из Certificate Transparency","free"],
    ["Домен и DNS","DNSDumpster","https://dnsdumpster.com/","DNS-разведка и карта хостов","free"],
    ["Домен и DNS","SecurityTrails","https://securitytrails.com/domain/{d}/dns","История DNS и поддомены","freemium"],
    ["Домен и DNS","ViewDNS Reverse IP","https://viewdns.info/reverseip/?host={d}&t=1","Другие сайты на том же IP","free"],
    ["Домен и DNS","MXToolbox","https://mxtoolbox.com/SuperTool.aspx?action=mx%3a{d}","MX, SPF, DMARC, блэклисты","free"],
    ["Домен и DNS","Who.is","https://who.is/whois/{d}","WHOIS домена","free"],
    ["Домен и DNS","RDAP","https://rdap.org/domain/{d}","Официальные данные регистрации","free"],
    ["История и архивы","Wayback Machine","https://web.archive.org/web/*/{d}","Календарь снимков сайта","free"],
    ["История и архивы","archive.today","https://archive.ph/{d}","Независимые архивные копии","free"],
    ["История и архивы","robots.txt в архиве","https://web.archive.org/web/2/https://{d}/robots.txt","Старые правила индексации","free"],
    ["Технологии сайта","BuiltWith","https://builtwith.com/{d}","Технологический стек","freemium"],
    ["Технологии сайта","Wappalyzer","https://www.wappalyzer.com/lookup/{d}/","Определение CMS и сервисов","freemium"],
    ["Технологии сайта","Netcraft Site Report","https://sitereport.netcraft.com/?url={d}","Хостинг, технологии, риски","free"],
    ["Технологии сайта","PublicWWW","https://publicwww.com/websites/%22{d}%22/","Поиск по исходному коду сайтов","freemium"],
    ["Конкуренты и трафик","SimilarWeb","https://www.similarweb.com/website/{d}/","Трафик и источники","freemium"],
    ["Конкуренты и трафик","Semrush","https://www.semrush.com/analytics/overview/?q={d}&searchType=domain","SEO, ключи, реклама","freemium"],
    ["Конкуренты и трафик","Ahrefs","https://ahrefs.com/","Бэклинки и органика","freemium"],
    ["Конкуренты и трафик","SpyFu","https://www.spyfu.com/overview/domain?query={d}","Ключевые слова и контекст конкурентов","freemium"],
    ["Конкуренты и трафик","Meta Ad Library","https://www.facebook.com/ads/library/?q={d}","Рекламные кампании в Meta","free"],
    ["Конкуренты и трафик","Google Ads Transparency","https://adstransparency.google.com/?domain={d}","Реклама рекламодателя в Google","free"],
    ["Безопасность и инфраструктура","Shodan","https://www.shodan.io/search?query=hostname%3A{d}","Открытые сервисы и порты","freemium"],
    ["Безопасность и инфраструктура","Censys","https://search.censys.io/search?resource=hosts&q={d}","Хосты и сертификаты","freemium"],
    ["Безопасность и инфраструктура","urlscan.io","https://urlscan.io/search/#domain%3A{d}","Сканы страниц и связи","free"],
    ["Безопасность и инфраструктура","VirusTotal","https://www.virustotal.com/gui/domain/{d}","Репутация домена","free"],
    ["Безопасность и инфраструктура","SecurityHeaders","https://securityheaders.com/?q={d}&followRedirects=on","Оценка HTTP-заголовков","free"],
    ["Безопасность и инфраструктура","SSL Labs","https://www.ssllabs.com/ssltest/analyze.html?d={d}","Качество TLS-конфигурации","free"],
    ["Утечки и упоминания","Have I Been Pwned (домен)","https://haveibeenpwned.com/DomainSearch","Проверка домена на утечки (нужно подтверждение владения)","freemium"],
    ["Утечки и упоминания","Intelligence X","https://intelx.io/?s={d}","Поиск по утечкам и архивам","freemium"],
    ["Утечки и упоминания","DeHashed","https://dehashed.com/search?query={d}","Поиск по базам утечек","paid"],
    ["Утечки и упоминания","GitHub code search","https://github.com/search?q=%22{d}%22&type=code","Упоминания домена в публичном коде","free"],
    ["Утечки и упоминания","grep.app","https://grep.app/search?q={d}","Быстрый поиск по публичным репозиториям","free"],
    ["Утечки и упоминания","Google: Pastebin","https://www.google.com/search?q=site%3Apastebin.com+%22{d}%22","Упоминания на paste-сайтах","free"],
    ["Утечки и упоминания","Google: открытые документы","https://www.google.com/search?q=site%3A{d}+filetype%3Apdf+OR+filetype%3Axlsx+OR+filetype%3Adocx","Публичные файлы компании","free"],
    ["Компания и люди","Hunter","https://hunter.io/search/{d}","Публичные email-адреса домена","freemium"],
    ["Компания и люди","Phonebook.cz","https://phonebook.cz/","Поддомены, email, URL по домену","freemium"],
    ["Компания и люди","OpenCorporates","https://opencorporates.com/companies?q={d}","Реестры компаний мира","free"],
    ["Компания и люди","LinkedIn: компании","https://www.linkedin.com/search/results/companies/?keywords={d}","Сотрудники и структура","free"],
    ["Поиск и соцсети","Yandex","https://yandex.com/search/?text=%22{d}%22","Упоминания (хорош для СНГ)","free"],
    ["Поиск и соцсети","Bing","https://www.bing.com/search?q=%22{d}%22","Альтернативная выдача","free"],
    ["Поиск и соцсети","TGStat","https://tgstat.ru/search?q={d}","Поиск по Telegram-каналам","freemium"],
    ["Поиск и соцсети","Yandex Images","https://yandex.com/images/","Обратный поиск изображений","free"],
    ["Поиск и соцсети","TinEye","https://tineye.com/","Обратный поиск изображений","freemium"],
    ["CLI и фреймворки","SpiderFoot","https://github.com/smicallef/spiderfoot","Автоматизация OSINT-сбора","cli"],
    ["CLI и фреймворки","theHarvester","https://github.com/laramies/theHarvester","Email, поддомены, хосты","cli"],
    ["CLI и фреймворки","OWASP Amass","https://github.com/owasp-amass/amass","Картирование поверхности атаки","cli"],
    ["CLI и фреймворки","subfinder","https://github.com/projectdiscovery/subfinder","Пассивный поиск поддоменов","cli"],
    ["CLI и фреймворки","Recon-ng","https://github.com/lanmaster53/recon-ng","Модульный фреймворк разведки","cli"],
    ["CLI и фреймворки","Maltego","https://www.maltego.com/","Графы связей","paid"],
    ["CLI и фреймворки","OSINT Framework","https://osintframework.com/","Каталог инструментов по категориям","free"]
  ];
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const label = { free: "бесплатно", freemium: "частично бесплатно", paid: "платно", cli: "CLI / локально" };
  const cats = ["Все"].concat([...new Set(T.map(t => t[0]))]);
  let cat = "Все";
  function dom() {
    const v = ($("#target").value || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[\/?#:\s]/)[0].replace(/^www\./, "");
    return /^(?:[a-z0-9-]+\.)+[a-z0-9-]{2,}$/.test(v) ? v : "";
  }
  function draw() {
    const d = dom(), q = ($("#tq").value || "").trim().toLowerCase();
    $("#tchips").innerHTML = cats.map(c => `<button type="button" class="chip${c === cat ? " on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
    const list = T.filter(t => (cat === "Все" || t[0] === cat) && (!q || (t[1] + " " + t[3] + " " + t[0]).toLowerCase().includes(q)));
    $("#tcount").textContent = `Найдено: ${list.length}. ` + (d ? `Ссылки подставлены для ${d}.` : "Введите домен выше, чтобы подставить его в ссылки.");
    $("#tgrid").innerHTML = list.map(t => {
      const href = t[2].includes("{d}") && !d ? t[2].split("?")[0].split("{d}")[0].replace(/\/$/, "") || t[2] : t[2].split("{d}").join(encodeURIComponent(d).replace(/%25/g, "%25"));
      const safe = /^https:\/\//.test(href) ? href : "#";
      return `<a class="tool" href="${esc(safe)}" target="_blank" rel="noopener noreferrer"><b>${esc(t[1])}</b><span>${esc(t[3])}</span><i class="tag">${esc(label[t[4]])}</i></a>`;
    }).join("") || '<p class="mut">Ничего не найдено.</p>';
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".chip"); if (b) { cat = b.dataset.c; draw(); } });
  $("#tq").addEventListener("input", draw);
  $("#target").addEventListener("input", draw);
  draw();
})();
